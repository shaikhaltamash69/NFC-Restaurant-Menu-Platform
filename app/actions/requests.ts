"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireDevContext } from "../../lib/auth-context";
import { getDb } from "../../lib/db";
import { hashInviteToken } from "../../lib/invite-security";
import { buildInviteLink } from "../../lib/invite-link";
import { slugify } from "../../lib/utils";
import { SITE_CONFIG } from "../../lib/site-config";
import { buildInviteMailtoLink, buildInviteWhatsAppLink, type RequestContact } from "../../lib/access-request-links";

const idSchema = z.string().uuid();
const requestStatusSchema = z.object({ id: idSchema, status: z.enum(["rejected", "spam"]) });
const approveSchema = z.object({
  id: idSchema,
  mode: z.enum(["create", "existing"]),
  restaurantId: z.string().uuid().optional(),
  restaurantName: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().max(100).optional().default(""),
});
const assignSchema = z.object({ userId: z.string().min(1).max(200), restaurantId: idSchema, role: z.enum(["owner", "staff"]) });

async function nextRestaurantSlug(client: { query: (sql: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }> }, rawSlug: string) {
  const base = slugify(rawSlug).slice(0, 70).replace(/-+$/g, "");
  if (!base) throw new Error("Enter a restaurant name that can form a URL slug.");
  for (let suffix = 1; suffix <= 100; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const exists = await client.query("SELECT 1 FROM public.restaurants WHERE slug = $1", [candidate]);
    if (!exists.rows.length) return candidate;
  }
  throw new Error("Could not create a unique restaurant link. Change the restaurant name and try again.");
}

async function createOwnerInvite(client: { query: (sql: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }> }, input: {
  email: string; restaurantId: string; actorId: string;
}) {
  const token = randomBytes(32).toString("hex");
  const invite = await client.query(
    `INSERT INTO public.invites (email, restaurant_id, member_role, token_hash, expires_at, created_by)
     VALUES ($1, $2, 'owner', $3, now() + interval '48 hours', $4) RETURNING id`,
    [input.email, input.restaurantId, hashInviteToken(token), input.actorId],
  );
  return { id: String(invite.rows[0].id), link: buildInviteLink(SITE_CONFIG.url, token) };
}

