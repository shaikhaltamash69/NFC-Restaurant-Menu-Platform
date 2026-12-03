import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get("next") ?? "/admin";

  // Neon Auth handles the callback via the middleware and /api/auth routes
  // This route just redirects to the next page after successful auth
  return NextResponse.redirect(`${origin}${next}`);
}
