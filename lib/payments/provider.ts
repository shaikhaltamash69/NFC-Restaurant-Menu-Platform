export interface PaymentCredentials {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export interface CreateProviderOrderInput {
  amountPaise: number;
  currency: "INR";
  receipt: string;
}

export interface ProviderOrder {
  id: string;
  amount: number;
  currency: string;
  status?: string;
}

export interface RefundResult {
  id: string;
  status: string;
}

/** Implementations keep provider credentials request-scoped and never log them. */
export interface PaymentProvider {
  createOrder(input: CreateProviderOrderInput): Promise<ProviderOrder>;
  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): Promise<boolean>;
  verifyWebhook(rawBody: Uint8Array, signature: string, webhookSecret: string): Promise<boolean>;
  refund(paymentId: string, amountPaise: number, receipt: string): Promise<RefundResult>;
  fetchRefundStatus(refundId: string): Promise<RefundResult>;
  fetchPaymentStatus(paymentId: string): Promise<{ id: string; order_id: string; status: string; amount: number; currency: string }>;
}
