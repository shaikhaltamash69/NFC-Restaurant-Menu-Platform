import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { safeErrorCode } from "@/lib/safe-error";
import { processDueOrders } from "@/lib/orders/sweep-processor";

export const runtime = "nodejs";

function equalSecret(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a[index] ^ b[index];
  return diff === 0;
}

export async function POST(request: NextRequest) {
  const expected = process.env.ORDER_SWEEP_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || expected.length < 32) return NextResponse.json({ error: "Order sweep is not configured." }, { status: 503 });
  if (!equalSecret(supplied, expected)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const db = getDb();
  try {
    const result = await processDueOrders(db);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] sweep_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Order maintenance could not complete." }, { status: 503 });
  }
}
