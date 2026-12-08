import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";

const bodySchema = z.object({
  restaurantId: z.string().uuid().optional(),
  slug: z.string().min(1).optional(),
});

export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-revalidate-secret");
  const expectedSecret = process.env.REVALIDATE_SECRET;

  let authorized = Boolean(expectedSecret && secret === expectedSecret);
  let sessionUserId: string | null = null;
  
  if (!authorized) {
    const { data: session } = await auth.getSession();
    if (session?.user) {
      sessionUserId = session.user.id;
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { restaurantId, slug } = parsed.data;
  
  // If authorized by session (not secret), require developer role or ownership
  if (sessionUserId) {
    const db = getDb();
    
    // Check if user is developer
    const profileResult = await db.query(
      `SELECT role FROM public.profiles WHERE id = $1`,
      [sessionUserId]
    );
    
    const isDeveloper = profileResult.rows[0]?.role === "developer";
    
    // If not developer, check ownership of the restaurant
    if (!isDeveloper && restaurantId) {
      const memberResult = await db.query(
        `SELECT role FROM public.restaurant_members 
         WHERE user_id = $1 AND restaurant_id = $2`,
        [sessionUserId, restaurantId]
      );
      
      if (memberResult.rows.length === 0) {
        return NextResponse.json(
          { error: "You don't have permission to revalidate this restaurant" },
          { status: 403 }
        );
      }
    }
  }
  
  if (restaurantId) {
    revalidateTag(`menu-${restaurantId}`, { expire: 0 });
  }
  if (slug) {
    revalidateTag(`menu-slug-${slug}`, { expire: 0 });
    revalidatePath(`/r/${slug}`);
  }

  return NextResponse.json({ revalidated: true, now: Date.now() });
}
