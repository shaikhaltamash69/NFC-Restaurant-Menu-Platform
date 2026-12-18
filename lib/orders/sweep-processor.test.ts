import { describe, expect, it, vi } from "vitest";
import { processOrderRefund } from "@/lib/orders/refunds";
import { processDueOrders } from "./sweep-processor";

vi.mock("@/lib/orders/refunds", () => ({ processOrderRefund: vi.fn() }));

describe("opportunistic and scheduled order sweep", () => {
  it("expires a committed reservation with no provider order after a crash between phases", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [], rowCount: null };
      if (sql.includes("UPDATE public.orders SET status='expired'")) return { rows: [{ id: "order-test" }], rowCount: 1 };
      if (sql.includes("FROM public.orders o JOIN public.payments p")) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 1 };
    });
    const release = vi.fn();
    const db = { connect: vi.fn().mockResolvedValue({ query, release }) } as never;

    const result = await processDueOrders(db, "10000000-0000-4000-8000-000000000001");

    expect(result).toEqual({ expiredOrders: 1, refundsProcessed: 0, refunds: [] });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("pending_expires_at <= now()"), ["10000000-0000-4000-8000-000000000001"]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("UPDATE public.payments SET status=CASE"), ["order-test"]);
    expect(processOrderRefund).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledOnce();
  });
});
