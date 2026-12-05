# Prompt A - Remaining Implementation

## Context Limit Reached
Stopped at clean commit boundary after completing header overlay mode.

## Completed ✅
1. ✅ MenuHeader with IntersectionObserver-based overlay mode
2. ✅ ThemeToggle with isOverHero prop for white icons
3. ✅ Focus ring fix (blur on click, focus-visible only)
4. ✅ CSS variables --header-h and --nav-h in globals.css

## Remaining Work (In Order)

### NEXT: Update menu-viewer-redesign.tsx

**Move header before hero:**
```tsx
return (
  <div className="min-h-screen bg-background text-text">
    {!isPreview && <OfferAnnouncement ... />}
    
    {/* Header - renders first, overlays hero */}
    <MenuHeader ... />
    
    {/* Hero with data-hero attribute */}
    <div data-hero className="relative">
      {/* Cover with stronger bottom gradient */}
      {restaurant.cover_url ? (
        <div className="relative h-48 sm:h-56 w-full overflow-hidden">
          <Image ... />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        </div>
      ) : (
        <div className="h-32 w-full" style={{...}} />
      )}
      
      {/* Logo + content BELOW cover edge */}
      <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl">
        <div className="relative -mt-12 flex items-end gap-3 mb-4">
          {/* Logo with ring */}
          <div className="relative h-20 w-20 shrink-0 rounded-2xl border-4 border-background bg-surface shadow-lg overflow-hidden">
            ...
          </div>
        </div>
        
        {/* Name, cuisine, description BELOW, in theme colors */}
        <h1 className="text-2xl font-bold tracking-tight">{restaurant.name}</h1>
        {restaurant.cuisine && <p className="text-sm text-text-muted">...</p>}
        {restaurant.description && <p className="text-sm text-text-muted mb-4">...</p>}
        
        {/* Info chips */}
        <div className="flex flex-wrap gap-2 mb-4">...</div>
      </div>
    </div>
    
    {/* Rest of content */}
  </div>
);
```

### A3: Responsive Container System
Replace ALL instances of `mx-auto max-w-2xl px-4` with the shared container:
```tsx
const sharedContainer = "mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl";
```

Apply to:
- Hero content (already done above)
- OfferCarousel wrapper
- FilterBar wrapper
- CategoryNav wrapper (on mobile)
- Items sections
- Footer

### A4: Sticky Stack & Scroll Behavior

**Remove sticky from FilterBar:**
```tsx
// FilterBar component - change from:
<div className="sticky top-[52px] z-30 bg-background border-b border-border">
// to:
<div className="bg-background border-b border-border">
```

**Update CategoryNav:**
```tsx
<nav
  className="sticky top-[var(--header-h)] z-20 h-[var(--nav-h)] bg-background border-b border-border"
  aria-label="Menu categories"
>
  <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl">
    <div className="flex gap-2 overflow-x-auto no-scrollbar py-3 -mx-4 px-4 lg:mx-0 lg:px-0">
      {/* Pills with edge fade on mobile */}
      {/* Remove scale-105, use shadow/bg change for active */}
    </div>
  </div>
</nav>
```

**Add edge fade to pills (globals.css):**
```css
.category-nav-scroll {
  mask-image: linear-gradient(
    to right,
    transparent,
    black 16px,
    black calc(100% - 16px),
    transparent
  );
  -webkit-mask-image: linear-gradient(
    to right,
    transparent,
    black 16px,
    black calc(100% - 16px),
    transparent
  );
}

@media (prefers-reduced-motion: reduce) {
  * {
    scroll-behavior: auto !important;
  }
}
```

**Update section scroll-margin:**
```tsx
<section
  style={{
    contentVisibility: "auto",
    containIntrinsicSize: "0 500px",
    scrollMarginTop: window.innerWidth >= 1024
      ? "calc(var(--header-h) + 16px)"
      : "calc(var(--header-h) + var(--nav-h) + 8px)",
  }}
>
```

