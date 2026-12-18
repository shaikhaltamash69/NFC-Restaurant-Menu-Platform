"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { processOrderRefund } from "@/lib/orders/refunds";
import { safeErrorCode } from "@/lib/safe-error";

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function retryFailedOrderRefund(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const restaurantId = String(formData.get("restaurantId") ?? "");
  if (!uuidPattern.test(orderId) || !uuidPattern.test(restaurantId)) return;

  const { data } = await auth.getSession();
  if (!data?.user) return;
  const db = getDb();
  const profile = await db.query(`SELECT role FROM public.profiles WHERE id=$1`, [data.user.id]);
  if (profile.rows[0]?.role !== "developer") {
    const membership = await db.query(
      `SELECT 1 FROM public.restaurant_members rm JOIN public.profiles p ON p.id=rm.user_id
       WHERE rm.user_id=$1 AND rm.restaurant_id=$2 AND rm.member_role='owner' AND p.role='owner' LIMIT 1`,
      [data.user.id, restaurantId],
    );
    if (!membership.rows.length) return;
  }

  const client = await db.connect();
  let refund: { orderId: string; restaurantId: string; paymentId: string; amountPaise: number } | null = null;
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT o.status, o.total_paise, p.provider_payment_id, p.refund_attempt_count,
              p.refund_next_attempt_at, p.refund_manual_required
       FROM public.orders o JOIN public.payments p ON p.order_id=o.id
       WHERE o.id=$1 AND o.restaurant_id=$2 FOR UPDATE OF o,p`, [orderId, restaurantId],
    );
    const row = found.rows[0];
    if (!row || row.status !== "refund_failed" || row.refund_manual_required || Number(row.refund_attempt_count) >= 5 || !row.provider_payment_id ||
        (row.refund_next_attempt_at && new Date(row.refund_next_attempt_at).getTime() > Date.now())) {
      await client.query("ROLLBACK");
      return;
    }
    const updated = await client.query(
      `UPDATE public.orders SET status='refund_pending', updated_at=now()
       WHERE id=$1 AND restaurant_id=$2 AND status='refund_failed' RETURNING id`, [orderId, restaurantId],
    );
    if (updated.rowCount !== 1) {
      await client.query("ROLLBACK");
      return;
    }
    await client.query(
      `UPDATE public.payments SET refund_status='pending', refund_id=NULL, refund_error_code=NULL,
         refund_next_attempt_at=NULL, updated_at=now() WHERE order_id=$1`, [orderId],
    );
    await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
      VALUES($1,'refund_failed','refund_pending','kitchen','Owner or developer requested a bounded refund retry')`, [orderId]);
    await client.query("COMMIT");
    refund = { orderId, restaurantId, paymentId: row.provider_payment_id, amountPaise: Number(row.total_paise) };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* transaction may already be closed */ }
    console.error("[orders] refund_retry_claim_failed", safeErrorCode(error));
  } finally { await client.release(); }

  if (refund) {
    try { await processOrderRefund(db, refund); }
    catch (error) { console.error("[orders] refund_retry_failed", safeErrorCode(error)); }
    revalidatePath("/admin");
    revalidatePath("/dev");
  }
}
