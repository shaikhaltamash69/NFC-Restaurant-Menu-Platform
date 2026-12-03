import { getDb } from "../lib/db/index.js";
import { config } from "dotenv";

config({ path: ".env.local" });

async function promoteUser(email: string) {
  const db = getDb();
  
  try {
    // First check if user exists
    const checkResult = await db.query(
      `SELECT * FROM public.profiles WHERE email = $1`,
      [email]
    );
    
    if (checkResult.rows.length === 0) {
      console.log(`⚠️  User ${email} not found. They need to sign up first at /login`);
      return;
    }
    
    // Promote to developer
    const result = await db.query(
      `UPDATE public.profiles SET role = 'developer' WHERE email = $1 RETURNING *`,
      [email]
    );
    
    console.log(`✅ Promoted ${email} to developer role`);
    console.log('User details:', result.rows[0]);
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await db.end();
  }
}

const email = process.argv[2] || 'altamashshaikh0069@gmail.com';
promoteUser(email);
