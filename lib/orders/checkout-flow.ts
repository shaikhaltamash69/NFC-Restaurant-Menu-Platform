import type { OrderStatus } from "@/lib/orders/state-machine";

export type SlotPickerState = "disabled" | "paused" | "closed" | "no_slots" | "slot_taken" | "ready";
export function getSlotPickerState(input: { enabled: boolean; paused: boolean; slots: string[]; selectedSlot: string }) : SlotPickerState {
  if (!input.enabled) return "disabled";
  if (input.paused) return "paused";
  if (input.slots.length === 0) return "closed";
  if (!input.selectedSlot) return "no_slots";
  if (!input.slots.includes(input.selectedSlot)) return "slot_taken";
  return "ready";
}

export type CheckoutErrorKind = "rate_limit" | "max_unpaid" | "slot_unavailable" | "ordering_paused" | "payment_failed" | "checkout_closed" | "generic";
export function checkoutErrorKind(status: number, message = ""): CheckoutErrorKind {
  const value = message.toLowerCase();
  if (status === 429) return "rate_limit";
  if (value.includes("two unpaid orders") || value.includes("two unpaid")) return "max_unpaid";
  if (value.includes("slot") && (value.includes("available") || value.includes("no longer"))) return "slot_unavailable";
  if (value.includes("ordering is paused") || value.includes("ordering paused")) return "ordering_paused";
  if (value.includes("payment") && (value.includes("failed") || value.includes("not completed"))) return "payment_failed";
  if (value.includes("checkout closed")) return "checkout_closed";
  return "generic";
}

export function shouldRenderOrderingUi(input: { disabled: boolean; enabled: boolean }): boolean {
  return !input.disabled && input.enabled;
}

export function orderStatusPath(slug: string, token: string): string {
  return `/r/${encodeURIComponent(slug)}/order/${encodeURIComponent(token)}`;
}

export const orderStatuses: readonly OrderStatus[] = [
  "pending_payment", "paid", "accepted", "preparing", "ready", "picked_up",
  "rejected", "expired", "cancelled", "refund_pending", "refunded", "refund_failed",
];
