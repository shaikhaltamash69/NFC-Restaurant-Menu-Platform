import type { Db } from "@/lib/db";
import { decryptSecret } from "./crypto";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { safeErrorCode } from "@/lib/safe-error";

export async function processOrderRefund(db: Db, input: { orderId: string; restaurantId: string; paymentId: string; amountPaise: number }): Promise<"pending" | "processed" | "failed"> {
  let refundId: string | null = null;
  let retryAttempt = 1;
  let status: "pending" | "processed" | "failed" = "pending";
  let errorCode: string | null = null;
  try {
    const result = await db.query(
      `SELECT c.key_id_enc, c.key_secret_enc, c.webhook_secret_enc, p.refund_id, p.refund_attempt_count,
              p.amount_paise, p.provider_payment_id, o.total_paise
       FROM public.restaurant_payment_credentials c JOIN public.payments p ON p.order_id=$2
       JOIN public.orders o ON o.id=p.order_id
       WHERE c.restaurant_id=$1 AND c.provider='razorpay'`, [input.restaurantId, input.orderId],
    );
    const row = result.rows[0];
    if (!row) throw new Error("Payment credentials unavailable");
    if (row.provider_payment_id !== input.paymentId || Number(row.amount_paise) !== input.amountPaise || Number(row.total_paise) !== input.amountPaise) {
      throw new Error("Refund amount or payment mismatch");
    }
    if (row.refund_id) {
      retryAttempt = 0;
    } else {
      retryAttempt = Number(row.refund_attempt_count ?? 0) + 1;
      if (retryAttempt > 5) throw Object.assign(new Error("Refund retry limit reached"), { code: "REFUND_RETRY_LIMIT" });
    }
    const credentials = {
      keyId: await decryptSecret(row.key_id_enc), keySecret: await decryptSecret(row.key_secret_enc),
      webhookSecret: await decryptSecret(row.webhook_secret_enc),
    };
    const provider = createRazorpayProvider(credentials);
    let resultRefund;
    if (row.refund_id) {
      try { resultRefund = await provider.fetchRefundStatus(row.refund_id); }
      catch {
        status = "pending";
        refundId = row.refund_id;
        throw Object.assign(new Error("Refund status unavailable"), { code: "REFUND_STATUS_UNAVAILABLE" });
      }
    } else {
      resultRefund = await provider.refund(input.paymentId, input.amountPaise, `o-${input.orderId.replaceAll("-", "")}-r${retryAttempt}`);
    }
    refundId = resultRefund.id;
    status = resultRefund.status === "processed" ? "processed" : resultRefund.status === "failed" ? "failed" : "pending";
    if (status === "failed") errorCode = "PROVIDER_REFUND_FAILED";
  } catch (error) {
    if (safeErrorCode(error) !== "REFUND_STATUS_UNAVAILABLE") status = "failed";
    errorCode = safeErrorCode(error);
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(`SELECT status FROM public.orders WHERE id=$1 FOR UPDATE`, [input.orderId]);
    const currentStatus = current.rows[0]?.status;
    if (currentStatus === "refund_pending" || (currentStatus === "refund_failed" && status === "processed")) {
      await client.query(
        `UPDATE public.payments SET refund_id=COALESCE($1,refund_id), refund_status=$2,
           status=CASE WHEN $2='processed' THEN 'refunded' ELSE status END,
           refund_error_code=$3,
           refund_attempt_count=LEAST(5, refund_attempt_count + $4),
           refund_manual_required=($2='failed' AND refund_attempt_count + $4 >= 5),
           refund_next_attempt_at=CASE
             WHEN $2='processed' THEN NULL
             WHEN $2='pending' THEN now()+interval '10 minutes'
             WHEN refund_attempt_count + $4 >= 5 THEN NULL
             ELSE now()+make_interval(mins => (power(2, refund_attempt_count + $4 - 1))::int)
           END,
           updated_at=now() WHERE order_id=$5`,
        [refundId, status, errorCode, retryAttempt, input.orderId],
      );
      if (currentStatus === "refund_failed" && status === "processed") {
        await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
          VALUES($1,'refund_failed','refund_pending','system','Provider status confirms refund completed')`, [input.orderId]);
      }
      if (status !== "pending") {
        const nextStatus = status === "processed" ? "refunded" : "refund_failed";
        await client.query(`UPDATE public.orders SET status=$1, updated_at=now() WHERE id=$2 AND status=$3`, [nextStatus, input.orderId, currentStatus]);
        await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
          VALUES($1,'refund_pending',$2,'gateway',$3)`, [input.orderId, nextStatus, status === "processed" ? "Refund processed" : "Refund needs retry"]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* already closed */ }
    throw error;
  } finally { await client.release(); }
  return status;
}