export async function approveAccessRequestAction(raw: unknown) {
  const actor = await requireDevContext();
  const parsed = approveSchema.parse(raw);
  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const requestResult = await client.query(
      `SELECT id, name, email, phone, restaurant_name, city, status
       FROM public.access_requests WHERE id = $1 FOR UPDATE`, [parsed.id],
    );
    const request = requestResult.rows[0];
    if (!request || request.status !== "new") throw new Error("Only new access requests can be approved.");

    let restaurantId: string;
    let restaurantName = parsed.restaurantName;
    if (parsed.mode === "existing") {
      if (!parsed.restaurantId) throw new Error("Choose an existing restaurant.");
      const restaurantResult = await client.query("SELECT id, name FROM public.restaurants WHERE id = $1", [parsed.restaurantId]);
      if (!restaurantResult.rows.length) throw new Error("Selected restaurant was not found.");
      restaurantId = String(restaurantResult.rows[0].id);
      restaurantName = String(restaurantResult.rows[0].name);
    } else {
      const slug = await nextRestaurantSlug(client, parsed.slug || parsed.restaurantName);
      const restaurantResult = await client.query(
        `INSERT INTO public.restaurants (name, slug, city, status, created_by)
         VALUES ($1, $2, $3, 'draft', $4) RETURNING id, name`,
        [parsed.restaurantName, slug, parsed.city || null, actor.userId],
      );
      restaurantId = String(restaurantResult.rows[0].id);
      restaurantName = String(restaurantResult.rows[0].name);
    }

    const invite = await createOwnerInvite(client, { email: String(request.email), restaurantId, actorId: actor.userId });
    await client.query(
      `UPDATE public.access_requests
       SET status = 'invited', invite_id = $1, restaurant_id = $2, handled_by = $3, handled_at = now()
       WHERE id = $4`,
      [invite.id, restaurantId, actor.userId, parsed.id],
    );
    await client.query("COMMIT");
    revalidatePath("/dev/access");

    const contact: RequestContact = {
      name: String(request.name), email: String(request.email), restaurantName,
      city: request.city ? String(request.city) : null,
    };
    const phone = request.phone ? String(request.phone) : null;
    return {
      ok: true as const,
      inviteLink: invite.link,
      whatsappLink: phone ? buildInviteWhatsAppLink(phone, contact, invite.link) : null,
      mailtoLink: buildInviteMailtoLink(contact, invite.link),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
}

export async function updateAccessRequestStatusAction(raw: unknown) {
  const actor = await requireDevContext();
  const parsed = requestStatusSchema.parse(raw);
  const result = await getDb().query(
    `UPDATE public.access_requests SET status = $1, handled_by = $2, handled_at = now()
     WHERE id = $3 AND status = 'new' RETURNING id`, [parsed.status, actor.userId, parsed.id],
  );
  if (!result.rows.length) throw new Error("New request not found.");
  revalidatePath("/dev/access");
  return { ok: true as const };
}

export async function deleteAccessRequestAction(rawId: string) {
  await requireDevContext();
  const id = idSchema.parse(rawId);
  await getDb().query("DELETE FROM public.access_requests WHERE id = $1", [id]);
  revalidatePath("/dev/access");
  return { ok: true as const };
}

export async function reopenAccessRequestAction(rawId: string) {
  const actor = await requireDevContext();
  const id = idSchema.parse(rawId);
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT id, name, email, phone, restaurant_name, city, restaurant_id, invite_id, status
       FROM public.access_requests WHERE id = $1 FOR UPDATE`, [id],
    );
    const request = result.rows[0];
    if (!request || request.status !== "invited" || !request.restaurant_id) throw new Error("Invited request with a restaurant is required.");
    if (request.invite_id) {
      await client.query("UPDATE public.invites SET expires_at = now() WHERE id = $1 AND used_at IS NULL", [request.invite_id]);
    }
    const invite = await createOwnerInvite(client, { email: String(request.email), restaurantId: String(request.restaurant_id), actorId: actor.userId });
    await client.query(
      `UPDATE public.access_requests SET status = 'invited', invite_id = $1, handled_by = $2, handled_at = now() WHERE id = $3`,
      [invite.id, actor.userId, id],
    );
    await client.query("COMMIT");
    revalidatePath("/dev/access");
    const contact: RequestContact = { name: String(request.name), email: String(request.email), restaurantName: String(request.restaurant_name), city: request.city ? String(request.city) : null };
    const phone = request.phone ? String(request.phone) : null;
    return { ok: true as const, inviteLink: invite.link, whatsappLink: phone ? buildInviteWhatsAppLink(phone, contact, invite.link) : null, mailtoLink: buildInviteMailtoLink(contact, invite.link) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
}

export async function assignRestaurantToProfileAction(raw: unknown) {
  await requireDevContext();
  const parsed = assignSchema.parse(raw);
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    const profile = await client.query(`SELECT id, role FROM public.profiles WHERE id = $1 FOR UPDATE`, [parsed.userId]);
    const currentRole = profile.rows[0]?.role;
    if (!currentRole || !["pending", "owner", "staff"].includes(String(currentRole))) throw new Error("Eligible owner, staff, or pending profile not found.");
    const memberRole = currentRole === "pending" ? parsed.role : String(currentRole);
    if (currentRole === "pending") await client.query("UPDATE public.profiles SET role = $1 WHERE id = $2", [memberRole, parsed.userId]);
    const restaurant = await client.query("SELECT id FROM public.restaurants WHERE id = $1", [parsed.restaurantId]);
    if (!restaurant.rows.length) throw new Error("Restaurant not found.");
    await client.query(
      `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
       VALUES ($1, $2, $3)
       ON CONFLICT (restaurant_id, user_id) DO UPDATE SET member_role = EXCLUDED.member_role`,
      [parsed.restaurantId, parsed.userId, memberRole],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.release();
  }
  revalidatePath("/dev/access");
  return { ok: true as const };
}

export async function deleteUnassignedProfileAction(rawId: string) {
  await requireDevContext();
  const userId = z.string().min(1).max(200).parse(rawId);
  const result = await getDb().query(
    `DELETE FROM public.profiles p
     WHERE p.id = $1
       AND p.role IN ('pending', 'owner', 'staff')
       AND NOT EXISTS (SELECT 1 FROM public.restaurant_members rm WHERE rm.user_id = p.id)
       AND (p.role = 'pending' OR NOT EXISTS (SELECT 1 FROM neon_auth."user" au WHERE au.id::text = p.id))
     RETURNING p.id`, [userId],
  );
  if (!result.rows.length) throw new Error("Profile is assigned to a restaurant or is not eligible for deletion.");
  revalidatePath("/dev/access");
  return { ok: true as const };
}

export async function purgeHandledAccessRequestsAction() {
  await requireDevContext();
  const result = await getDb().query(
    `DELETE FROM public.access_requests
     WHERE status IN ('invited', 'rejected', 'spam')
       AND handled_at < now() - interval '90 days'
     RETURNING id`,
  );
  revalidatePath("/dev/access");
  return { ok: true as const, deleted: result.rows.length };
}
