import { describe, expect, it, vi } from "vitest";
import { createRazorpayProvider } from "./razorpay";

const credentials = { keyId: "rzp_test_example", keySecret: "test-key-secret", webhookSecret: "test-webhook-secret" };

async function signature(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("Razorpay test adapter", () => {
  it("refuses non-test key IDs", () => {
    expect(() => createRazorpayProvider({ ...credentials, keyId: "rzp_live_example" })).toThrow("test credentials");
  });

  it("verifies checkout signatures and raw-body webhook signatures", async () => {
    const provider = createRazorpayProvider(credentials);
    const checkout = await signature(credentials.keySecret, "order_123|pay_123");
    expect(await provider.verifyCheckoutSignature("order_123", "pay_123", checkout)).toBe(true);
    expect(await provider.verifyCheckoutSignature("order_other", "pay_123", checkout)).toBe(false);
    const rawBody = new TextEncoder().encode('{"event":"payment.captured"}');
    const webhook = await signature(credentials.webhookSecret, new TextDecoder().decode(rawBody));
    expect(await provider.verifyWebhook(rawBody, webhook, credentials.webhookSecret)).toBe(true);
    expect(await provider.verifyWebhook(rawBody, webhook, "wrong-secret")).toBe(false);
  });

  it("rejects zero-value payments and sends the server-built amount to Orders API", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => new Response(JSON.stringify({
      id: String(input).endsWith("/orders") && init?.method === "POST" ? "order_test" : "unexpected_order",
      amount: 1234,
      currency: "INR",
    }), { status: 200 }));
    const provider = createRazorpayProvider(credentials, fetcher as typeof fetch);
    expect(() => provider.createOrder({ amountPaise: 0, currency: "INR", receipt: "receipt-123456" })).toThrow();
    await provider.createOrder({ amountPaise: 1234, currency: "INR", receipt: "receipt-123456" });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(JSON.parse(String(init?.body))).toEqual({ amount: 1234, currency: "INR", receipt: "receipt-123456" });
  });
});
