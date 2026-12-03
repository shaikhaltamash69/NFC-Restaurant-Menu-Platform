/**
 * Link an admin user to the demo restaurant
 * Run: npx tsx scripts/link-admin.ts
 */

import { config } from "dotenv";
import { getDb } from "../lib/db/index.js";

config({ path: ".env.local" });

const ADMIN_EMAIL = "altamashhh69@gmail.com";
const RESTAURANT_SLUG = "bombay-spice-house";

async function linkAdminToRestaurant() {
  const db = getDb();

  try {
    // Get user ID
    console.log(`Looking up user: ${ADMIN_EMAIL}...`);
    const userResult = await db.query(
      `SELECT id, email, role FROM public.profiles WHERE email = $1`,
      [ADMIN_EMAIL]
    );

    if (userResult.rows.length === 0) {
      console.error(`❌ User not found: ${ADMIN_EMAIL}`);
      console.log("Please create the account first by signing up at /login");
      process.exit(1);
    }

    const user = userResult.rows[0];
    console.log(`✓ Found user: ${user.email} (role: ${user.role})`);

    // Get restaurant ID
    console.log(`Looking up restaurant: ${RESTAURANT_SLUG}...`);
    const restaurantResult = await db.query(
      `SELECT id, name, slug FROM public.restaurants WHERE slug = $1`,
      [RESTAURANT_SLUG]
    );

    if (restaurantResult.rows.length === 0) {
      console.error(`❌ Restaurant not found: ${RESTAURANT_SLUG}`);
      console.log("Run migrations to create the demo restaurant: npx tsx scripts/migrate.ts");
      process.exit(1);
    }

    const restaurant = restaurantResult.rows[0];
    console.log(`✓ Found restaurant: ${restaurant.name}`);

    // Check if already linked
    const memberResult = await db.query(
      `SELECT member_role FROM public.restaurant_members WHERE restaurant_id = $1 AND user_id = $2`,
      [restaurant.id, user.id]
    );

    if (memberResult.rows.length > 0) {
      console.log(`⚠ User is already linked to this restaurant as ${memberResult.rows[0].member_role}`);
      console.log("No changes needed.");
      process.exit(0);
    }

    // Link user to restaurant as owner
    console.log(`Linking ${user.email} to ${restaurant.name} as owner...`);
    await db.query(
      `INSERT INTO public.restaurant_members (restaurant_id, user_id, member_role)
       VALUES ($1, $2, $3)`,
      [restaurant.id, user.id, "owner"]
    );

    console.log("✅ Successfully linked admin to restaurant!");
    console.log("");
    console.log("Next steps:");
    console.log(`1. Sign in at http://localhost:3000/login with ${ADMIN_EMAIL}`);
    console.log("2. Go to http://localhost:3000/admin");
    console.log("3. You should see the Bombay Spice House dashboard");

    process.exit(0);
  } catch (error) {
    console.error("❌ Error linking admin to restaurant:", error);
    process.exit(1);
  }
}

linkAdminToRestaurant();
