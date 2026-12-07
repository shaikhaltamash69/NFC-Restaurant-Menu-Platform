import { readFileSync } from "fs";
import { join } from "path";
import { getDirectDb } from "../lib/db";
import { config } from "dotenv";

// Load environment variables
config({ path: ".env.local" });

async function runSeed() {
  if (!process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("DATABASE_URL_UNPOOLED not found in environment");
  }

  const db = getDirectDb();

  try {
    console.log("🌱 Seeding database...");

    const sql = readFileSync(join("migrations", "003_seed_data_simple.sql"), "utf-8");
    await db.query(sql);
    
    console.log("✅ Seed data completed successfully!");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  } finally {
    await db.end();
  }
}

runSeed();
