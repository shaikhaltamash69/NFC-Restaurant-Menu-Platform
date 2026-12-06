import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DigitizationStudio } from "@/components/dev/digitization-studio";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { redirect } from "next/navigation";
import type { MenuItem, MenuUpload, Restaurant } from "@/types/database";

export const instant = false;

async function StudioLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Check developer auth
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/login?next=/dev");
  }

  const db = getDb();
  const profileResult = await db.query(
    `SELECT role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );

  if (profileResult.rows.length === 0 || profileResult.rows[0].role !== "developer") {
    redirect("/unauthorized?reason=dev-only");
  }

  const { id } = await params;

  // Get restaurant
  const restResult = await db.query(
    `SELECT * FROM public.restaurants WHERE id = $1`,
    [id]
  );

  if (restResult.rows.length === 0) {
    notFound();
  }

  const restaurant = restResult.rows[0] as Restaurant;

  // Get items
  const itemsResult = await db.query(
    `SELECT * FROM public.items 
     WHERE restaurant_id = $1
     ORDER BY sort_order ASC`,
    [id]
  );

  const existingItems = itemsResult.rows as MenuItem[];
  const draftCount = existingItems.filter((i) => i.status === "draft").length;

  // Get recent uploads
  const uploadsResult = await db.query(
    `SELECT * FROM public.menu_uploads 
     WHERE restaurant_id = $1 
     ORDER BY created_at DESC 
     LIMIT 10`,
    [id]
  );

  return (
    <DigitizationStudio
      restaurant={restaurant}
      existingItems={existingItems}
      recentUploads={uploadsResult.rows as MenuUpload[]}
      draftCount={draftCount}
    />
  );
}

export default function DevRestaurantDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <StudioLoader params={props.params} />
    </Suspense>
  );
}
