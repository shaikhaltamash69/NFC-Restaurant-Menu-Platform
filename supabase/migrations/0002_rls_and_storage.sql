-- 0002_rls_and_storage.sql
-- Row Level Security policies, role-protection triggers, and Storage buckets

-- ============================================================================
-- Helper Security Functions
-- ============================================================================
create or replace function public.is_developer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'developer'
  );
$$;

create or replace function public.is_restaurant_member(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_id = rest_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_restaurant_owner(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurant_members
    where restaurant_id = rest_id
      and user_id = auth.uid()
      and member_role = 'owner'
  );
$$;

create or replace function public.is_active_restaurant(rest_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.restaurants
    where id = rest_id and status = 'active'
  );
$$;

-- ============================================================================
-- Role & Permission Guard Triggers
-- ============================================================================
-- Prevent non-developers from escalating their own profiles.role
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null and not public.is_developer() then
      raise exception 'Only developers can change user roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- Prevent staff from editing prices or core item definitions (staff can only toggle is_available)
create or replace function public.guard_staff_item_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.is_developer()
     and not public.is_restaurant_owner(new.restaurant_id) then
    if new.base_price is distinct from old.base_price
       or new.name is distinct from old.name
       or new.category_id is distinct from old.category_id
       or new.status is distinct from old.status
       or new.deleted_at is distinct from old.deleted_at then
      raise exception 'Staff members can only update item availability';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_staff_item_update on public.items;
create trigger trg_guard_staff_item_update
  before update on public.items
  for each row execute function public.guard_staff_item_update();

-- ============================================================================
-- Enable RLS on ALL tables
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.slug_redirects enable row level security;
alter table public.restaurant_members enable row level security;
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
-- PROFILES
-- ============================================================================
create policy "profiles_select_own_or_dev"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_developer());

create policy "profiles_update_own_or_dev"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_developer())
  with check (id = auth.uid() or public.is_developer());

-- ============================================================================
-- RESTAURANTS
-- ============================================================================
create policy "restaurants_public_read_active"
  on public.restaurants for select
  to anon, authenticated
  using (status = 'active' or public.is_restaurant_member(id) or public.is_developer());

create policy "restaurants_owner_update"
  on public.restaurants for update
  to authenticated
  using (public.is_restaurant_owner(id) or public.is_developer())
  with check (public.is_restaurant_owner(id) or public.is_developer());

create policy "restaurants_dev_insert"
  on public.restaurants for insert
  to authenticated
  with check (public.is_developer());

create policy "restaurants_dev_delete"
  on public.restaurants for delete
  to authenticated
  using (public.is_developer());

-- ============================================================================
-- SLUG REDIRECTS
-- ============================================================================
create policy "slug_redirects_public_read"
  on public.slug_redirects for select
  to anon, authenticated
  using (true);

create policy "slug_redirects_dev_write"
  on public.slug_redirects for all
  to authenticated
  using (public.is_developer())
  with check (public.is_developer());

-- ============================================================================
-- RESTAURANT MEMBERS
-- ============================================================================
create policy "restaurant_members_select"
  on public.restaurant_members for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id) or public.is_developer());

create policy "restaurant_members_owner_or_dev_write"
  on public.restaurant_members for all
  to authenticated
  using (public.is_restaurant_owner(restaurant_id) or public.is_developer())
  with check (public.is_restaurant_owner(restaurant_id) or public.is_developer());

-- ============================================================================
-- CATEGORIES
-- ============================================================================
create policy "categories_select"
  on public.categories for select
  to anon, authenticated
  using (
    (is_visible = true and deleted_at is null and public.is_active_restaurant(restaurant_id))
    or public.is_restaurant_member(restaurant_id)
    or public.is_developer()
  );

create policy "categories_owner_or_dev_insert"
  on public.categories for insert
  to authenticated
  with check (public.is_restaurant_owner(restaurant_id) or public.is_developer());

create policy "categories_owner_or_dev_update"
  on public.categories for update
  to authenticated
  using (public.is_restaurant_owner(restaurant_id) or public.is_developer())
  with check (public.is_restaurant_owner(restaurant_id) or public.is_developer());

create policy "categories_owner_or_dev_delete"
  on public.categories for delete
  to authenticated
  using (public.is_restaurant_owner(restaurant_id) or public.is_developer());

-- ============================================================================
-- ITEMS
-- ============================================================================
create policy "items_select"
  on public.items for select
  to anon, authenticated
  using (
    (is_visible = true and status = 'published' and deleted_at is null and public.is_active_restaurant(restaurant_id))
    or public.is_restaurant_member(restaurant_id)
    or public.is_developer()
  );

create policy "items_owner_or_dev_insert"
  on public.items for insert
  to authenticated
  with check (public.is_restaurant_owner(restaurant_id) or public.is_developer());

-- Members (both owner and staff) can update, with staff restricted by trg_guard_staff_item_update
create policy "items_member_or_dev_update"
  on public.items for update
  to authenticated
  using (public.is_restaurant_member(restaurant_id) or public.is_developer())
  with check (public.is_restaurant_member(restaurant_id) or public.is_developer());

create policy "items_owner_or_dev_delete"
  on public.items for delete
  to authenticated
  using (public.is_restaurant_owner(restaurant_id) or public.is_developer());

-- ============================================================================
-- ITEM VARIANTS & ADDONS
-- ============================================================================
create policy "item_variants_select"
  on public.item_variants for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.items i
      where i.id = item_variants.item_id
        and (
          (i.is_visible = true and i.status = 'published' and i.deleted_at is null and public.is_active_restaurant(i.restaurant_id))
          or public.is_restaurant_member(i.restaurant_id)
          or public.is_developer()
        )
    )
  );

