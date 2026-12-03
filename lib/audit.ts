"use server";

import { getDb } from "@/lib/db";

type AuditEventInput = {
  actorId: string;
  restaurantId: string;
  action: string;
  entity: string;
  entityId?: string;
  diff?: Record<string, any>;
};

export async function logAuditEvent(event: AuditEventInput) {
  try {
    const db = getDb();
    await db.query(
      `INSERT INTO public.audit_log (actor_id, restaurant_id, action, entity, entity_id, diff)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        event.actorId,
        event.restaurantId,
        event.action,
        event.entity,
        event.entityId || null,
        event.diff ? JSON.stringify(event.diff) : null,
      ]
    );
  } catch (error) {
    console.error("Failed to log audit event:", error);
    // Don't throw - audit logging failures shouldn't break the main operation
  }
}
