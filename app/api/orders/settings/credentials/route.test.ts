import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { encryptSecret } from "@/lib/orders/crypto";
import { orderingOwnerRestaurant } from "@/lib/orders/owner-api";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/crypto", () => ({ encryptSecret: vi.fn() }));
vi.mock("@/lib/orders/owner-api", () => ({ orderingOwnerRestaurant: vi.fn() }));

const getDbMock = vi.mocked(getDb);
const encryptMock = vi.mocked(encryptSecret);
const ownerMock = vi.mocked(orderingOwnerRestaurant);
const restaurantId = "10000000-0000-4000-8000-000000000001";

describe("Razorpay credential settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ownerMock.mockResolvedValue(restaurantId);
    encryptMock.mockImplementation(async (value) => `encrypted:${value}`);
  });

  it("stores encrypted values and never returns credentials", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [], rowCount: 1 });
    getDbMock.mockReturnValue({ query } as never);
    const secretValues = {
      restaurantId,
      keyId: "rzp_test_key123",
      keySecret: "test_api_key_secret_123",
      webhookSecret: "test_webhook_secret_456",
    };
    const request = new NextRequest("https://tapmenu.test/api/orders/settings/credentials", {
      method: "POST",
      headers: { origin: "https://tapmenu.test", "content-type": "application/json" },
      body: JSON.stringify(secretValues),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    const responseText = await response.text();
    expect(responseText).toBe('{"saved":true}');
    for (const secret of [secretValues.keyId, secretValues.keySecret, secretValues.webhookSecret]) {
      expect(responseText).not.toContain(secret);
      expect(encryptMock).toHaveBeenCalledWith(secret);
    }
    expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO public.restaurant_payment_credentials"), [
      restaurantId,
      `encrypted:${secretValues.keyId}`,
      `encrypted:${secretValues.keySecret}`,
      `encrypted:${secretValues.webhookSecret}`,
    ]);
  });
});
