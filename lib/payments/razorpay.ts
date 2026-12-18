import type { CreateProviderOrderInput, PaymentCredentials, PaymentProvider, ProviderOrder, RefundResult } from "./provider";

const API = "https://api.razorpay.com/v1";

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left[index] ^ right[index];
  return difference === 0;
}

function hexToBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g)!, (byte) => Number.parseInt(byte, 16));
}

async function hmacSha256(secret: string, value: Uint8Array): Promise<Uint8Array> {
  const rawKey = new TextEncoder().encode(secret);
  const key = await crypto.subtle.importKey("raw", rawKey.buffer as ArrayBuffer, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new Uint8Array(value).buffer as ArrayBuffer));
}

export function createRazorpayProvider(credentials: PaymentCredentials, fetcher: typeof fetch = fetch): PaymentProvider {
  if (!credentials.keyId.startsWith("rzp_test_")) throw new Error("Ordering is restricted to Razorpay test credentials");
  const authorization = `Basic ${btoa(`${credentials.keyId}:${credentials.keySecret}`)}`;
  async function request<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetcher(`${API}${path}`, {
      ...init,
      headers: { Authorization: authorization, "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error(`Payment provider request failed (${response.status})`);
    return response.json() as Promise<T>;
  }

  return {
    createOrder(input: CreateProviderOrderInput): Promise<ProviderOrder> {
      if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0 || input.currency !== "INR") throw new RangeError("Invalid payment amount or currency");
      return request("/orders", { method: "POST", body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt }) });
    },
    async verifyCheckoutSignature(orderId, paymentId, signature) {
      const supplied = hexToBytes(signature);
      if (!supplied || !orderId || !paymentId) return false;
      return constantTimeEqual(await hmacSha256(credentials.keySecret, new TextEncoder().encode(`${orderId}|${paymentId}`)), supplied);
    },
    async verifyWebhook(rawBody, signature, webhookSecret) {
      const supplied = hexToBytes(signature);
      if (!supplied) return false;
      return constantTimeEqual(await hmacSha256(webhookSecret, rawBody), supplied);
    },
    refund(paymentId: string, amountPaise: number, receipt: string): Promise<RefundResult> {
      if (!paymentId || !Number.isSafeInteger(amountPaise) || amountPaise <= 0 || receipt.length < 10) throw new RangeError("Invalid refund request");
      return request(`/payments/${encodeURIComponent(paymentId)}/refund`, {
        method: "POST",
        headers: { "X-Refund-Idempotency": receipt },
        body: JSON.stringify({ amount: amountPaise, receipt }),
      });
    },
    fetchRefundStatus(refundId: string): Promise<RefundResult> {
      if (!refundId) throw new RangeError("Invalid refund ID");
      return request(`/refunds/${encodeURIComponent(refundId)}`, { method: "GET" });
    },
    fetchPaymentStatus(paymentId) {
      return request(`/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
    },
  };
}
