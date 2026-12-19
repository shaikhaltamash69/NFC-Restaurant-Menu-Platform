import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";

export async function orderingOwnerRestaurant(request: NextRequest, restaurantId: string, requireSameOrigin = false): Promise<string | null> {
  const origin = request.headers.get("origin");
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(restaurantId)) return null;
  if (requireSameOrigin && (!origin || new URL(origin).origin !== new URL(request.url).origin)) return null;
  const { data } = await auth.getSession();
  if (!data?.user) return null;
  const profile = await getDb().query("SELECT role FROM public.profiles WHERE id=$1", [data.user.id]);
  if (profile.rows[0]?.role === "developer") {
    if (request.cookies.get("admin_impersonate_restaurant")?.value !== restaurantId) return null;
    const restaurant = await getDb().query("SELECT id FROM public.restaurants WHERE id=$1", [restaurantId]);
    return restaurant.rows[0]?.id === restaurantId ? restaurantId : null;
  }
  const membership = await getDb().query(
    `SELECT rm.restaurant_id FROM public.restaurant_members rm
     JOIN public.profiles p ON p.id=rm.user_id
     WHERE rm.user_id=$1 AND rm.restaurant_id=$2 AND rm.member_role='owner' AND p.role='owner' LIMIT 1`, [data.user.id, restaurantId],
  );
  return membership.rows[0]?.restaurant_id === restaurantId ? restaurantId : null;
}
