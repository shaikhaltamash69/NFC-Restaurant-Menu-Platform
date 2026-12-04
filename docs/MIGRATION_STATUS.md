# Migration Status - Supabase to Neon

**Status**: ✅ **BUILD SUCCESSFUL** - Migration Complete, Ready for Account Setup

## Completed Tasks

### 1. ✅ Database Migration (Neon Postgres)
- Migrated 14 tables from Supabase to Neon Postgres
- Applied RLS policies for all tables
- Seeded demo data (Bombay Spice House restaurant)
- Changed user IDs from UUID to TEXT (Neon Auth compatibility)
- All database queries converted from Supabase client to direct SQL with `pg` driver

### 2. ✅ Authentication Migration (Neon Auth)
- Enabled Neon Auth (Managed Better Auth)
- Configured auth routes and middleware
- Implemented email/password, signup, and magic link flows
- Added `lib/auth/server.ts` and `lib/auth/client.ts`
- Updated login page with Neon Auth flows
- Fixed all auth-related imports and middleware

### 3. ✅ Object Storage Migration (Neon Object Storage)
- Created two buckets:
  - `restaurant-assets` (public_read) - for logos, covers, dish images
  - `menu-uploads` (private) - for menu extraction uploads
- Installed Files SDK with Neon adapter
- Created `lib/storage.ts` with upload/download helpers
- Storage branches with database automatically

### 4. ✅ Server Actions Conversion
- **Admin Actions** (`app/actions/admin.ts`):
  - Categories: saveCategoryAction, deleteCategoryAction, reorderCategoriesAction
  - Items: saveItemAction, updateItemPriceAction (alias: updateItemPriceInlineAction), bulkItemsAction, toggleItemAvailabilityAction, reorderItemsAction
  - Offers: saveOfferAction, deleteOfferAction, toggleOfferAction
  - Daily Specials: saveDailySpecialAction, deleteDailySpecialAction (alias: clearDailySpecialAction)
  - Profile: updateRestaurantProfileAction
  - Staff: inviteStaffMemberAction, removeStaffMemberAction
  
- **Developer Actions** (`app/actions/dev.ts`):
  - Restaurants: createRestaurantAction, updateRestaurantSlugAction
  - Impersonation: impersonateRestaurantAction, exitImpersonationAction
  - Staff: inviteStaffMemberAction
  - Menu Import: importExtractedMenuAction (alias: importMenuDraftsAction), publishDraftItemsAction

### 5. ✅ Component Fixes
- Fixed all TypeScript type errors in components
- Updated component calls to match action schemas
- Fixed Next.js 16 `updateTag` usage (replaced `revalidateTag`)
- Removed unsupported fields from action calls

### 6. ✅ Build Verification
- Build passes with 20 routes
- TypeScript compilation successful
- All action exports verified and working

## Environment Variables

Required variables in `.env.local`:
```env
DATABASE_URL=                  # Pooled connection (from Neon)
DATABASE_URL_UNPOOLED=        # Direct connection (from Neon)
NEON_AUTH_BASE_URL=           # Auth endpoint (from Neon)
NEON_AUTH_COOKIE_SECRET=      # Generated secret
NEON_AUTH_JWKS_URL=           # JWKS endpoint (from Neon)
AWS_ACCESS_KEY_ID=            # S3 credentials (from Neon)
AWS_SECRET_ACCESS_KEY=        # S3 credentials (from Neon)
AWS_ENDPOINT_URL_S3=          # S3 endpoint (from Neon)
AWS_REGION=                   # e.g., aws-us-east-2
```

## Next Steps - Account Setup

### Step 1: Start the Development Server
```bash
npm run dev
```

### Step 2: Create User Accounts
Both users need to sign up at `http://localhost:3000/login`:

1. **Developer Account**: altamashshaikh0069@gmail.com
   - Click "Sign up" tab
   - Enter email and create password
   - Complete signup

2. **Admin Account**: altamashhh69@gmail.com
   - Click "Sign up" tab
   - Enter email and create password
   - Complete signup

### Step 3: Promote Developer Account
After signup, run the promotion script:
```bash
npx tsx scripts/promote-developer.ts altamashshaikh0069@gmail.com
```

This will:
- Change role from 'user' to 'developer' in the database
- Grant access to `/dev` console
- Allow restaurant creation and management

### Step 4: Link Admin to Restaurant
The admin account needs to be added to a restaurant. Two options:

**Option A: Use Developer Console**
1. Login as developer (altamashshaikh0069@gmail.com)
2. Go to `/dev`
3. Find the "Bombay Spice House" restaurant
4. Click "Manage Staff"
5. Invite altamashhh69@gmail.com as "owner"

