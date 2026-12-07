import {
  Client,
  neonConfig,
  neon,
  Pool,
  type PoolClient,
  type QueryResult,
  type QueryResultRow,
} from "@neondatabase/serverless";

type QueryValues = any[];

export interface DbClient {
  query<Row extends QueryResultRow = any>(text: string, values?: QueryValues): Promise<QueryResult<Row>>;
  release(): Promise<void>;
}

export interface Db {
  query<Row extends QueryResultRow = any>(text: string, values?: QueryValues): Promise<QueryResult<Row>>;
  connect(): Promise<DbClient>;
  end(): Promise<void>;
}

const cloudflareGlobals = globalThis as typeof globalThis & { WebSocketPair?: unknown };
const isCloudflareWorker = typeof cloudflareGlobals.WebSocketPair !== "undefined";

// Workers use their native WebSocket. The Node-only implementation is imported
// lazily when a Pool/Client query is actually needed, keeping `ws` out of Worker bundles.
if (isCloudflareWorker) neonConfig.webSocketConstructor = globalThis.WebSocket;

let nodeWebSocketPromise: Promise<void> | undefined;
async function ensureNodeWebSocket() {
  if (isCloudflareWorker || process.env.CF_WORKER_BUILD === "1") return;
  nodeWebSocketPromise ??= import("ws").then(({ default: WebSocket }) => {
    neonConfig.webSocketConstructor = WebSocket as unknown as typeof globalThis.WebSocket;
  });
  await nodeWebSocketPromise;
}

function getConnectionString(value: string | undefined, name: string) {
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

function isTransactionStart(text: string) {
  return /^\s*(BEGIN|START\s+TRANSACTION)\b/i.test(text);
}

function isTransactionEnd(text: string) {
  return /^\s*(COMMIT|END|ROLLBACK)\b/i.test(text);
}

class NodeDatabase implements Db {
  private transactionClient: PoolClient | null = null;

  constructor(private readonly pool: Pool) {}

  async query<Row extends QueryResultRow = any>(text: string, values?: QueryValues) {
    await ensureNodeWebSocket();
    if (isTransactionStart(text)) {
      if (this.transactionClient) throw new Error("A transaction is already active on this database handle");
      this.transactionClient = await this.pool.connect();
      try {
        return await this.transactionClient.query<Row>(text, values);
      } catch (error) {
        this.transactionClient.release();
        this.transactionClient = null;
        throw error;
      }
    }

    if (this.transactionClient) {
      const client = this.transactionClient;
      try {
        return await client.query<Row>(text, values);
      } finally {
        if (isTransactionEnd(text)) {
          client.release();
          this.transactionClient = null;
        }
      }
    }

    return this.pool.query<Row>(text, values);
  }

  async connect(): Promise<DbClient> {
    await ensureNodeWebSocket();
    const client = await this.pool.connect();
    return {
      query: (text, values) => client.query(text, values),
      release: async () => client.release(),
    };
  }

  async end() {
    if (this.transactionClient) {
      this.transactionClient.release();
      this.transactionClient = null;
    }
    await this.pool.end();
  }
}

class WorkerDatabase implements Db {
  private transactionClient: Client | null = null;
  private httpQuery: ReturnType<typeof neon<false, true>> | undefined;

  constructor(private readonly connectionString: string) {}

  private getHttpQuery() {
    return this.httpQuery ??= neon(this.connectionString, { fullResults: true });
  }

  private async openClient() {
    const client = new Client({ connectionString: this.connectionString });
    await client.connect();
    return client;
  }

  async query<Row extends QueryResultRow = any>(text: string, values?: QueryValues) {
    if (isTransactionStart(text)) {
      if (this.transactionClient) throw new Error("A transaction is already active on this database handle");
      const client = await this.openClient();
      this.transactionClient = client;
      try {
        return await client.query<Row>(text, values);
      } catch (error) {
        this.transactionClient = null;
        await client.end();
        throw error;
      }
    }

    if (this.transactionClient) {
      const client = this.transactionClient;
      try {
        return await client.query<Row>(text, values);
      } finally {
        if (isTransactionEnd(text)) {
          this.transactionClient = null;
          await client.end();
        }
      }
    }

    const result = await this.getHttpQuery().query(text, values);
    return {
      command: result.command,
      fields: result.fields,
      rowCount: result.rowCount,
      oid: 0,
      rows: result.rows as Row[],
    } as QueryResult<Row>;
  }

  async connect(): Promise<DbClient> {
    const client = await this.openClient();
    return {
      query: (text, values) => client.query(text, values),
      release: () => client.end(),
    };
  }

  async end() {
    if (this.transactionClient) {
      const client = this.transactionClient;
      this.transactionClient = null;
      await client.end();
    }
  }
}

let nodePool: Pool | null = null;

function createNodePool(connectionString: string) {
  return new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

function createDatabase(connectionString: string): Db {
  if (isCloudflareWorker) return new WorkerDatabase(connectionString);
  nodePool ??= createNodePool(connectionString);
  return new NodeDatabase(nodePool);
}

export function getDb(): Db {
  return createDatabase(getConnectionString(process.env.DATABASE_URL, "DATABASE_URL"));
}

// For migrations and admin tasks, use the unpooled connection.
export function getDirectDb(): Db {
  const connectionString = getConnectionString(process.env.DATABASE_URL_UNPOOLED, "DATABASE_URL_UNPOOLED");
  return isCloudflareWorker
    ? new WorkerDatabase(connectionString)
    : new NodeDatabase(createNodePool(connectionString));
}
