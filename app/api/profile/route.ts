import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { auth } from "@/lib/auth/server";

export async function GET(request: NextRequest) {
  try {
    // Get current session
    const { data: session } = await auth.getSession();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    
    // Fetch user profile
    const result = await db.query(
      `SELECT id, full_name, email, phone, role, created_at, updated_at 
       FROM public.profiles 
       WHERE id = $1`,
      [session.user.id]
    );

    if (result.rows.length === 0) {
      // Create profile if it doesn't exist (first login)
      const insertResult = await db.query(
        `INSERT INTO public.profiles (id, email, full_name, role) 
         VALUES ($1, $2, $3, 'owner') 
         RETURNING *`,
        [session.user.id, session.user.email, session.user.name || session.user.email?.split('@')[0]]
      );
      
      return NextResponse.json(insertResult.rows[0]);
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
