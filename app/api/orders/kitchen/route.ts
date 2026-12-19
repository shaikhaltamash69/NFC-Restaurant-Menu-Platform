import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getKitchenAccess } from "@/lib/orders/kitchen-auth";
import { kitchenTransition, kitchenVisibleStatuses } from "@/lib/orders/kitchen";
import { transitionOrder } from "@/lib/orders/repository";
import { processDueOrders } from "@/lib/orders/sweep-processor";
import { readJsonRequestBody } from "@/lib/safe-json";
import { safeErrorCode } from "@/lib/safe-error";

export const runtime = "nodejs";
const actionSchema = z.object({ restaurantId: z.string().uuid(), orderId: z.string().uuid(), action: z.enum(["accept", "reject", "preparing", "ready", "picked_up"]), reason: z.string().trim().max(300).optional() }).strict();
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: NextRequest) {
  try {
    const restaurantId = request.nextUrl.searchParams.get("restaurantId") ?? undefined;
    const access = await getKitchenAccess(restaurantId, request.cookies.get("admin_impersonate_restaurant")?.value);
    if (!access) return NextResponse.json({ error: "Kitchen access required." }, { status: 403, headers });
    const result = await getDb().query(
      `SELECT o.id, o.order_number, o.pickup_code, o.status, o.customer_name, o.customer_phone,
              o.notes, o.total_paise, o.pickup_at, o.created_at, o.accept_deadline,
              COALESCE(json_agg(json_build_object('name', i.name_snapshot, 'variant', i.variant_snapshot,
                'addons', i.addons_snapshot, 'quantity', i.qty)) FILTER (WHERE i.id IS NOT NULL), '[]'::json) AS items
       FROM public.orders o LEFT JOIN public.order_items i ON i.order_id=o.id
       WHERE o.restaurant_id=$1 AND o.status=ANY($2::text[])
       GROUP BY o.id ORDER BY o.created_at ASC LIMIT 100`,
      [access.restaurantId, kitchenVisibleStatuses],
    );
    return NextResponse.json({ orders: result.rows }, { headers });
  } catch (error) {
    console.error("[orders] kitchen_read_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Kitchen orders could not be loaded." }, { status: 503, headers });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers });
  const body = await readJsonRequestBody(request, 1_000);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid kitchen action." }, { status: 400, headers });
  try {
    const access = await getKitchenAccess(parsed.data.restaurantId, request.cookies.get("admin_impersonate_restaurant")?.value);
    if (!access) return NextResponse.json({ error: "Kitchen access required." }, { status: 403, headers });
    const transition = kitchenTransition(parsed.data.action);
    if (!transition) return NextResponse.json({ error: "This kitchen action is not allowed." }, { status: 400, headers });
    const db = getDb();
    const order = await db.query(
      "SELECT id, status FROM public.orders WHERE id=$1 AND restaurant_id=$2",
      [parsed.data.orderId, access.restaurantId],
    );
    if (!order.rows[0]) return NextResponse.json({ error: "Order not found." }, { status: 404, headers });
    if (order.rows[0].status !== transition.from) return NextResponse.json({ error: "This order has already changed." }, { status: 409, headers });
    const changed = await transitionOrder(db, {
      orderId: parsed.data.orderId,
      expectedStatus: transition.from,
      nextStatus: transition.to,
      actor: "kitchen",
      ...(parsed.data.action === "reject" && parsed.data.reason ? { note: parsed.data.reason } : {}),
    });
    if (!changed) return NextResponse.json({ error: "This order has already changed." }, { status: 409, headers });
    let refundSweepQueued = true;
    if (parsed.data.action === "reject") {
      try { await processDueOrders(db, access.restaurantId); }
      catch (error) { refundSweepQueued = false; console.error("[orders] kitchen_rejection_refund_deferred", safeErrorCode(error)); }
    }
    return NextResponse.json({ saved: true, status: transition.to, refundSweepQueued }, { headers });
  } catch (error) {
    console.error("[orders] kitchen_update_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Kitchen update could not be saved." }, { status: 503, headers });
  }
}
