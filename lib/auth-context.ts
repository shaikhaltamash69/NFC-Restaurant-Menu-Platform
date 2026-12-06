import { cookies } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import type { Restaurant } from "@/types/database";

export type AdminContext = {
  auth: {
    userId: string;
    email: string;
    role: string;
  };
  effectiveRole: "owner" | "staff" | "developer";
  restaurant: Restaurant;
  isImpersonating: boolean;
};

export async function requireAdminContext(): Promise<AdminContext> {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    redirect("/login");
  }

  const db = getDb();

  // Get user profile
  const profileResult = await db.query(
    `SELECT id, email, full_name, role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );

  if (profileResult.rows.length === 0 || profileResult.rows[0].role === "pending") redirect("/pending");

  const profile = profileResult.rows[0];
  const cookieStore = await cookies();
  const IMPERSONATE_COOKIE = "admin_impersonate_restaurant";
  const impersonateRestaurantId = cookieStore.get(IMPERSONATE_COOKIE)?.value;

  let restaurant;
  let effectiveRole = profile.role;
  let isImpersonating = false;

  if (profile.role === "developer" && impersonateRestaurantId) {
    // Developer impersonating a restaurant
    const restResult = await db.query(
      `SELECT * FROM public.restaurants WHERE id = $1`,
      [impersonateRestaurantId]
    );

    if (restResult.rows.length === 0) {
      cookieStore.delete(IMPERSONATE_COOKIE);
      throw new Error("Impersonated restaurant not found");
    }

    restaurant = restResult.rows[0];
    effectiveRole = "owner"; // Developer acts as owner when impersonating
    isImpersonating = true;
  } else {
    // Regular user - get their restaurant membership
    const memberResult = await db.query(
      `SELECT r.*, rm.member_role
       FROM public.restaurant_members rm
       JOIN public.restaurants r ON rm.restaurant_id = r.id
       WHERE rm.user_id = $1
       LIMIT 1`,
      [session.user.id]
    );

    if (memberResult.rows.length === 0) {
      if (profile.role !== "developer") redirect("/pending");
      throw new Error("No restaurant membership found");
    }

    restaurant = memberResult.rows[0];
    effectiveRole = memberResult.rows[0].member_role;
  }

  return {
    auth: {
      userId: profile.id,
      email: profile.email,
      role: profile.role,
    },
    effectiveRole: effectiveRole as "owner" | "staff" | "developer",
    restaurant: restaurant,
    isImpersonating,
  };
}

export async function revalidateRestaurantCache(restaurantId: string) {
  updateTag(`menu-${restaurantId}`);
}

export async function requireDeveloperContext() {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    redirect("/login?next=/dev");
  }

  const db = getDb();
  const profileResult = await db.query(
    `SELECT id, email, role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );

  if (profileResult.rows.length === 0 || profileResult.rows[0].role === "pending") redirect("/pending");

  const profile = profileResult.rows[0];

  if (profile.role !== "developer") {
    redirect("/unauthorized?reason=dev-only");
  }

  return {
    userId: profile.id,
    email: profile.email,
    role: profile.role,
  };
}

export const requireDevContext = requireDeveloperContext;

export async function exitImpersonation() {
  const cookieStore = await cookies();
  const IMPERSONATE_COOKIE = "admin_impersonate_restaurant";
  cookieStore.delete(IMPERSONATE_COOKIE);
}
