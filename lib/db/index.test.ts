import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const driver = vi.hoisted(() => {
  const state: {
    pools: Array<{ config: unknown; query: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }>;
    poolClients: Array<{ query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> }>;
    clients: Array<{ config: unknown; query: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }>;
  } = { pools: [], poolClients: [], clients: [] };

  class Pool {
    query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    connect = vi.fn(async () => {
      const client = {
        query: vi.fn(async () => ({ rows: [], rowCount: 0 })),
        release: vi.fn(),
      };
      state.poolClients.push(client);
      return client;
    });
    end = vi.fn(async () => {});

    constructor(public config: unknown) {
      state.pools.push(this);
    }
  }

  class Client {
    query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    connect = vi.fn(async () => {});
    end = vi.fn(async () => {});

    constructor(public config: unknown) {
      state.clients.push(this);
    }
  }

  return { state, Pool, Client };
});

vi.mock("@neondatabase/serverless", () => ({
  Pool: driver.Pool,
  Client: driver.Client,
  neonConfig: {},
}));
vi.mock("ws", () => ({ default: class WebSocketMock {} }));

describe("Neon database compatibility layer", () => {
  beforeEach(() => {
    vi.resetModules();
    driver.state.pools.length = 0;
    driver.state.poolClients.length = 0;
    driver.state.clients.length = 0;
    process.env.DATABASE_URL = "postgresql://pooled.example/db";
    process.env.DATABASE_URL_UNPOOLED = "postgresql://direct.example/db";
    delete (globalThis as typeof globalThis & { WebSocketPair?: unknown }).WebSocketPair;
  });

  afterEach(() => {
    delete (globalThis as typeof globalThis & { WebSocketPair?: unknown }).WebSocketPair;
  });

  it("keeps BEGIN, statements, and COMMIT on one node-postgres-compatible client", async () => {
    const { getDb } = await import("./index");
    const db = getDb();

    await db.query("BEGIN");
    await db.query("UPDATE public.items SET base_price = $1 WHERE id = $2", [12, "item"]);
    await db.query("COMMIT");

    expect(driver.state.pools).toHaveLength(1);
    expect(driver.state.pools[0].config).toMatchObject({ connectionString: process.env.DATABASE_URL });
    expect(driver.state.poolClients).toHaveLength(1);
    expect(driver.state.poolClients[0].query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN",
      "UPDATE public.items SET base_price = $1 WHERE id = $2",
      "COMMIT",
    ]);
    expect(driver.state.poolClients[0].release).toHaveBeenCalledOnce();
    expect(driver.state.pools[0].query).not.toHaveBeenCalled();
  });

  it("uses one-shot Worker clients and keeps explicit transaction sessions until release", async () => {
    (globalThis as typeof globalThis & { WebSocketPair?: unknown }).WebSocketPair = class {};
    const { getDb } = await import("./index");
    const db = getDb();

    await db.query("SELECT 1");
    const client = await db.connect();
    await client.query("BEGIN");
    await client.query("UPDATE public.items SET is_visible = false");
    await client.query("ROLLBACK");
    await client.release();

    expect(driver.state.pools).toHaveLength(0);
    expect(driver.state.clients).toHaveLength(2);
    expect(driver.state.clients[0].end).toHaveBeenCalledOnce();
    expect(driver.state.clients[1].query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN",
      "UPDATE public.items SET is_visible = false",
      "ROLLBACK",
    ]);
    expect(driver.state.clients[1].end).toHaveBeenCalledOnce();
  });

  it("keeps getDirectDb on the unpooled URL and closes its Pool", async () => {
    const { getDirectDb } = await import("./index");
    const db = getDirectDb();

    await db.query("SELECT 1");
    await db.end();

    expect(driver.state.pools).toHaveLength(1);
    expect(driver.state.pools[0].config).toMatchObject({ connectionString: process.env.DATABASE_URL_UNPOOLED });
    expect(driver.state.pools[0].end).toHaveBeenCalledOnce();
  });
});
