# Quick Account Setup Guide

## 🚀 Start the Server

```bash
npm run dev
```

The app will be available at: http://localhost:3000

## 👥 Create Accounts

### 1. Developer Account (altamashshaikh0069@gmail.com)

1. Go to: http://localhost:3000/login
2. Click the **"Sign up"** tab
3. Enter:
   - Email: `altamashshaikh0069@gmail.com`
   - Password: (choose a secure password)
4. Click **"Sign Up"**
5. You'll be signed in automatically

### 2. Admin Account (altamashhh69@gmail.com)

1. Go to: http://localhost:3000/login (or sign out first)
2. Click the **"Sign up"** tab
3. Enter:
   - Email: `altamashhh69@gmail.com`
   - Password: (choose a secure password)
4. Click **"Sign Up"**
5. You'll be signed in automatically

## 🔧 Promote Developer Account

After both accounts are created, open a new terminal and run:

```bash
npx tsx scripts/promote-developer.ts altamashshaikh0069@gmail.com
```

Expected output:
```
✅ User role updated to 'developer'
```

## 🏢 Link Admin to Restaurant

You have two options:

### Option A: Using Developer Console (Recommended)

1. Sign in as developer: altamashshaikh0069@gmail.com
2. Navigate to: http://localhost:3000/dev
3. Find "Bombay Spice House" restaurant
4. Click on it to open details
5. Look for staff management section
6. Invite: altamashhh69@gmail.com with role "owner"

### Option B: Direct Database Script

Run this in your terminal:

```bash
npx tsx scripts/link-admin.ts
```

(If this script doesn't exist yet, let me know and I'll create it)

## ✅ Verify Everything Works

### Test Developer Access
1. Sign in as: altamashshaikh0069@gmail.com
2. Go to: http://localhost:3000/dev
3. You should see:
   - List of restaurants
   - Option to create new restaurant
   - Restaurant management tools
   - Digitization studio

### Test Admin Access
1. Sign in as: altamashhh69@gmail.com
2. Go to: http://localhost:3000/admin
3. You should see:
   - Bombay Spice House dashboard
   - Today's special editor
   - Analytics (taps, views)
   - Quick links to menu, offers, profile

### Test Public Menu
1. Go to: http://localhost:3000/r/bombay-spice-house
2. You should see:
   - Restaurant branding
   - Menu categories and items
   - Pricing
   - Diet indicators (veg/non-veg)

## 🎯 Next Actions

Once accounts are set up:

### As Admin (altamashhh69@gmail.com)
- Customize restaurant profile
- Upload logo and cover images
- Edit menu items
- Set daily specials
- Create offers
- Manage staff

### As Developer (altamashshaikh0069@gmail.com)
- Create additional restaurants
- Use impersonation to test admin features
- Upload menu images for extraction
- Monitor all restaurants

## 🔗 Important URLs

- **Login**: http://localhost:3000/login
- **Admin Dashboard**: http://localhost:3000/admin
- **Developer Console**: http://localhost:3000/dev
- **Public Menu**: http://localhost:3000/r/bombay-spice-house

## ❓ Troubleshooting

### "Unauthorized" or "No restaurant access"
- Make sure the admin account is linked to a restaurant
- Run the link-admin script or use developer console to invite

### "Developer access required"
- Make sure you ran the promote-developer script
- Check that the email matches exactly

### Can't sign up
- Check that the development server is running
- Verify `.env.local` has all Neon Auth variables
- Check browser console for errors

### Database connection errors
- Verify `DATABASE_URL` in `.env.local`
- Make sure Neon project is active
- Check network connection

## 📞 Need Help?

Check `MIGRATION_STATUS.md` for:
- Full migration details
- Environment variable setup
- Testing checklist
- Known issues and fixes
