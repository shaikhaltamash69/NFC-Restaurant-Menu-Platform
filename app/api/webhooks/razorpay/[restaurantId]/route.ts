import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { decryptSecret } from "@/lib/orders/crypto";
import { markOrderPaid } from "@/lib/orders/payments";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { safeErrorCode } from "@/lib/safe-error";
import { processOrderRefund } from "@/lib/orders/refunds";
import { readRawRequestBody } from "@/lib/safe-json";
import { consumeOrderRateLimit } from "@/lib/orders/rate-limit";

export const runtime = "nodejs";
const eventSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string(), amount: z.number(), currency: z.string(), status: z.string() }).passthrough() }).optional(),
    refund: z.object({ entity: z.object({ id: z.string(), payment_id: z.string(), amount: z.number(), status: z.string() }).passthrough() }).optional(),
  }).passthrough(),
}).passthrough();

export async function POST(request: NextRequest, { params }: { params: Promise<{ restaurantId: string }> }) {
  const { restaurantId } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(restaurantId)) return NextResponse.json({ error: "Invalid webhook target." }, { status: 404 });
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!/^[a-f0-9]{64}$/i.test(signature)) return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  const rawBody = await readRawRequestBody(request, 1_000_000);
  if (!rawBody) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  const eventId = request.headers.get("x-razorpay-event-id")?.slice(0, 100) || undefined;
  const ip = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";

  try {
    const db = getDb();
    const [ipAllowed, restaurantAllowed] = await Promise.all([
      consumeOrderRateLimit(db, `razorpay-webhook-ip:${ip}`, 120),
      consumeOrderRateLimit(db, `razorpay-webhook-restaurant:${restaurantId}`, 600),
    ]);
    if (!ipAllowed || !restaurantAllowed) return NextResponse.json({ error: "Webhook rate limit exceeded." }, { status: 429 });
    const credentialsResult = await db.query(
      `SELECT key_id_enc, key_secret_enc, webhook_secret_enc FROM public.restaurant_payment_credentials
       WHERE restaurant_id=$1 AND provider='razorpay'`, [restaurantId],
    );
    const row = credentialsResult.rows[0];
    if (!row) return NextResponse.json({ error: "Webhook not configured." }, { status: 404 });
    const credentials = {
      keyId: await decryptSecret(row.key_id_enc), keySecret: await decryptSecret(row.key_secret_enc),
      webhookSecret: await decryptSecret(row.webhook_secret_enc),
    };
    const provider = createRazorpayProvider(credentials);
    if (!await provider.verifyWebhook(rawBody, signature, credentials.webhookSecret)) return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
    let payload: unknown;
    try { payload = JSON.parse(new TextDecoder().decode(rawBody)); } catch { return NextResponse.json({ error: "Invalid payload." }, { status: 400 }); }
    const parsed = eventSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    const refund = parsed.data.payload.refund?.entity;
    if (["refund.processed", "refund.failed"].includes(parsed.data.event) && refund) {
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const result = await client.query(
          `SELECT p.order_id, p.refund_id, p.refund_status, p.raw_event_ids, p.amount_paise, o.status AS order_status
           FROM public.payments p JOIN public.orders o ON o.id=p.order_id
           WHERE p.provider_payment_id=$1 AND o.restaurant_id=$2 FOR UPDATE OF p,o`, [refund.payment_id, restaurantId],
        );
        const refundRow = result.rows[0];
        if (!refundRow) {
          await client.query("ROLLBACK");
          console.warn("[orders] refund_payment_not_found", { code: "REFUND_PAYMENT_NOT_FOUND" });
          return NextResponse.json({ received: true });
        }
        if (eventId && (refundRow.raw_event_ids as string[]).includes(eventId)) {
          await client.query("COMMIT");
          return NextResponse.json({ received: true, duplicate: true });
        }
        if (Number(refund.amount) !== Number(refundRow.amount_paise)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Refund amount mismatch." }, { status: 400 });
        }
        if (refundRow.refund_id && refundRow.refund_id !== refund.id) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Refund reference mismatch." }, { status: 400 });
        }
        const isProcessedEvent = parsed.data.event === "refund.processed";
        if (refundRow.order_status === "refund_pending" || (isProcessedEvent && refundRow.order_status === "refund_failed")) {
          const nextStatus = isProcessedEvent ? "refunded" : "refund_failed";
          await client.query(
            `UPDATE public.payments SET refund_id=$1, refund_status=$2, status=CASE WHEN $2='processed' THEN 'refunded' ELSE status END,
              refund_error_code=CASE WHEN $2='failed' THEN 'PROVIDER_REFUND_FAILED' ELSE NULL END,
              refund_next_attempt_at=CASE WHEN $2='processed' THEN NULL
                WHEN refund_attempt_count >= 5 THEN NULL
                ELSE now()+make_interval(mins => (power(2, GREATEST(0, refund_attempt_count-1)))::int) END,
              refund_manual_required=($2='failed' AND refund_attempt_count >= 5),
              raw_event_ids=CASE WHEN $3::text IS NULL OR $3=ANY(raw_event_ids) THEN raw_event_ids ELSE array_append(raw_event_ids,$3) END,
              updated_at=now() WHERE order_id=$4`,
            [refund.id, isProcessedEvent ? "processed" : "failed", eventId ?? null, refundRow.order_id],
          );
          if (refundRow.order_status === "refund_failed" && isProcessedEvent) {
            await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
              VALUES($1,'refund_failed','refund_pending','system','Provider confirmed refund processing')`, [refundRow.order_id]);
          }
          await client.query("UPDATE public.orders SET status=$1, updated_at=now() WHERE id=$2 AND status=$3", [nextStatus, refundRow.order_id, refundRow.order_status]);
          await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
            VALUES($1,'refund_pending',$2,'gateway',$3)`, [refundRow.order_id, nextStatus, isProcessedEvent ? "Refund processed" : "Refund failed"]);
        }
        await client.query("COMMIT");
      } catch (error) {
        try { await client.query("ROLLBACK"); } catch { /* already closed */ }
        throw error;
      } finally { await client.release(); }
      return NextResponse.json({ received: true });
    }

    const payment = parsed.data.payload.payment?.entity;
    if (!payment || !["payment.captured", "payment.authorized", "payment.failed"].includes(parsed.data.event)) {
      return NextResponse.json({ received: true });
    }

    const paymentRowResult = await db.query(
      `SELECT p.order_id, p.amount_paise, p.raw_event_ids, r.ordering_accept_minutes
       FROM public.payments p JOIN public.orders o ON o.id=p.order_id
       JOIN public.restaurants r ON r.id=o.restaurant_id
       WHERE p.provider_order_id=$1 AND p.provider='razorpay' AND o.restaurant_id=$2`,
      [payment.order_id, restaurantId],
    );
    const paymentRow = paymentRowResult.rows[0];
    if (!paymentRow) return NextResponse.json({ received: true });
    if (eventId && (paymentRow.raw_event_ids as string[]).includes(eventId)) return NextResponse.json({ received: true, duplicate: true });

    if (parsed.data.event === "payment.failed") {
      await db.query(
        `UPDATE public.payments SET status='failed', updated_at=now(),
          raw_event_ids=CASE WHEN $1::text IS NULL OR $1=ANY(raw_event_ids) THEN raw_event_ids ELSE array_append(raw_event_ids,$1) END
         WHERE provider_order_id=$2 AND status <> 'captured'`, [eventId ?? null, payment.order_id],
      );
      return NextResponse.json({ received: true });
    }

    // An authorization notification is not proof of capture; fetch the current provider state.
    const current = await provider.fetchPaymentStatus(payment.id);
    if (current.order_id !== payment.order_id || current.status !== "captured" || current.currency !== "INR" || Number(current.amount) !== Number(paymentRow.amount_paise)) {
      return NextResponse.json({ received: true });
    }
    const client = await db.connect();
    let paymentOutcome: Awaited<ReturnType<typeof markOrderPaid>> = "ignored";
    try {
      await client.query("BEGIN");
      paymentOutcome = await markOrderPaid(client, {
        providerOrderId: current.order_id, paymentId: current.id, amountPaise: Number(current.amount),
        eventId, acceptMinutes: Number(paymentRow.ordering_accept_minutes),
      });
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* already closed */ }
      throw error;
    } finally { await client.release(); }
    if (paymentOutcome === "refund_required") {
      await processOrderRefund(db, {
        orderId: String(paymentRow.order_id), restaurantId,
        paymentId: current.id, amountPaise: Number(current.amount),
      });
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[orders] webhook_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
