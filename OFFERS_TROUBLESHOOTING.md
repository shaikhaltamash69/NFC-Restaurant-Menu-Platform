# 🎯 Offers Popup Troubleshooting Guide

## Why is the popup only showing on one restaurant?

### Root Cause: Restaurant-Specific Offers
**Offers are tied to individual restaurants**, not shared globally across all restaurants in your platform.

When you create an offer in the admin panel, it's only attached to **the restaurant you're currently managing**.

## How the System Works

### Database Structure
```sql
CREATE TABLE offers (
  id UUID PRIMARY KEY,
  restaurant_id UUID REFERENCES restaurants(id),  -- ⚠️ Each offer belongs to ONE restaurant
  title TEXT,
  discount_type TEXT,  -- 'percent' or 'flat'
  discount_value NUMERIC,
  scope TEXT,          -- 'all', 'category', or 'items'
  starts_at TIMESTAMP,
  ends_at TIMESTAMP,
  is_active BOOLEAN,
  ...
);
```

### Query Logic (from `lib/menu-data.ts`)
```typescript
// Fetches offers for ONLY this specific restaurant
const offersResult = await db.query(
  `SELECT o.*, ... 
   FROM public.offers o
   WHERE o.restaurant_id = $1  -- ⚠️ Filtered by restaurant
     AND o.is_active = true
   ...`,
  [restaurant.id]  // Current restaurant's ID
);
```

### Popup Display Logic
```typescript
// Popup only shows when activeOffers.length > 0
{!isPreview && (
  <OfferAnnouncement
    offers={activeOffers}  // Only offers for THIS restaurant
    restaurantName={restaurant.name}
  />
)}
```

## ✅ Solution: Add Offers to Each Restaurant

### Step 1: Identify Which Restaurant Has Offers
Currently, only **"burger-king"** (or whichever slug showed the popup) has active offers in the database.

### Step 2: Add Offers to Other Restaurants

For **each restaurant** you want to show the popup on:

1. **Login as admin** for that specific restaurant
2. **Navigate to** `/admin/offers` (or use the Offers menu in admin panel)
3. **Click "Create New Offer"**
4. **Fill in the offer details**:
   - Title: e.g., "Weekend Special - 20% Off"
   - Description: e.g., "Valid on all dine-in orders this weekend"
   - Discount Type: Percent or Flat
   - Discount Value: e.g., 20 (for 20%) or 100 (for ₹100 off)
   - Scope: All Items / Specific Categories / Specific Items
   - Start Date/Time: When offer becomes active
   - End Date/Time: When offer expires
   - Is Active: ✅ Checked
5. **Save the offer**

### Step 3: Verify the Popup

1. Visit that restaurant's menu page: `/r/{slug}`
2. Wait 800ms after page load
3. The popup should appear! 🎉

## Quick Test: Check Which Restaurants Have Offers

You can quickly check offer status by:

1. **Visit each menu page** manually:
   - http://localhost:3000/r/momo
   - http://localhost:3000/r/burger-king
   - http://localhost:3000/r/thakur
   - etc.

2. **Check the admin panel** for each restaurant:
   - Switch restaurant context in admin
   - Go to Offers page
   - See how many offers exist and which are active

## Why This Design Makes Sense

### Business Logic
- **Different restaurants = different promotions**
  - Burger King might run "Buy 1 Get 1 Free Whopper"
  - Momo Place might run "10% off on orders above ₹500"
  - Each restaurant controls their own marketing

- **Independent operations**
  - Restaurant A's owner can't edit Restaurant B's offers
  - Each business manages their own campaigns
  - Offers tied to specific menu items/categories per restaurant

### Multi-tenancy
Your platform is a **multi-restaurant system** where:
- Each restaurant has their own menu
- Each restaurant has their own offers
- Each restaurant has their own admin access
- Data isolation for security and independence

## Common Scenarios

### Scenario 1: "I want all restaurants to show the same offer"
❌ Not supported automatically — this is intentional for security and independence

✅ **Solution**: Create the same offer separately for each restaurant
- Go to Restaurant A → Admin → Offers → Create offer
- Go to Restaurant B → Admin → Offers → Create same offer
- Repeat for each restaurant

### Scenario 2: "I want a platform-wide promotion"
❌ Not natively supported (would require new feature: "Global Offers")

✅ **Workaround**: 
1. Create offer for each restaurant manually (tedious but works)
2. OR: Build a "Copy Offer to All Restaurants" admin tool (future enhancement)

### Scenario 3: "Burger King popup works, but Momo doesn't"
✅ **This is expected behavior!**
- Burger King has offers in the database → popup shows
- Momo doesn't have offers → popup doesn't show
- Add offers to Momo's restaurant account

## Verification Checklist

For each restaurant where you want the popup:

- [ ] Restaurant is **active** (status = 'active')
- [ ] At least one offer exists in `offers` table with `restaurant_id` matching this restaurant
- [ ] Offer `is_active = true`
- [ ] Offer `starts_at` is in the past
- [ ] Offer `ends_at` is in the future
- [ ] Visit `/r/{slug}` and wait 800ms
- [ ] Popup appears! 🎉

## Database Query to Check Offers

If you have direct database access, run:

```sql
-- See which restaurants have active offers
SELECT 
  r.name,
  r.slug,
  COUNT(o.id) as active_offer_count
FROM restaurants r
LEFT JOIN offers o ON r.id = o.restaurant_id 
  AND o.is_active = true 
  AND o.starts_at <= NOW() 
  AND o.ends_at >= NOW()
GROUP BY r.id, r.name, r.slug
ORDER BY active_offer_count DESC, r.name;
```

This will show:
- Which restaurants have active offers
- How many offers each has
- Which restaurants need offers added

## Summary

🎯 **The popup IS working correctly!**

It's showing on burger-king because that restaurant has active offers.

It's NOT showing on others because they don't have offers yet.

✅ **Action Required**: Add offers through the admin panel for each restaurant you want to show the popup on.

---

**Still stuck?** Check:
1. Are you logged into the correct restaurant account in admin?
2. Did you save the offer and mark it as "Active"?
3. Are the start/end dates correct (current time falls within the range)?
4. Did you clear session storage (`sessionStorage.clear()`) if testing repeatedly?
