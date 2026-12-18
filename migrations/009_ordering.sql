-- Phase 1 online ordering. This migration is intentionally not applied by this change.
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS ordering_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ordering_accept_minutes integer NOT NULL DEFAULT 5 CHECK (ordering_accept_minutes BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS ordering_pending_minutes integer NOT NULL DEFAULT 10 CHECK (ordering_pending_minutes BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS ordering_prep_minutes integer NOT NULL DEFAULT 10 CHECK (ordering_prep_minutes BETWEEN 0 AND 240),
  ADD COLUMN IF NOT EXISTS ordering_slot_minutes integer NOT NULL DEFAULT 10 CHECK (ordering_slot_minutes BETWEEN 5 AND 60),
  ADD COLUMN IF NOT EXISTS ordering_slot_capacity integer NOT NULL DEFAULT 6 CHECK (ordering_slot_capacity BETWEEN 1 AND 100),
  ADD COLUMN IF NOT EXISTS ordering_open_time time,
  ADD COLUMN IF NOT EXISTS ordering_close_time time,
  ADD COLUMN IF NOT EXISTS ordering_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ordering_policy text,
  ADD COLUMN IF NOT EXISTS ordering_packaging_fee_paise integer NOT NULL DEFAULT 0 CHECK (ordering_packaging_fee_paise >= 0);

UPDATE public.restaurants SET ordering_policy =
  'Free cancellation before the restaurant accepts your order. Cancellations after acceptance are not refundable. If the restaurant rejects your order or does not accept it within the stated acceptance window, the payment will be refunded automatically. Refunds usually take 5–7 working days to appear in the original payment account.'
WHERE ordering_policy IS NULL;
ALTER TABLE public.restaurants ALTER COLUMN ordering_policy SET DEFAULT
  'Free cancellation before the restaurant accepts your order. Cancellations after acceptance are not refundable. If the restaurant rejects your order or does not accept it within the stated acceptance window, the payment will be refunded automatically. Refunds usually take 5–7 working days to appear in the original payment account.';
ALTER TABLE public.restaurants ALTER COLUMN ordering_policy SET NOT NULL;

-- Existing add-ons were restaurant-wide. Ordering needs a stable item association
-- so a client cannot attach another item's extras to an order.
ALTER TABLE public.item_addons
  ADD COLUMN IF NOT EXISTS item_id uuid REFERENCES public.items(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS item_addons_item_idx ON public.item_addons (item_id);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  order_day date NOT NULL,
  order_number integer NOT NULL CHECK (order_number > 0),
  public_token text NOT NULL UNIQUE,
  pickup_code char(4) NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN (
    'pending_payment', 'paid', 'accepted', 'preparing', 'ready', 'picked_up',
    'rejected', 'expired', 'cancelled', 'refund_pending', 'refunded', 'refund_failed'
  )),
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise integer NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  packaging_fee_paise integer NOT NULL DEFAULT 0 CHECK (packaging_fee_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  pickup_at timestamptz NOT NULL,
  pending_expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  accept_deadline timestamptz,
  accepted_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  rejected_reason text,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (discount_paise <= subtotal_paise),
  CHECK (total_paise = subtotal_paise - discount_paise + packaging_fee_paise)
);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pending_expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes');
CREATE UNIQUE INDEX IF NOT EXISTS orders_daily_number_unique_idx ON public.orders (restaurant_id, order_day, order_number);
CREATE INDEX IF NOT EXISTS orders_restaurant_status_created_idx
  ON public.orders (restaurant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_restaurant_pickup_status_idx
  ON public.orders (restaurant_id, pickup_at, status);
CREATE INDEX IF NOT EXISTS orders_pending_deadline_idx
  ON public.orders (accept_deadline) WHERE status = 'paid';
CREATE INDEX IF NOT EXISTS orders_pending_payment_created_idx
  ON public.orders (created_at) WHERE status = 'pending_payment';
CREATE INDEX IF NOT EXISTS orders_pending_payment_expiry_idx
  ON public.orders (pending_expires_at) WHERE status = 'pending_payment';
CREATE INDEX IF NOT EXISTS orders_pending_phone_expiry_idx
  ON public.orders (restaurant_id, customer_phone, pending_expires_at) WHERE status = 'pending_payment';
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  name_snapshot text NOT NULL,
  variant_snapshot text,
  addons_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  unit_price_paise integer NOT NULL CHECK (unit_price_paise >= 0),
  qty integer NOT NULL CHECK (qty BETWEEN 1 AND 20),
  line_total_paise integer NOT NULL CHECK (line_total_paise = unit_price_paise * qty)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON public.order_items (order_id);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor text NOT NULL CHECK (actor IN ('system', 'customer', 'kitchen', 'gateway')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_created_idx ON public.order_events (order_id, created_at);
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.restaurant_order_counters (
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_day date NOT NULL,
  next_number integer NOT NULL DEFAULT 1 CHECK (next_number > 0),
  PRIMARY KEY (restaurant_id, order_day)
);
ALTER TABLE public.restaurant_order_counters ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider = 'razorpay'),
  provider_order_id text UNIQUE,
  provider_payment_id text UNIQUE,
  status text NOT NULL CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  raw_event_ids text[] NOT NULL DEFAULT '{}',
  refund_id text,
  refund_status text CHECK (refund_status IN ('pending', 'processed', 'failed')),
  refund_error_code text,
  refund_attempt_count integer NOT NULL DEFAULT 0 CHECK (refund_attempt_count BETWEEN 0 AND 5),
  refund_next_attempt_at timestamptz,
  refund_manual_required boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_refund_retry_idx
  ON public.payments (refund_status, updated_at) WHERE refund_status IN ('pending', 'failed');
CREATE UNIQUE INDEX IF NOT EXISTS payments_refund_id_unique_idx ON public.payments (refund_id) WHERE refund_id IS NOT NULL;
ALTER TABLE public.payments ALTER COLUMN provider_order_id DROP NOT NULL;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS refund_attempt_count integer NOT NULL DEFAULT 0 CHECK (refund_attempt_count BETWEEN 0 AND 5);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS refund_next_attempt_at timestamptz;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS refund_manual_required boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS payments_refund_next_attempt_idx
  ON public.payments (refund_next_attempt_at) WHERE refund_status='failed' AND refund_attempt_count < 5 AND refund_manual_required=false;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.restaurant_payment_credentials (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider = 'razorpay'),
  key_id_enc text NOT NULL,
  key_secret_enc text NOT NULL,
  webhook_secret_enc text NOT NULL,
  created_by text REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.restaurant_payment_credentials ENABLE ROW LEVEL SECURITY;

-- Distributed, pseudonymous request buckets for public ordering. Raw IP addresses are never stored.
CREATE TABLE IF NOT EXISTS public.order_rate_limits (
  subject_hash char(64) NOT NULL,
  bucket_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (subject_hash, bucket_start)
);
CREATE INDEX IF NOT EXISTS order_rate_limits_bucket_idx ON public.order_rate_limits (bucket_start);
ALTER TABLE public.order_rate_limits ENABLE ROW LEVEL SECURITY;
