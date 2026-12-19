export type CapturedPayment = {
  id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
};

export function isExpectedCapturedPayment(
  payment: CapturedPayment,
  expected: { paymentId: string; providerOrderId: string; amountPaise: number },
): boolean {
  return payment.id === expected.paymentId &&
    payment.order_id === expected.providerOrderId &&
    payment.status === "captured" &&
    payment.currency === "INR" &&
    Number(payment.amount) === expected.amountPaise;
}
