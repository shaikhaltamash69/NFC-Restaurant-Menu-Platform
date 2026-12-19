import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";

export type KitchenAccess = { restaurantId: string; role: "owner" | "staff" };

export async function getKitchenAccess(restaurantId?: string, impersonatedRestaurantId?: string): Promise<KitchenAccess | null> {
  if (restaurantId && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(restaurantId)) return null;
  const { data } = await auth.getSession();
  if (!data?.user) return null;
  const profile = await getDb().query("SELECT role FROM public.profiles WHERE id=$1", [data.user.id]);
  if (profile.rows[0]?.role === "developer") {
    if (!restaurantId || impersonatedRestaurantId !== restaurantId) return null;
    const restaurant = await getDb().query("SELECT id FROM public.restaurants WHERE id=$1", [restaurantId]);
    return restaurant.rows[0]?.id === restaurantId ? { restaurantId, role: "owner" } : null;
  }
  const result = await getDb().query(
    `SELECT rm.restaurant_id, rm.member_role
     FROM public.restaurant_members rm
     JOIN public.profiles p ON p.id=rm.user_id
     WHERE rm.user_id=$1 AND ($2::uuid IS NULL OR rm.restaurant_id=$2)
       AND p.role IN ('owner','staff') AND rm.member_role IN ('owner','staff')
     ORDER BY CASE rm.member_role WHEN 'owner' THEN 0 ELSE 1 END
     LIMIT 1`,
    [data.user.id, restaurantId ?? null],
  );
  const row = result.rows[0];
  if (!row || (row.member_role !== "owner" && row.member_role !== "staff")) return null;
  return { restaurantId: String(row.restaurant_id), role: row.member_role };
}
