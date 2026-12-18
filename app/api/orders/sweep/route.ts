import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { processOrderRefund } from "@/lib/orders/refunds";
import { safeErrorCode } from "@/lib/safe-error";

export const runtime = "nodejs";

function equalSecret(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a[index] ^ b[index];
  return diff === 0;
}

export async function POST(request: NextRequest) {
  const expected = process.env.ORDER_SWEEP_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || expected.length < 32) return NextResponse.json({ error: "Order sweep is not configured." }, { status: 503 });
  if (!equalSecret(supplied, expected)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const db = getDb();
  const client = await db.connect();
  const refunds: Array<{ orderId: string; restaurantId: string; paymentId: string; amountPaise: number }> = [];
  let expiredOrders = 0;
  try {
    await client.query("BEGIN");
    const expired = await client.query(
      `UPDATE public.orders SET status='expired', updated_at=now()
       WHERE id IN (SELECT id FROM public.orders WHERE status='pending_payment' AND created_at < now()-interval '15 minutes'
         ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED)
       RETURNING id`,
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
       WHERE ((o.status='paid' AND o.accept_deadline <= now())
         OR (o.status IN ('rejected','expired','cancelled') AND p.status='captured' AND p.refund_status IS DISTINCT FROM 'processed')
         OR (o.status='refund_pending' AND p.refund_status='pending' AND p.refund_id IS NOT NULL AND p.updated_at < now()-interval '10 minutes'))
       ORDER BY o.updated_at LIMIT 25 FOR UPDATE OF o,p SKIP LOCKED`,
    );
    for (const row of due.rows) {
      if (!row.provider_payment_id) continue;
      const fromStatus = row.status;
      if (fromStatus !== "refund_pending") {
        await client.query(`UPDATE public.orders SET status='refund_pending', updated_at=now() WHERE id=$1`, [row.id]);
        await client.query(`UPDATE public.payments SET refund_status='pending', updated_at=now() WHERE order_id=$1`, [row.id]);
        await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
          VALUES($1,$2,'refund_pending','system',$3)`, [row.id, fromStatus, fromStatus === "paid" ? "Acceptance window elapsed" : "Refund queued"]);
      }
      refunds.push({ orderId: row.id, restaurantId: row.restaurant_id, paymentId: row.provider_payment_id, amountPaise: Number(row.total_paise) });
    }
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* already closed */ }
    console.error("[orders] sweep_claim_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Order maintenance could not complete." }, { status: 503 });
  } finally { await client.release(); }

  const results = await Promise.all(refunds.map(async (refund) => {
    try { return await processOrderRefund(db, refund); }
    catch (error) {
      console.error("[orders] sweep_refund_failed", safeErrorCode(error));
      return "failed" as const;
    }
  }));
  return NextResponse.json({ expiredOrders, refundsProcessed: results.length, refunds: results }, { headers: { "Cache-Control": "no-store" } });
}
