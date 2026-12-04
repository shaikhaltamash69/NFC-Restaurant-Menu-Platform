import { config } from "dotenv";
import { readFileSync } from "fs";
import { getDirectDb } from "../lib/db";

// Load .env.local
config({ path: ".env.local" });

async function runMigration() {
  const sql = readFileSync("migrations/004_menu_upload_hash.sql", "utf-8");
  const db = getDirectDb();
  
  try {
    await db.query(sql);
    console.log("✅ Migration 004 completed successfully");
  } catch (error) {
    console.error("❌ Migration 004 failed:", error);
    throw error;
  } finally {
    await db.end();
  }
}

runMigration().catch(console.error);
