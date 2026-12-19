import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { decryptSecret } from "@/lib/orders/crypto";
import { markOrderPaid } from "@/lib/orders/payments";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { safeErrorCode } from "@/lib/safe-error";
import { processOrderRefund } from "@/lib/orders/refunds";
import { readJsonRequestBody } from "@/lib/safe-json";
import { isExpectedCapturedPayment } from "@/lib/orders/captured-payment";

export const runtime = "nodejs";
const schema = z.object({ orderId: z.string().min(8).max(64), paymentId: z.string().min(8).max(64), signature: z.string().regex(/^[a-f0-9]{64}$/i) }).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const body = await readJsonRequestBody(request, 2_000);
  if (body === null) return NextResponse.json({ error: "Invalid payment confirmation." }, { status: 400 });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment confirmation." }, { status: 400 });

  try {
    const found = await getDb().query(
      `SELECT o.id, o.restaurant_id, o.total_paise, o.status, r.ordering_accept_minutes,
              p.provider_order_id, c.key_id_enc, c.key_secret_enc, c.webhook_secret_enc
       FROM public.orders o JOIN public.restaurants r ON r.id=o.restaurant_id
       JOIN public.payments p ON p.order_id=o.id
       JOIN public.restaurant_payment_credentials c ON c.restaurant_id=o.restaurant_id
       WHERE o.public_token=$1 AND p.provider='razorpay'`, [token],
    );
    const row = found.rows[0];
    if (!row || row.provider_order_id !== parsed.data.orderId) return NextResponse.json({ error: "Payment confirmation failed." }, { status: 400 });
    const credentials = {
      keyId: await decryptSecret(row.key_id_enc), keySecret: await decryptSecret(row.key_secret_enc),
      webhookSecret: await decryptSecret(row.webhook_secret_enc),
    };
    const provider = createRazorpayProvider(credentials);
    if (!await provider.verifyCheckoutSignature(parsed.data.orderId, parsed.data.paymentId, parsed.data.signature)) {
      return NextResponse.json({ error: "Payment confirmation failed." }, { status: 400 });
    }
    const payment = await provider.fetchPaymentStatus(parsed.data.paymentId);
    if (!isExpectedCapturedPayment(payment, {
      paymentId: parsed.data.paymentId,
      providerOrderId: String(row.provider_order_id),
      amountPaise: Number(row.total_paise),
    })) {
      return NextResponse.json({ status: row.status === "paid" ? "paid" : "pending_payment" }, { headers: { "Cache-Control": "no-store" } });
    }

    const client = await getDb().connect();
    let outcome: Awaited<ReturnType<typeof markOrderPaid>> = "ignored";
    try {
      await client.query("BEGIN");
      outcome = await markOrderPaid(client, {
        providerOrderId: row.provider_order_id, paymentId: payment.id,
        amountPaise: Number(payment.amount), acceptMinutes: Number(row.ordering_accept_minutes),
      });
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* already closed */ }
      throw error;
    } finally { await client.release(); }
    if (outcome === "refund_required") {
      await processOrderRefund(getDb(), {
        orderId: String(row.id), restaurantId: String(row.restaurant_id),
        paymentId: payment.id, amountPaise: Number(payment.amount),
      });
    }
    return NextResponse.json({ status: outcome === "paid" || outcome === "already_paid" ? "paid" : outcome === "refund_required" ? "refund_pending" : row.status }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] checkout_verify_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Payment status is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
