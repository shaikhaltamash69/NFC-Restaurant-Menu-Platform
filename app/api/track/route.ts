import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

const trackSchema = z.object({
  restaurantId: z.string().uuid(),
  source: z.enum(["nfc", "qr", "direct"]).default("direct"),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  const rl = checkRateLimit(`track:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }

  const parsed = trackSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  try {
    const db = getDb();
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

    await db.query(
      `INSERT INTO public.menu_views (restaurant_id, source, user_agent) 
       VALUES ($1, $2, $3)`,
      [parsed.data.restaurantId, parsed.data.source, userAgent]
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error tracking view:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
