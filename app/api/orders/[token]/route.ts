import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { safeErrorCode } from "@/lib/safe-error";
import { processOrderRefund } from "@/lib/orders/refunds";
import { consumeOrderRateLimit } from "@/lib/orders/rate-limit";
import { processDueOrders } from "@/lib/orders/sweep-processor";

export const runtime = "nodejs";

type Context = { params: Promise<{ token: string }> };

function invalid() { return NextResponse.json({ error: "Order not found." }, { status: 404, headers: { "Cache-Control": "no-store" } }); }

export async function GET(_request: NextRequest, { params }: Context) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return invalid();
  try {
    const db = getDb();
    const statusSql =
      `SELECT o.id, o.restaurant_id, o.order_number, o.pickup_code, o.status, o.subtotal_paise, o.discount_paise,
              o.packaging_fee_paise, o.total_paise, o.currency, o.pickup_at,
              o.created_at, r.name AS restaurant_name,
              COALESCE(json_agg(json_build_object('name', i.name_snapshot, 'variant', i.variant_snapshot,
                'addons', i.addons_snapshot, 'quantity', i.qty, 'lineTotalPaise', i.line_total_paise))
                FILTER (WHERE i.id IS NOT NULL), '[]') AS items
       FROM public.orders o JOIN public.restaurants r ON r.id = o.restaurant_id
       LEFT JOIN public.order_items i ON i.order_id = o.id
       WHERE o.public_token = $1 GROUP BY o.id, r.name`;
    const result = await db.query(statusSql, [token]);
    let order = result.rows[0];
    if (!order) return invalid();
    try {
      if (await consumeOrderRateLimit(db, `opportunistic-order-sweep:${order.restaurant_id}`, 1)) {
        await processDueOrders(db, String(order.restaurant_id));
        const refreshed = await db.query(statusSql, [token]);
        order = refreshed.rows[0] ?? order;
      }
    } catch (error) {
      console.error("[orders] opportunistic_sweep_failed", safeErrorCode(error));
    }
    return NextResponse.json({
      orderNumber: order.order_number, pickupCode: order.pickup_code, status: order.status,
      subtotalPaise: Number(order.subtotal_paise), discountPaise: Number(order.discount_paise),
      packagingFeePaise: Number(order.packaging_fee_paise), totalPaise: Number(order.total_paise),
      currency: order.currency, pickupAt: order.pickup_at,
      createdAt: order.created_at, restaurantName: order.restaurant_name, items: order.items,
    }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    console.error("[orders] status_read_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Order status is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(_request: NextRequest, { params }: Context) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return invalid();
  const db = getDb();
  const client = await db.connect();
  let transaction = false;
  let refund: { orderId: string; paymentId: string; amountPaise: number; restaurantId: string } | null = null;
  try {
    await client.query("BEGIN");
    transaction = true;
    const found = await client.query(
      `SELECT o.id, o.restaurant_id, o.status, o.total_paise, p.provider_payment_id, p.status AS payment_status,
              c.key_id_enc, c.key_secret_enc
       FROM public.orders o JOIN public.payments p ON p.order_id = o.id
       LEFT JOIN public.restaurant_payment_credentials c ON c.restaurant_id = o.restaurant_id
       WHERE o.public_token = $1 FOR UPDATE OF o, p`, [token],
    );
    const order = found.rows[0];
    if (!order) { await client.query("ROLLBACK"); transaction = false; return invalid(); }
    if (!["pending_payment", "paid"].includes(order.status)) {
      await client.query("ROLLBACK"); transaction = false;
      return NextResponse.json({ error: "This order can no longer be cancelled." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    if (order.payment_status === "captured" && (!order.provider_payment_id || !order.key_id_enc || !order.key_secret_enc)) {
      await client.query("ROLLBACK"); transaction = false;
      return NextResponse.json({ error: "Cancellation is temporarily unavailable. Please contact the restaurant." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    const update = await client.query(
      `UPDATE public.orders SET status = 'cancelled', cancel_reason = 'Customer cancellation', updated_at = now()
       WHERE id = $1 AND status = $2 RETURNING id`, [order.id, order.status],
    );
    if (update.rowCount !== 1) throw new Error("Order cancellation lost a concurrent update");
    await client.query(
      `INSERT INTO public.order_events(order_id, from_status, to_status, actor, note)
       VALUES($1,$2,'cancelled','customer','Customer cancellation')`, [order.id, order.status],
    );
    if (order.payment_status === "captured" && order.provider_payment_id && order.key_id_enc && order.key_secret_enc) {
      await client.query("UPDATE public.payments SET refund_status = 'pending', updated_at = now() WHERE order_id = $1", [order.id]);
      refund = {
        orderId: order.id, paymentId: order.provider_payment_id, amountPaise: Number(order.total_paise), restaurantId: order.restaurant_id,
      };
      await client.query("UPDATE public.orders SET status = 'refund_pending' WHERE id = $1", [order.id]);
      await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
        VALUES($1,'cancelled','refund_pending','system','Customer cancellation refund')`, [order.id]);
    }
    await client.query("COMMIT");
    transaction = false;
  } catch (error) {
    if (transaction) { try { await client.query("ROLLBACK"); } catch { /* already closed */ } }
    console.error("[orders] cancel_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Cancellation could not be completed." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    await client.release();
  }

  if (!refund) return NextResponse.json({ status: "cancelled", refund: "not_required" }, { headers: { "Cache-Control": "no-store" } });
  try {
    const refundStatus = await processOrderRefund(db, refund);
    return NextResponse.json({ status: "cancelled", refund: refundStatus }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] refund_failed", safeErrorCode(error));
    return NextResponse.json({ status: "cancelled", refund: "pending" }, { headers: { "Cache-Control": "no-store" } });
  }
}
