import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminRoute = pathname.startsWith("/admin");
  const isDevRoute = pathname.startsWith("/dev");
  const isAuthRoute = pathname.startsWith("/api/auth");
  const isLoginRoute = pathname.startsWith("/login");

  // Allow auth routes and login page without authentication
  if (isAuthRoute || isLoginRoute) {
    return NextResponse.next();
  }

  // Check authentication for protected routes
  if (isAdminRoute || isDevRoute) {
    const { data: session } = await auth.getSession();

    if (!session?.user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Fetch user profile to check role
    try {
      const db = getDb();
      const result = await db.query(
        `SELECT role FROM public.profiles WHERE id = $1`,
        [session.user.id]
      );

      if (result.rows.length === 0) {
        // Create profile on first access
        await db.query(
          `INSERT INTO public.profiles (id, email, full_name, role) 
           VALUES ($1, $2, $3, 'owner') 
           ON CONFLICT (id) DO NOTHING`,
          [session.user.id, session.user.email, session.user.name || session.user.email?.split('@')[0]]
        );
      }

      const role = result.rows[0]?.role || 'owner';

      if (isDevRoute && role !== "developer") {
        return NextResponse.redirect(
          new URL("/unauthorized?reason=dev-only", request.url)
        );
      }

      if (
        isAdminRoute &&
        role !== "owner" &&
        role !== "staff" &&
        role !== "developer"
      ) {
        return NextResponse.redirect(
          new URL("/unauthorized?reason=admin-only", request.url)
        );
      }
    } catch (error) {
      console.error("Error checking user role:", error);
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
