import { DevAccessClient } from "@/components/dev/dev-access-client";
import { getDb } from "@/lib/db";
import { requireDevContext } from "@/lib/auth-context";

export const instant = false;

export default async function DevAccessPage() {
  await requireDevContext();
  const db = getDb();
  const [restaurants, invites, users] = await Promise.all([
    db.query(`SELECT id, name FROM public.restaurants ORDER BY name ASC`),
    db.query(
      `SELECT i.id, i.email, i.member_role, r.name AS restaurant_name, i.expires_at, i.used_at,
         CASE WHEN i.used_at IS NOT NULL THEN 'used' WHEN i.expires_at <= now() THEN 'expired' ELSE 'pending' END AS status
       FROM public.invites i LEFT JOIN public.restaurants r ON r.id = i.restaurant_id
       ORDER BY i.created_at DESC`
    ),
    db.query(`SELECT id, email, full_name, created_at FROM public.profiles WHERE role = 'pending' ORDER BY created_at DESC`),
  ]);
  return <DevAccessClient restaurants={restaurants.rows} invites={invites.rows} users={users.rows} />;
}
