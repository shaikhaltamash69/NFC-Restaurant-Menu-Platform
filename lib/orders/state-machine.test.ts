import { describe, expect, it } from "vitest";
import { canTransition, isTerminalOrderStatus } from "./state-machine";

describe("order state machine", () => {
  it.each([
    ["pending_payment", "paid", "gateway"], ["paid", "accepted", "kitchen"],
    ["paid", "rejected", "kitchen"], ["accepted", "preparing", "kitchen"],
    ["preparing", "ready", "kitchen"], ["ready", "picked_up", "kitchen"],
    ["rejected", "refund_pending", "system"], ["refund_pending", "refunded", "gateway"],
    ["refund_pending", "refund_failed", "system"],
  ] as const)("allows %s -> %s by %s", (from, to, actor) => expect(canTransition(from, to, actor)).toBe(true));

  it.each([
    ["pending_payment", "ready", "kitchen"], ["paid", "preparing", "kitchen"],
    ["accepted", "cancelled", "customer"], ["picked_up", "refund_pending", "system"],
    ["paid", "refunded", "gateway"],
  ] as const)("rejects %s -> %s by %s", (from, to, actor) => expect(canTransition(from, to, actor)).toBe(false));

  it("marks only picked up and refunded as terminal", () => {
    expect(isTerminalOrderStatus("picked_up")).toBe(true);
    expect(isTerminalOrderStatus("refunded")).toBe(true);
    expect(isTerminalOrderStatus("refund_failed")).toBe(false);
  });
});
