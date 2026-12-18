export type OrderStatus =
  | "pending_payment" | "paid" | "accepted" | "preparing" | "ready" | "picked_up"
  | "rejected" | "expired" | "cancelled" | "refund_pending" | "refunded" | "refund_failed";
export type OrderActor = "system" | "customer" | "kitchen" | "gateway";

const transitions: Record<OrderStatus, Partial<Record<OrderStatus, readonly OrderActor[]>>> = {
  pending_payment: { paid: ["gateway"], expired: ["system"], cancelled: ["customer", "system"] },
  paid: { accepted: ["kitchen"], rejected: ["kitchen"], expired: ["system"], cancelled: ["customer", "system"], refund_pending: ["system"] },
  accepted: { preparing: ["kitchen"], ready: ["kitchen"] },
  preparing: { ready: ["kitchen"] },
  ready: { picked_up: ["kitchen"] },
  picked_up: {},
  rejected: { refund_pending: ["system", "gateway"] },
  expired: { refund_pending: ["system", "gateway"] },
  cancelled: { refund_pending: ["system", "gateway"] },
  refund_pending: { refunded: ["system", "gateway"], refund_failed: ["system", "gateway"] },
  refunded: {},
  refund_failed: { refund_pending: ["system", "kitchen"] },
};

export function canTransition(from: OrderStatus, to: OrderStatus, actor: OrderActor): boolean {
  return transitions[from]?.[to]?.includes(actor) ?? false;
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return ["picked_up", "refunded"].includes(status);
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus, actor: OrderActor): void {
  if (!canTransition(from, to, actor)) throw new Error(`Forbidden order transition: ${from} -> ${to}`);
}
