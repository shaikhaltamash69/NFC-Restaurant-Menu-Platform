import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { resolveAccess } from "@/lib/access";
import { hashInviteToken, isInviteSignupAllowed } from "@/lib/invite-security";
import { checkRateLimit } from "@/lib/rate-limit";
import { safeErrorCode } from "@/lib/safe-error";

const INVITE_COOKIE = "tm_invite";
const REQUIRE_VERIFIED_EMAIL = process.env.REQUIRE_VERIFIED_EMAIL === "true";

function ipKey(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

async function gateSignup(request: NextRequest) {
  const token = request.cookies.get(INVITE_COOKIE)?.value;
  if (!token || !checkRateLimit(`signup:${ipKey(request)}`, 8, 60_000).allowed) {
    return NextResponse.json({ error: "A valid invitation is required." }, { status: 403 });
  }

  try {
    const body = await request.clone().json() as { email?: unknown };
    if (typeof body.email !== "string") {
      return NextResponse.json({ error: "A valid invitation is required." }, { status: 403 });
    }
    const db = getDb();
    const result = await db.query(
      `SELECT email, token_hash, expires_at, used_at FROM public.invites WHERE token_hash = $1 LIMIT 1`,
      [hashInviteToken(token)]
    );
    if (!checkRateLimit(`invite-signup:${hashInviteToken(token)}`, 5, 60 * 60_000).allowed ||
        !isInviteSignupAllowed({ method: request.method, pathname: request.nextUrl.pathname, cookieToken: token, submittedEmail: body.email, invite: result.rows[0] })) {
      return NextResponse.json({ error: "A valid invitation is required." }, { status: 403 });
    }
    return null;
  } catch (error) {
    console.error("[proxy] signup gate failed", { code: safeErrorCode(error) });
    return NextResponse.json({ error: "A valid invitation is required." }, { status: 403 });
  }
}

async function provisionProfile(session: { user: { id: string; email?: string | null; name?: string | null; emailVerified?: boolean } }) {
  const user = session.user;
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(`SELECT id, email, full_name, role FROM public.profiles WHERE id = $1 FOR UPDATE`, [user.id]);
    const existingProfile = existing.rows[0];
    const email = (existingProfile?.email || user.email || "").trim().toLowerCase();
    let invite: Record<string, unknown> | undefined;
    const mayUseInvite = !REQUIRE_VERIFIED_EMAIL || user.emailVerified === true;
    if (email && mayUseInvite) {
      const found = await client.query(
        `SELECT id, restaurant_id, member_role FROM public.invites
         WHERE email = $1 AND used_at IS NULL AND expires_at > now()
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`, [email]
      );
      invite = found.rows[0];
    }
    let profile = existingProfile;
    if (!profile) {
      const role = invite && mayUseInvite ? String(invite.member_role) : "pending";
      const created = await client.query(
        `INSERT INTO public.profiles (id, email, full_name, role) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING RETURNING id, email, full_name, role`,
        [user.id, email, user.name || email.split("@")[0] || "", role]
      );
      profile = created.rows[0];
      if (!profile) {
        const current = await client.query(`SELECT id, email, full_name, role FROM public.profiles WHERE id = $1`, [user.id]);
        profile = current.rows[0];
      }
    }
    if (invite && mayUseInvite && profile?.role === "pending") {
      const promoted = await client.query(
        `UPDATE public.profiles SET role = $1 WHERE id = $2 AND role = 'pending'
         RETURNING id, email, full_name, role`,
        [invite.member_role, user.id]
      );
      profile = promoted.rows[0] ?? profile;
    }
    if (invite && mayUseInvite && profile && ["developer", "owner", "staff"].includes(profile.role)) {
      if (invite.restaurant_id) {
        await client.query(
          `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
           VALUES ($1, $2, $3) ON CONFLICT (restaurant_id, user_id) DO NOTHING`,
          [invite.restaurant_id, user.id, invite.member_role]
        );
      }
      await client.query(`UPDATE public.invites SET used_at = now() WHERE id = $1 AND used_at IS NULL`, [invite.id]);
    }
    const membershipResult = await client.query(`SELECT count(*)::int AS count FROM public.restaurant_members WHERE user_id = $1`, [user.id]);
    await client.query("COMMIT");
    return { profile, membershipCount: Number(membershipResult.rows[0].count) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isSignup = request.method === "POST" && pathname.startsWith("/api/auth/sign-up");
  if (isSignup) {
    const denied = await gateSignup(request);
    if (denied) return denied;
  }

  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isDevRoute = pathname === "/dev" || pathname.startsWith("/dev/");
  if (!isAdminRoute && !isDevRoute) return NextResponse.next();

  try {
    const { data: session } = await auth.getSession();
    if (!session?.user) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    const { user } = session;
    const query = await getDb().query(
      `SELECT p.id, p.role,
         (SELECT count(*)::int FROM public.restaurant_members rm WHERE rm.user_id = $1) AS membership_count,
         EXISTS (
           SELECT 1 FROM public.invites i
           WHERE i.email = lower(COALESCE(NULLIF(p.email, ''), $2))
             AND i.used_at IS NULL AND i.expires_at > now()
         ) AS has_open_invite
       FROM (SELECT $1::text AS user_id) s
       LEFT JOIN public.profiles p ON p.id = s.user_id`,
      [user.id, user.email?.trim().toLowerCase() ?? ""]
    );
    const row = query.rows[0];
    let profile = row?.id ? { id: row.id, role: row.role } : null;
    let membershipCount = Number(row?.membership_count ?? 0);
    if (!profile || row.has_open_invite) {
      const provisioned = await provisionProfile(session);
      profile = provisioned.profile;
      membershipCount = provisioned.membershipCount;
    }
    if (REQUIRE_VERIFIED_EMAIL && user.emailVerified !== true) {
      return NextResponse.redirect(new URL("/pending?verify=1", request.url));
    }
    const decision = resolveAccess({ hasSession: true, profile, memberships: membershipCount > 0 ? [{}] : [], route: isDevRoute ? "/dev" : "/admin" });
    if (decision === "allow") return NextResponse.next();
    return NextResponse.redirect(new URL(decision === "pending" ? "/pending" : "/unauthorized", request.url));
  } catch (error) {
    console.error("[proxy] protected request failed", { code: safeErrorCode(error) });
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
