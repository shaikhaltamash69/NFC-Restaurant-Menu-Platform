import { NextResponse } from "next/server";
import { requireDevContext } from "../../../../lib/auth-context";
import { getStorageEnvDiagnostics, runMenuStorageCheck } from "../../../../lib/storage";

export const dynamic = "force-dynamic";

export async function POST() {
  await requireDevContext();
  const result = await runMenuStorageCheck();
  const storageEnv = getStorageEnvDiagnostics();
  return NextResponse.json({ ...result, storageEnv }, { status: result.errorCode ? 502 : 200 });
}
