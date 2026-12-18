import { Suspense } from "react";
import {
  DevRestaurantsClient,
  type DevRestaurantRow,
} from "@/components/dev/dev-restaurants-client";
import { Skeleton } from "@/components/ui/skeleton";
import { requireDeveloperContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { Restaurant } from "@/types/database";
import { RefundFailurePanel, type RefundFailure } from "@/components/orders/refund-failure-panel";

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
  let refundFailures: RefundFailure[] = [];
  try {
    const failures = await db.query(
      `SELECT o.id AS "orderId", o.restaurant_id AS "restaurantId", r.name AS "restaurantName",
        o.order_number AS "orderNumber", o.customer_name AS "customerName", o.total_paise AS "totalPaise",
        p.refund_error_code AS "errorCode", p.refund_attempt_count AS "attemptCount",
        p.refund_next_attempt_at AS "nextAttemptAt",
        (p.refund_next_attempt_at IS NULL OR p.refund_next_attempt_at <= now()) AS "retryAvailable",
        p.refund_manual_required AS "manualRequired",
        o.updated_at AS "updatedAt"
       FROM public.orders o JOIN public.payments p ON p.order_id=o.id
       JOIN public.restaurants r ON r.id=o.restaurant_id
       WHERE o.status='refund_failed' ORDER BY o.updated_at DESC LIMIT 100`,
    );
    refundFailures = failures.rows as RefundFailure[];
  } catch {
    // Ordering schema remains optional until migration 009 is applied.
  }

  return (
    <>
      <RefundFailurePanel failures={refundFailures} allowRetry />
      <DevRestaurantsClient
        restaurants={restaurants}
        totalTaps7d={totalTaps7d}
        totalActive={totalActive}
      />
    </>
  );
}

export default function DevPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <DevHomeContent />
    </Suspense>
  );
}
