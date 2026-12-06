import { DevAccessClient } from "@/components/dev/dev-access-client";
import { getDb } from "@/lib/db";
import { requireDevContext } from "@/lib/auth-context";

export const instant = false;

export default async function DevAccessPage() {
  await requireDevContext();
  const db = getDb();
  const [restaurants, invites, users, requests] = await Promise.all([
    db.query(`SELECT id, name FROM public.restaurants ORDER BY name ASC`),
    db.query(
      `SELECT i.id, i.email, i.member_role, r.name AS restaurant_name, i.expires_at, i.used_at,
         CASE WHEN i.used_at IS NOT NULL THEN 'used' WHEN i.expires_at <= now() THEN 'expired' ELSE 'pending' END AS status
       FROM public.invites i LEFT JOIN public.restaurants r ON r.id = i.restaurant_id
       ORDER BY i.created_at DESC`
    ),
    db.query(
      `SELECT p.id, p.email, p.full_name, p.role, p.created_at,
         EXISTS (SELECT 1 FROM public.restaurant_members rm WHERE rm.user_id = p.id) AS has_membership,
         EXISTS (SELECT 1 FROM neon_auth."user" au WHERE au.id::text = p.id) AS has_login,
         (SELECT count(*)::int FROM public.profiles d WHERE p.email IS NOT NULL AND lower(d.email) = lower(p.email)) AS duplicate_count,
         COALESCE((SELECT json_agg(json_build_object(
           'id', d.id, 'role', d.role,
           'has_login', EXISTS (SELECT 1 FROM neon_auth."user" au WHERE au.id::text = d.id)
         ) ORDER BY d.created_at DESC) FROM public.profiles d WHERE p.email IS NOT NULL AND lower(d.email) = lower(p.email)), '[]'::json) AS matching_profiles
       FROM public.profiles p
       WHERE p.role = 'pending' OR (p.role IN ('owner', 'staff') AND NOT EXISTS (SELECT 1 FROM public.restaurant_members rm WHERE rm.user_id = p.id))
       ORDER BY p.created_at DESC`
    ),
    db.query(
      `SELECT a.id, a.name, a.email, a.phone, a.restaurant_name, a.city, a.message, a.status,
         a.created_at, a.restaurant_id, a.invite_id, r.name AS linked_restaurant_name
       FROM public.access_requests a LEFT JOIN public.restaurants r ON r.id = a.restaurant_id
       ORDER BY a.created_at DESC`
    ),
  ]);
  return <DevAccessClient restaurants={restaurants.rows} invites={invites.rows} users={users.rows} requests={requests.rows} />;
}
