-- 001_neon_schema.sql
-- NFC Restaurant Menu Platform - Neon Auth Compatible Schema

-- Enable required extensions
create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- Users & Roles
-- ============================================================================
-- Note: Neon Auth stores users in neon_auth.user (managed)
-- We store additional profile data and roles in public.profiles

create table if not exists public.profiles (
  id text primary key, -- Neon Auth user IDs are text, not UUID
  full_name text,
  phone text,
  email text,
  role text not null default 'owner' check (role in ('developer', 'owner', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Restaurants & Membership
-- ============================================================================
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  cuisine text[] not null default '{}',
  logo_url text,
  cover_url text,
  address text,
  city text,
  phone text,
  whatsapp text,
  google_maps_url text,
  instagram_url text,
  website_url text,
  opening_hours jsonb not null default '{}'::jsonb,
  theme jsonb not null default '{"primary":"#d97706","font":"inter"}'::jsonb,
  currency text not null default 'INR',
  status text not null default 'draft' check (status in ('draft', 'active', 'suspended')),
  show_sold_out boolean not null default true,
  created_by text references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurants_slug on public.restaurants(slug);
create index if not exists idx_restaurants_status on public.restaurants(status);

create trigger trg_restaurants_updated_at
  before update on public.restaurants
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Restaurant Members (staff/owner assignments)
-- ============================================================================
create table if not exists public.restaurant_members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  member_role text not null default 'staff' check (member_role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);

create index if not exists idx_restaurant_members_user_id on public.restaurant_members(user_id);

-- ============================================================================
-- Slug Redirects (keep old slugs working after rename)
-- ============================================================================
create table if not exists public.slug_redirects (
  old_slug text primary key,
  new_slug text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Menu Structure
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  name_i18n jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  available_from time,
  available_to time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_restaurant_sort on public.categories(restaurant_id, sort_order);

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  name_i18n jsonb not null default '{}'::jsonb,
  description text,
  description_i18n jsonb not null default '{}'::jsonb,
  base_price numeric(10,2) not null,
  image_url text,
  diet text check (diet in ('veg', 'non_veg', 'egg', 'vegan')),
  spice_level int check (spice_level between 0 and 5),
  tags text[] not null default '{}',
  allergens text[] not null default '{}',
  is_available boolean not null default true,
  is_visible boolean not null default true,
  sort_order int not null default 0,
  status text not null default 'published' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_items_restaurant on public.items(restaurant_id);
create index if not exists idx_items_category_sort on public.items(category_id, sort_order);
create index if not exists idx_items_status on public.items(restaurant_id, status);

create trigger trg_items_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Item Variants (sizes, portions)
-- ============================================================================
create table if not exists public.item_variants (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  label text not null,
  price numeric(10,2) not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_item_variants_item on public.item_variants(item_id, sort_order);

-- ============================================================================
-- Item Add-ons (optional extras)
-- ============================================================================
create table if not exists public.item_addons (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Offers & Discounts
-- ============================================================================
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null,
  description text,
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(10,2) not null check (discount_value >= 0),
  scope text not null check (scope in ('all', 'category', 'items')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offers_restaurant_active on public.offers(restaurant_id, is_active);

create trigger trg_offers_updated_at
  before update on public.offers
  for each row execute function public.set_updated_at();

create table if not exists public.offer_targets (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  item_id uuid references public.items(id) on delete cascade,
  constraint check_target_type check (
    (category_id is not null and item_id is null) or
    (category_id is null and item_id is not null) or
    (category_id is null and item_id is null)
  )
);

create index if not exists idx_offer_targets_offer on public.offer_targets(offer_id);

-- ============================================================================
-- Daily Specials
-- ============================================================================
create table if not exists public.daily_specials (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  title text,
  description text,
  image_url text,
  valid_date date not null default current_date,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_daily_specials_restaurant_date on public.daily_specials(restaurant_id, valid_date);

create trigger trg_daily_specials_updated_at
  before update on public.daily_specials
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Menu Digitization (Developer Tool)
-- ============================================================================
create table if not exists public.menu_uploads (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  file_url text not null,
  file_type text not null,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'extracted', 'imported', 'failed')),
  extracted_json jsonb,
  error text,
  uploaded_by text references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_uploads_restaurant on public.menu_uploads(restaurant_id);

create trigger trg_menu_uploads_updated_at
  before update on public.menu_uploads
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Analytics
-- ============================================================================
create table if not exists public.menu_views (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  source text check (source in ('nfc', 'qr', 'direct')),
  user_agent text
);

create index if not exists idx_menu_views_restaurant_time on public.menu_views(restaurant_id, viewed_at desc);

-- ============================================================================
-- Audit Log
-- ============================================================================
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id text references public.profiles(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_log_restaurant on public.audit_log(restaurant_id, created_at desc);
create index if not exists idx_audit_log_actor on public.audit_log(actor_id, created_at desc);