**Option B: Direct Database Update**
```bash
npx tsx -e "
import { getDb } from './lib/db/index.js';
const db = getDb();
const result = await db.query(
  'SELECT id FROM public.profiles WHERE email = \$1',
  ['altamashhh69@gmail.com']
);
const userId = result.rows[0].id;
const restResult = await db.query(
  'SELECT id FROM public.restaurants WHERE slug = \$1',
  ['bombay-spice-house']
);
const restaurantId = restResult.rows[0].id;
await db.query(
  'INSERT INTO public.restaurant_members (restaurant_id, user_id, role) VALUES (\$1, \$2, \$3)',
  [restaurantId, userId, 'owner']
);
console.log('Admin linked to restaurant');
process.exit(0);
"
```

### Step 5: Verify Access
1. **Developer**: Login and access `/dev` - should see restaurant management console
2. **Admin**: Login and access `/admin` - should see Bombay Spice House dashboard

## Testing Checklist

After account setup, test these flows:

### Admin Dashboard (`/admin`)
- [ ] View dashboard with analytics
- [ ] Set today's special
- [ ] View/edit restaurant profile
- [ ] Upload logo/cover images
- [ ] Manage menu categories
- [ ] Add/edit menu items with images
- [ ] Create offers
- [ ] Invite staff members
- [ ] View audit logs

### Developer Console (`/dev`)
- [ ] View all restaurants
- [ ] Create new restaurant
- [ ] Impersonate restaurant (access `/admin` as that restaurant)
- [ ] Edit restaurant slug
- [ ] Upload menu for extraction
- [ ] Import menu items
- [ ] Publish draft items

### Public Menu (`/r/bombay-spice-house`)
- [ ] View menu
- [ ] See today's special
- [ ] Filter by category
- [ ] View item details
- [ ] See active offers
- [ ] Track analytics (NFC/QR/direct)

## Known Issues / Warnings

1. **API Profile Route Warning**: During build, `/api/profile` shows a prerendering warning. This is expected - the route is dynamic and won't be prerendered in production.

2. **SSL Mode Warning**: The `pg` driver shows a warning about SSL modes. This is informational and doesn't affect functionality. To suppress:
   - Add `?sslmode=verify-full` to connection strings, OR
   - Add `?uselibpqcompat=true&sslmode=require` for libpq compatibility

## Files Changed

### New Files
- `lib/auth/server.ts` - Neon Auth server config
- `lib/auth/client.ts` - Browser auth client
- `lib/auth-context.ts` - Admin context helpers
- `lib/db/index.ts` - Postgres connection pools
- `lib/storage.ts` - Files SDK with Neon adapter
- `lib/audit.ts` - Audit logging
- `migrations/001_neon_schema.sql` - Database schema
- `migrations/002_rls_policies.sql` - Row-level security
- `migrations/003_seed_data_simple.sql` - Demo data
- `scripts/migrate.ts` - Migration runner
- `scripts/promote-developer.ts` - Developer promotion script

### Modified Files
- `app/actions/admin.ts` - Converted all Supabase queries to SQL
- `app/actions/dev.ts` - Converted all Supabase queries to SQL
- `app/login/login-form.tsx` - Rewritten for Neon Auth
- `proxy.ts` - Updated for Neon Auth middleware
- `lib/menu-data.ts` - SQL queries for public menu
- `app/api/track/route.ts` - SQL insert for analytics
- `app/api/profile/route.ts` - User profile lookup
- All admin and dev components - Fixed action call signatures

### Backup Files
- `app/actions/admin-old-supabase.ts.bak`
- `app/actions/dev-old-supabase.ts.bak`

## Deployment Notes

When deploying to production:

1. **Environment Variables**: Add all Neon variables to your hosting provider
2. **Trusted Domains**: Add production domain to Neon Auth:
   ```bash
   neon neon-auth domain add https://yourdomain.com
   ```
3. **Custom SMTP**: For production email (verification, magic links), configure custom SMTP in Neon Console
4. **OAuth Apps**: If using social login, add production redirect URLs to OAuth apps
5. **Database Backups**: Neon provides automatic backups and point-in-time restore

## Support Resources

- **Neon Docs**: https://neon.com/docs
- **Neon Auth Guide**: https://neon.com/docs/auth
- **Object Storage Guide**: https://neon.com/docs/storage
- **Better Auth Docs**: https://www.better-auth.com/docs

---

**Migration Completed**: January 2025
**Build Status**: ✅ Successful (20 routes)
**Next Action**: Create user accounts and test admin/developer flows
