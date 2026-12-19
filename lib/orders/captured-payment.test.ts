import { describe, expect, it } from "vitest";
import { isExpectedCapturedPayment } from "./captured-payment";

const expected = { paymentId: "pay_demo_12345", providerOrderId: "order_demo_12345", amountPaise: 12345 };
const captured = { id: expected.paymentId, order_id: expected.providerOrderId, status: "captured", amount: expected.amountPaise, currency: "INR" };

describe("captured payment binding", () => {
  it("accepts only the submitted payment for the expected order and exact INR amount", () => {
    expect(isExpectedCapturedPayment(captured, expected)).toBe(true);
    expect(isExpectedCapturedPayment({ ...captured, id: "pay_another_order" }, expected)).toBe(false);
    expect(isExpectedCapturedPayment({ ...captured, order_id: "order_another_order" }, expected)).toBe(false);
    expect(isExpectedCapturedPayment({ ...captured, amount: 12344 }, expected)).toBe(false);
    expect(isExpectedCapturedPayment({ ...captured, currency: "USD" }, expected)).toBe(false);
    expect(isExpectedCapturedPayment({ ...captured, status: "authorized" }, expected)).toBe(false);
  });
});
