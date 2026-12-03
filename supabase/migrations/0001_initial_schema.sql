-- 0001_initial_schema.sql
-- NFC Restaurant Menu Platform - Core Multi-Tenant Schema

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
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'owner' check (role in ('developer', 'owner', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile when a new auth user is created.
-- Note: Never trust client user_metadata for 'developer'; always default to 'owner'
-- unless explicitly promoted by a developer/admin SQL script.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
begin
  requested_role := new.raw_user_meta_data ->> 'role';
  if requested_role not in ('owner', 'staff') then
    requested_role := 'owner';
  end if;

  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.phone,
    requested_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurants_slug on public.restaurants(slug);
create index if not exists idx_restaurants_status on public.restaurants(status);

create trigger trg_restaurants_updated_at
  before update on public.restaurants
  for each row execute function public.set_updated_at();

create table if not exists public.slug_redirects (
  id uuid primary key default gen_random_uuid(),
  old_slug text unique not null,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_slug_redirects_old_slug on public.slug_redirects(old_slug);

create trigger trg_slug_redirects_updated_at
  before update on public.slug_redirects
  for each row execute function public.set_updated_at();

create table if not exists public.restaurant_members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null check (member_role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);

create index if not exists idx_restaurant_members_user_id on public.restaurant_members(user_id);

create trigger trg_restaurant_members_updated_at
  before update on public.restaurant_members
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Menu: Categories, Items, Variants, Add-ons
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
  deleted_at timestamptz,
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
  base_price numeric(10, 2) not null check (base_price >= 0),
  image_url text,
  diet text not null default 'veg' check (diet in ('veg', 'non_veg', 'egg', 'vegan')),
  spice_level int check (spice_level between 0 and 3),
  tags text[] not null default '{}',
  allergens text[] not null default '{}',
  is_available boolean not null default true,
  is_visible boolean not null default true,
  sort_order int not null default 0,
  status text not null default 'published' check (status in ('draft', 'published')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_items_restaurant_cat_sort on public.items(restaurant_id, category_id, sort_order);

create trigger trg_items_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

create table if not exists public.item_variants (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  label text not null,
  price numeric(10, 2) not null check (price >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_item_variants_item_id on public.item_variants(item_id, sort_order);

create trigger trg_item_variants_updated_at
  before update on public.item_variants
  for each row execute function public.set_updated_at();

create table if not exists public.item_addons (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  label text not null,
  price numeric(10, 2) not null default 0 check (price >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_item_addons_item_id on public.item_addons(item_id, sort_order);

create trigger trg_item_addons_updated_at
  before update on public.item_addons
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Offers & Daily Specials
-- ============================================================================
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null,
  description text,
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  scope text not null check (scope in ('all', 'category', 'items')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offers_restaurant_active on public.offers(restaurant_id, is_active, starts_at, ends_at);

create trigger trg_offers_updated_at
  before update on public.offers
  for each row execute function public.set_updated_at();

create table if not exists public.offer_targets (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  item_id uuid references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_offer_target_one check (
    (category_id is not null and item_id is null) or
    (category_id is null and item_id is not null)
  )
);

create index if not exists idx_offer_targets_offer_id on public.offer_targets(offer_id);

create trigger trg_offer_targets_updated_at
  before update on public.offer_targets
  for each row execute function public.set_updated_at();

create table if not exists public.daily_specials (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  title text not null,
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
-- Digitization (Developer Only)
-- ============================================================================
create table if not exists public.menu_uploads (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  file_url text not null,
  file_type text not null,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'extracted', 'imported', 'failed')),
  extracted_json jsonb,
  error text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_uploads_restaurant on public.menu_uploads(restaurant_id, created_at desc);

create trigger trg_menu_uploads_updated_at
  before update on public.menu_uploads
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Analytics & Audit
-- ============================================================================
create table if not exists public.menu_views (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  source text not null default 'direct' check (source in ('nfc', 'qr', 'direct')),
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_views_restaurant_viewed_at on public.menu_views(restaurant_id, viewed_at desc);

create trigger trg_menu_views_updated_at
  before update on public.menu_views
  for each row execute function public.set_updated_at();

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_audit_log_restaurant_created on public.audit_log(restaurant_id, created_at desc);

create trigger trg_audit_log_updated_at
  before update on public.audit_log
  for each row execute function public.set_updated_at();
