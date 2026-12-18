import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/orders/refunds", () => ({ processOrderRefund: vi.fn() }));

const getDbMock = vi.mocked(getDb);
const originalSecret = process.env.ORDER_SWEEP_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.ORDER_SWEEP_SECRET;
  else process.env.ORDER_SWEEP_SECRET = originalSecret;
  vi.clearAllMocks();
});

describe("order sweep authorization", () => {
  it("requires the configured bearer secret before database access", async () => {
    process.env.ORDER_SWEEP_SECRET = "a".repeat(32);
    const request = new NextRequest("https://tapmenu.test/api/orders/sweep", { method: "POST" });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(getDbMock).not.toHaveBeenCalled();
  });
});
