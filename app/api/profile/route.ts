import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { auth } from "@/lib/auth/server";

export async function GET(request: NextRequest) {
  try {
    // Get current session
    // During prerendering, this will throw. Catch and return 401.
    let session;
    try {
      const result = await auth.getSession();
      session = result.data;
    } catch (err) {
      // Prerendering or cookies unavailable
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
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

    if (result.rows.length === 0) return NextResponse.json({ error: "Profile pending approval" }, { status: 404 });

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