**Smooth scroll for category clicks:**
```tsx
function scrollToCategory(catId: string) {
  setActiveId(catId);
  const el = document.querySelector(`[data-section-id="${catId}"]`);
  if (el) {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
  }
}
```

### A5: Desktop Layout (>= 1024px)

**Two-column layout on desktop:**
```tsx
<main className="mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl py-6">
  {visibleCategories.length === 0 ? (
    <MenuEmptyState onClearFilters={clearFilters} />
  ) : (
    <div className="lg:flex lg:gap-8">
      {/* Left sidebar - desktop only */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-[calc(var(--header-h)+1rem)] self-start max-h-[calc(100vh-var(--header-h)-2rem)] overflow-y-auto">
        <nav className="space-y-1">
          {visibleCategories.map((cat) => {
            const isActive = cat.id === activeId;
            const itemCount = filteredItemsByCategory.get(cat.id)?.length ?? 0;
            return (
              <button
                key={cat.id}
                onClick={() => scrollToCategory(cat.id)}
                className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors relative ${
                  isActive
                    ? "bg-brand-soft text-brand"
                    : "text-text hover:bg-surface-2"
                }`}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-brand rounded-r" />
                )}
                <div className="flex items-center justify-between">
                  <span>
                    {lang !== "en" && cat.name_i18n?.[lang]
                      ? cat.name_i18n[lang]
                      : cat.name}
                  </span>
                  <span className="text-xs text-text-muted">{itemCount}</span>
                </div>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Right content column */}
      <div className="flex-1 min-w-0">
        {/* Offers, specials, search/filters here */}
        
        {/* Items in 2-column grid on tablet/desktop */}
        <div className="space-y-8">
          {visibleCategories.map((cat) => (
            <section key={cat.id} ...>
              <h2 className="text-xl font-bold mb-4">...</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {catItems.map((item) => (
                  <ItemCard key={item.id} ... />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )}
</main>
```

**Hide horizontal CategoryNav on desktop:**
```tsx
// In CategoryNav component, add:
className="lg:hidden sticky top-[var(--header-h)] ..."
```

**Desktop hero adjustments:**
```tsx
<div data-hero className="relative">
  <div className="relative h-32 sm:h-48 lg:h-72 w-full overflow-hidden">
    {/* Cover */}
  </div>
  
  <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl">
    <div className="relative -mt-12 lg:flex lg:items-end lg:justify-between lg:gap-6">
      <div className="flex items-end gap-3 mb-4 lg:mb-0">
        {/* Logo + name */}
      </div>
      
      {/* Info chips on right side on desktop */}
      <div className="flex flex-wrap gap-2 mb-4 lg:mb-0 lg:pb-1">
        {/* Chips */}
      </div>
    </div>
  </div>
</div>
```

## Verification Checklist
- [ ] 375px: single column, pills nav, header overlay works
- [ ] 768px: 2-col item grid, pills nav
- [ ] 1024px: sidebar + 2-col grid, no pills nav
- [ ] 1440px: same as 1024px with more breathing room
- [ ] 1920px: content still centered in max-w-6xl
- [ ] Light and dark themes work at all breakpoints
- [ ] Focus rings only on focus-visible
- [ ] Smooth scroll works (auto on reduced motion)
- [ ] Active category auto-centers in pills view
- [ ] Active category highlights in sidebar

## Next Commit
After implementing above, commit as:
```
fix(menu): implement responsive container and desktop 2-column layout

- Shared container system: max-w-2xl mobile, max-w-6xl desktop
- Remove sticky from FilterBar (search scrolls away)
- CategoryNav sticky with --header-h offset
- Add edge fade to category pills on mobile
- Desktop: left sidebar with vertical category nav
- Desktop: 2-column item grid in right column
- Hide horizontal pills on desktop (lg:hidden)
- Smooth scroll with prefers-reduced-motion support
- Section scroll-margin uses CSS variables
- Hero layout adjusts for desktop (info chips on right)
```
