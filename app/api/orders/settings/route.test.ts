import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { orderingOwnerRestaurant } from "@/lib/orders/owner-api";
import { GET, POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/owner-api", () => ({ orderingOwnerRestaurant: vi.fn() }));

const dbMock = vi.mocked(getDb);
const ownerMock = vi.mocked(orderingOwnerRestaurant);
const restaurantId = "10000000-0000-4000-8000-000000000001";

describe("owner ordering settings API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ownerMock.mockResolvedValue(restaurantId);
  });

  it("never returns encrypted or plaintext payment credentials", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ ordering_enabled: false, credentials_configured: true, refund_failures: [] }] });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest(`https://tapmenu.test/api/orders/settings?restaurantId=${restaurantId}`);
    const response = await GET(request);
    const body = await response.json() as Record<string, unknown>;
    expect(response.status).toBe(200);
    expect(body.credentials_configured).toBe(true);
    expect(Object.keys(body).some((key) => /key_secret|webhook_secret|key_id_enc/i.test(key))).toBe(false);
    expect(JSON.stringify(body)).not.toMatch(/rzp_test_|secret-value/);
  });

  it("refuses to enable ordering before test payment credentials are saved", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest("https://tapmenu.test/api/orders/settings", {
      method: "POST", headers: { origin: "https://tapmenu.test", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId, orderingEnabled: true, orderingPaused: false, acceptMinutes: 5, pendingMinutes: 10, prepMinutes: 10, slotMinutes: 10, slotCapacity: 6, openTime: "09:00", closeTime: "22:00", policy: "This is a sufficiently long restaurant cancellation and refund policy.", packagingFeePaise: 0 }),
    });
    const response = await POST(request);
    expect(response.status).toBe(409);
    expect(query).not.toHaveBeenCalledWith(expect.stringContaining("UPDATE public.restaurants"), expect.anything());
  });

  it("saves settings only after credentials exist", async () => {
    const query = vi.fn().mockImplementation(async (sql: string) => sql.includes("SELECT 1 FROM public.restaurant_payment_credentials") ? { rows: [{ ok: 1 }] } : { rows: [], rowCount: 1 });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest("https://tapmenu.test/api/orders/settings", {
      method: "POST", headers: { origin: "https://tapmenu.test", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId, orderingEnabled: true, orderingPaused: false, acceptMinutes: 5, pendingMinutes: 10, prepMinutes: 10, slotMinutes: 10, slotCapacity: 6, openTime: "09:00", closeTime: "22:00", policy: "This is a sufficiently long restaurant cancellation and refund policy.", packagingFeePaise: 0 }),
    });
    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("UPDATE public.restaurants SET ordering_enabled"), expect.any(Array));
  });
});
