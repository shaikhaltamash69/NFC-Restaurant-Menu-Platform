"use client";

import * as React from "react";
import Image from "next/image";
import { BrandIcon, type BrandIconName } from "@/components/icons/brand-icons";
import { MenuHeader } from "./menu-header";
import { FilterBar } from "./filter-bar";
import { CategoryNav } from "./category-nav";
import { OfferCarousel } from "./offer-carousel";
import { SpecialsStrip } from "./specials-strip";
import { ItemCard } from "./item-card";
import { ItemSheet } from "./item-sheet";
import { MenuEmptyState } from "./menu-empty-state";
import { OfferAnnouncement } from "./offer-announcement";
import { useMenuFilters } from "./use-menu-filters";
import { getStickyOffsetPx, useScrollSpy } from "./use-scroll-spy";
import { isOfferActiveAt } from "@/lib/pricing";
import { toDisplayCase } from "@/lib/utils";
import { getRestaurantLinks } from "@/lib/menu-links";
import { resolveAssetUrl } from "@/lib/asset-url";
import { MenuFooterCredit } from "@/components/menu/menu-footer-credit";
import { getLegacyThemeControls } from "@/lib/theme-schema";
import type {
  Category,
  MenuItem,
  PublicMenuData,
  TapSource,
} from "@/types/database";

type LangCode = "en" | "hi" | "mr";

