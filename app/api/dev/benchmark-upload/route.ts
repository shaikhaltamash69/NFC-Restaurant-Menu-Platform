import { NextRequest, NextResponse } from "next/server";
import { requireDevContext } from "../../../../lib/auth-context";
import { getDb } from "../../../../lib/db";
import { checkRateLimit } from "../../../../lib/rate-limit";
import { downloadMenuFile } from "../../../../lib/storage";
import { benchmarkMenuWithProvider } from "../../../../lib/menu-extraction";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const GROQ_MODEL = "qwen/qwen3.8-27b";

function configuredGeminiModels() {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  const fallbacks = (process.env.GEMINI_FALLBACK_MODELS || process.env.GEMINI_FALLBACK_MODEL || "")
    .split(",").map((model) => model.trim()).filter(Boolean);
  return [...new Set([primary, ...fallbacks])];
}

export async function POST(request: NextRequest) {
  const developer = await requireDevContext();
  const rate = checkRateLimit(`model-benchmark:${developer.userId}`, 3, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Benchmark limit reached. Try again after the one-hour window." }, { status: 429 });
  }

  let body: { restaurantId?: unknown; uploadId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (typeof body.restaurantId !== "string" || typeof body.uploadId !== "string") {
    return NextResponse.json({ error: "Restaurant and upload are required" }, { status: 400 });
  }

  const db = getDb();
  const result = await db.query(
    `SELECT id, restaurant_id, file_url, file_type
     FROM public.menu_uploads WHERE id = $1 AND restaurant_id = $2 LIMIT 1`,
    [body.uploadId, body.restaurantId]
  );
  if (!result.rows[0]) return NextResponse.json({ error: "Stored upload not found" }, { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await downloadMenuFile(result.rows[0].file_url);
  } catch {
    return NextResponse.json({ error: "Stored upload could not be downloaded", code: "UPLOAD_DOWNLOAD_FAILED" }, { status: 502 });
  }

  const models = [
    ...configuredGeminiModels().map((model) => ({ model, provider: "gemini" as const })),
    { model: GROQ_MODEL, provider: "groq" as const },
  ];
  const imageBytes = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const base64Data = bytes.toString("base64");
  const benchmarks = [];
  for (const entry of models) {
    const started = Date.now();
    try {
      const measured = await benchmarkMenuWithProvider({
        bytes: imageBytes,
        base64Data,
        mimeType: result.rows[0].file_type,
        model: entry.model,
        provider: entry.provider,
        timeoutMs: 40_000,
      });
      benchmarks.push({
        model: measured.model,
        status: measured.status,
        latencyMs: measured.latencyMs,
        outcome: measured.outcome,
        itemCount: measured.itemCount,
        categoryCount: measured.categoryCount,
        unpricedItems: measured.unpricedItems,
      });
    } catch (error) {
      const missingKey = error instanceof Error && /API_KEY not configured/.test(error.message);
      benchmarks.push({
        model: entry.model,
        status: null,
        latencyMs: Date.now() - started,
        outcome: missingKey ? "missing_api_key" : "provider_error",
        itemCount: null,
        categoryCount: null,
        unpricedItems: null,
      });
    }
  }

  return NextResponse.json({ uploadId: result.rows[0].id, benchmarks, remainingThisHour: rate.remaining });
}
