# 🔧 Fix: Offers Not Showing Due to Future Start Times

## Problem Identified ✅

The offer popup is working correctly! The issue is that **3 out of 4 restaurants have offers that haven't started yet**:

| Restaurant | Offer Title | Status | Start Time (UTC) | Start Time (IST) | Reason |
|------------|-------------|--------|------------------|------------------|---------|
| **Bombay Spice House** | 20% Off on Starters | ✅ **SHOWING** | Dec 2, 2026 | Dec 2, 2026 | Started in past |
| Burger King | 20% Off on Pizza | ❌ Not showing | Dec 4, 17:36 | Dec 4, 23:06 | Starts 4.5h from now |
| Momos | christmax | ❌ Not showing | Dec 4, 16:29 | Dec 4, 21:59 | Starts 3.5h from now |
| Thakur | 20% Off on Spaghetti | ❌ Not showing | Dec 4, 23:06 | Dec 5, 04:36 | Starts 10h from now |

**Current Time:** Dec 4, 2026 18:28 IST (12:58 UTC)

## Root Cause

When creating offers in the admin panel, the start time was set to a **future date/time**. The popup only shows offers where:

```typescript
NOW >= starts_at && NOW <= ends_at
```

So offers with `starts_at` in the future won't trigger the popup.

## Solution Options

### Option 1: Wait for Offers to Start ⏰
Just wait for the scheduled start times:
- **Burger King** - Wait until 11:06 PM IST today
- **Momos** - Wait until 9:59 PM IST today  
- **Thakur** - Wait until 4:36 AM IST tomorrow

✅ No action needed, popup will appear automatically when time comes

### Option 2: Update Start Times via Admin Panel 🎛️

For each restaurant:

1. **Login as admin** for that restaurant
2. Go to **Admin → Offers**
3. Click **Edit** on the offer
4. Change **Start Date/Time** to a time in the past (e.g., yesterday or earlier today)
5. Keep **End Date/Time** in the future
6. Click **Save**
7. Visit `/r/{slug}` and the popup should appear! 🎉

### Option 3: Quick Database Fix (Advanced) 🗄️

If you have direct database access, run this SQL to backdate all future offers to start now:

```sql
-- Make all future offers start immediately
UPDATE offers 
SET starts_at = NOW() - INTERVAL '1 hour'
WHERE starts_at > NOW()
  AND is_active = true;
```

Or to fix specific restaurants:

```sql
-- Fix Burger King offer
UPDATE offers 
SET starts_at = NOW() - INTERVAL '1 hour'
WHERE id = 'd8b3bcdb-ec1f-4c2b-832e-712e38fffcf2';

-- Fix Momos offer  
UPDATE offers
SET starts_at = NOW() - INTERVAL '1 hour'
WHERE id = '34bec68f-5a30-4869-87f7-9431808f0df8';

-- Fix Thakur offer
UPDATE offers
SET starts_at = NOW() - INTERVAL '1 hour'
WHERE id = 'ac478168-f6c6-45d4-a313-fe28230dbae1';
```

After running this, clear your browser's session storage and reload any menu page.

### Option 4: Use the Debug API to Monitor 📊

Visit http://localhost:3000/api/debug/offers to see real-time status of all offers:

```json
{
  "summary": {
    "total_restaurants": 4,
    "restaurants_with_active_offers": 1,  // This number will increase as offers start
    "restaurants_without_offers": 0
  },
  "restaurants": [...]
}
```

Refresh this endpoint periodically to see when offers become active.

## Verification Steps

After applying any fix:

1. ✅ Visit http://localhost:3000/api/debug/offers
2. ✅ Check `active_offers` count for each restaurant  
3. ✅ Confirm `starts_at` is in the past
4. ✅ Confirm `ends_at` is in the future
5. ✅ Clear session storage: `sessionStorage.clear()` in browser console
6. ✅ Visit `/r/{slug}` for each restaurant
7. ✅ Wait 800ms after page load
8. ✅ Popup should appear! 🎊

## Prevention: Setting Correct Times

When creating offers in the future:

### For Immediate Display
- **Start Date:** Set to **yesterday** or **1 hour ago**
- **End Date:** Set to desired future date (e.g., 1 week from now)

### For Scheduled Campaigns  
- **Start Date:** Set to exact future date/time you want offer to go live
- **End Date:** Set to when offer should expire
- **Important:** Popup will only appear AFTER start time is reached

### Timezone Awareness
The admin panel likely uses your **local timezone (IST)** but stores in **UTC** in the database. 

If you set:
- Start: "Dec 4, 2026 11:00 PM" in admin (IST)
- Database stores: "Dec 4, 2026 17:30:00+00:00" (UTC)
- Popup shows: When server time passes that UTC timestamp

## Current Status Summary

```
✅ Popup Feature: Working perfectly
✅ Database Schema: Correct
✅ Query Logic: Correct  
✅ UI/Animations: Beautiful and smooth
❌ Offer Start Times: 3/4 restaurants have future start times
```

## Recommended Action

**Choose Option 2** (Update via Admin Panel) for each restaurant:

1. Burger King - Edit offer, change start to "Dec 3, 2026 12:00 AM"
2. Momos - Edit offer, change start to "Dec 3, 2026 12:00 AM"  
3. Thakur - Edit offer, change start to "Dec 3, 2026 12:00 AM"

This will make all offers immediately active while keeping end dates intact.

---

**TL;DR:** The popup works! Offers just haven't started yet. Update start times to the past in admin panel or wait for scheduled times. 🚀
