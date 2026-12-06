import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "../../../lib/db";
import { GET } from "./route";

vi.mock("../../../lib/db", () => ({ getDb: vi.fn() }));

const getDbMock = vi.mocked(getDb);

describe("GET /api/health", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns only ok when the database responds", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ "?column?": 1 }] });
    getDbMock.mockReturnValue({ query } as never);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
    expect(query).toHaveBeenCalledWith("SELECT 1");
  });

  it("returns a generic unavailable response if the database fails", async () => {
    const query = vi.fn().mockRejectedValue(new Error("database details must not leak"));
    getDbMock.mockReturnValue({ query } as never);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: false });
  });

  it("returns unavailable when the database query exceeds three seconds", async () => {
    vi.useFakeTimers();
    try {
      const query = vi.fn(() => new Promise(() => {}));
      getDbMock.mockReturnValue({ query } as never);
      const responsePromise = GET();
      await vi.advanceTimersByTimeAsync(3_000);
      const response = await responsePromise;

      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ ok: false });
    } finally {
      vi.useRealTimers();
    }
  });
});
