import type { Db } from "@/lib/db";
import { processOrderRefund } from "@/lib/orders/refunds";
import { safeErrorCode } from "@/lib/safe-error";

type RefundWork = { orderId: string; restaurantId: string; paymentId: string; amountPaise: number };

export async function processDueOrders(db: Db, restaurantId?: string) {
  const client = await db.connect();
  const refunds: RefundWork[] = [];
  let expiredOrders = 0;
  try {
    await client.query("BEGIN");
    const expired = await client.query(
      `UPDATE public.orders SET status='expired', updated_at=now()
       WHERE id IN (SELECT id FROM public.orders WHERE status='pending_payment' AND pending_expires_at <= now()
         AND ($1::uuid IS NULL OR restaurant_id=$1)
         ORDER BY pending_expires_at LIMIT 100 FOR UPDATE SKIP LOCKED)
       RETURNING id`, [restaurantId ?? null],
    );
    expiredOrders = expired.rowCount ?? expired.rows.length;
    for (const row of expired.rows) {
      await client.query(`UPDATE public.payments SET status=CASE WHEN status='created' THEN 'failed' ELSE status END, updated_at=now() WHERE order_id=$1`, [row.id]);
      await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
        VALUES($1,'pending_payment','expired','system','Payment window elapsed')`, [row.id]);
    }

    const due = await client.query(
      `SELECT o.id, o.restaurant_id, o.status, o.total_paise, p.provider_payment_id
       FROM public.orders o JOIN public.payments p ON p.order_id=o.id
       WHERE ($1::uuid IS NULL OR o.restaurant_id=$1) AND (
         (o.status='paid' AND o.accept_deadline <= now())
         OR (o.status IN ('rejected','expired','cancelled') AND p.status='captured' AND p.refund_status IS DISTINCT FROM 'processed')
         OR (o.status='refund_pending' AND p.refund_status='pending' AND p.updated_at < now()-interval '10 minutes')
         OR (o.status='refund_failed' AND p.refund_attempt_count < 5 AND NOT p.refund_manual_required
           AND p.refund_next_attempt_at IS NOT NULL AND p.refund_next_attempt_at <= now())
       )
       ORDER BY o.updated_at LIMIT 25 FOR UPDATE OF o,p SKIP LOCKED`, [restaurantId ?? null],
    );
    for (const row of due.rows) {
      if (!row.provider_payment_id) continue;
      const fromStatus = row.status;
      if (fromStatus !== "refund_pending") {
        await client.query(`UPDATE public.orders SET status='refund_pending', updated_at=now() WHERE id=$1`, [row.id]);
        await client.query(`UPDATE public.payments SET refund_status='pending', refund_next_attempt_at=NULL, updated_at=now() WHERE order_id=$1`, [row.id]);
        await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
          VALUES($1,$2,'refund_pending','system',$3)`, [row.id, fromStatus, fromStatus === "paid" ? "Acceptance window elapsed" : fromStatus === "refund_failed" ? "Scheduled refund retry" : "Refund queued"]);
      }
      refunds.push({ orderId: row.id, restaurantId: row.restaurant_id, paymentId: row.provider_payment_id, amountPaise: Number(row.total_paise) });
    }
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* already closed */ }
    console.error("[orders] sweep_claim_failed", safeErrorCode(error));
    throw error;
  } finally { await client.release(); }

  const results = await Promise.all(refunds.map(async (refund) => {
    try { return await processOrderRefund(db, refund); }
    catch (error) {
      console.error("[orders] sweep_refund_failed", safeErrorCode(error));
      return "failed" as const;
    }
  }));
  return { expiredOrders, refundsProcessed: results.length, refunds: results };
}
