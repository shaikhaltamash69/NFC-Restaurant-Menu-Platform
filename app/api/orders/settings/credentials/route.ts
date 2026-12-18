import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { encryptSecret } from "@/lib/orders/crypto";
import { orderingOwnerRestaurant } from "@/lib/orders/owner-api";
import { safeErrorCode } from "@/lib/safe-error";
import { readJsonRequestBody } from "@/lib/safe-json";

export const runtime = "nodejs";

const schema = z.object({
  restaurantId: z.string().uuid(),
  keyId: z.string().regex(/^rzp_test_[A-Za-z0-9]+$/),
  keySecret: z.string().min(12).max(256),
  webhookSecret: z.string().min(12).max(256),
}).strict();

export async function POST(request: NextRequest) {
  const input = await readJsonRequestBody(request, 2_000);
  if (input === null) return NextResponse.json({ error: "Invalid payment settings." }, { status: 400 });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Enter the Razorpay Test Mode Key ID, API Key Secret, and separate Webhook Secret." }, { status: 400 });
  let restaurantId: string | null;
  try { restaurantId = await orderingOwnerRestaurant(request, parsed.data.restaurantId, true); }
  catch (error) {
    console.error("[orders] owner_auth_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Could not verify owner access." }, { status: 503 });
  }
  if (!restaurantId) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  try {
    const [keyId, keySecret, webhookSecret] = await Promise.all([
      encryptSecret(parsed.data.keyId), encryptSecret(parsed.data.keySecret), encryptSecret(parsed.data.webhookSecret),
    ]);
    await getDb().query(
      `INSERT INTO public.restaurant_payment_credentials (restaurant_id, provider, key_id_enc, key_secret_enc, webhook_secret_enc)
       VALUES ($1,'razorpay',$2,$3,$4)
       ON CONFLICT (restaurant_id) DO UPDATE SET provider='razorpay', key_id_enc=$2,
         key_secret_enc=$3, webhook_secret_enc=$4, updated_at=now()`,
      [restaurantId, keyId, keySecret, webhookSecret],
    );
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] credential_save_failed", safeErrorCode(error));
    return NextResponse.json({ error: "Payment settings could not be saved." }, { status: 503 });
  }
}
