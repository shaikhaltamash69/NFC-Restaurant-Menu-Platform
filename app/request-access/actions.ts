"use server";

import { headers } from "next/headers";
import { accessRequestSchema, shouldUpdateRecentRequest } from "@/lib/access-request";
import { buildRequestWhatsAppLink } from "@/lib/access-request-links";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDb } from "@/lib/db";
import { getPrimaryWhatsAppNumber } from "@/lib/site-config";

export type AccessRequestResult =
  | { ok: true; whatsappLink?: string | null }
  | { ok: false; message: string };

export async function submitAccessRequest(_previous: AccessRequestResult, formData: FormData): Promise<AccessRequestResult> {
  const honeypot = String(formData.get("website") ?? "").trim();
  if (honeypot) return { ok: true };

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-real-ip") ?? requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`access-request:${ip}`, 3, 60 * 60_000).allowed) {
    return { ok: false, message: "Too many requests from this network. Please try again later or contact us on WhatsApp." };
  }

  const parsed = accessRequestSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    restaurantName: formData.get("restaurantName"),
    city: formData.get("city"),
    message: formData.get("message"),
    website: formData.get("website"),
  });
  if (!parsed.success) return { ok: false, message: "Check the form fields and try again." };

  const data = parsed.data;
  try {
    const client = await getDb().connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [data.email]);
      const existing = await client.query(
        `SELECT id, status, created_at FROM public.access_requests
         WHERE email = $1 AND status = 'new' AND created_at >= now() - interval '24 hours'
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [data.email],
      );
      const current = existing.rows[0]
        ? { status: String(existing.rows[0].status), createdAt: existing.rows[0].created_at as Date }
        : null;
      if (shouldUpdateRecentRequest(current)) {
        await client.query(
          `UPDATE public.access_requests
           SET name = $1, phone = $2, restaurant_name = $3, city = $4, message = $5
           WHERE id = $6`,
          [data.name, data.phone, data.restaurantName, data.city || null, data.message || null, existing.rows[0].id],
        );
      } else {
        await client.query(
          `INSERT INTO public.access_requests (name, email, phone, restaurant_name, city, message)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [data.name, data.email, data.phone, data.restaurantName, data.city || null, data.message || null],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      await client.release();
    }
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error("access_request_save_failed", code.slice(0, 40));
    return { ok: false, message: "We couldn't save your request just now. Please try again or contact us on WhatsApp." };
  }

  return {
    ok: true,
    whatsappLink: buildRequestWhatsAppLink(getPrimaryWhatsAppNumber(), {
      name: data.name,
      email: data.email,
      restaurantName: data.restaurantName,
      city: data.city,
    }),
  };
}
