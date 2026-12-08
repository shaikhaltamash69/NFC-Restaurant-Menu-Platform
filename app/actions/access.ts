"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashInviteToken } from "@/lib/invite-security";
import { requireAdminContext, requireDevContext } from "@/lib/auth-context";
import { SITE_CONFIG } from "@/lib/site-config";
import { buildInviteLink } from "@/lib/invite-link";
import { canRevokeStaffInvite, getStaffInviteRestaurantId } from "@/lib/staff-invite-access";

const createInviteSchema = z.object({ email: z.string().email().max(254), role: z.enum(["owner", "staff"]), restaurantId: z.string().uuid() });
const uuidSchema = z.string().uuid();
const approvalSchema = z.object({ userId: z.string().min(1).max(200), role: z.enum(["owner", "staff"]), restaurantId: z.string().uuid() });

export async function createInviteAction(input: unknown) {
  const actor = await requireDevContext();
  const parsed = createInviteSchema.parse(input);
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashInviteToken(token);
  const db = getDb();
  const inserted = await db.query(
    `INSERT INTO public.invites (email, restaurant_id, member_role, token_hash, expires_at, created_by)
     VALUES ($1, $2, $3, $4, now() + interval '48 hours', $5)
     RETURNING id`,
    [parsed.email.trim().toLowerCase(), parsed.restaurantId, parsed.role, tokenHash, actor.userId]
  );
  return { ok: true as const, id: inserted.rows[0].id as string, link: buildInviteLink(SITE_CONFIG.url, token) };
}

const staffEmailSchema = z.string().email().max(254);

function requireStaffInviteScope(ctx: Awaited<ReturnType<typeof requireAdminContext>>) {
  const restaurantId = getStaffInviteRestaurantId({
    restaurantId: ctx.restaurant.id,
    effectiveRole: ctx.effectiveRole,
    authRole: ctx.auth.role,
    isImpersonating: ctx.isImpersonating,
  });
  if (!restaurantId) throw new Error("Only restaurant owners can manage staff invitations.");
  return restaurantId;
}

export async function createStaffInviteAction(rawEmail: unknown) {
  const ctx = await requireAdminContext();
  const restaurantId = requireStaffInviteScope(ctx);
  const email = staffEmailSchema.parse(rawEmail).trim().toLowerCase();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashInviteToken(token);
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT id FROM public.restaurants WHERE id = $1 FOR UPDATE`, [restaurantId]);
    const count = await client.query(
      `SELECT count(*)::int AS count FROM public.invites
       WHERE restaurant_id = $1 AND used_at IS NULL AND expires_at > now()`,
      [restaurantId]
    );
    if (count.rows[0].count >= 10) throw new Error("This restaurant already has 10 open staff invitations.");
    const inserted = await client.query(
      `INSERT INTO public.invites (email, restaurant_id, member_role, token_hash, expires_at, created_by)
       VALUES ($1, $2, 'staff', $3, now() + interval '48 hours', $4) RETURNING id`,
      [email, restaurantId, tokenHash, ctx.auth.userId]
    );
    await client.query("COMMIT");
    return { ok: true as const, id: inserted.rows[0].id as string, link: buildInviteLink(SITE_CONFIG.url, token) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
}

export async function refreshStaffInviteLinkAction(rawId: string) {
  const ctx = await requireAdminContext();
  const restaurantId = requireStaffInviteScope(ctx);
  const id = uuidSchema.parse(rawId);
  const token = randomBytes(32).toString("hex");
  const result = await getDb().query(
    `UPDATE public.invites SET token_hash = $1, expires_at = now() + interval '48 hours'
     WHERE id = $2 AND restaurant_id = $3 AND member_role = 'staff' AND used_at IS NULL AND expires_at > now()
     RETURNING id`,
    [hashInviteToken(token), id, restaurantId]
  );
  if (!result.rows.length) throw new Error("Open staff invitation not found.");
  return { ok: true as const, link: buildInviteLink(SITE_CONFIG.url, token) };
}

export async function revokeStaffInviteAction(rawId: string) {
  const ctx = await requireAdminContext();
  const restaurantId = requireStaffInviteScope(ctx);
  const id = uuidSchema.parse(rawId);
  const db = getDb();
  const invite = await db.query(`SELECT restaurant_id FROM public.invites WHERE id = $1 AND member_role = 'staff'`, [id]);
  if (!invite.rows.length || !canRevokeStaffInvite(restaurantId, invite.rows[0].restaurant_id)) {
    throw new Error("Staff invitation is outside the active restaurant.");
  }
  await db.query(
    `DELETE FROM public.invites WHERE id = $1 AND restaurant_id = $2 AND member_role = 'staff'`,
    [id, restaurantId]
  );
  return { ok: true as const };
}

export async function revokeInviteAction(rawId: string) {
  await requireDevContext();
  const id = uuidSchema.parse(rawId);
  await getDb().query(`DELETE FROM public.invites WHERE id = $1`, [id]);
  return { ok: true as const };
}

export async function approvePendingUserAction(input: unknown) {
  const actor = await requireDevContext();
  const parsed = approvalSchema.parse(input);
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE public.profiles SET role = $1 WHERE id = $2 AND role = 'pending' RETURNING id`,
      [parsed.role, parsed.userId]
    );
    if (!result.rows.length) throw new Error("Pending user not found");
    await client.query(
      `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
       VALUES ($1, $2, $3) ON CONFLICT (restaurant_id, user_id) DO UPDATE SET member_role = EXCLUDED.member_role`,
      [parsed.restaurantId, parsed.userId, parsed.role]
    );
    await client.query("COMMIT");
    return { ok: true as const, approvedBy: actor.userId };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
}

export async function rejectPendingUserAction(rawUserId: string) {
  await requireDevContext();
  const userId = z.string().min(1).max(200).parse(rawUserId);
  await getDb().query(`DELETE FROM public.profiles WHERE id = $1 AND role = 'pending'`, [userId]);
  return { ok: true as const };
}
