import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { safeErrorCode } from "@/lib/safe-error";
import { checkRateLimit } from "@/lib/rate-limit";
import { consumeOrderRateLimit } from "@/lib/orders/rate-limit";
import { priceOrder, type OrderLineInput } from "@/lib/orders/pricing";
import { decryptSecret } from "@/lib/orders/crypto";
import { generatePickupSlots } from "@/lib/orders/slots";
import { createRazorpayProvider } from "@/lib/payments/razorpay";
import { readJsonRequestBody } from "@/lib/safe-json";
import { normalizeTel } from "@/lib/phone";
import type { ItemAddon, ItemVariant, MenuItem, Offer } from "@/types/database";

export const runtime = "nodejs";

type PickupCountRow = { pickup_at: Date | string; count: number | string };
type RawMenuItem = Record<string, unknown> & Omit<MenuItem, "base_price"> & { base_price: number | string };
type RawVariant = Record<string, unknown> & Omit<ItemVariant, "price"> & { price: number | string };
type RawAddon = Record<string, unknown> & Omit<ItemAddon, "price"> & { price: number | string };

const schema = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  customerName: z.string().trim().min(1).max(80),
  customerPhone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/),
  notes: z.string().trim().max(300).default(""),
  pickupAt: z.string().datetime({ offset: true }),
  lines: z.array(z.object({
    itemId: z.string().uuid(), variantId: z.string().uuid().optional(),
    addonIds: z.array(z.string().uuid()).max(20).default([]), qty: z.number().int().min(1).max(20),
  }).strict()).min(1).max(30),
}).strict();

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function pickupDay(value: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function token(bytes: number): string {
  const value = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return jsonError("Restaurant not found.", 404);
  try {
    const db = getDb();
    const restaurantResult = await db.query(
      `SELECT id, ordering_enabled, ordering_paused, ordering_open_time, ordering_close_time,
              ordering_prep_minutes, ordering_slot_minutes, ordering_slot_capacity, ordering_packaging_fee_paise
       FROM public.restaurants WHERE slug=$1 AND status='active'`, [slug],
    );
    const restaurant = restaurantResult.rows[0];
    if (!restaurant) return jsonError("Restaurant not found.", 404);
    if (!restaurant.ordering_enabled) return NextResponse.json({ enabled: false, paused: false, slots: [], packagingFeePaise: 0 }, { headers: { "Cache-Control": "no-store" } });
    if (restaurant.ordering_paused) {
      return NextResponse.json({ enabled: true, paused: true, slots: [], packagingFeePaise: Number(restaurant.ordering_packaging_fee_paise ?? 0) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (!restaurant.ordering_open_time || !restaurant.ordering_close_time) {
      return NextResponse.json({ enabled: false, paused: false, slots: [], packagingFeePaise: 0, reason: "not_configured" }, { headers: { "Cache-Control": "no-store" } });
    }
    const now = new Date();
    const orderCounts = await db.query(
      `SELECT pickup_at, count(*)::int AS count FROM public.orders
       WHERE restaurant_id=$1 AND pickup_at >= $2 AND status IN ('pending_payment','paid','accepted','preparing','ready')
         AND (status <> 'pending_payment' OR pending_expires_at > now())
       GROUP BY pickup_at`, [restaurant.id, now],
    );
    const counts = new Map<string, number>((orderCounts.rows as unknown as PickupCountRow[]).map((row) => [new Date(row.pickup_at).toISOString(), Number(row.count)]));
    const slots = generatePickupSlots({
      openTime: String(restaurant.ordering_open_time), closeTime: String(restaurant.ordering_close_time),
      prepMinutes: Number(restaurant.ordering_prep_minutes), slotMinutes: Number(restaurant.ordering_slot_minutes),
      capacity: Number(restaurant.ordering_slot_capacity),
    }, now, counts);
    return NextResponse.json({ enabled: true, paused: false, slots: slots.map((slot) => slot.toISOString()), packagingFeePaise: Number(restaurant.ordering_packaging_fee_paise ?? 0) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[orders] slot_read_failed", safeErrorCode(error));
    return jsonError("Pickup times are temporarily unavailable.", 503);
  }
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`order-create:${ip}`, 8, 60_000).allowed) return jsonError("Too many attempts. Please wait and try again.", 429);

  const body = await readJsonRequestBody(request, 16_000);
  if (body === null) return jsonError("Invalid order request.", 400);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Please check the order details and try again.", 400);
  const normalizedPhone = normalizeTel(parsed.data.customerPhone);
  if (!normalizedPhone) return jsonError("Please enter a valid phone number.", 400);

  const db = getDb();
  try {
    if (!await consumeOrderRateLimit(db, ip)) return jsonError("Too many attempts. Please wait and try again.", 429);
  } catch (error) {
    console.error("[orders] rate_limit_unavailable", safeErrorCode(error));
    return jsonError("Ordering is temporarily unavailable.", 503);
  }
  const client = await db.connect();
  let transaction = false;
  let clientReleased = false;
  let reservedOrder: { id: string; orderNumber: number; publicToken: string; pickupCode: string; totalPaise: number; encryptedCredentials: { key_id_enc: string; key_secret_enc: string; webhook_secret_enc: string } } | null = null;
  try {
    await client.query("BEGIN");
    transaction = true;
    const restaurantResult = await client.query(
      `SELECT id, ordering_enabled, ordering_paused, ordering_open_time, ordering_close_time,
              ordering_pending_minutes, ordering_prep_minutes, ordering_slot_minutes, ordering_slot_capacity,
              ordering_accept_minutes, ordering_packaging_fee_paise
       FROM public.restaurants WHERE slug = $1 AND status = 'active' FOR UPDATE`, [parsed.data.slug],
    );
    const restaurant = restaurantResult.rows[0];
    if (!restaurant) { await client.query("ROLLBACK"); transaction = false; return jsonError("Restaurant not found.", 404); }
    if (!restaurant.ordering_enabled) { await client.query("ROLLBACK"); transaction = false; return jsonError("Online ordering is unavailable.", 409); }
    if (restaurant.ordering_paused) { await client.query("ROLLBACK"); transaction = false; return jsonError("Ordering is paused. Please try again soon.", 409); }
    if (!restaurant.ordering_open_time || !restaurant.ordering_close_time) { await client.query("ROLLBACK"); transaction = false; return jsonError("Ordering hours are not configured.", 409); }

    const unpaidResult = await client.query(
      `SELECT count(*)::int AS count FROM public.orders
       WHERE restaurant_id=$1 AND customer_phone=$2 AND status='pending_payment' AND pending_expires_at > now()`,
      [restaurant.id, normalizedPhone],
    );
    if (Number(unpaidResult.rows[0]?.count ?? 0) >= 2) {
      await client.query("ROLLBACK"); transaction = false;
      return jsonError("You already have two unpaid orders. Complete or cancel one before starting another.", 409);
    }

    const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
    const itemResult = await client.query(
      `SELECT i.* FROM public.items i
       WHERE i.restaurant_id = $1 AND i.id = ANY($2::uuid[])
       FOR SHARE OF i`, [restaurant.id, itemIds],
    );
    const variantResult = await client.query(
      `SELECT v.* FROM public.item_variants v JOIN public.items i ON i.id = v.item_id
       WHERE i.restaurant_id = $1 AND i.id = ANY($2::uuid[])`, [restaurant.id, itemIds],
    );
    const addonResult = await client.query(
      `SELECT a.id, a.item_id, a.name AS label, a.price, 0 AS sort_order
       FROM public.item_addons a JOIN public.items i ON i.id = a.item_id
       WHERE i.restaurant_id = $1 AND i.id = ANY($2::uuid[])`, [restaurant.id, itemIds],
    );
    const itemRows = itemResult.rows as unknown as RawMenuItem[];
    const variantRows = variantResult.rows as unknown as RawVariant[];
    const addonRows = addonResult.rows as unknown as RawAddon[];
    const menuItems = itemRows.map((item) => ({
      ...item,
      base_price: Number(item.base_price),
      variants: variantRows.filter((variant) => variant.item_id === item.id).map((variant) => ({ ...variant, price: Number(variant.price) })),
      addons: addonRows.filter((addon) => addon.item_id === item.id).map((addon) => ({ ...addon, price: Number(addon.price) })),
    })) as MenuItem[];
    const offersResult = await client.query(
      `SELECT o.*, COALESCE(json_agg(json_build_object('id', t.id, 'offer_id', t.offer_id,
          'category_id', t.category_id, 'item_id', t.item_id)) FILTER (WHERE t.id IS NOT NULL), '[]') AS targets
       FROM public.offers o LEFT JOIN public.offer_targets t ON t.offer_id = o.id
       WHERE o.restaurant_id = $1 AND o.is_active = true AND o.starts_at <= now() AND o.ends_at >= now()
       GROUP BY o.id`, [restaurant.id],
    );
    const priced = priceOrder(parsed.data.lines as OrderLineInput[], menuItems, offersResult.rows as Offer[]);

    const pickupAt = new Date(parsed.data.pickupAt);
    const current = new Date();
    if (!Number.isFinite(pickupAt.getTime()) || pickupAt <= current) { await client.query("ROLLBACK"); transaction = false; return jsonError("Choose a valid pickup time.", 400); }
    const slotCountsResult = await client.query(
      `SELECT pickup_at, count(*)::int AS count FROM public.orders
       WHERE restaurant_id = $1 AND pickup_at >= $2 AND status IN ('pending_payment','paid','accepted','preparing','ready')
         AND (status <> 'pending_payment' OR pending_expires_at > now())
       GROUP BY pickup_at`, [restaurant.id, current],
    );
    const slotCounts = new Map<string, number>((slotCountsResult.rows as unknown as PickupCountRow[]).map((row) => [new Date(row.pickup_at).toISOString(), Number(row.count)]));
    const availableSlots = generatePickupSlots({
      openTime: String(restaurant.ordering_open_time), closeTime: String(restaurant.ordering_close_time),
      prepMinutes: Number(restaurant.ordering_prep_minutes), slotMinutes: Number(restaurant.ordering_slot_minutes),
      capacity: Number(restaurant.ordering_slot_capacity),
    }, current, slotCounts);
    if (!availableSlots.some((slot) => slot.getTime() === pickupAt.getTime())) { await client.query("ROLLBACK"); transaction = false; return jsonError("That pickup slot is no longer available. Choose another time.", 409); }

    const credentialsResult = await client.query(
      `SELECT key_id_enc, key_secret_enc, webhook_secret_enc FROM public.restaurant_payment_credentials
       WHERE restaurant_id = $1 AND provider = 'razorpay'`, [restaurant.id],
    );
    const encryptedCredentials = credentialsResult.rows[0];
    if (!encryptedCredentials) { await client.query("ROLLBACK"); transaction = false; return jsonError("Online payments are not configured.", 503); }

    const counter = await client.query(
      `INSERT INTO public.restaurant_order_counters (restaurant_id, order_day, next_number)
       VALUES ($1, $2::date, 2) ON CONFLICT (restaurant_id, order_day)
       DO UPDATE SET next_number = public.restaurant_order_counters.next_number + 1
       RETURNING next_number - 1 AS order_number`, [restaurant.id, pickupDay(current)],
    );
    const orderNumber = Number(counter.rows[0]?.order_number);
    if (!Number.isSafeInteger(orderNumber) || orderNumber < 1) throw new Error("Order number reservation failed");
    const orderId = crypto.randomUUID();
    const publicToken = token(32);
    const pickupCode = String(crypto.getRandomValues(new Uint16Array(1))[0] % 10_000).padStart(4, "0");
    const packagingFeePaise = Number(restaurant.ordering_packaging_fee_paise ?? 0);
    const totalPaise = priced.totalPaise + packagingFeePaise;
    const pendingMinutes = Number(restaurant.ordering_pending_minutes ?? 10);
    if (!Number.isSafeInteger(totalPaise) || totalPaise < 1) throw new Error("Invalid order total");
    await client.query(
      `INSERT INTO public.orders (id, restaurant_id, order_day, order_number, public_token, pickup_code,
        customer_name, customer_phone, notes, status, subtotal_paise, discount_paise, packaging_fee_paise,
        total_paise, pickup_at, pending_expires_at)
       VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,$9,'pending_payment',$10,$11,$12,$13,$14,now()+($15 * interval '1 minute'))`,
      [orderId, restaurant.id, pickupDay(current), orderNumber, publicToken, pickupCode,
       parsed.data.customerName, normalizedPhone, parsed.data.notes, priced.subtotalPaise,
       priced.discountPaise, packagingFeePaise, totalPaise, pickupAt, pendingMinutes],
    );
    for (const line of priced.lines) {
      await client.query(
        `INSERT INTO public.order_items (order_id, menu_item_id, name_snapshot, variant_snapshot,
          addons_snapshot, unit_price_paise, qty, line_total_paise)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)`,
        [orderId, line.menuItemId, line.nameSnapshot, line.variantSnapshot, JSON.stringify(line.addonsSnapshot), line.unitPricePaise, line.qty, line.lineTotalPaise],
      );
    }
    await client.query(
      `INSERT INTO public.payments (order_id, provider, provider_order_id, status, amount_paise)
       VALUES ($1,'razorpay',NULL,'created',$2)`, [orderId, totalPaise],
    );
    await client.query("COMMIT");
    transaction = false;
    const reservation = {
      id: orderId, orderNumber, publicToken, pickupCode, totalPaise,
      encryptedCredentials,
    };
    reservedOrder = reservation;
    await client.release();
    clientReleased = true;

    const credentials = {
      keyId: await decryptSecret(encryptedCredentials.key_id_enc),
      keySecret: await decryptSecret(encryptedCredentials.key_secret_enc),
      webhookSecret: await decryptSecret(encryptedCredentials.webhook_secret_enc),
    };
    const provider = createRazorpayProvider(credentials);
    const providerOrder = await provider.createOrder({ amountPaise: reservation.totalPaise, currency: "INR", receipt: `tm-${orderId.replaceAll("-", "")}` });
    if (!providerOrder.id || Number(providerOrder.amount) !== reservation.totalPaise || providerOrder.currency !== "INR") {
      throw new Error("Payment provider returned a mismatched order");
    }
    const paymentClient = await db.connect();
    try {
      await paymentClient.query("BEGIN");
      const saved = await paymentClient.query(
        `UPDATE public.payments p SET provider_order_id=$1, updated_at=now()
         FROM public.orders o
         WHERE p.order_id=$2 AND p.provider_order_id IS NULL AND p.status='created'
           AND o.id=p.order_id AND o.status='pending_payment' AND o.pending_expires_at > now()
         RETURNING p.provider_order_id`, [providerOrder.id, orderId],
      );
      if (!saved.rowCount) {
        const existing = await paymentClient.query(
          `SELECT p.provider_order_id FROM public.payments p JOIN public.orders o ON o.id=p.order_id
           WHERE p.order_id=$1 AND p.status='created' AND o.status='pending_payment' AND o.pending_expires_at > now()`, [orderId],
        );
        if (existing.rows[0]?.provider_order_id !== providerOrder.id) throw new Error("Payment order reservation was no longer active");
      }
      await paymentClient.query("COMMIT");
    } catch (error) {
      try { await paymentClient.query("ROLLBACK"); } catch { /* transaction may already be closed */ }
      throw error;
    } finally { await paymentClient.release(); }
    return NextResponse.json({
      token: reservation.publicToken, orderNumber: reservation.orderNumber, pickupCode: reservation.pickupCode, totalPaise: reservation.totalPaise,
      razorpay: { keyId: credentials.keyId, orderId: providerOrder.id, amount: providerOrder.amount, currency: "INR" },
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (transaction) { try { await client.query("ROLLBACK"); } catch { /* transaction may already be closed */ } }
    if (reservedOrder) {
      try {
        const expired = await db.query(
          `UPDATE public.orders SET status='expired', updated_at=now()
           WHERE id=$1 AND status='pending_payment' RETURNING id`, [reservedOrder.id],
        );
        if (expired.rowCount) {
          await db.query("UPDATE public.payments SET status='failed', updated_at=now() WHERE order_id=$1 AND status='created'", [reservedOrder.id]);
          await db.query(`INSERT INTO public.order_events(order_id,from_status,to_status,actor,note)
            VALUES($1,'pending_payment','expired','system','Payment setup could not be completed')`, [reservedOrder.id]);
        }
      } catch (cleanupError) {
        console.error("[orders] reservation_cleanup_failed", safeErrorCode(cleanupError));
      }
    }
    if (error instanceof Error && error.name === "OrderPricingError") return jsonError("One or more items changed. Please review your order.", 409);
    console.error("[orders] create_failed", safeErrorCode(error));
    if (reservedOrder) return jsonError("Payment setup is temporarily unavailable. Please try again.", 503);
    return jsonError("We could not start this order. Please try again.", 500);
  } finally {
    if (!clientReleased) await client.release();
  }
}
