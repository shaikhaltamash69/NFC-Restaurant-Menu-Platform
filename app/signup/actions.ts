"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashInviteToken, isInviteCredentialValid } from "@/lib/invite-security";
import { checkRateLimit } from "@/lib/rate-limit";
import { safeErrorCode } from "@/lib/safe-error";

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/i);

export async function prepareInviteSignup(rawToken: string) {
  const parsed = tokenSchema.safeParse(rawToken);
  if (!parsed.success || !checkRateLimit(`invite-validate:${hashInviteToken(rawToken)}`, 10, 60 * 60_000).allowed) {
    return { ok: false as const, error: "This invitation is invalid or expired." };
  }
  try {
    const db = getDb();
    const result = await db.query(
      `SELECT email, token_hash, expires_at, used_at FROM public.invites WHERE token_hash = $1 LIMIT 1`,
      [hashInviteToken(rawToken)]
    );
    const invite = result.rows[0];
    if (!isInviteCredentialValid(invite, rawToken)) return { ok: false as const, error: "This invitation is invalid or expired." };
    const store = await cookies();
    store.set("tm_invite", rawToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 15 * 60 });
    return { ok: true as const, email: String(invite.email) };
  } catch (error) {
    console.error("[signup] invite validation failed", { code: safeErrorCode(error) });
    return { ok: false as const, error: "We could not validate this invitation. Please try again later." };
  }
}
