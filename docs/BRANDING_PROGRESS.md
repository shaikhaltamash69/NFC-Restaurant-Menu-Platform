# TapMenu Branding Progress

## Branch: feat/tapmenu-branding

## ✅ Completed (1 commit)

### Commit 1: Brand Foundation `95599dc`
- ✅ Site config (`lib/site-config.ts`) with Vyapaar contact
  - WhatsApp: +91 93721 94085
  - Email: vyapaar.business@gmail.com
  - Product family: LinkCard, TapCard, TapMenu
  - Helper functions for WhatsApp links
- ✅ Vyapaar design tokens (`app/vyapaar-theme.css`)
  - Deep navy: #0a1a33 (primary)
  - Electric blue: #3b82f6 (accents)
  - Gold: #f59e0b (premium accent)
  - Light & dark theme support
  - Platform page utility classes
- ✅ TapMenu logo component (`components/branding/tapmenu-logo.tsx`)
  - SVG NFC wave icon
  - Full lockup with wordmark
  - Animated tap ripple effect
- ✅ Updated root layout metadata
  - Title: "TapMenu by Vyapaar — Tap · Scan · Menu"
  - Description, OG tags, Twitter cards
  - Theme color: #0a1a33 (Vyapaar navy)
- ✅ Favicon, manifest, robots.txt, sitemap

## 🚧 Remaining Work

### Next: Homepage (app/page.tsx) - THE BIG ONE
Marketing page for restaurant owners with:

1. **Sticky nav**
   - Logo, links (How it works, Features, Demo, FAQ)
   - "Owner login" link
   - "Get a quote" button (WhatsApp)

2. **Hero section**
   - Headline: "Your menu, one tap away."
   - Subline: NFC + QR, no app, update anytime
   - CTAs: "See live demo" (links to /r/momo) + "Get a quote" (WhatsApp)
   - Right side: CSS phone mockup showing REAL demo menu
   - Animated tap ripple on NFC stand
   - Trust chips: No app needed, QR backup, Edit anytime

3. **How it works** (3 steps, Vyapaar-style numbered cards)
   - 1. We set up your menu (upload photo, we digitize)
   - 2. We print NFC stand + QR
   - 3. Guests tap, you edit anytime

4. **Features grid**
   - AI menu digitization
   - Offers and countdowns
   - Today's specials
   - Hindi/Marathi/English
   - Diet and spice filters
   - Live analytics (NFC/QR views)
   - Dark mode

5. **Two sides section**
   - For guests: fast, clean
   - For owners: dashboard mock or screenshot

6. **Live demo CTA band** (navy gradient + gold button)

7. **Product family strip**
   - LinkCard, TapCard, TapMenu
   - Links to Vyapaar site

8. **FAQ accordion** (accessible)
   - Does guest need app? (No)
   - What if no NFC? (QR backup)
   - Can I change prices later? (Yes)
   - How much does it cost? (WhatsApp quote)
   - Who owns the data? (You do)

9. **Footer**
   - Vyapaar contact (WhatsApp, email)
   - Privacy, Terms links
   - © 2025 Vyapaar

**Requirements:**
- Smooth CSS animations (reduced-motion safe)
- Dark/light toggle
- Lighthouse mobile >= 90
- No layout shift
- Fully responsive (375-1920px)
- Phone mockup shows REAL menu (use demo data)

### After Homepage

#### Login Page
- Branded split layout
- REMOVE public signup
- Show "New restaurant? Request access on WhatsApp"
- Use Vyapaar palette

#### Admin Shell
- Swap logo to TapMenu
- Use Vyapaar palette

#### Dev Shell
- Swap logo to TapMenu
- Use Vyapaar palette

#### Customer Menu Footer
- Add "Powered by TapMenu by Vyapaar" link to homepage

#### Error Pages
- Custom 404 in brand style
- Custom error.tsx in brand style

#### Legal Pages
- `/privacy` - Adapt from Vyapaar, mark TODOs
- `/terms` - Adapt from Vyapaar, mark TODOs

#### Screenshots
Save to `docs/screenshots/branding/`:
- homepage-mobile-375-light.png
- homepage-mobile-375-dark.png
- homepage-tablet-768-light.png
- homepage-tablet-768-dark.png
- homepage-desktop-1440-light.png
- homepage-desktop-1440-dark.png

## Technical Notes

### Vyapaar Palette
From https://myvyapaar.pages.dev/:
- Primary: Deep navy #0a1a33
- Accent: Electric blue #3b82f6
- Premium: Gold #f59e0b
- Fonts: System font stack (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto)

### WhatsApp Links
Format: `https://wa.me/919372194085?text=<encoded>`

Pre-filled messages in `WHATSAPP_MESSAGES` constant:
- getQuote: Request pricing
- requestAccess: Request restaurant access
- support: General help

### Design System
Platform pages use:
- `.platform-page` class
- `--platform-*` CSS variables
- Vyapaar color tokens

Customer menus keep:
- Per-restaurant `--brand` override
- Existing theme system

## Commands
```bash
# From feat/tapmenu-branding branch
npm run typecheck  # ✅ Passes
npm run build      # ✅ Builds successfully
git log --oneline  # 1 commit so far
```
