import { Suspense } from "react";
import {
  DevRestaurantsClient,
  type DevRestaurantRow,
} from "@/components/dev/dev-restaurants-client";
import { Skeleton } from "@/components/ui/skeleton";
import { requireDeveloperContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { Restaurant } from "@/types/database";

export const instant = false;

function getSevenDaysAgoIso() {
  return new Date(Date.now() - 7 * 86_400_000).toISOString();
}

async function DevHomeContent() {
  await requireDeveloperContext();
  const db = getDb();
  const sevenDaysAgo = getSevenDaysAgoIso();

  // Get all restaurants
  const restResult = await db.query(
    `SELECT * FROM public.restaurants ORDER BY created_at DESC`
  );

  // Get item counts per restaurant
  const itemsResult = await db.query(
    `SELECT restaurant_id, status, COUNT(*) as count
     FROM public.items
     GROUP BY restaurant_id, status`
  );

  // Get view counts in last 7 days
  const viewsResult = await db.query(
    `SELECT restaurant_id, COUNT(*) as count
     FROM public.menu_views
     WHERE viewed_at >= $1
     GROUP BY restaurant_id`,
    [sevenDaysAgo]
  );

  // Build lookup maps
  const itemCounts = new Map<string, { total: number; drafts: number }>();
  for (const row of itemsResult.rows) {
    const rid = row.restaurant_id;
    const cur = itemCounts.get(rid) ?? { total: 0, drafts: 0 };
    cur.total += parseInt(row.count);
    if (row.status === "draft") {
      cur.drafts += parseInt(row.count);
    }
    itemCounts.set(rid, cur);
  }

  const tapCounts = new Map<string, number>();
  for (const row of viewsResult.rows) {
    tapCounts.set(row.restaurant_id, parseInt(row.count));
  }

  const restaurants: DevRestaurantRow[] = (restResult.rows as Restaurant[]).map(
    (r) => ({
      ...r,
      itemCount: itemCounts.get(r.id)?.total ?? 0,
      draftCount: itemCounts.get(r.id)?.drafts ?? 0,
      tapCount7d: tapCounts.get(r.id) ?? 0,
    })
  );

  // Calculate totals
  const totalTaps7d = viewsResult.rows.reduce(
    (sum, row) => sum + parseInt(row.count),
    0
  );
  const totalActive = restaurants.filter((r) => r.status === "active").length;

  return (
    <DevRestaurantsClient
      restaurants={restaurants}
      totalTaps7d={totalTaps7d}
      totalActive={totalActive}
    />
  );
}

export default function DevPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <DevHomeContent />
    </Suspense>
  );
}
