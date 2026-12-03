import { readFileSync } from "fs";
import { join } from "path";
import { Pool } from "pg";
import { config } from "dotenv";

// Load environment variables
config({ path: ".env.local" });

async function runMigration() {
  if (!process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("DATABASE_URL_UNPOOLED not found in environment");
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL_UNPOOLED,
  });

  try {
    console.log("🔄 Running migrations...");

    // Read and run migrations in order
    const migrations = [
      "001_neon_schema.sql",
      "002_rls_policies.sql",
      "003_seed_data.sql",
    ];

    for (const migration of migrations) {
      console.log(`\n📄 Running ${migration}...`);
      const sql = readFileSync(join("migrations", migration), "utf-8");
      await pool.query(sql);
      console.log(`✅ ${migration} completed`);
    }

    console.log("\n🎉 All migrations completed successfully!");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
