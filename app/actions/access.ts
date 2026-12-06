"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashInviteToken } from "@/lib/invite-security";
import { requireDevContext } from "@/lib/auth-context";
import { SITE_CONFIG } from "@/lib/site-config";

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
     VALUES ($1, $2, $3, $4, now() + interval '7 days', $5)
     RETURNING id`,
    [parsed.email.trim().toLowerCase(), parsed.restaurantId, parsed.role, tokenHash, actor.userId]
  );
  const site = new URL(SITE_CONFIG.url);
  site.protocol = "https:";
  return { ok: true as const, id: inserted.rows[0].id as string, link: `${site.origin}/signup?invite=${token}` };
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
    client.release();
  }
}

export async function rejectPendingUserAction(rawUserId: string) {
  await requireDevContext();
  const userId = z.string().min(1).max(200).parse(rawUserId);
  await getDb().query(`DELETE FROM public.profiles WHERE id = $1 AND role = 'pending'`, [userId]);
  return { ok: true as const };
}