create policy "item_variants_owner_or_dev_write"
  on public.item_variants for all
  to authenticated
  using (
    exists (
      select 1 from public.items i
      where i.id = item_variants.item_id
        and (public.is_restaurant_owner(i.restaurant_id) or public.is_developer())
    )
  )
  with check (
    exists (
      select 1 from public.items i
      where i.id = item_variants.item_id
        and (public.is_restaurant_owner(i.restaurant_id) or public.is_developer())
    )
  );

create policy "item_addons_select"
  on public.item_addons for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.items i
      where i.id = item_addons.item_id
        and (
          (i.is_visible = true and i.status = 'published' and i.deleted_at is null and public.is_active_restaurant(i.restaurant_id))
          or public.is_restaurant_member(i.restaurant_id)
          or public.is_developer()
        )
    )
  );

create policy "item_addons_owner_or_dev_write"
  on public.item_addons for all
  to authenticated
  using (
    exists (
      select 1 from public.items i
      where i.id = item_addons.item_id
        and (public.is_restaurant_owner(i.restaurant_id) or public.is_developer())
    )
  )
  with check (
    exists (
      select 1 from public.items i
      where i.id = item_addons.item_id
        and (public.is_restaurant_owner(i.restaurant_id) or public.is_developer())
    )
  );

-- ============================================================================
-- OFFERS & OFFER TARGETS
-- ============================================================================
create policy "offers_select"
  on public.offers for select
  to anon, authenticated
  using (
    (is_active = true and public.is_active_restaurant(restaurant_id))
    or public.is_restaurant_member(restaurant_id)
    or public.is_developer()
  );

create policy "offers_owner_or_dev_write"
  on public.offers for all
  to authenticated
  using (public.is_restaurant_owner(restaurant_id) or public.is_developer())
  with check (public.is_restaurant_owner(restaurant_id) or public.is_developer());

create policy "offer_targets_select"
  on public.offer_targets for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.offers o
      where o.id = offer_targets.offer_id
        and (
          (o.is_active = true and public.is_active_restaurant(o.restaurant_id))
          or public.is_restaurant_member(o.restaurant_id)
          or public.is_developer()
        )
    )
  );

create policy "offer_targets_owner_or_dev_write"
  on public.offer_targets for all
  to authenticated
  using (
    exists (
      select 1 from public.offers o
      where o.id = offer_targets.offer_id
        and (public.is_restaurant_owner(o.restaurant_id) or public.is_developer())
    )
  )
  with check (
    exists (
      select 1 from public.offers o
      where o.id = offer_targets.offer_id
        and (public.is_restaurant_owner(o.restaurant_id) or public.is_developer())
    )
  );

-- ============================================================================
-- DAILY SPECIALS
-- ============================================================================
create policy "daily_specials_select"
  on public.daily_specials for select
  to anon, authenticated
  using (
    public.is_active_restaurant(restaurant_id)
    or public.is_restaurant_member(restaurant_id)
    or public.is_developer()
  );

create policy "daily_specials_member_or_dev_write"
  on public.daily_specials for all
  to authenticated
  using (public.is_restaurant_member(restaurant_id) or public.is_developer())
  with check (public.is_restaurant_member(restaurant_id) or public.is_developer());

-- ============================================================================
-- MENU UPLOADS (Developer Only)
-- ============================================================================
create policy "menu_uploads_dev_only"
  on public.menu_uploads for all
  to authenticated
  using (public.is_developer())
  with check (public.is_developer());

-- ============================================================================
-- MENU VIEWS (Inserts via rate-limited server route using service_role)
-- ============================================================================
create policy "menu_views_member_or_dev_read"
  on public.menu_views for select
  to authenticated
  using (public.is_restaurant_member(restaurant_id) or public.is_developer());

-- ============================================================================
-- AUDIT LOG (Read by own owner/dev; inserts via server/service_role or authenticated dev/owner)
-- ============================================================================
create policy "audit_log_select"
  on public.audit_log for select
  to authenticated
  using (public.is_developer() or public.is_restaurant_owner(restaurant_id));

create policy "audit_log_insert"
  on public.audit_log for insert
  to authenticated
  with check (
    actor_id = auth.uid()
    and (public.is_developer() or public.is_restaurant_member(restaurant_id))
  );

-- ============================================================================
-- STORAGE BUCKETS & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'restaurant-assets',
    'restaurant-assets',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'menu-uploads',
    'menu-uploads',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read for restaurant-assets
create policy "restaurant_assets_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'restaurant-assets');

-- Authenticated upload/update/delete for restaurant-assets scoped by folder = restaurant_id
create policy "restaurant_assets_member_or_dev_write"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'restaurant-assets'
    and (
      public.is_developer()
      or public.is_restaurant_owner((storage.foldername(name))[1]::uuid)
    )
  );

create policy "restaurant_assets_member_or_dev_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'restaurant-assets'
    and (
      public.is_developer()
      or public.is_restaurant_owner((storage.foldername(name))[1]::uuid)
    )
  );

create policy "restaurant_assets_member_or_dev_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'restaurant-assets'
    and (
      public.is_developer()
      or public.is_restaurant_owner((storage.foldername(name))[1]::uuid)
    )
  );

-- Private developer-only access for menu-uploads
create policy "menu_uploads_storage_dev_only"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'menu-uploads' and public.is_developer())
  with check (bucket_id = 'menu-uploads' and public.is_developer());
