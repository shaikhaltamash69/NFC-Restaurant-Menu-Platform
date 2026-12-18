import type { DbClient } from "@/lib/db";

/** Confirm capture and the order transition atomically, without allowing stale webhooks to regress state. */
export async function markOrderPaid(
  client: DbClient,
  input: { providerOrderId: string; paymentId: string; amountPaise: number; eventId?: string; acceptMinutes: number },
): Promise<"paid" | "already_paid" | "refund_required" | "ignored"> {
  const result = await client.query(
    `SELECT p.order_id, p.status AS payment_status, p.amount_paise, p.refund_status, p.provider_payment_id,
            o.status AS order_status, o.total_paise
     FROM public.payments p JOIN public.orders o ON o.id = p.order_id
     WHERE p.provider_order_id = $1 FOR UPDATE OF p, o`, [input.providerOrderId],
  );
  const row = result.rows[0];
  if (!row || Number(row.amount_paise) !== input.amountPaise || Number(row.total_paise) !== input.amountPaise) return "ignored";
  if (["cancelled", "rejected", "expired"].includes(row.order_status)) {
    const payment = await client.query(
      `UPDATE public.payments SET provider_payment_id=COALESCE(provider_payment_id,$1), status='captured',
         refund_status=COALESCE(refund_status,'pending'), updated_at=now(),
         raw_event_ids=CASE WHEN $2::text IS NULL OR $2=ANY(raw_event_ids) THEN raw_event_ids ELSE array_append(raw_event_ids,$2) END
       WHERE provider_order_id=$3 AND (provider_payment_id IS NULL OR provider_payment_id=$1)`,
      [input.paymentId, input.eventId ?? null, input.providerOrderId],
    );
    if (payment.rowCount !== 1) return "ignored";
    await client.query(`UPDATE public.orders SET status='refund_pending', updated_at=now() WHERE id=$1 AND status=$2`, [row.order_id, row.order_status]);
    await client.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
      VALUES($1,$2,'refund_pending','gateway','Payment captured after cancellation; refund queued')`, [row.order_id, row.order_status]);
    return "refund_required";
  }
  if (row.order_status === "refund_pending" && row.refund_status === "pending" && row.provider_payment_id === input.paymentId) return "refund_required";
  if (row.order_status === "paid" || ["accepted", "preparing", "ready", "picked_up"].includes(row.order_status)) {
    const payment = await client.query(
      `UPDATE public.payments SET provider_payment_id=COALESCE(provider_payment_id,$1), status='captured', updated_at=now(),
        raw_event_ids=CASE WHEN $2::text IS NULL OR $2=ANY(raw_event_ids) THEN raw_event_ids ELSE array_append(raw_event_ids,$2) END
       WHERE provider_order_id=$3 AND (provider_payment_id IS NULL OR provider_payment_id=$1)`,
      [input.paymentId, input.eventId ?? null, input.providerOrderId],
    );
    return payment.rowCount === 1 ? "already_paid" : "ignored";
  }
  if (row.order_status !== "pending_payment") return "ignored";

  const payment = await client.query(
    `UPDATE public.payments SET provider_payment_id = $1, status = 'captured', updated_at = now(),
       raw_event_ids = CASE WHEN $2::text IS NULL OR $2 = ANY(raw_event_ids) THEN raw_event_ids ELSE array_append(raw_event_ids, $2) END
     WHERE provider_order_id = $3 AND (provider_payment_id IS NULL OR provider_payment_id = $1)`,
    [input.paymentId, input.eventId ?? null, input.providerOrderId],
  );
  if (payment.rowCount !== 1) return "ignored";
  const order = await client.query(
    `UPDATE public.orders SET status = 'paid', accept_deadline = now() + ($2::int * interval '1 minute'), updated_at = now()
     WHERE id = $1 AND status = 'pending_payment' RETURNING id`, [row.order_id, input.acceptMinutes],
  );
  if (order.rowCount !== 1) return "ignored";
  await client.query(
    `INSERT INTO public.order_events (order_id, from_status, to_status, actor, note)
     VALUES ($1, 'pending_payment', 'paid', 'gateway', 'Payment captured')`, [row.order_id],
  );
  return "paid";
}
