import { Suspense } from "react";
import { AdminHomeClient } from "@/components/admin/admin-home-client";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminContext } from "@/lib/auth-context";
import { getDb } from "@/lib/db";
import type { DailySpecial, MenuItem, MenuView } from "@/types/database";
import { RefundFailurePanel, type RefundFailure } from "@/components/orders/refund-failure-panel";

function buildAnalyticsSummary(views: MenuView[], referenceMs: number) {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date(referenceMs));

  let tapsToday = 0;
  const bySource = { nfc: 0, qr: 0, direct: 0 };
  const dayBuckets = new Map<string, number>();
  const hourBuckets = new Map<string, number>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceMs - i * 86_400_000);
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(d);
    dayBuckets.set(key, 0);
  }

  for (const v of views) {
    const dt = new Date(v.viewed_at);
    const dayKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(dt);
    if (dayKey === todayStr) tapsToday += 1;

    if (v.source === "nfc") bySource.nfc += 1;
    else if (v.source === "qr") bySource.qr += 1;
    else bySource.direct += 1;

    if (dayBuckets.has(dayKey)) {
      dayBuckets.set(dayKey, (dayBuckets.get(dayKey) ?? 0) + 1);
    }

    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: true,
    }).format(dt);
    hourBuckets.set(hourStr, (hourBuckets.get(hourStr) ?? 0) + 1);
  }

  const dailyCounts = Array.from(dayBuckets.entries()).map(([k, count]) => ({
    label: k.slice(5),
    count,
  }));

  const peakHours = Array.from(hourBuckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([hour, count]) => ({ hour, count }));

  return {
    tapsToday,
    tapsThisWeek: views.length,
    bySource,
    dailyCounts,
    peakHours,
  };
}

function getAnalyticsWindow() {
  const nowMs = Date.now();
  const sevenDaysAgo = new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString();
  return { nowMs, sevenDaysAgo };
}

async function AdminHomeContent() {
  const ctx = await requireAdminContext();
  const db = getDb();

  const { nowMs, sevenDaysAgo } = getAnalyticsWindow();

  // Get items
  const itemsResult = await db.query(
    `SELECT * FROM public.items 
     WHERE restaurant_id = $1 
     ORDER BY name ASC`,
    [ctx.restaurant.id]
  );

  // Get latest daily special
  const specialsResult = await db.query(
    `SELECT * FROM public.daily_specials 
     WHERE restaurant_id = $1 
     ORDER BY created_at DESC 
     LIMIT 1`,
    [ctx.restaurant.id]
  );

  // Count active offers
  const offersCountResult = await db.query(
    `SELECT COUNT(*) as count FROM public.offers 
     WHERE restaurant_id = $1 AND is_active = true`,
    [ctx.restaurant.id]
  );

  // Get menu views for analytics
  const viewsResult = await db.query(
    `SELECT * FROM public.menu_views 
     WHERE restaurant_id = $1 AND viewed_at >= $2
     ORDER BY viewed_at DESC`,
    [ctx.restaurant.id, sevenDaysAgo]
  );

  const items = itemsResult.rows as MenuItem[];
  const soldOutCount = items.filter((i) => !i.is_available).length;
  const currentSpecial = (specialsResult.rows[0] as DailySpecial | undefined) ?? null;
  const views = viewsResult.rows as MenuView[];
  const activeOffersCount = parseInt(offersCountResult.rows[0]?.count || '0');
  const analytics = buildAnalyticsSummary(views, nowMs);
  let refundFailures: RefundFailure[] = [];
  try {
    const failedRefunds = await db.query(
      `SELECT o.id AS "orderId", o.restaurant_id AS "restaurantId", o.order_number AS "orderNumber",
        o.customer_name AS "customerName", o.total_paise AS "totalPaise", p.refund_error_code AS "errorCode",
        p.refund_attempt_count AS "attemptCount", p.refund_next_attempt_at AS "nextAttemptAt",
        (p.refund_next_attempt_at IS NULL OR p.refund_next_attempt_at <= now()) AS "retryAvailable",
        p.refund_manual_required AS "manualRequired", o.updated_at AS "updatedAt"
       FROM public.orders o JOIN public.payments p ON p.order_id=o.id
       WHERE o.restaurant_id=$1 AND o.status='refund_failed' ORDER BY o.updated_at DESC LIMIT 50`,
      [ctx.restaurant.id],
    );
    refundFailures = failedRefunds.rows as RefundFailure[];
  } catch {
    // Ordering schema remains optional until migration 009 is applied.
  }

  return (
    <>
      <RefundFailurePanel failures={refundFailures} allowRetry={ctx.effectiveRole === "owner" || ctx.effectiveRole === "developer"} />
      <AdminHomeClient
        restaurant={ctx.restaurant}
        items={items}
        currentSpecial={currentSpecial}
        soldOutCount={soldOutCount}
        activeOffersCount={activeOffersCount ?? 0}
        analytics={analytics}
      />
    </>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AdminHomeContent />
    </Suspense>
  );
}
