import { createHash } from "node:crypto";
import { z } from "zod";

export const trackPayloadSchema = z.object({
  restaurantId: z.string().uuid(),
  source: z.enum(["nfc", "qr", "direct"]).default("direct"),
});

const IGNORED_USER_AGENT = /bot|crawler|spider|preview|headless|monitor|uptime/i;

export function shouldIgnoreMenuView(userAgent: string | null): boolean {
  return !userAgent?.trim() || IGNORED_USER_AGENT.test(userAgent);
}

export function menuViewFingerprint(ip: string, userAgent: string, salt: string): string {
  return createHash("sha256").update(`${ip}${userAgent}${salt}`).digest("hex");
}

export function menuViewBucket(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1_000 / 1_800);
}

export async function readSmallJsonBody(request: Request, maxBytes = 1_024): Promise<unknown | null> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) return null;
  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}
