import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getKitchenAccess } from "@/lib/orders/kitchen-auth";
import { transitionOrder } from "@/lib/orders/repository";
import { GET, POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/kitchen-auth", () => ({ getKitchenAccess: vi.fn() }));
vi.mock("@/lib/orders/repository", () => ({ transitionOrder: vi.fn() }));
vi.mock("@/lib/orders/sweep-processor", () => ({ processDueOrders: vi.fn().mockResolvedValue({}) }));

const dbMock = vi.mocked(getDb);
const accessMock = vi.mocked(getKitchenAccess);
const transitionMock = vi.mocked(transitionOrder);
const restaurantId = "10000000-0000-4000-8000-000000000001";
const orderId = "20000000-0000-4000-8000-000000000002";

describe("restaurant kitchen API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accessMock.mockResolvedValue({ restaurantId, role: "staff" });
  });

  it("requires a restaurant membership and does not query orders for anonymous users", async () => {
    accessMock.mockResolvedValue(null);
    const query = vi.fn(); dbMock.mockReturnValue({ query } as never);
    const response = await GET(new NextRequest(`https://tapmenu.test/api/orders/kitchen?restaurantId=${restaurantId}`));
    expect(response.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  it("reads only the selected restaurant's operational orders and omits the bearer token", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] }); dbMock.mockReturnValue({ query } as never);
    const response = await GET(new NextRequest(`https://tapmenu.test/api/orders/kitchen?restaurantId=${restaurantId}`));
    expect(response.status).toBe(200);
    expect(accessMock).toHaveBeenCalledWith(restaurantId, undefined);
    expect(query.mock.calls[0][0]).toContain("o.restaurant_id=$1");
    expect(query.mock.calls[0][0]).not.toContain("public_token");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects cross-origin actions and applies a valid state transition for the authorized restaurant", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ id: orderId, status: "paid" }] });
    dbMock.mockReturnValue({ query } as never);
    const badOrigin = new NextRequest("https://tapmenu.test/api/orders/kitchen", { method: "POST", headers: { origin: "https://evil.test", "content-type": "application/json" }, body: "{}" });
    expect((await POST(badOrigin)).status).toBe(403);
    const request = new NextRequest("https://tapmenu.test/api/orders/kitchen", {
      method: "POST", headers: { origin: "https://tapmenu.test", "content-type": "application/json" },
      body: JSON.stringify({ restaurantId, orderId, action: "accept" }),
    });
    transitionMock.mockResolvedValue(true);
    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(transitionMock).toHaveBeenCalledWith(expect.anything(), { orderId, expectedStatus: "paid", nextStatus: "accepted", actor: "kitchen" });
  });
});
