import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { decryptSecret } from "@/lib/orders/crypto";
import { consumeOrderRateLimit } from "@/lib/orders/rate-limit";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/crypto", () => ({ decryptSecret: vi.fn() }));
vi.mock("@/lib/orders/rate-limit", () => ({ consumeOrderRateLimit: vi.fn() }));
vi.mock("@/lib/payments/razorpay", () => ({ createRazorpayProvider: vi.fn() }));

const getDbMock = vi.mocked(getDb);
const decryptMock = vi.mocked(decryptSecret);
const limitMock = vi.mocked(consumeOrderRateLimit);
const providerMock = vi.mocked(createRazorpayProvider);
const restaurantId = "10000000-0000-4000-8000-000000000001";

function request(body: unknown, signature?: string, ip = "192.0.2.10") {
  return new NextRequest(`https://tapmenu.test/api/webhooks/razorpay/${restaurantId}`, {
    method: "POST",
    headers: {
      ...(signature === undefined ? {} : { "x-razorpay-signature": signature }),
      "x-razorpay-event-id": "evt_test_001",
      "cf-connecting-ip": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("Razorpay webhook route guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limitMock.mockResolvedValue(true);
    decryptMock.mockImplementation(async (value) => `clear-${value}`);
    providerMock.mockReturnValue({ verifyWebhook: vi.fn().mockResolvedValue(true) } as unknown as ReturnType<typeof createRazorpayProvider>);
  });

  it.each([undefined, "", "g".repeat(64), "a".repeat(63)])("rejects a missing or malformed signature before database access", async (signature) => {
    const response = await POST(request({ event: "payment.captured", payload: {} }, signature), { params: Promise.resolve({ restaurantId }) });
    expect(response.status).toBe(400);
    expect(getDbMock).not.toHaveBeenCalled();
    expect(limitMock).not.toHaveBeenCalled();
  });

  it("applies separate IP and restaurant limits before credential lookup", async () => {
    const db = { query: vi.fn(), connect: vi.fn() };
    getDbMock.mockReturnValue(db as never);
    limitMock.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    const response = await POST(request({ event: "payment.captured", payload: {} }, "a".repeat(64)), { params: Promise.resolve({ restaurantId }) });

    expect(response.status).toBe(429);
    expect(limitMock).toHaveBeenCalledTimes(2);
    expect(limitMock.mock.calls.map((call) => call[1])).toEqual([
      "razorpay-webhook-ip:192.0.2.10",
      `razorpay-webhook-restaurant:${restaurantId}`,
    ]);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("acknowledges an unmatched refund and logs only a sanitized code", async () => {
    const client = {
      query: vi.fn(async (sql: string) => sql === "BEGIN" || sql === "ROLLBACK"
        ? { rows: [], rowCount: null }
        : { rows: [], rowCount: 0 }),
      release: vi.fn(),
    };
    const db = {
      query: vi.fn().mockResolvedValue({ rows: [{ key_id_enc: "key-id", key_secret_enc: "key-secret", webhook_secret_enc: "webhook-secret" }] }),
      connect: vi.fn().mockResolvedValue(client),
    };
    getDbMock.mockReturnValue(db as never);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const response = await POST(request({
        event: "refund.processed",
        payload: { refund: { entity: { id: "rf_test_1", payment_id: "pay_unknown", amount: 1200, status: "processed" } } },
      }, "b".repeat(64)), { params: Promise.resolve({ restaurantId }) });

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ received: true });
      expect(warn).toHaveBeenCalledWith("[orders] refund_payment_not_found", { code: "REFUND_PAYMENT_NOT_FOUND" });
      expect(JSON.stringify(warn.mock.calls)).not.toContain("pay_unknown");
      expect(client.release).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
    }
  });
});
