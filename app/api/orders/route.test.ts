import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { consumeOrderRateLimit } from "@/lib/orders/rate-limit";
import { decryptSecret } from "@/lib/orders/crypto";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { generatePickupSlots } from "@/lib/orders/slots";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(() => ({ allowed: true })) }));
vi.mock("@/lib/orders/rate-limit", () => ({ consumeOrderRateLimit: vi.fn().mockResolvedValue(true) }));
vi.mock("@/lib/orders/crypto", () => ({ decryptSecret: vi.fn(async (value) => `clear-${value}`) }));
vi.mock("@/lib/payments/razorpay", () => ({ createRazorpayProvider: vi.fn() }));

const dbMock = vi.mocked(getDb);
const localLimitMock = vi.mocked(checkRateLimit);
const distributedLimitMock = vi.mocked(consumeOrderRateLimit);
const decryptMock = vi.mocked(decryptSecret);
const providerMock = vi.mocked(createRazorpayProvider);
const restaurantId = "10000000-0000-4000-8000-000000000001";
const itemId = "20000000-0000-4000-8000-000000000001";
const phone = "+919876543210";

type TestOrder = { id: string; phone: string; pickupAt: string; status: string; pendingExpiresAt: number };

function makeDb() {
  const orders: TestOrder[] = [];
  let nextOrderNumber = 1;
  let lockTail = Promise.resolve();
  const releases: ReturnType<typeof vi.fn>[] = [];
  const poolQuery = vi.fn(async (sql: string, values: unknown[] = []) => {
    if (sql.includes("UPDATE public.orders SET status='expired'")) {
      const row = orders.find((candidate) => candidate.id === values[0] && candidate.status === "pending_payment");
      if (row) row.status = "expired";
      return { rows: row ? [{ id: row.id }] : [], rowCount: row ? 1 : 0 };
    }
    return { rows: [], rowCount: 1 };
  });
  const connect = vi.fn(async () => {
    let unlock: (() => void) | null = null;
    const query = vi.fn(async (sql: string, values: unknown[] = []) => {
      if (sql === "BEGIN") return { rows: [], rowCount: null };
      if (sql === "COMMIT" || sql === "ROLLBACK") {
        unlock?.();
        unlock = null;
        return { rows: [], rowCount: null };
      }
      if (sql.includes("FROM public.restaurants WHERE slug = $1")) {
        const previous = lockTail;
        let release!: () => void;
        lockTail = new Promise<void>((resolve) => { release = resolve; });
        await previous;
        unlock = release;
        return { rows: [{ id: restaurantId, ordering_enabled: true, ordering_paused: false, ordering_open_time: "00:00", ordering_close_time: "23:59", ordering_pending_minutes: 10, ordering_prep_minutes: 0, ordering_slot_minutes: 10, ordering_slot_capacity: 1, ordering_accept_minutes: 5, ordering_packaging_fee_paise: 0 }], rowCount: 1 };
      }
      if (sql.includes("SELECT count(*)::int AS count FROM public.orders")) {
        const count = orders.filter((order) => order.phone === values[1] && order.status === "pending_payment" && order.pendingExpiresAt > Date.now()).length;
        return { rows: [{ count }], rowCount: 1 };
      }
      if (sql.includes("SELECT i.* FROM public.items")) return { rows: [{ id: itemId, category_id: null, name: "Demo dish", base_price: 100, is_available: true, is_visible: true, status: "published" }], rowCount: 1 };
      if (sql.includes("FROM public.item_variants")) return { rows: [], rowCount: 0 };
      if (sql.includes("FROM public.item_addons")) return { rows: [], rowCount: 0 };
      if (sql.includes("FROM public.offers")) return { rows: [], rowCount: 0 };
      if (sql.includes("SELECT pickup_at, count(*)::int AS count FROM public.orders")) {
        const counts = new Map<string, number>();
        for (const order of orders) if (order.status === "pending_payment" && order.pendingExpiresAt > Date.now()) counts.set(order.pickupAt, (counts.get(order.pickupAt) ?? 0) + 1);
        return { rows: [...counts].map(([pickup_at, count]) => ({ pickup_at, count })), rowCount: counts.size };
      }
      if (sql.includes("FROM public.restaurant_payment_credentials")) return { rows: [{ key_id_enc: "key", key_secret_enc: "secret", webhook_secret_enc: "hook" }], rowCount: 1 };
      if (sql.includes("INSERT INTO public.restaurant_order_counters")) return { rows: [{ order_number: nextOrderNumber++ }], rowCount: 1 };
      if (sql.includes("INSERT INTO public.orders")) {
        orders.push({ id: String(values[0]), phone: String(values[7]), pickupAt: new Date(String(values[13])).toISOString(), status: "pending_payment", pendingExpiresAt: Date.now() + 10 * 60_000 });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("INSERT INTO public.order_items")) return { rows: [], rowCount: 1 };
      if (sql.includes("INSERT INTO public.payments")) return { rows: [], rowCount: 1 };
      if (sql.includes("UPDATE public.payments p SET provider_order_id")) return { rows: [{ provider_order_id: values[0] }], rowCount: 1 };
      throw new Error(`Unhandled test query: ${sql}`);
    });
    const release = vi.fn(async () => { unlock?.(); unlock = null; });
    releases.push(release);
    return { query, release };
  });
  return { db: { query: poolQuery, connect } as never, orders, poolQuery, connect, releases };
}

