import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const driver = vi.hoisted(() => {
  const state: {
    pools: Array<{ config: unknown; query: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }>;
    poolClients: Array<{ query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> }>;
    clients: Array<{ config: unknown; query: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }>;
    httpQueries: Array<{ connectionString: string; options: unknown; query: ReturnType<typeof vi.fn> }>;
  } = { pools: [], poolClients: [], clients: [], httpQueries: [] };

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

  const neonConfig = { webSocketConstructor: undefined as unknown };
  class WebSocketMock {}
  const neon = vi.fn((connectionString: string, options: unknown) => {
    const httpClient = {
      query: vi.fn(async () => ({
        command: "SELECT",
        fields: [],
        rowCount: 1,
        rows: [{ id: 42 }],
        rowAsArray: false,
      })),
    };
    state.httpQueries.push({ connectionString, options, query: httpClient.query });
    return httpClient;
  });

  return { state, Pool, Client, neonConfig, neon, WebSocketMock };
});

vi.mock("@neondatabase/serverless", () => ({
  Pool: driver.Pool,
  Client: driver.Client,
  neon: driver.neon,
  neonConfig: driver.neonConfig,
}));
vi.mock("ws", () => ({ default: driver.WebSocketMock }));

describe("Neon database compatibility layer", () => {
  beforeEach(() => {
    vi.resetModules();
    driver.state.pools.length = 0;
    driver.state.poolClients.length = 0;
    driver.state.clients.length = 0;
    driver.state.httpQueries.length = 0;
    driver.neon.mockClear();
    driver.neonConfig.webSocketConstructor = undefined;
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
    expect(driver.neonConfig.webSocketConstructor).toBe(driver.WebSocketMock);
  });

  it("uses one-shot Worker clients and keeps explicit transaction sessions until release", async () => {
    (globalThis as typeof globalThis & { WebSocketPair?: unknown }).WebSocketPair = class {};
    const { getDb } = await import("./index");
    const db = getDb();

    const result = await db.query<{ id: number }>("SELECT id FROM public.items WHERE id = $1", [42]);
    expect(result).toMatchObject({ rows: [{ id: 42 }], rowCount: 1, command: "SELECT", oid: 0 });
    expect(driver.state.httpQueries).toHaveLength(1);
    expect(driver.state.httpQueries[0].connectionString).toBe(process.env.DATABASE_URL);
    expect(driver.state.httpQueries[0].options).toEqual({ fullResults: true });
    expect(driver.state.httpQueries[0].query).toHaveBeenCalledWith(
      "SELECT id FROM public.items WHERE id = $1",
      [42],
    );
    await db.query("BEGIN");
    await db.query("UPDATE public.items SET is_visible = false");
    await db.query("ROLLBACK");
    const client = await db.connect();
    await client.query("BEGIN");
    await client.query("UPDATE public.items SET is_visible = false");
    await client.query("ROLLBACK");
    await client.release();

    expect(driver.state.pools).toHaveLength(0);
    expect(driver.state.clients).toHaveLength(2);
    expect(driver.state.httpQueries).toHaveLength(1);
    expect(driver.state.clients[0].query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN",
      "UPDATE public.items SET is_visible = false",
      "ROLLBACK",
    ]);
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
