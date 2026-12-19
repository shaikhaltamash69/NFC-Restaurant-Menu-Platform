import { describe, expect, it } from "vitest";
import { kitchenTransition, kitchenVisibleStatuses } from "./kitchen";

describe("kitchen workflow", () => {
  it("only permits the next kitchen action for each order state", () => {
    expect(kitchenTransition("accept")).toEqual({ from: "paid", to: "accepted" });
    expect(kitchenTransition("reject")).toEqual({ from: "paid", to: "rejected" });
    expect(kitchenTransition("preparing")).toEqual({ from: "accepted", to: "preparing" });
    expect(kitchenTransition("ready")).toEqual({ from: "preparing", to: "ready" });
    expect(kitchenTransition("picked_up")).toEqual({ from: "ready", to: "picked_up" });
    for (const action of ["paid", "cancel", "refund", "", "__proto__"]) expect(kitchenTransition(action)).toBeNull();
  });

  it("shows operational orders and refund failures without exposing terminal orders", () => {
    expect(kitchenVisibleStatuses).toEqual(["paid", "accepted", "preparing", "ready", "refund_failed"]);
    expect(kitchenVisibleStatuses).not.toContain("pending_payment");
    expect(kitchenVisibleStatuses).not.toContain("refunded");
  });
});
