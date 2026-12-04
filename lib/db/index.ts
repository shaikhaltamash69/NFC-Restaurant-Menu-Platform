import { Pool } from "pg";

// Singleton pool for server-side database access
let pool: Pool | null = null;

export function getDb() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not configured");
    }
    
    // Add sslmode=verify-full to suppress SSL mode warning
    const connectionString = process.env.DATABASE_URL.includes('sslmode=')
      ? process.env.DATABASE_URL
      : `${process.env.DATABASE_URL}${process.env.DATABASE_URL.includes('?') ? '&' : '?'}sslmode=verify-full`;
    
    pool = new Pool({
      connectionString,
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
  
  // Add sslmode=verify-full to suppress SSL mode warning
  const connectionString = process.env.DATABASE_URL_UNPOOLED.includes('sslmode=')
    ? process.env.DATABASE_URL_UNPOOLED
    : `${process.env.DATABASE_URL_UNPOOLED}${process.env.DATABASE_URL_UNPOOLED.includes('?') ? '&' : '?'}sslmode=verify-full`;
  
  return new Pool({
    connectionString,
    max: 1,
  });
}
