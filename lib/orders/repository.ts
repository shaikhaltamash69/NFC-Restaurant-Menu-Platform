import type { Db } from "@/lib/db";
import { assertOrderTransition, type OrderActor, type OrderStatus } from "./state-machine";

export interface TransitionOrderInput {
  orderId: string;
  expectedStatus: OrderStatus;
  nextStatus: OrderStatus;
  actor: OrderActor;
  note?: string;
}

/** Conditional update and audit event commit together; competing actions lose cleanly. */
export async function transitionOrder(db: Db, input: TransitionOrderInput): Promise<boolean> {
  assertOrderTransition(input.expectedStatus, input.nextStatus, input.actor);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE public.orders
       SET status = $1,
           updated_at = now(),
           accepted_at = CASE WHEN $1 = 'accepted' THEN now() ELSE accepted_at END,
           accept_deadline = CASE WHEN $1 = 'accepted' THEN NULL ELSE accept_deadline END,
           ready_at = CASE WHEN $1 = 'ready' THEN COALESCE(ready_at, pickup_at) ELSE ready_at END,
           picked_up_at = CASE WHEN $1 = 'picked_up' THEN now() ELSE picked_up_at END,
           rejected_reason = CASE WHEN $1 = 'rejected' THEN $4 ELSE rejected_reason END,
           cancel_reason = CASE WHEN $1 = 'cancelled' THEN $4 ELSE cancel_reason END
       WHERE id = $2 AND status = $3
       RETURNING id`,
      [input.nextStatus, input.orderId, input.expectedStatus, input.note ?? null],
    );
    if (updated.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query(
      `INSERT INTO public.order_events (order_id, from_status, to_status, actor, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.orderId, input.expectedStatus, input.nextStatus, input.actor, input.note ?? null],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* connection may already be closed */ }
    throw error;
  } finally {
    await client.release();
  }
}

/** Atomically reserve the next public number for a restaurant's IST business day. */
export async function reserveDailyOrderNumber(db: Db, restaurantId: string, orderDay: string): Promise<number> {
  const result = await db.query<{ order_number: number }>(
    `INSERT INTO public.restaurant_order_counters (restaurant_id, order_day, next_number)
     VALUES ($1, $2::date, 2)
     ON CONFLICT (restaurant_id, order_day)
     DO UPDATE SET next_number = public.restaurant_order_counters.next_number + 1
     RETURNING next_number - 1 AS order_number`,
    [restaurantId, orderDay],
  );
  const number = Number(result.rows[0]?.order_number);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("Could not reserve daily order number");
  return number;
}
