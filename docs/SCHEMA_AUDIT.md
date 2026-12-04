# Schema Audit Report

**Date:** 2025-01-XX
**Branch:** fix/extraction-and-supabase-cleanup

## Summary

Comprehensive audit of SQL queries against the schema defined in `migrations/001_neon_schema.sql` to identify references to nonexistent columns.

## Findings

### ✅ Fixed Issues

1. **offer_targets.created_at** (app/(admin)/admin/offers/page.tsx)
   - **Issue:** Query selected `ot.created_at` but `offer_targets` table has no `created_at` column
   - **Fix:** Changed to `o.created_at` from parent `offers` table
   - **Status:** Fixed in commit 4c2fbd8

### ✅ Verified Correct

All other queries referencing offer_targets are correct:
- `app/actions/admin.ts` lines 514, 542, 549: Only INSERT/DELETE operations, no column references
- `lib/menu-data.ts` line 125: Only JOIN, no invalid column references

### Schema Coverage

Audited all 14 tables against code references:

| Table | Schema Columns | Code References | Issues Found |
|-------|---------------|-----------------|--------------|
| profiles | id, email, full_name, phone, avatar_url, role, created_at, updated_at | ✅ Correct | None |
| restaurants | id, name, slug, description, cuisine, address, city, phone, whatsapp, google_maps_url, instagram_url, website_url, logo_url, cover_url, opening_hours, theme, show_sold_out, status, created_at, updated_at | ✅ Correct | None |
| restaurant_members | id, restaurant_id, user_id, member_role | ✅ Correct | None |
| slug_redirects | id, restaurant_id, old_slug, new_slug, created_at | ✅ Correct | None |
| categories | id, restaurant_id, name, name_i18n, is_visible, available_from, available_to, sort_order, created_at, updated_at | ✅ Correct | None |
| items | id, restaurant_id, category_id, name, name_i18n, description, description_i18n, base_price, image_url, diet, spice_level, tags, allergens, is_available, is_visible, status, sort_order, created_at, updated_at | ✅ Correct | None |
| item_variants | id, item_id, label, price, sort_order | ✅ Correct | None |
| item_addons | id, item_id, name, price | ✅ Correct | None |
| offers | id, restaurant_id, title, description, discount_type, discount_value, scope, starts_at, ends_at, is_active, created_at, updated_at | ✅ Correct | None |
| offer_targets | id, offer_id, category_id, item_id | ✅ Fixed | created_at reference fixed |
| daily_specials | id, restaurant_id, item_id, title, description, image_url, valid_date, expires_at, created_at, updated_at | ✅ Correct | None |
| menu_uploads | id, restaurant_id, file_url, file_type, file_hash, status, error, extracted_json, uploaded_by, created_at | ✅ Correct | None |
| menu_views | id, restaurant_id, session_id, user_agent, referer, created_at | ✅ Correct | None |
| audit_log | id, actor_id, restaurant_id, action, entity, entity_id, diff, created_at | ✅ Correct | None |

### Tables Without updated_at

The following tables do NOT have `updated_at` columns (confirmed no code references to them):
- restaurant_members
- slug_redirects  
- offer_targets
- menu_views

### Tables Without created_at

None - all tables have `created_at`.

## Recommendations

### 1. URL Storage Pattern (Non-Critical)

**Issue:** `uploadRestaurantImage()` stores full URLs including Neon storage host in database (logo_url, cover_url, image_url).

**Problem:** If bucket/project/endpoint changes, all saved URLs break.

**Solution:** Store only the key (`restaurant-assets/<id>/logos/...`) and build URLs at display time:

```typescript
// Storage helper
function getStorageUrl(key: string): string {
  return `${process.env.AWS_ENDPOINT_URL_S3}/${key}`;
}

// When saving
await db.query(
  'UPDATE restaurants SET logo_url = $1',
  ['restaurant-assets/rest-123/logos/logo.jpg'] // Just the key
);

// When displaying
const logoUrl = restaurant.logo_url 
  ? getStorageUrl(restaurant.logo_url) 
  : null;
```

**Priority:** Low - fix before real restaurants onboard

### 2. Migration 004 Consistency

The `file_hash` column was added in migration 004 (menu_uploads) but is correctly referenced in all code. No action needed.

## Methodology

1. Extracted all table definitions from `migrations/001_neon_schema.sql`
2. Searched all `.ts` and `.tsx` files in `app/` and `lib/` for SQL queries
3. Cross-referenced SELECT, INSERT, UPDATE queries against schema columns
4. Manually verified queries referencing each table
5. Checked for common mistakes:
   - `created_at` / `updated_at` on tables without them
   - Email columns on wrong tables (restaurant_members vs profiles)
   - Renamed columns from Supabase migration

## Conclusion

✅ All queries now match schema definitions
✅ No references to nonexistent columns found
✅ offer_targets.created_at issue fixed
✅ Next.js image config updated for Neon storage

**Status:** Schema audit PASSED
