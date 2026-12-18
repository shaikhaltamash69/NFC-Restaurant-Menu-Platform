import type { Db } from "@/lib/db";

function decodeSecret(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function subjectHash(value: string): Promise<string> {
  const encoded = process.env.ORDER_KEYS_SECRET;
  if (!encoded) throw new Error("ORDER_KEYS_SECRET is not configured");
  const keyBytes = decodeSecret(encoded);
  if (keyBytes.byteLength !== 32) throw new Error("ORDER_KEYS_SECRET must decode to exactly 32 bytes");
  const key = await crypto.subtle.importKey("raw", keyBytes.buffer as ArrayBuffer, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function consumeOrderRateLimit(db: Db, ip: string, maxRequests = 8): Promise<boolean> {
  const hash = await subjectHash(ip.slice(0, 128));
  const result = await db.query<{ request_count: number }>(
    `INSERT INTO public.order_rate_limits (subject_hash, bucket_start, request_count)
     VALUES ($1, date_trunc('minute', now()), 1)
     ON CONFLICT (subject_hash, bucket_start)
     DO UPDATE SET request_count = public.order_rate_limits.request_count + 1
     RETURNING request_count`, [hash],
  );
  if (Math.random() < 0.01) await db.query(`DELETE FROM public.order_rate_limits WHERE bucket_start < now() - interval '2 hours'`);
  return Number(result.rows[0]?.request_count) <= maxRequests;
}
