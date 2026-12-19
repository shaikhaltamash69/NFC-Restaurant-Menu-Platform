import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { auth } from "@/lib/auth/server";
import { orderingOwnerRestaurant } from "./owner-api";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ auth: { getSession: vi.fn() } }));

const dbMock = vi.mocked(getDb);
const sessionMock = vi.mocked(auth.getSession);
const restaurantId = "10000000-0000-4000-8000-000000000001";

describe("ordering owner authorization", () => {
  it("allows an impersonating developer only for the cookie-bound restaurant", async () => {
    sessionMock.mockResolvedValue({ data: { user: { id: "developer-1" } } } as never);
    const query = vi.fn().mockResolvedValueOnce({ rows: [{ role: "developer" }] }).mockResolvedValueOnce({ rows: [{ id: restaurantId }] });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest("https://tapmenu.test/api/orders/settings", { headers: { cookie: `admin_impersonate_restaurant=${restaurantId}` } });
    await expect(orderingOwnerRestaurant(request, restaurantId)).resolves.toBe(restaurantId);
    expect(query).toHaveBeenNthCalledWith(2, "SELECT id FROM public.restaurants WHERE id=$1", [restaurantId]);
  });

  it("does not let developers act outside the matching impersonation cookie", async () => {
    sessionMock.mockResolvedValue({ data: { user: { id: "developer-1" } } } as never);
    const query = vi.fn().mockResolvedValue({ rows: [{ role: "developer" }] });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest("https://tapmenu.test/api/orders/settings", { headers: { cookie: "admin_impersonate_restaurant=another-id" } });
    await expect(orderingOwnerRestaurant(request, restaurantId)).resolves.toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("still requires owner membership for regular owners", async () => {
    sessionMock.mockResolvedValue({ data: { user: { id: "owner-1" } } } as never);
    const query = vi.fn().mockResolvedValueOnce({ rows: [{ role: "owner" }] }).mockResolvedValueOnce({ rows: [{ restaurant_id: restaurantId }] });
    dbMock.mockReturnValue({ query } as never);
    const request = new NextRequest("https://tapmenu.test/api/orders/settings");
    await expect(orderingOwnerRestaurant(request, restaurantId)).resolves.toBe(restaurantId);
  });
});