export function MenuViewerRedesign({
  data,
  isPreview = false,
  isEmbedded = false,
}: {
  data: PublicMenuData;
  isPreview?: boolean;
  isEmbedded?: boolean;
}) {
  const { restaurant, categories, items, offers, specials } = data;
  const coverImageUrl = resolveAssetUrl(restaurant.cover_url);
  const logoImageUrl = resolveAssetUrl(restaurant.logo_url);
  const contactLinks = getRestaurantLinks(restaurant);
  const openingHours = Object.values(restaurant.opening_hours ?? {}).filter(Boolean);
  const compactLinkLabel = (label: string) => label === "Directions" ? "Map" : label === "Website" ? "Site" : label;

  const [now, setNow] = React.useState<Date>(() => new Date());
  const [lang, setLang] = React.useState<LangCode>("en");
  const [selectedItem, setSelectedItem] = React.useState<MenuItem | null>(null);
  const [shareCopied, setShareCopied] = React.useState(false);

  // Refresh clock
  React.useEffect(() => {
    const raf = requestAnimationFrame(() => setNow(new Date()));
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);

  // Track analytics
  React.useEffect(() => {
    if (isPreview || isEmbedded) return;

    try {
      localStorage.setItem(
        `tapmenu:last:${restaurant.slug}`,
        JSON.stringify({ savedAt: Date.now(), name: restaurant.name })
      );
    } catch {
      // Ignore
    }

    const params = new URLSearchParams(window.location.search);
    const rawSource = params.get("src");
    const source: TapSource =
      rawSource === "nfc" || rawSource === "qr" ? rawSource : "direct";

    const payload = JSON.stringify({
      restaurantId: restaurant.id,
      source,
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/track", blob);
    } else {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  }, [isPreview, restaurant.id, restaurant.name, restaurant.slug]);

  const activeOffers = React.useMemo(
    () => offers.filter((o) => isOfferActiveAt(o, now)),
    [offers, now]
  );

  const activeOfferItemIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const offer of activeOffers) {
      if (offer.scope === "all") {
        items.forEach((item) => ids.add(item.id));
      } else if (offer.scope === "items") {
        offer.targets?.forEach((t) => {
          if (t.item_id) ids.add(t.item_id);
        });
      }
    }
    return ids;
  }, [activeOffers, items]);

  const {
    filters,
    toggleFilter,
    setSearch,
    clearFilters,
    hasActiveFilters,
    filteredItems,
    filteredCount,
  } = useMenuFilters({
    items,
    showSoldOut: restaurant.show_sold_out,
    activeOfferItemIds,
  });

  const filteredItemsByCategory = React.useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const cat of categories) {
      map.set(cat.id, []);
    }
    for (const item of filteredItems) {
      const list = map.get(item.category_id);
      if (list) list.push(item);
    }
    return map;
  }, [categories, filteredItems]);

  // Check if any translations exist (categories or items)
  const hasTranslations = React.useMemo(() => {
    // Check categories
    const hasCategory = categories.some(
      (cat) => cat.name_i18n && Object.keys(cat.name_i18n).length > 0
    );
    if (hasCategory) return true;

    // Check items
    const hasItem = items.some(
      (item) =>
        (item.name_i18n && Object.keys(item.name_i18n).length > 0) ||
        (item.description_i18n && Object.keys(item.description_i18n).length > 0)
    );
    return hasItem;
  }, [categories, items]);

  const visibleCategories = React.useMemo(() => {
    return categories.filter(
      (cat) => (filteredItemsByCategory.get(cat.id)?.length ?? 0) > 0
    );
  }, [categories, filteredItemsByCategory]);

  const visibleCategoryIds = React.useMemo(
    () => visibleCategories.map((category) => category.id),
    [visibleCategories]
  );

  const { activeId, setActiveId, lockSpy, registerSection } = useScrollSpy({
    sectionIds: visibleCategoryIds,
  });
  const scrollingToRef = React.useRef<string | null>(null);
  const scrollTimeoutRef = React.useRef<number | null>(null);
  const sidebarRef = React.useRef<HTMLElement | null>(null);
  const sidebarItemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const menuMainRef = React.useRef<HTMLElement | null>(null);

  const ensureLastCategoryCanAlign = React.useCallback(() => {
    const main = menuMainRef.current;
    const lastCategoryId = visibleCategoryIds.at(-1);
    if (!main) return;

    const existingTail = Number.parseFloat(main.dataset.categoryScrollTail ?? "0") || 0;
    const currentPadding = Number.parseFloat(getComputedStyle(main).paddingBottom) || 0;
    const basePadding = currentPadding - existingTail;
    if (!lastCategoryId) {
      main.style.removeProperty("padding-bottom");
      delete main.dataset.categoryScrollTail;
      return;
    }
    const lastSection = Array.from(
      document.querySelectorAll<HTMLElement>("[data-section-id]")
    ).find((section) => section.dataset.sectionId === lastCategoryId);
    if (!lastSection) return;

    const target = lastSection.getBoundingClientRect().top + window.scrollY - getStickyOffsetPx();
    const maxScrollWithoutTail =
      document.documentElement.scrollHeight - window.innerHeight - existingTail;
    const nextTail = Math.max(0, target - maxScrollWithoutTail + 32);
    if (Math.abs(nextTail - existingTail) > 1) {
      if (nextTail > 0) {
        main.dataset.categoryScrollTail = String(nextTail);
        main.style.paddingBottom = `${basePadding + nextTail}px`;
      } else {
        delete main.dataset.categoryScrollTail;
        main.style.removeProperty("padding-bottom");
      }
    }
  }, [visibleCategoryIds]);

  React.useLayoutEffect(() => {
    ensureLastCategoryCanAlign();
  }, [ensureLastCategoryCanAlign, filteredItems]);

  React.useEffect(() => {
    window.addEventListener("resize", ensureLastCategoryCanAlign, { passive: true });
    return () => window.removeEventListener("resize", ensureLastCategoryCanAlign);
  }, [ensureLastCategoryCanAlign]);

  const finishCategoryScroll = React.useCallback(() => {
    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }
    if (scrollingToRef.current === null) return;
    scrollingToRef.current = null;
    lockSpy(0);
  }, [lockSpy]);

  React.useEffect(() => {
    window.addEventListener("scrollend", finishCategoryScroll);
    return () => {
      window.removeEventListener("scrollend", finishCategoryScroll);
      if (scrollTimeoutRef.current !== null) window.clearTimeout(scrollTimeoutRef.current);
    };
  }, [finishCategoryScroll]);

  React.useEffect(() => {
    const rail = sidebarRef.current;
    const button = sidebarItemRefs.current[activeId];
    if (!rail || rail.clientHeight === 0 || !button) return;

    const railRect = rail.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const delta = buttonRect.top < railRect.top
      ? buttonRect.top - railRect.top
      : buttonRect.bottom > railRect.bottom
        ? buttonRect.bottom - railRect.bottom
        : 0;
    if (delta === 0) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    rail.scrollTo({
      top: rail.scrollTop + delta,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [activeId]);

  const scrollToCategory = React.useCallback(
    (catId: string) => {
      if (scrollingToRef.current === catId) return;
      const el = Array.from(
        document.querySelectorAll<HTMLElement>("[data-section-id]")
      ).find((section) => section.dataset.sectionId === catId);
      if (!el) return;

      scrollingToRef.current = catId;
      setActiveId(catId);
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const top = el.getBoundingClientRect().top + window.scrollY - getStickyOffsetPx();

      lockSpy(900);
      window.scrollTo({ top, behavior: prefersReducedMotion ? "auto" : "smooth" });
      if (scrollTimeoutRef.current !== null) window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = window.setTimeout(finishCategoryScroll, 900);
    },
    [finishCategoryScroll, lockSpy, setActiveId]
  );

  const handleShare = async () => {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${restaurant.name} - Menu`,
          text: `Check out the menu at ${restaurant.name}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2000);
      }
    } catch {
      // Ignore
    }
  };

  const primaryColor = getLegacyThemeControls(restaurant.theme).primary;

  React.useEffect(() => {
    document.documentElement.style.setProperty("--brand", primaryColor);
    const softer = `color-mix(in srgb, ${primaryColor} 15%, transparent)`;
    document.documentElement.style.setProperty("--brand-soft", softer);
    return () => {
      document.documentElement.style.removeProperty("--brand");
      document.documentElement.style.removeProperty("--brand-soft");
    };
  }, [primaryColor]);

  // Shared container class
  const container = "mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl";

  return (
    <div className={`min-h-screen bg-background text-text ${isEmbedded ? "pt-6" : ""}`}>
      {/* Offer announcement popup */}
      {!isPreview && !isEmbedded && (
        <OfferAnnouncement
          offers={activeOffers}
          restaurantName={restaurant.name}
        />
      )}

      {/* Header - overlays hero */}
      <MenuHeader
        restaurantName={restaurant.name}
        lang={lang}
        onLangChange={setLang}
        onShare={handleShare}
        shareCopied={shareCopied}
        hasTranslations={hasTranslations}
        isEmbedded={isEmbedded}
      />

      {/* Hero with data-hero attribute for IntersectionObserver */}
      <div data-hero className="relative">
        {coverImageUrl ? (
          <div className="relative h-32 sm:h-48 lg:h-72 w-full overflow-hidden">
            <Image
              src={coverImageUrl}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>
        ) : (
          <div
            className="h-32 sm:h-40 lg:h-56 w-full"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, #18181b 100%)`,
            }}
          />
        )}

        <div className={container}>
          {/* Logo overlaps cover with -mt-10 */}
          <div className="relative -mt-10">
            <div className="relative h-20 w-20 shrink-0 rounded-2xl border-4 border-background bg-surface shadow-lg overflow-hidden mb-4 p-2">
              {logoImageUrl ? (
                <div className="relative w-full h-full">
                  <Image
                    src={logoImageUrl}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center rounded-lg text-2xl font-bold"
                  style={{ color: primaryColor, backgroundColor: `${primaryColor}18` }}
                >
                  {restaurant.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          </div>

          {/* Name, cuisine, description below cover in theme colors */}
          <div className="lg:flex lg:items-start lg:justify-between lg:gap-6 pt-2">
            <div className="flex-1 mb-4 lg:mb-0">
              <h1 className="text-2xl font-bold tracking-tight text-text mb-1">
                {restaurant.name}
              </h1>
              {restaurant.cuisine && restaurant.cuisine.length > 0 && (
                <p className="text-sm text-text-muted mb-3">
                  {restaurant.cuisine.join(" • ")}
                </p>
              )}
              {restaurant.description && (
                <p className="text-sm text-text-muted leading-relaxed">
                  {restaurant.description}
                </p>
              )}
            </div>

            {/* Info chips on right side on desktop */}
            <div className="flex flex-wrap gap-2 lg:shrink-0">
              {contactLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  aria-label={`${link.label} ${restaurant.name}`}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-xs hover:bg-surface-2 transition-colors"
                >
                  <BrandIcon name={link.label as BrandIconName} />
                  <span className="sm:hidden">{compactLinkLabel(link.label)}</span>
                  <span className="hidden sm:inline">{link.label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Offers */}
      {activeOffers.length > 0 && (
        <div className={container}>
          <OfferCarousel offers={activeOffers} now={now} />
        </div>
      )}

      {/* Today's Specials */}
      {specials.length > 0 && (
        <div className={container}>
          <SpecialsStrip
            specials={specials}
            lang={lang}
            onClick={(special) => {
              // Find the menu item if item_id exists
              if (special.item_id) {
                const item = items.find((i) => i.id === special.item_id);
                if (item) {
                  setSelectedItem(item);
                }
              }
            }}
          />
        </div>
      )}

      {/* Filters */}
      <div className="bg-background border-b border-border">
        <div className={container}>
          <FilterBar
            filters={filters}
            onToggleFilter={toggleFilter}
            onSearchChange={setSearch}
            onClearFilters={clearFilters}
            hasActiveFilters={hasActiveFilters}
            resultCount={filteredCount}
          />
        </div>
      </div>

      {/* Category nav */}
      {visibleCategories.length > 0 && (
        <CategoryNav
          categories={visibleCategories}
          activeId={activeId}
          onCategoryClick={scrollToCategory}
          lang={lang}
        />
      )}

      {/* Items - Desktop 2-column layout with sidebar */}
      <main ref={menuMainRef} className={`${container} py-6`}>
        {visibleCategories.length === 0 ? (
          <MenuEmptyState onClearFilters={clearFilters} />
        ) : (
          <div className="lg:flex lg:gap-8">
            {/* Desktop vertical category sidebar */}
            <aside className="hidden lg:block lg:w-56 lg:shrink-0 lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
              <nav
                ref={sidebarRef}
                className="space-y-1 overflow-y-auto"
                style={{ maxHeight: "calc(100dvh - var(--header-h) - 2rem)" }}
              >
                {visibleCategories
                  .filter((cat) => {
                    const count = filteredItemsByCategory.get(cat.id)?.length ?? 0;
                    return count > 0; // Hide categories with 0 visible items
                  })
                  .map((cat) => {
                    const itemCount = filteredItemsByCategory.get(cat.id)?.length ?? 0;
                    return (
                      <button
                        key={cat.id}
                        data-category-id={cat.id}
                        ref={(el) => {
                          sidebarItemRefs.current[cat.id] = el;
                        }}
                        onClick={() => scrollToCategory(cat.id)}
                        aria-current={activeId === cat.id ? "true" : undefined}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                          activeId === cat.id
                            ? "bg-surface-2 font-medium text-text"
                            : "text-text-muted hover:bg-surface hover:text-text"
                        }`}
                      >
                        <span>
                          {toDisplayCase(
                            lang !== "en" && cat.name_i18n?.[lang]
                              ? cat.name_i18n[lang]
                              : cat.name
                          )}
                        </span>
                        <span className="text-xs text-text-muted tabular-nums">
                          {itemCount}
                        </span>
                      </button>
                    );
                  })}
              </nav>
            </aside>

            {/* Items grid */}
            <div className="flex-1 min-w-0 space-y-8">
              {visibleCategories.map((cat, catIdx) => {
                const catItems = filteredItemsByCategory.get(cat.id) ?? [];
                
                // Check if category has mixed images (some items have images, some don't)
                const hasImages = catItems.some((item) => item.image_url);
                const hasNoImages = catItems.some((item) => !item.image_url);
                const categoryHasMixedImages = hasImages && hasNoImages;
                
                return (
                  <section
                    key={cat.id}
                    ref={(el) => registerSection(cat.id, el)}
                    data-section-id={cat.id}
                    className="scroll-mt-[var(--sticky-offset)]"
                  >
                    <h2 className="text-xl font-bold mb-4">
                      {toDisplayCase(
                        lang !== "en" && cat.name_i18n?.[lang]
                          ? cat.name_i18n[lang]
                          : cat.name
                      )}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {catItems.map((item, itemIdx) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          offers={activeOffers}
                          lang={lang}
                          onClick={() => setSelectedItem(item)}
                          priority={catIdx === 0 && itemIdx < 4}
                          categoryHasMixedImages={categoryHasMixedImages}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface mt-12">
        <div className={`${container} space-y-4 py-8 text-sm text-text-muted`}>
          <div className="space-y-3">
            <h2 className="font-semibold text-text">Find us</h2>
            {restaurant.address && <p>{restaurant.address}{restaurant.city ? `, ${restaurant.city}` : ""}</p>}
            <div className="flex flex-wrap gap-2">
              {contactLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  aria-label={`${link.label} ${restaurant.name}`}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 hover:bg-surface-2"
                >
                  <BrandIcon name={link.label as BrandIconName} />
                  <span className="sm:hidden">{compactLinkLabel(link.label)}</span>
                  <span className="hidden sm:inline">{link.label}</span>
                </a>
              ))}
            </div>
            {openingHours.length > 0 && <div><h3 className="font-medium text-text">Opening hours</h3><ul>{openingHours.map((hours, i) => <li key={`${i}-${hours}`}>{hours}</li>)}</ul></div>}
          </div>
          <MenuFooterCredit restaurantName={restaurant.name} isEmbedded={isEmbedded} isPreview={isPreview} />
        </div>
      </footer>

      {/* Item sheet */}
      <ItemSheet
        item={selectedItem}
        offers={activeOffers}
        lang={lang}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
