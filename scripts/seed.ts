import { readFileSync } from "fs";
import { join } from "path";
import { Pool } from "pg";
import { config } from "dotenv";

// Load environment variables
config({ path: ".env.local" });

async function runSeed() {
  if (!process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("DATABASE_URL_UNPOOLED not found in environment");
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED,
  });

  try {
    console.log("🌱 Seeding database...");

    const sql = readFileSync(join("migrations", "003_seed_data_simple.sql"), "utf-8");
    await pool.query(sql);
    
    console.log("✅ Seed data completed successfully!");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runSeed();