function orderRequest(pickupAt: Date) {
  return new NextRequest("https://tapmenu.test/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "192.0.2.10" },
    body: JSON.stringify({ slug: "demo", customerName: "Test Customer", customerPhone: phone, pickupAt: pickupAt.toISOString(), lines: [{ itemId, qty: 1 }] }),
  });
}

describe("order reservation before payment setup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localLimitMock.mockReturnValue({ allowed: true } as never);
    distributedLimitMock.mockResolvedValue(true);
    decryptMock.mockImplementation(async (value) => `clear-${value}`);
  });

  it("expires the slot hold when Razorpay order creation fails", async () => {
    const harness = makeDb();
    dbMock.mockReturnValue(harness.db);
    const createOrder = vi.fn().mockRejectedValue(new Error("provider unavailable"));
    providerMock.mockReturnValue({ createOrder } as never);
    const pickupAt = generatePickupSlots({ openTime: "00:00", closeTime: "23:59", prepMinutes: 0, slotMinutes: 10, capacity: 1 })[0];

    const response = await POST(orderRequest(pickupAt));

    expect(response.status).toBe(503);
    expect(harness.orders[0].status).toBe("expired");
    expect(harness.poolQuery).toHaveBeenCalledWith(expect.stringContaining("UPDATE public.orders SET status='expired'"), [harness.orders[0].id]);
  });

  it("allows only one order for the last slot while Razorpay runs outside the transaction", async () => {
    const harness = makeDb();
    dbMock.mockReturnValue(harness.db);
    let finishProvider!: () => void;
    const createOrder = vi.fn().mockImplementation(() => {
      expect(harness.releases[0]).toHaveBeenCalledOnce();
      return new Promise((resolve) => {
        finishProvider = () => resolve({ id: "order_test_1", amount: 10000, currency: "INR" });
      });
    });
    providerMock.mockReturnValue({ createOrder } as never);
    const pickupAt = generatePickupSlots({ openTime: "00:00", closeTime: "23:59", prepMinutes: 0, slotMinutes: 10, capacity: 1 })[0];

    const firstPromise = POST(orderRequest(pickupAt));
    await vi.waitFor(() => expect(createOrder).toHaveBeenCalledOnce());
    const secondResponse = await POST(orderRequest(pickupAt));
    finishProvider();
    const firstResponse = await firstPromise;

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(409);
    expect(createOrder).toHaveBeenCalledOnce();
    expect(harness.orders).toHaveLength(1);
    expect(harness.connect).toHaveBeenCalledTimes(3);
  });

  it("rejects a third live unpaid order for the same normalized phone", async () => {
    const harness = makeDb();
    harness.orders.push(
      { id: "order1", phone, pickupAt: new Date(Date.now() + 60_000).toISOString(), status: "pending_payment", pendingExpiresAt: Date.now() + 60_000 },
      { id: "order2", phone, pickupAt: new Date(Date.now() + 120_000).toISOString(), status: "pending_payment", pendingExpiresAt: Date.now() + 60_000 },
    );
    dbMock.mockReturnValue(harness.db);
    const createOrder = vi.fn();
    providerMock.mockReturnValue({ createOrder } as never);
    const pickupAt = generatePickupSlots({ openTime: "00:00", closeTime: "23:59", prepMinutes: 0, slotMinutes: 10, capacity: 3 })[0];

    const response = await POST(orderRequest(pickupAt));

    expect(response.status).toBe(409);
    expect(createOrder).not.toHaveBeenCalled();
  });
});
