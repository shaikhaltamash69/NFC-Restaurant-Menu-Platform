import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db";
import { decryptSecret } from "@/lib/orders/crypto";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { processOrderRefund } from "./refunds";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/crypto", () => ({ decryptSecret: vi.fn(async (value) => `clear-${value}`) }));
vi.mock("@/lib/payments/razorpay", () => ({ createRazorpayProvider: vi.fn() }));

const dbMock = vi.mocked(getDb);
const decryptMock = vi.mocked(decryptSecret);
const providerMock = vi.mocked(createRazorpayProvider);
const orderId = "10000000-0000-4000-8000-000000000001";
const restaurantId = "20000000-0000-4000-8000-000000000001";

function refundHarness(attemptCount = 0) {
  const poolQuery = vi.fn().mockResolvedValue({ rows: [{
    key_id_enc: "key", key_secret_enc: "secret", webhook_secret_enc: "hook", refund_id: null,
    refund_attempt_count: attemptCount, amount_paise: 10000, provider_payment_id: "pay_test_1", total_paise: 10000,
  }], rowCount: 1 });
  const clientQuery = vi.fn(async (sql: string) => {
    if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [], rowCount: null };
    if (sql.includes("SELECT status FROM public.orders")) return { rows: [{ status: "refund_pending" }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const release = vi.fn();
  const db = { query: poolQuery, connect: vi.fn().mockResolvedValue({ query: clientQuery, release }) } as never;
  return { db, poolQuery, clientQuery, release };
}

describe("bounded provider refund attempts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decryptMock.mockImplementation(async (value) => `clear-${value}`);
  });

  it("records a failed provider attempt and computes a retry time", async () => {
    const harness = refundHarness(0);
    dbMock.mockReturnValue(harness.db);
    const refund = vi.fn().mockResolvedValue({ id: "rf_test_1", status: "failed" });
    providerMock.mockReturnValue({ refund } as never);

    await expect(processOrderRefund(harness.db, { orderId, restaurantId, paymentId: "pay_test_1", amountPaise: 10000 })).resolves.toBe("failed");

    expect(refund).toHaveBeenCalledWith("pay_test_1", 10000, `o-${orderId.replaceAll("-", "")}-r1`);
    expect(harness.clientQuery).toHaveBeenCalledWith(expect.stringContaining("refund_attempt_count=LEAST(5, refund_attempt_count + $4)"), ["rf_test_1", "failed", "PROVIDER_REFUND_FAILED", 1, orderId]);
    expect(harness.clientQuery).toHaveBeenCalledWith(expect.stringContaining("make_interval(mins => (power(2, refund_attempt_count + $4 - 1))::int)"), expect.any(Array));
  });

  it("does not call Razorpay after the five-attempt cap", async () => {
    const harness = refundHarness(5);
    dbMock.mockReturnValue(harness.db);
    const refund = vi.fn();
    providerMock.mockReturnValue({ refund } as never);

    await expect(processOrderRefund(harness.db, { orderId, restaurantId, paymentId: "pay_test_1", amountPaise: 10000 })).resolves.toBe("failed");

    expect(refund).not.toHaveBeenCalled();
    expect(harness.clientQuery).toHaveBeenCalledWith(expect.stringContaining("refund_manual_required=($2='failed' AND refund_attempt_count + $4 >= 5)"), [null, "failed", "REFUND_RETRY_LIMIT", 6, orderId]);
  });
});
