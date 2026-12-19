import { describe, expect, it } from "vitest";
import { checkoutErrorKind, getSlotPickerState, orderStatuses, orderStatusPath, shouldRenderOrderingUi } from "./checkout-flow";
import { ORDER_COPY, orderStatusLabel } from "./order-copy";

describe("ordering checkout states", () => {
  it("covers disabled, paused, closed, empty, taken and available pickup slots", () => {
    expect(getSlotPickerState({ enabled: false, paused: false, slots: [], selectedSlot: "" })).toBe("disabled");
    expect(getSlotPickerState({ enabled: true, paused: true, slots: ["a"], selectedSlot: "a" })).toBe("paused");
    expect(getSlotPickerState({ enabled: true, paused: false, slots: [], selectedSlot: "" })).toBe("closed");
    expect(getSlotPickerState({ enabled: true, paused: false, slots: ["a"], selectedSlot: "" })).toBe("no_slots");
    expect(getSlotPickerState({ enabled: true, paused: false, slots: ["a"], selectedSlot: "b" })).toBe("slot_taken");
    expect(getSlotPickerState({ enabled: true, paused: false, slots: ["a"], selectedSlot: "a" })).toBe("ready");
  });

  it("classifies modal close, payment failure, rate limits, unpaid caps and taken slots", () => {
    expect(checkoutErrorKind(0, "Checkout closed by customer")).toBe("checkout_closed");
    expect(checkoutErrorKind(402, "Payment was not completed")).toBe("payment_failed");
    expect(checkoutErrorKind(429, "Too many attempts")).toBe("rate_limit");
    expect(checkoutErrorKind(409, "You already have two unpaid orders")).toBe("max_unpaid");
    expect(checkoutErrorKind(409, "That pickup slot is no longer available")).toBe("slot_unavailable");
  });

  it("keeps all ordering UI absent for disabled restaurants and previews", () => {
    expect(shouldRenderOrderingUi({ disabled: true, enabled: true })).toBe(false);
    expect(shouldRenderOrderingUi({ disabled: false, enabled: false })).toBe(false);
    expect(shouldRenderOrderingUi({ disabled: false, enabled: true })).toBe(true);
  });

  it("provides translated copy and a server-status label for every order state", () => {
    expect(Object.keys(ORDER_COPY.en).sort()).toEqual(Object.keys(ORDER_COPY.hi).sort());
    expect(Object.keys(ORDER_COPY.en).sort()).toEqual(Object.keys(ORDER_COPY.mr).sort());
    expect(orderStatuses).toHaveLength(12);
    for (const status of orderStatuses) {
      expect(orderStatusLabel(status, "en")).not.toBe(status);
      expect(orderStatusLabel(status, "hi")).not.toBe(status);
      expect(orderStatusLabel(status, "mr")).not.toBe(status);
    }
  });

  it("builds the private status path from encoded route components", () => {
    expect(orderStatusPath("cafe name", "token/with space")).toBe("/r/cafe%20name/order/token%2Fwith%20space");
  });
});
