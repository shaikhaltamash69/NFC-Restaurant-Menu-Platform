"use client";

import * as React from "react";
import Image from "next/image";
import { MapPin, Phone, Globe } from "lucide-react";
import { MenuHeader } from "./menu-header";
import { FilterBar } from "./filter-bar";
import { CategoryNav } from "./category-nav";
import { OfferCarousel } from "./offer-carousel";
import { ItemCard } from "./item-card";
import { ItemSheet } from "./item-sheet";
import { MenuEmptyState } from "./menu-empty-state";
import { OfferAnnouncement } from "./offer-announcement";
import { useMenuFilters } from "./use-menu-filters";
import { useScrollSpy } from "./use-scroll-spy";
import { isOfferActiveAt } from "@/lib/pricing";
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
}: {
  data: PublicMenuData;
  isPreview?: boolean;
}) {
  const { restaurant, categories, items, offers, specials } = data;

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
    if (isPreview) return;

    try {
      localStorage.setItem(
        `tapmenu:last:${restaurant.slug}`,
        JSON.stringify({ savedAt: Date.now(), name: restaurant.name })
      );
    } catch {
      // Ignore
    }

    const params = new URLSearchParams(window.location.search);
    const rawSource = params.get("s");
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

  const visibleCategories = React.useMemo(() => {
    return categories.filter(
      (cat) => (filteredItemsByCategory.get(cat.id)?.length ?? 0) > 0
    );
  }, [categories, filteredItemsByCategory]);

  const { activeId, setActiveId, registerSection } = useScrollSpy({
    sectionIds: visibleCategories.map((c) => c.id),
  });

  const scrollToCategory = React.useCallback(
    (catId: string) => {
      setActiveId(catId);
      const el = document.querySelector(`[data-section-id="${catId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "auto", block: "start" });
      }
    },
    [setActiveId]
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

  const primaryColor = restaurant.theme?.primary || "#c2410c";

  React.useEffect(() => {
    document.documentElement.style.setProperty("--brand", primaryColor);
    const softer = `color-mix(in srgb, ${primaryColor} 15%, transparent)`;
    document.documentElement.style.setProperty("--brand-soft", softer);
  }, [primaryColor]);

  return (
    <div className="min-h-screen bg-background text-text">
      {/* Offer announcement popup */}
      {!isPreview && (
        <OfferAnnouncement
          offers={activeOffers}
          restaurantName={restaurant.name}
        />
      )}

      {/* Hero */}
      <div className="relative">
        {restaurant.cover_url ? (
          <div className="relative h-48 sm:h-56 w-full overflow-hidden">
            <Image
              src={restaurant.cover_url}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
          </div>
        ) : (
          <div
            className="h-32 w-full"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, #18181b 100%)`,
            }}
          />
        )}

        <div className="mx-auto max-w-2xl px-4 relative">
          <div className="relative -mt-12 flex items-end gap-3 mb-4">
            <div className="relative h-20 w-20 shrink-0 rounded-2xl border-4 border-background bg-surface shadow-lg overflow-hidden">
              {restaurant.logo_url ? (
                <Image
                  src={restaurant.logo_url}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-2xl font-bold"
                  style={{ color: primaryColor }}
                >
                  {restaurant.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="pb-1 min-w-0 flex-1">
              <h1 className="text-2xl font-bold tracking-tight">
                {restaurant.name}
              </h1>
              {restaurant.cuisine && restaurant.cuisine.length > 0 && (
                <p className="text-sm text-text-muted">
                  {restaurant.cuisine.join(" • ")}
                </p>
              )}
            </div>
          </div>

          {restaurant.description && (
            <p className="text-sm text-text-muted mb-4 leading-relaxed">
              {restaurant.description}
            </p>
          )}

          {/* Quick info chips */}
          <div className="flex flex-wrap gap-2 mb-4">
            {restaurant.address && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface text-xs">
                <MapPin className="h-3.5 w-3.5" />
                {restaurant.city}
              </div>
            )}
            {restaurant.phone && (
              <a
                href={`tel:${restaurant.phone}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface text-xs hover:bg-surface-2"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
            )}
            {restaurant.website_url && (
              <a
                href={restaurant.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface text-xs hover:bg-surface-2"
              >
                <Globe className="h-3.5 w-3.5" />
                Website
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Sticky header */}
      <MenuHeader
        restaurantName={restaurant.name}
        lang={lang}
        onLangChange={setLang}
        onShare={handleShare}
        shareCopied={shareCopied}
      />

      {/* Offers */}
      {activeOffers.length > 0 && <OfferCarousel offers={activeOffers} />}

      {/* Filters */}
      <FilterBar
        filters={filters}
        onToggleFilter={toggleFilter}
        onSearchChange={setSearch}
        onClearFilters={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={filteredCount}
      />

      {/* Category nav */}
      {visibleCategories.length > 0 && (
        <CategoryNav
          categories={visibleCategories}
          activeId={activeId}
          onCategoryClick={scrollToCategory}
          lang={lang}
        />
      )}

      {/* Items */}
      <main className="mx-auto max-w-2xl px-4 py-6">
        {visibleCategories.length === 0 ? (
          <MenuEmptyState onClearFilters={clearFilters} />
        ) : (
          <div className="space-y-8">
            {visibleCategories.map((cat, catIdx) => {
              const catItems = filteredItemsByCategory.get(cat.id) ?? [];
              return (
                <section
                  key={cat.id}
                  ref={(el) => registerSection(cat.id, el)}
                  data-section-id={cat.id}
                  className="scroll-mt-[220px]"
                  style={{ contentVisibility: "auto", containIntrinsicSize: "0 500px" }}
                >
                  <h2 className="text-xl font-bold mb-4">
                    {lang !== "en" && cat.name_i18n?.[lang]
                      ? cat.name_i18n[lang]
                      : cat.name}
                  </h2>
                  <div className="grid gap-3">
                    {catItems.map((item, itemIdx) => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        offers={activeOffers}
                        lang={lang}
                        onClick={() => setSelectedItem(item)}
                        priority={catIdx === 0 && itemIdx < 4}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface mt-12">
        <div className="mx-auto max-w-2xl px-4 py-6 text-center text-xs text-text-muted">
          <p>Powered by TapMenu</p>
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
