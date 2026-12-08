import { NextResponse } from "next/server";
import { requireDevContext } from "../../../../lib/auth-context";
import { runMenuStorageCheck } from "../../../../lib/storage";

export const dynamic = "force-dynamic";

export async function POST() {
  await requireDevContext();
  const result = await runMenuStorageCheck();
  return NextResponse.json(result, { status: result.errorCode ? 502 : 200 });
}
