import { NextRequest, NextResponse } from "next/server";
import { getDb } from "../../../lib/db";
import { safeErrorCode } from "../../../lib/safe-error";
import { checkRateLimit } from "../../../lib/rate-limit";
import { menuViewBucket, menuViewFingerprint, readSmallJsonBody, shouldIgnoreMenuView, trackPayloadSchema } from "../../../lib/menu-tracking";

const RATE_LIMIT = 600;
const RATE_WINDOW_MS = 60_000;
const DB_TIMEOUT_MS = 1_200;

function noContent() {
  return new NextResponse(null, { status: 204 });
}

function requestIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "unknown";
}

export async function POST(request: NextRequest) {
  const userAgent = request.headers.get("user-agent")?.trim() ?? "";
  if (shouldIgnoreMenuView(userAgent)) return noContent();

  const ip = requestIp(request);
  if (!checkRateLimit(`track:${ip}`, RATE_LIMIT, RATE_WINDOW_MS).allowed) return noContent();

  const payload = await readSmallJsonBody(request);
  const parsed = trackPayloadSchema.safeParse(payload);
  if (!parsed.success) return noContent();

  const salt = process.env.ANALYTICS_SALT;
  if (!salt) {
    console.error("[track] analytics_salt_missing");
    return noContent();
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      getDb().query(
        `INSERT INTO public.menu_views (restaurant_id, source, user_agent, fingerprint, bucket)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [parsed.data.restaurantId, parsed.data.source, userAgent.slice(0, 300), menuViewFingerprint(ip, userAgent, salt), menuViewBucket()],
      ),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(Object.assign(new Error("tracking_timeout"), { code: "TRACK_TIMEOUT" })), DB_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error("[track] insert_failed", safeErrorCode(error));
  } finally {
    if (timeout) clearTimeout(timeout);
  }
  return noContent();
}
