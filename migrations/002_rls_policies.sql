-- 002_rls_policies.sql
-- Row Level Security for Neon Auth

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.slug_redirects enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_variants enable row level security;
alter table public.item_addons enable row level security;
alter table public.offers enable row level security;
alter table public.offer_targets enable row level security;
alter table public.daily_specials enable row level security;
alter table public.menu_uploads enable row level security;
alter table public.menu_views enable row level security;
alter table public.audit_log enable row level security;

-- ============================================================================
-- Helper Functions for Auth
-- ============================================================================

-- Get current user ID from JWT (Neon Auth sets this in the session)
create or replace function public.current_user_id()
returns text
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::text;
$$;

-- Check if current user is a developer
create or replace function public.is_developer()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = public.current_user_id()
      and role = 'developer'
  );
$$;

-- Check if current user is a member of a restaurant
create or replace function public.is_restaurant_member(restaurant_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_members.restaurant_id = $1
      and user_id = public.current_user_id()
  );
$$;

-- Check if current user is owner of a restaurant
create or replace function public.is_restaurant_owner(restaurant_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_members.restaurant_id = $1
      and user_id = public.current_user_id()
      and member_role = 'owner'
  );
$$;

-- ============================================================================
-- Profiles
-- ============================================================================

-- Users can read their own profile; developers can read all
create policy "profiles_select"
  on public.profiles for select
  using (
    id = public.current_user_id() or public.is_developer()
  );

-- Users can update their own profile (but not role)
create policy "profiles_update"
  on public.profiles for update
  using (id = public.current_user_id())
  with check (
    id = public.current_user_id()
    -- Prevent non-developers from changing their role
    and (role = (select role from public.profiles where id = public.current_user_id()))
  );

-- Only developers can insert profiles
create policy "profiles_insert"
  on public.profiles for insert
  with check (public.is_developer());

-- ============================================================================
-- Restaurants
-- ============================================================================

-- Public can read active restaurants
create policy "restaurants_public_select"
  on public.restaurants for select
  using (status = 'active');

-- Members can read their restaurants regardless of status
create policy "restaurants_member_select"
  on public.restaurants for select
  using (public.is_restaurant_member(id));

-- Developers can read all restaurants
create policy "restaurants_developer_select"
  on public.restaurants for select
  using (public.is_developer());

-- Owners can update their restaurants
create policy "restaurants_update"
  on public.restaurants for update
  using (public.is_restaurant_owner(id))
  with check (public.is_restaurant_owner(id));

-- Developers can insert and delete restaurants
create policy "restaurants_developer_insert"
  on public.restaurants for insert
  with check (public.is_developer());

create policy "restaurants_developer_delete"
  on public.restaurants for delete
  using (public.is_developer());

-- ============================================================================
-- Restaurant Members
-- ============================================================================

create policy "restaurant_members_select"
  on public.restaurant_members for select
  using (
    public.is_restaurant_member(restaurant_id) or
    public.is_developer()
  );

create policy "restaurant_members_owner_insert"
  on public.restaurant_members for insert
  with check (
    public.is_restaurant_owner(restaurant_id) or
    public.is_developer()
  );

create policy "restaurant_members_owner_delete"
  on public.restaurant_members for delete
  using (
    public.is_restaurant_owner(restaurant_id) or
    public.is_developer()
  );

-- ============================================================================
-- Slug Redirects (public read, developer write)
-- ============================================================================

create policy "slug_redirects_public_select"
  on public.slug_redirects for select
  using (true);

create policy "slug_redirects_developer_all"
  on public.slug_redirects for all
  using (public.is_developer());

-- ============================================================================
-- Categories, Items, Variants, Add-ons
-- ============================================================================

-- Public can read published items in active restaurants
create policy "categories_public_select"
  on public.categories for select
  using (
    exists (
      select 1 from public.restaurants
      where id = restaurant_id and status = 'active'
    )
  );

create policy "categories_member_all"
  on public.categories for all
  using (public.is_restaurant_member(restaurant_id));

create policy "items_public_select"
  on public.items for select
  using (
    status = 'published' and
    exists (
      select 1 from public.restaurants
      where id = restaurant_id and status = 'active'
    )
  );

create policy "items_member_all"
  on public.items for all
  using (public.is_restaurant_member(restaurant_id));

create policy "item_variants_public_select"
  on public.item_variants for select
  using (
    exists (
      select 1 from public.items
      where items.id = item_id
        and status = 'published'
        and exists (
          select 1 from public.restaurants
          where restaurants.id = items.restaurant_id and status = 'active'
        )
    )
  );

create policy "item_variants_member_all"
  on public.item_variants for all
  using (
    exists (
      select 1 from public.items
      where items.id = item_id
        and public.is_restaurant_member(items.restaurant_id)
    )
  );

create policy "item_addons_public_select"
  on public.item_addons for select
  using (
    exists (
      select 1 from public.restaurants
      where id = restaurant_id and status = 'active'
    )
  );

create policy "item_addons_member_all"
  on public.item_addons for all
  using (public.is_restaurant_member(restaurant_id));

-- ============================================================================
-- Offers & Targets
-- ============================================================================

create policy "offers_public_select"
  on public.offers for select
  using (
    is_active and
    exists (
      select 1 from public.restaurants
      where id = restaurant_id and status = 'active'
    )
  );

create policy "offers_member_all"
  on public.offers for all
  using (public.is_restaurant_member(restaurant_id));

create policy "offer_targets_public_select"
  on public.offer_targets for select
  using (
    exists (
      select 1 from public.offers
      where offers.id = offer_id
        and is_active
        and exists (
          select 1 from public.restaurants
          where restaurants.id = offers.restaurant_id and status = 'active'
        )
    )
  );

create policy "offer_targets_member_all"
  on public.offer_targets for all
  using (
    exists (
      select 1 from public.offers
      where offers.id = offer_id
        and public.is_restaurant_member(offers.restaurant_id)
    )
  );

-- ============================================================================
-- Daily Specials
-- ============================================================================

create policy "daily_specials_public_select"
  on public.daily_specials for select
  using (
    valid_date = current_date and
    (expires_at is null or expires_at > now()) and
    exists (
      select 1 from public.restaurants
      where id = restaurant_id and status = 'active'
    )
  );

create policy "daily_specials_member_all"
  on public.daily_specials for all
  using (public.is_restaurant_member(restaurant_id));

-- ============================================================================
-- Menu Uploads (developer only)
-- ============================================================================

create policy "menu_uploads_developer_all"
  on public.menu_uploads for all
  using (public.is_developer());

-- ============================================================================
-- Menu Views (public insert for tracking, member select)
-- ============================================================================

create policy "menu_views_public_insert"
  on public.menu_views for insert
  with check (true); -- Rate limiting handled by API route

create policy "menu_views_member_select"
  on public.menu_views for select
  using (
    public.is_restaurant_member(restaurant_id) or
    public.is_developer()
  );

-- ============================================================================
-- Audit Log (member read, system write)
-- ============================================================================

create policy "audit_log_member_select"
  on public.audit_log for select
  using (
    public.is_restaurant_member(restaurant_id) or
    public.is_developer()
  );

-- Audit log inserts are done via service role / server actions
-- No public insert policy needed
