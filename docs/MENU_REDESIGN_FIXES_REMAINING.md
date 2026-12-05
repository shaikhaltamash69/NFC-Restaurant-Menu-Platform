# Menu Redesign - Remaining Fixes

## Completed ✅
1. ✅ Tailwind dark variant now follows data-theme
2. ✅ Price formatting fixed (₹3.60 vs ₹120)

## Remaining Critical Fixes

### FIX 3: Header Overlay & Hero Text Readability
**Problem:** Header sits below hero, restaurant name unreadable on dark cover

**Solution:**
1. Move `<MenuHeader>` BEFORE the hero in menu-viewer-redesign.tsx
2. Make header overlay with `sticky top-0 z-50 h-16 -mb-16`
3. Controls in `bg-black/35 backdrop-blur` pills while over cover
4. After scroll past hero, becomes glass bar with theme colors
5. Use IntersectionObserver on hero instead of scroll listener
6. Hero: logo overlaps with `-mt-10`, but name/cuisine BELOW cover in normal flow
7. Remove `<h1>` from header (use `<p aria-hidden>`), keep only one in hero
8. Fix focus ring: `focus-visible:` only, blur() on click
9. Stronger bottom gradient on cover for better contrast

### FIX 4: Container & Sticky Stack
**Problem:** Inconsistent widths, 3 sticky bars eat screen space

**Solution:**
1. All sections use same container: `mx-auto w-full max-w-2xl px-4`
2. ONLY header and category nav stick
3. Remove `sticky` from FilterBar (search/filters scroll away)
4. CategoryNav: `sticky top-[var(--header-h)] h-[var(--nav-h)]`
5. Sections: `scroll-margin-top: calc(var(--header-h) + var(--nav-h) + 8px)`
6. Category pills: `-mx-4 px-4` for edge-to-edge scroll on mobile
7. Add left/right fade via `mask-image: linear-gradient(...)`
8. Remove `scale-105`, use color/shadow for active state
9. Active pill auto-centers in view
10. Smooth scroll for clicks: `behavior: "smooth"` (but `auto` under prefers-reduced-motion)

### FIX 5: Offer Carousel
**Problem:** No container, hydration mismatch, bad countdown

**Solution:**
1. Wrap in shared container
2. Cards: `-mx-4 px-4 scroll-px-4 snap-x` on mobile, `w-[85%] sm:w-80`
3. Take `now` prop from parent (no `new Date()` in render)
4. Countdown: if ends_at within 24h, show live HH:MM:SS (update every second), else "Ends <date>", else nothing
5. Guard invalid dates
6. Premium feel: gradient from `--brand-soft`, bold badge, subtle border/shadow

### FIX 6: Item Cards
**Problem:** No-image items show ugly grey box, bad hover

**Solution:**
1. If `!item.image_url`: render compact text-only card (no thumbnail box)
   - Price on right, offer badge inline
2. If has image: keep current thumbnail layout
3. Remove `hover:scale-[0.99]`, use `hover:shadow-md` + `active:scale-[0.98]`
4. Cards without descriptions shouldn't leave dead space

### FIX 7: Restore Dropped Features

**Today's Specials:**
1. Create `components/menu/specials-strip.tsx`
2. Horizontal snap carousel (similar to offers)
3. Bigger feature cards with gradient overlay
4. "Today's special" tag, price
5. Place after offers carousel
6. Hidden when `specials.length === 0`

**Language Switcher:**
1. Check `hasTranslations` (from old viewer lines 129-138)
2. Show EN/HI/MR only when translations exist
3. Hide entire group otherwise

**Item Sheet Interactivity:**
1. Make variants selectable (chip buttons)
2. Make add-ons toggleable (checkboxes)
3. Live total at bottom: base + selected variant delta + selected addons
4. Display only (no cart/ordering)

### FIX 8: Cleanup
1. Check if old `menu-viewer.tsx` is imported anywhere (preview, dev pages)
2. If not: delete it
3. Rename `menu-viewer-redesign.tsx` → `menu-viewer.tsx`
4. Update import in `app/(public)/r/[slug]/page.tsx`

## Implementation Priority

**Critical (do first):**
- FIX 3 (header overlay) - makes hero readable
- FIX 4 (container/sticky) - fixes layout on mobile
- FIX 6 (no-image cards) - stops grey boxes

**Important:**
- FIX 5 (offers) - better UX
- FIX 7 (specials) - restore missing feature

**Nice to have:**
- FIX 7 (language switcher) - only show when needed
- FIX 7 (item sheet) - interactive variants/addons
- FIX 8 (cleanup) - rename files

## Testing After Fixes

1. Test /r/momo at 375px, 768px, 1280px
2. Both themes (light and dark)
3. With OS in dark mode + toggle on light (and reverse)
4. Try Hindi/Marathi
5. Test item with no image
6. Test restaurant with no specials
7. Test restaurant with no translations
8. Check /admin in both themes

## Screenshots Needed
- 375px mobile (light + dark)
- 768px tablet
- 1280px desktop
- Save to docs/screenshots/menu-redesign/ (under 300kb each)
