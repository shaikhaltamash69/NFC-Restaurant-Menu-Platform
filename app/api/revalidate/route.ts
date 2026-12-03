import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";

const bodySchema = z.object({
  restaurantId: z.string().uuid().optional(),
  slug: z.string().min(1).optional(),
});

export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-revalidate-secret");
  const expectedSecret = process.env.REVALIDATE_SECRET;

  let authorized = Boolean(expectedSecret && secret === expectedSecret);
  if (!authorized) {
    const { data: session } = await auth.getSession();
    authorized = Boolean(session?.user);
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { restaurantId, slug } = parsed.data;
  if (restaurantId) {
    updateTag(`menu-${restaurantId}`);
  }
  if (slug) {
    updateTag(`menu-slug-${slug}`);
    revalidatePath(`/r/${slug}`);
  }

  return NextResponse.json({ revalidated: true, now: Date.now() });
}
