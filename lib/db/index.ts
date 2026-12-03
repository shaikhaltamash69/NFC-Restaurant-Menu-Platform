import { Pool } from "pg";

// Singleton pool for server-side database access
let pool: Pool | null = null;

export function getDb() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not configured");
    }
    
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }
  
  return pool;
}

// For migrations and admin tasks, use the unpooled connection
export function getDirectDb() {
  if (!process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("DATABASE_URL_UNPOOLED is not configured");
  }
  
  return new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED,
    max: 1,
  });
}
