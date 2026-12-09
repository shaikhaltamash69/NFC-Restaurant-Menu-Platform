"use client";

import * as React from "react";
import Image from "next/image";
import {
  Clock,
  Flame,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Share2,
  Star,
  Tag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { DietBadge } from "@/components/menu/diet-badge";
import { OfferAnnouncement } from "@/components/menu/offer-announcement";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/dialog";
import {
  computeItemPrice,
  formatOfferBadge,
  isOfferActiveAt,
  isSpecialActiveAt,
} from "@/lib/pricing";
import { cn, formatINR } from "@/lib/utils";
import { resolveAssetUrl } from "@/lib/asset-url";
import { formatHalfFullSummary } from "@/lib/portion-pricing";
import { getLegacyThemeControls } from "@/lib/theme-schema";
import type {
  Category,
  MenuItem,
  PublicMenuData,
  TapSource,
} from "@/types/database";

type LangCode = "en" | "hi" | "mr";

const TAG_LABELS: Record<string, string> = {
  bestseller: "Bestseller",
  chefs_special: "Chef's Special",
  new: "New",
};

function isCategoryServingNow(cat: Category, now: Date): boolean {
  if (!cat.available_from || !cat.available_to) return true;
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const from = cat.available_from.slice(0, 5);
  const to = cat.available_to.slice(0, 5);
  if (from <= to) {
    return hhmm >= from && hhmm <= to;
  }
  return hhmm >= from || hhmm <= to;
}

export function MenuViewer({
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

  const [now, setNow] = React.useState<Date>(() => new Date());
  const [search, setSearch] = React.useState("");
  const [vegOnly, setVegOnly] = React.useState(false);
  const [lang, setLang] = React.useState<LangCode>("en");
  const [activeCategoryId, setActiveCategoryId] = React.useState<string>(
    categories[0]?.id ?? ""
  );
  const [selectedItem, setSelectedItem] = React.useState<MenuItem | null>(null);
  const selectedItemImageUrl = resolveAssetUrl(selectedItem?.image_url);
  const [shareCopied, setShareCopied] = React.useState(false);

  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const sectionRefs = React.useRef<Record<string, HTMLElement | null>>({});

  // Link target: open in new tab when embedded
  const linkTarget = isEmbedded ? "_blank" : undefined;
  const linkRel = isEmbedded ? "noopener noreferrer" : undefined;

  // Refresh client-side clock so cached ISR pages always compute live offer/special windows
  React.useEffect(() => {
    const raf = requestAnimationFrame(() => setNow(new Date()));
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);

  // Track tap/view non-blocking + cache last menu locally for offline resilience
  React.useEffect(() => {
    if (isPreview || isEmbedded) return;

    try {
      localStorage.setItem(
        `tapmenu:last:${restaurant.slug}`,
        JSON.stringify({ savedAt: Date.now(), name: restaurant.name })
      );
    } catch {
      // Ignore storage quota errors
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
  }, [isPreview, isEmbedded, restaurant.id, restaurant.name, restaurant.slug]);

  const hasTranslations = React.useMemo(() => {
    return (
      categories.some((c) => c.name_i18n?.hi || c.name_i18n?.mr) ||
      items.some((i) => i.name_i18n?.hi || i.name_i18n?.mr)
    );
  }, [categories, items]);

  const activeOffers = React.useMemo(
    () => offers.filter((o) => isOfferActiveAt(o, now)),
    [offers, now]
  );

  const activeSpecials = React.useMemo(
    () => specials.filter((s) => isSpecialActiveAt(s, now)),
    [specials, now]
  );

  const filteredItemsByCategory = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, MenuItem[]>();

    for (const cat of categories) {
      map.set(cat.id, []);
    }

    for (const item of items) {
      if (!restaurant.show_sold_out && !item.is_available) continue;
      if (vegOnly && item.diet !== "veg" && item.diet !== "vegan") continue;

      if (q) {
        const haystack = [
          item.name,
          item.name_i18n?.hi ?? "",
          item.name_i18n?.mr ?? "",
          item.description ?? "",
          ...(item.tags ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) continue;
      }

      const list = map.get(item.category_id);
      if (list) list.push(item);
    }

    return map;
  }, [categories, items, restaurant.show_sold_out, search, vegOnly]);

  const visibleCategories = React.useMemo(() => {
    return categories.filter(
      (cat) => (filteredItemsByCategory.get(cat.id)?.length ?? 0) > 0
    );
  }, [categories, filteredItemsByCategory]);

  // Scroll-spy via IntersectionObserver
  React.useEffect(() => {
    if (visibleCategories.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          const catId = visible[0].target.getAttribute("data-category-id");
          if (catId) setActiveCategoryId(catId);
        }
      },
      { rootMargin: "-130px 0px -60% 0px", threshold: [0, 0.25] }
    );

    for (const cat of visibleCategories) {
      const el = sectionRefs.current[cat.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [visibleCategories]);

  // Keep active category chip scrolled into view horizontally
  React.useEffect(() => {
    const btn = tabRefs.current[activeCategoryId];
    if (btn) {
      btn.scrollIntoView({
        behavior: "auto",
        block: "nearest",
        inline: "nearest",
      });
    }
  }, [activeCategoryId]);

  function getCategoryLabel(cat: Category) {
    if (lang !== "en" && cat.name_i18n?.[lang]) {
      return cat.name_i18n[lang];
    }
    return cat.name;
  }

  function getItemName(item: MenuItem) {
    if (lang !== "en" && item.name_i18n?.[lang]) {
      return item.name_i18n[lang];
    }
    return item.name;
  }

  function getItemDescription(item: MenuItem) {
    if (lang !== "en" && item.description_i18n?.[lang]) {
      return item.description_i18n[lang];
    }
    return item.description;
  }

  function scrollToCategory(catId: string) {
    setActiveCategoryId(catId);
    const el = sectionRefs.current[catId];
    if (el) {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    }
  }

  async function handleShare() {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${restaurant.name} — Menu`,
          text: `Check out the menu at ${restaurant.name}`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  const legacyTheme = getLegacyThemeControls(restaurant.theme);
  const primaryColor = legacyTheme.primary;
  const fontClass =
    legacyTheme.font === "playfair"
      ? "font-serif"
      : legacyTheme.font === "plus_jakarta"
      ? "[font-family:var(--font-plus-jakarta)]"
      : "";

  const openingHoursText =
    Object.values(restaurant.opening_hours ?? {})[0] || null;

  return (
    <div
      style={{ "--primary": primaryColor } as React.CSSProperties}
      className={cn(
        "min-h-dvh bg-[#faf9f7] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pb-20",
        fontClass
      )}
    >
      {/* Offer Announcement Popup */}
      {!isPreview && (
        <OfferAnnouncement
          offers={activeOffers}
          restaurantName={restaurant.name}
        />
      )}

      {/* Hero / Cover */}
      {!isEmbedded && (
        <header className="relative bg-white dark:bg-zinc-900 border-b border-zinc-200/80 dark:border-zinc-800">
        {coverImageUrl ? (
          <div className="relative h-40 sm:h-52 w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
            <Image
              src={coverImageUrl}
              alt={`${restaurant.name} cover`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
          </div>
        ) : (
          <div
            className="h-24 w-full"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, #18181b 100%)`,
            }}
          />
        )}

        <div className="mx-auto max-w-2xl px-4 pb-4">
          <div className="relative -mt-10 flex items-end justify-between gap-3">
            <div className="flex items-end gap-3 min-w-0">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-white dark:border-zinc-900 bg-white dark:bg-zinc-800 shadow-md flex items-center justify-center">
                {logoImageUrl ? (
                  <Image
                    src={logoImageUrl}
                    alt={`${restaurant.name} logo`}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                ) : (
                  <span
                    className="text-xl font-bold"
                    style={{ color: primaryColor }}
                  >
                    {restaurant.name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </span>
                )}
              </div>
              <div className="pb-1 min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                  {restaurant.name}
                </h1>
                {restaurant.cuisine?.length > 0 && (
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 truncate">
                    {restaurant.cuisine.join(" • ")}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 pb-1">
              {hasTranslations && (
                <div className="inline-flex rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-0.5 text-xs">
                  {(
                    [
                      { code: "en", label: "EN" },
                      { code: "hi", label: "हिं" },
                      { code: "mr", label: "म" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLang(opt.code)}
                      className={cn(
                        "px-2 py-1 rounded-full font-medium transition cursor-pointer",
                        lang === opt.code
                          ? "bg-[var(--primary)] text-white"
                          : "text-zinc-600 dark:text-zinc-300"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share menu"
                className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-100 cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {shareCopied && (
            <p className="mt-2 text-xs font-medium text-emerald-600">
              Menu link copied to clipboard!
            </p>
          )}

          {restaurant.description && (
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {restaurant.description}
            </p>
          )}

          {/* Meta Info & Quick Action Pills */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {(restaurant.address || restaurant.city) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {[restaurant.address, restaurant.city].filter(Boolean).join(", ")}
              </span>
            )}
            {openingHoursText && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {openingHoursText}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {restaurant.phone && (
              <a
                href={`tel:${restaurant.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
            )}
            {restaurant.whatsapp && (
              <a
                href={`https://wa.me/${restaurant.whatsapp.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 text-xs font-medium"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            )}
            {restaurant.google_maps_url && (
              <a
                href={restaurant.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <MapPin className="h-3.5 w-3.5" />
                Directions
              </a>
            )}
            {restaurant.instagram_url && (
              <a
                href={restaurant.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                Instagram
              </a>
            )}
            {restaurant.website_url && (
              <a
                href={restaurant.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Globe className="h-3.5 w-3.5" />
                Website
              </a>
            )}
          </div>
        </div>
      </header>
      )}

      {/* Main Content */}
      <div className="mx-auto max-w-2xl">
        {/* Today's Special Banner */}
        {activeSpecials.length > 0 && (
          <section className="px-4 pt-4 space-y-2.5">
            {activeSpecials.map((sp) => {
              const specialImageUrl = resolveAssetUrl(sp.image_url);
              return (
              <div
                key={sp.id}
                className="relative overflow-hidden rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-amber-950/40 p-4 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Star className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Today&apos;s Special
                    </span>
                    <h2 className="font-bold text-base leading-snug">
                      {sp.title}
                    </h2>
                    {sp.description && (
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                        {sp.description}
                      </p>
                    )}
                  </div>
                  {specialImageUrl && (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                      <Image
                        src={specialImageUrl}
                        alt={sp.title}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </section>
        )}

        {/* Active Offers Ribbon */}
        {activeOffers.length > 0 && (
          <section className="px-4 pt-3">
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {activeOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="shrink-0 flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/90 dark:bg-emerald-950/30 px-3.5 py-2.5 max-w-[280px]"
                >
                  <Tag className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                      {formatOfferBadge(offer)} • {offer.title}
                    </p>
                    {offer.description && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                        {offer.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Sticky Search + Veg Filter + Category Chips */}
        <div className="sticky-nav-shell mt-3">
          <div className="sticky-nav-inner bg-[#faf9f7]/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800 px-4 pt-3 pb-2.5 space-y-2.5 transition-shadow">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes, paneer, biryani..."
                  aria-label="Search menu items"
                  className="w-full h-11 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-8 text-base placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                aria-pressed={vegOnly}
                className={cn(
                  "h-11 px-3.5 rounded-xl border text-sm font-medium inline-flex items-center gap-2 shrink-0 transition cursor-pointer",
                  vegOnly
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                )}
              >
                <DietBadge diet="veg" />
                <span>Veg</span>
              </button>
            </div>

            {visibleCategories.length > 0 && (
              <nav
                aria-label="Menu categories"
                className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 scroll-smooth"
              >
                {visibleCategories.map((cat) => {
                  const selected = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      ref={(el) => {
                        tabRefs.current[cat.id] = el;
                      }}
                      type="button"
                      onClick={() => scrollToCategory(cat.id)}
                      className={cn(
                        "shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition cursor-pointer whitespace-nowrap min-h-9",
                        selected
                          ? "bg-[var(--primary)] text-white shadow-xs"
                          : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      )}
                    >
                      {getCategoryLabel(cat)}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        </div>

        {/* Category Sections & Item Cards */}
        <div className="px-4 pt-4 space-y-8 pb-6">
          {visibleCategories.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <UtensilsCrossed className="h-10 w-10 mx-auto text-zinc-300 dark:text-zinc-700" />
              <p className="font-semibold text-base">No matching dishes</p>
              <p className="text-sm text-zinc-500">
                Try clearing your search or turning off the Veg filter.
              </p>
            </div>
          ) : (
            visibleCategories.map((cat) => {
              const catItems = filteredItemsByCategory.get(cat.id) ?? [];
              const servingNow = isCategoryServingNow(cat, now);

              return (
                <section
                  key={cat.id}
                  data-category-id={cat.id}
                  ref={(el) => {
                    sectionRefs.current[cat.id] = el;
                  }}
                  className="scroll-mt-36 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
                      {getCategoryLabel(cat)}
                      <span className="text-xs font-normal text-zinc-400">
                        ({catItems.length})
                      </span>
                    </h2>
                    {cat.available_from && cat.available_to && (
                      <Badge variant={servingNow ? "success" : "default"}>
                        {servingNow ? "Serving Now" : `${cat.available_from.slice(0, 5)}–${cat.available_to.slice(0, 5)}`}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-3">
                    {catItems.map((item) => {
                      const itemImageUrl = resolveAssetUrl(item.image_url);
                      const priced = computeItemPrice(
                        item.base_price,
                        item.id,
                        item.category_id,
                        activeOffers,
                        now
                      );
                      const hasVariants = (item.variants?.length ?? 0) > 0;
                      const soldOut = !item.is_available;

                      return (
                        <article
                          key={item.id}
                          onClick={() => setSelectedItem(item)}
                          className={cn(
                            "group relative flex items-start justify-between gap-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-xs transition hover:border-zinc-300 dark:hover:border-zinc-700 cursor-pointer",
                            soldOut && "opacity-60"
                          )}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <DietBadge diet={item.diet} />
                              {item.tags?.map((tag) => (
                                <Badge
                                  key={tag}
                                  variant={
                                    tag === "bestseller"
                                      ? "accent"
                                      : tag === "chefs_special"
                                      ? "success"
                                      : "default"
                                  }
                                  className="text-[11px] px-2 py-0"
                                >
                                  {TAG_LABELS[tag] ?? tag}
                                </Badge>
                              ))}
                              {soldOut && (
                                <Badge variant="destructive" className="text-[11px]">
                                  Sold out
                                </Badge>
                              )}
                            </div>

                            <h3 className="font-semibold text-base leading-snug">
                              {getItemName(item)}
                            </h3>

                            {/* Pricing */}
                            <div className="flex items-center gap-2 flex-wrap">
                              {priced.savings > 0 ? (
                                <>
                                  <span className="font-bold text-base text-zinc-900 dark:text-zinc-50">
                                    {hasVariants ? "From " : ""}
                                    {formatINR(priced.final)}
                                  </span>
                                  <span className="text-sm text-zinc-400 line-through">
                                    {formatINR(priced.original)}
                                  </span>
                                  {priced.label && (
                                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                                      {priced.label}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="font-bold text-base text-zinc-900 dark:text-zinc-50">
                                  {hasVariants ? "From " : ""}
                                  {formatINR(priced.original)}
                                </span>
                              )}
                            </div>
                            {formatHalfFullSummary(item.variants, formatINR) && (
                              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                {formatHalfFullSummary(item.variants, formatINR)}
                              </p>
                            )}

                            {getItemDescription(item) && (
                              <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                                {getItemDescription(item)}
                              </p>
                            )}

                            <div className="flex items-center gap-3 flex-wrap pt-0.5 text-xs text-zinc-500">
                              {item.spice_level !== null && item.spice_level > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400"
                                  title={`Spice level ${item.spice_level}/3`}
                                >
                                  {Array.from({ length: item.spice_level }).map(
                                    (_, idx) => (
                                      <Flame key={idx} className="h-3.5 w-3.5 fill-current" />
                                    )
                                  )}
                                </span>
                              )}
                              {hasVariants && (
                                <span>
                                  {item.variants!.map((v) => v.label).join(" / ")}
                                </span>
                              )}
                              {item.allergens?.length > 0 && (
                                <span className="text-[11px] text-zinc-400">
                                  Contains: {item.allergens.join(", ")}
                                </span>
                              )}
                            </div>
                          </div>

                          {itemImageUrl && (
                            <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                              <Image
                                src={itemImageUrl}
                                alt={getItemName(item)}
                                fill
                                sizes="112px"
                                className="object-cover"
                              />
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Footer - Powered by TapMenu */}
        {!isEmbedded && (
          <footer className="mt-6 py-4 px-4 border-t border-zinc-100 dark:border-zinc-800 text-center">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-[#0a1a33] dark:hover:text-white transition-colors"
            >
              <span>Powered by</span>
              <span className="font-bold text-[#0a1a33] dark:text-white">TapMenu</span>
              <span className="text-zinc-400 dark:text-zinc-500">by Vyapaar</span>
            </a>
          </footer>
        )}
      </div>

      {/* Item Detail Bottom Sheet */}
      <ModalDialog
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? getItemName(selectedItem) : ""}
        variant="sheet"
      >
        {selectedItem && (
          <div className="space-y-4">
            {selectedItemImageUrl && (
              <div className="relative h-56 w-full overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                <Image
                  src={selectedItemImageUrl}
                  alt={getItemName(selectedItem)}
                  fill
                  sizes="(max-width: 640px) 100vw, 560px"
                  className="object-cover"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <DietBadge diet={selectedItem.diet} showLabel />
                {selectedItem.tags?.map((tag) => (
                  <Badge key={tag} variant="accent">
                    {TAG_LABELS[tag] ?? tag}
                  </Badge>
                ))}
                {!selectedItem.is_available && (
                  <Badge variant="destructive">Sold out</Badge>
                )}
              </div>
              {(() => {
                const priced = computeItemPrice(
                  selectedItem.base_price,
                  selectedItem.id,
                  selectedItem.category_id,
                  activeOffers,
                  now
                );
                return (
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold">
                      {formatINR(priced.final)}
                    </span>
                    {priced.savings > 0 && (
                      <span className="text-sm text-zinc-400 line-through">
                        {formatINR(priced.original)}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>

            {getItemDescription(selectedItem) && (
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {getItemDescription(selectedItem)}
              </p>
            )}

            {(selectedItem.variants?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Portion Sizes / Variants
                </h4>
                <div className="space-y-2">
                  {selectedItem.variants!.map((v) => {
                    const vp = computeItemPrice(
                      v.price,
                      selectedItem.id,
                      selectedItem.category_id,
                      activeOffers,
                      now
                    );
                    return (
                      <div
                        key={v.id}
                        className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/70 px-3.5 py-2.5 text-sm"
                      >
                        <span className="font-medium">{v.label}</span>
                        <span className="flex items-center gap-2 font-semibold">
                          <span>{formatINR(vp.final)}</span>
                          {vp.savings > 0 && (
                            <span className="text-xs text-zinc-400 line-through">
                              {formatINR(vp.original)}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(selectedItem.addons?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Optional Add-ons
                </h4>
                <div className="space-y-2">
                  {selectedItem.addons!.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl bg-zinc-50 dark:bg-zinc-800/70 px-3.5 py-2.5 text-sm"
                    >
                      <span>{a.label}</span>
                      <span className="font-medium">+{formatINR(a.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedItem.allergens?.length > 0 && (
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <p className="text-xs text-zinc-500">
                  Allergen & dietary info:{" "}
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {selectedItem.allergens.join(", ")}
                  </span>
                </p>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
