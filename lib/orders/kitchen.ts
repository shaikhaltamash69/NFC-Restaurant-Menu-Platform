import type { OrderStatus } from "./state-machine";

export type KitchenAction = "accept" | "reject" | "preparing" | "ready" | "picked_up";
const actions: Record<KitchenAction, { from: OrderStatus; to: OrderStatus }> = {
  accept: { from: "paid", to: "accepted" },
  reject: { from: "paid", to: "rejected" },
  preparing: { from: "accepted", to: "preparing" },
  ready: { from: "preparing", to: "ready" },
  picked_up: { from: "ready", to: "picked_up" },
};

export function kitchenTransition(action: string): { from: OrderStatus; to: OrderStatus } | null {
  return Object.hasOwn(actions, action) ? actions[action as KitchenAction] : null;
}

export const kitchenVisibleStatuses: readonly OrderStatus[] = [
  "paid", "accepted", "preparing", "ready", "refund_failed",
];
