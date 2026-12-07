import "server-only";
import { randomBytes } from "node:crypto";
import { hashInviteToken } from "./invite-security";
import { buildInviteLink } from "./invite-link";
import { SITE_CONFIG } from "./site-config";

type InviteClient = {
  query: (
    sql: string,
    values?: any[]
  ) => Promise<{ rows: Array<Record<string, unknown>> }>;
};

export async function createOwnerInvite(
  client: InviteClient,
  input: { email: string; restaurantId: string; actorId: string }
) {
  const token = randomBytes(32).toString("hex");
  const invite = await client.query(
    `INSERT INTO public.invites (email, restaurant_id, member_role, token_hash, expires_at, created_by)
     VALUES ($1, $2, 'owner', $3, now() + interval '48 hours', $4) RETURNING id`,
    [input.email.trim().toLowerCase(), input.restaurantId, hashInviteToken(token), input.actorId]
  );
  return {
    id: String(invite.rows[0].id),
    link: buildInviteLink(SITE_CONFIG.url, token),
  };
}
