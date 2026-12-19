import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { orderingOwnerRestaurant } from "@/lib/orders/owner-api";
import { safeErrorCode } from "@/lib/safe-error";
import { readJsonRequestBody } from "@/lib/safe-json";

export const runtime = "nodejs";

const schema = z.object({
  restaurantId: z.string().uuid(),
  orderingEnabled: z.boolean(), orderingPaused: z.boolean(),
  acceptMinutes: z.number().int().min(1).max(60), pendingMinutes: z.number().int().min(1).max(60), prepMinutes: z.number().int().min(0).max(240),
  slotMinutes: z.number().int().min(5).max(60), slotCapacity: z.number().int().min(1).max(100),
  openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  policy: z.string().trim().min(30).max(4000), packagingFeePaise: z.number().int().min(0).max(100_000),
}).strict();

export async function GET(request: NextRequest) {
  const restaurantId = request.nextUrl.searchParams.get("restaurantId") ?? "";
  let allowedRestaurant: string | null;
  try { allowedRestaurant = await orderingOwnerRestaurant(request, restaurantId); }
  catch (error) {
    console.error("[orders] owner_auth_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Could not verify owner access." }, { status: 503 });
  }
  if (!allowedRestaurant) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  try {
    const result = await getDb().query(
      `SELECT r.ordering_enabled, r.ordering_paused, r.ordering_accept_minutes, r.ordering_pending_minutes, r.ordering_prep_minutes,
        r.ordering_slot_minutes, r.ordering_slot_capacity, r.ordering_open_time, r.ordering_close_time,
        r.ordering_policy, r.ordering_packaging_fee_paise,
        EXISTS(SELECT 1 FROM public.restaurant_payment_credentials c WHERE c.restaurant_id=r.id) AS credentials_configured,
        COALESCE((SELECT json_agg(failure ORDER BY updated_at DESC) FROM (
          SELECT json_build_object(
            'orderId', o.id, 'restaurantId', o.restaurant_id, 'orderNumber', o.order_number, 'customerName', o.customer_name,
            'totalPaise', o.total_paise, 'errorCode', p.refund_error_code,
            'attemptCount', p.refund_attempt_count, 'nextAttemptAt', p.refund_next_attempt_at,
            'manualRequired', p.refund_manual_required,
            'retryAvailable', (p.refund_next_attempt_at IS NULL OR p.refund_next_attempt_at <= now()) AND p.refund_attempt_count < 5 AND NOT p.refund_manual_required,
            'updatedAt', o.updated_at
          ) AS failure, o.updated_at
          FROM public.orders o JOIN public.payments p ON p.order_id=o.id
          WHERE o.restaurant_id=r.id AND o.status='refund_failed'
          ORDER BY o.updated_at DESC LIMIT 50
        ) AS failures), '[]'::json) AS refund_failures
       FROM public.restaurants r WHERE r.id=$1`, [allowedRestaurant],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Restaurant not found." }, { status: 404 });
    return NextResponse.json({
      ...result.rows[0],
      paymentSetupHelp: "Use Razorpay Test Mode values: the Key ID and API Key Secret from API Keys, plus a separate Webhook Secret configured on the webhook. Do not use the API Key Secret as the Webhook Secret. Enable automatic payment capture in the Razorpay account.",
      webhookEvents: ["payment.authorized", "payment.captured", "payment.failed", "refund.processed", "refund.failed"],
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] settings_read_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Ordering settings could not be loaded." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const input = await readJsonRequestBody(request, 8_000);
  if (input === null) return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Check the ordering settings and try again." }, { status: 400 });
  let restaurantId: string | null;
  try { restaurantId = await orderingOwnerRestaurant(request, parsed.data.restaurantId, true); }
  catch (error) {
    console.error("[orders] owner_auth_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Could not verify owner access." }, { status: 503 });
  }
  if (!restaurantId) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  try {
    if (parsed.data.orderingEnabled) {
      const credentials = await getDb().query(
        "SELECT 1 FROM public.restaurant_payment_credentials WHERE restaurant_id=$1 AND provider='razorpay'",
        [restaurantId],
      );
      if (!credentials.rows[0]) return NextResponse.json({ error: "Save Razorpay Test Mode credentials before enabling online ordering." }, { status: 409 });
    }
    await getDb().query(
      `UPDATE public.restaurants SET ordering_enabled=$1, ordering_paused=$2,
        ordering_accept_minutes=$3, ordering_pending_minutes=$4, ordering_prep_minutes=$5, ordering_slot_minutes=$6,
        ordering_slot_capacity=$7, ordering_open_time=$8::time, ordering_close_time=$9::time,
        ordering_policy=$10, ordering_packaging_fee_paise=$11, updated_at=now()
       WHERE id=$12`,
      [parsed.data.orderingEnabled, parsed.data.orderingPaused, parsed.data.acceptMinutes, parsed.data.pendingMinutes,
       parsed.data.prepMinutes, parsed.data.slotMinutes, parsed.data.slotCapacity,
       parsed.data.openTime, parsed.data.closeTime, parsed.data.policy,
       parsed.data.packagingFeePaise, restaurantId],
    );
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] settings_update_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Ordering settings could not be saved." }, { status: 503 });
  }
}
