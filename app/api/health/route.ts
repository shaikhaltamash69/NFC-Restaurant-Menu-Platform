import { NextResponse } from "next/server";
import { getDb } from "../../../lib/db";

export async function GET() {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      getDb().query("SELECT 1"),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("health_timeout")), 3_000);
      }),
    ]);
    return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
