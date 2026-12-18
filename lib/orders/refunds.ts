import type { Db } from "@/lib/db";
import { decryptSecret } from "./crypto";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { safeErrorCode } from "@/lib/safe-error";

export async function processOrderRefund(db: Db, input: { orderId: string; restaurantId: string; paymentId: string; amountPaise: number }): Promise<"pending" | "processed" | "failed"> {
  let refundId: string | null = null;
  let status: "pending" | "processed" | "failed" = "pending";
  let errorCode: string | null = null;
  try {
    const result = await db.query(
      `SELECT c.key_id_enc, c.key_secret_enc, c.webhook_secret_enc, p.refund_id,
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
      resultRefund = await provider.refund(input.paymentId, input.amountPaise, `order-${input.orderId.replaceAll("-", "")}`);
    }
    refundId = resultRefund.id;
    status = resultRefund.status === "processed" ? "processed" : resultRefund.status === "failed" ? "failed" : "pending";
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
           refund_error_code=$3, updated_at=now() WHERE order_id=$4`,
        [refundId, status, errorCode, input.orderId],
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
