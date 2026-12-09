"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowUpDown, Clock3, MapPin, Moon, Search, Sun, Leaf, MessageCircle, Star, Tag } from "lucide-react";
import { ItemSheet } from "../item-sheet";
import { OfferAnnouncement } from "../offer-announcement";
import { getRestaurantLinks } from "@/lib/menu-links";
import { formatOfferBadge, isOfferActiveAt, isSpecialActiveAt, computeItemPrice } from "@/lib/pricing";
import { formatINR, toDisplayCase } from "@/lib/utils";
import { resolveAssetUrl } from "@/lib/asset-url";
import { MenuFooterCredit } from "@/components/menu/menu-footer-credit";
import { filterAndSortEditorialItems, type EditorialSort } from "@/lib/editorial-menu";
import { parseRestaurantTheme, themeCssVariables } from "@/lib/theme-schema";
import { contrastRatio } from "@/lib/theme-presets";
import { formatHalfFullSummary } from "@/lib/portion-pricing";
import type { MenuItem, PublicMenuData, TapSource } from "@/types/database";

type Lang = "en" | "hi" | "mr";
const sortOptions: [EditorialSort, string][] = [["featured", "Featured"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["name", "A to Z"]];

function EditorialPromoPanels({ offers, specials, now, brand, text, onSelect }: { offers: PublicMenuData["offers"]; specials: PublicMenuData["specials"]; now: Date; brand: string; text: string; onSelect: (special: PublicMenuData["specials"][number]) => void }) {
  const activeSpecials = specials.filter((special) => isSpecialActiveAt(special, now));
  if (!offers.length && !activeSpecials.length) return null;
  const badgeText = contrastRatio("#ffffff", brand) >= contrastRatio(text, brand) ? "#ffffff" : text;
  const dayLabel = (endsAt: string) => {
    const remaining = Math.max(0, new Date(endsAt).getTime() - now.getTime());
    const days = Math.floor(remaining / 86_400_000);
    return days < 1 ? "Ends today" : `Ends in ${days}d`;
  };
  const panel = "min-w-0 rounded-2xl border border-[var(--menu-border)] bg-[var(--menu-surface)] p-3 sm:p-4";
  const heading = "mb-2.5 flex min-h-7 items-center justify-between gap-2 text-sm font-bold";
  return <section aria-label="Offers and today's special" className="mx-auto max-w-6xl px-4 pt-4 pb-4 sm:px-6">
    <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-2">
      {offers.length > 0 && <div className={`${panel} ${activeSpecials.length ? "" : "md:col-span-2"}`}>
        <div className={heading}><span className="inline-flex items-center gap-2"><Tag size={15} style={{ color: brand }} />Offers</span><span className="text-[11px] font-medium text-[var(--menu-text-muted)]">{offers.length} active</span></div>
        <div className="space-y-2">{offers.map((offer) => <article key={offer.id} className="flex min-h-[66px] items-center gap-3 rounded-xl border px-3 py-2.5" style={{ background: `color-mix(in srgb, ${brand} 6%, var(--menu-surface))`, borderColor: `color-mix(in srgb, ${brand} 23%, var(--menu-border))` }}>
          <span className="flex min-h-10 min-w-16 shrink-0 items-center justify-center rounded-lg px-2 text-xs font-black" style={{ color: badgeText, backgroundColor: brand }}>{formatOfferBadge(offer)}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[var(--menu-text)]">{offer.title}</span>{offer.description && <span className="mt-0.5 block truncate text-xs text-[var(--menu-text-muted)]">{offer.description}</span>}</span>
          <span className="shrink-0 text-[10px] font-medium text-[var(--menu-text-muted)]"><Clock3 className="mr-1 inline h-3 w-3" aria-hidden="true" />{dayLabel(offer.ends_at)}</span>
        </article>)}</div>
      </div>}
      {activeSpecials.length > 0 && <div className={`${panel} ${offers.length ? "" : "md:col-span-2"}`}>
        <div className={heading}><span className="inline-flex items-center gap-2"><Star size={15} style={{ color: brand }} />Today&apos;s special</span><span className="text-[11px] font-medium text-[var(--menu-text-muted)]">{activeSpecials.length} featured</span></div>
        <div className="space-y-2">{activeSpecials.map((special) => {
          const imageUrl = resolveAssetUrl(special.image_url);
          return <button type="button" key={special.id} onClick={() => onSelect(special)} className="flex min-h-[66px] w-full items-center gap-3 rounded-xl border border-[var(--menu-border)] bg-[var(--menu-bg)] px-3 py-2 text-left transition hover:border-[var(--menu-brand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--menu-brand)]">
            {imageUrl ? <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--menu-surface)]"><Image src={imageUrl} alt="" fill sizes="48px" className="object-cover" /></span> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ color: brand, background: `color-mix(in srgb, ${brand} 12%, transparent)` }}><Star size={17} aria-hidden="true" /></span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[var(--menu-text)]">{special.title.replace(/^today['’]s special\s*:?\s*/i, "")}</span>{special.description && <span className="mt-0.5 block truncate text-xs text-[var(--menu-text-muted)]">{special.description}</span>}</span>
            <span className="shrink-0 rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide" style={{ background: `color-mix(in srgb, ${brand} 12%, transparent)`, color: brand }}>Today</span>
          </button>;
        })}</div>
      </div>}
    </div>
  </section>;
}

export function EditorialMenu({ data, isPreview = false, isEmbedded = false }: { data: PublicMenuData; isPreview?: boolean; isEmbedded?: boolean }) {
  const { restaurant, categories, items, offers, specials } = data;
  const [theme, setTheme] = React.useState(() => parseRestaurantTheme(restaurant.theme));
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [search, setSearch] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [vegOnly, setVegOnly] = React.useState(false);
  const [sort, setSort] = React.useState<EditorialSort>("featured");
  const [lang, setLang] = React.useState<Lang>("en");
  const [selected, setSelected] = React.useState<MenuItem | null>(null);
  const [now, setNow] = React.useState(() => new Date());
  const t = theme[mode].tokens;
  const logoUrl = resolveAssetUrl(restaurant.logo_url);
  const coverUrl = resolveAssetUrl(restaurant.cover_url);
  const links = getRestaurantLinks(restaurant);
  const hours = Object.values(restaurant.opening_hours ?? {}).filter(Boolean);
  const activeOffers = React.useMemo(() => offers.filter((offer) => isOfferActiveAt(offer, now)), [offers, now]);
  const visible = React.useMemo(() => filterAndSortEditorialItems(items, { search, categoryId, vegOnly, sort, showSoldOut: restaurant.show_sold_out }), [items, search, categoryId, vegOnly, sort, restaurant.show_sold_out]);
  const visibleGroups = React.useMemo(() => categories.map((category) => ({
    category,
    items: visible.filter((item) => item.category_id === category.id),
  })).filter((group) => group.items.length > 0), [categories, visible]);
  const hasTranslations = categories.some((c) => Object.keys(c.name_i18n ?? {}).length > 0) || items.some((i) => Object.keys(i.name_i18n ?? {}).length > 0 || Object.keys(i.description_i18n ?? {}).length > 0);
  const wa = links.find((link) => link.label.toLowerCase().includes("whatsapp"));
  const call = links.find((link) => link.label === "Call");
  const cta = wa ?? call;
  const css = React.useMemo(() => ({ ...themeCssVariables(theme, mode), colorScheme: mode } as React.CSSProperties), [theme, mode]);

  React.useEffect(() => setTheme(parseRestaurantTheme(restaurant.theme)), [restaurant.theme]);
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("themeMode") === "dark") setMode("dark");
  }, []);
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  React.useEffect(() => {
    if (!isPreview) return;
    const receiveDraft = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== "tapmenu-theme-preview") return;
      setTheme(parseRestaurantTheme(event.data.theme));
      if (event.data.mode === "light" || event.data.mode === "dark") setMode(event.data.mode);
    };
    window.addEventListener("message", receiveDraft);
    window.parent.postMessage({ type: "tapmenu-theme-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receiveDraft);
  }, [isPreview]);
  React.useEffect(() => {
    if (isPreview || isEmbedded) return;
    const sourceParam = new URLSearchParams(window.location.search).get("src");
    const source: TapSource = sourceParam === "nfc" || sourceParam === "qr" ? sourceParam : "direct";
    navigator.sendBeacon?.("/api/track", new Blob([JSON.stringify({ restaurantId: restaurant.id, source })], { type: "application/json" }));
  }, [isPreview, isEmbedded, restaurant.id]);

  function price(value: number) {
    try { return new Intl.NumberFormat(undefined, { style: "currency", currency: restaurant.currency || "INR", maximumFractionDigits: 0 }).format(value); }
    catch { return formatINR(value); }
  }

  return <div lang={lang} data-editorial-menu style={css} className={`min-h-dvh bg-[var(--menu-bg)] text-[var(--menu-text)] pb-16 ${isEmbedded ? "pt-3" : ""}`}>
    {!isPreview && !isEmbedded && <OfferAnnouncement offers={activeOffers} restaurantName={restaurant.name} accentColor={t.brand} accentTextColor={contrastRatio("#ffffff", t.brand) >= contrastRatio(t.text, t.brand) ? "#ffffff" : t.text} menuTheme={{ text: t.text, textMuted: t.textMuted, surface: t.surface, bg: t.bg, border: t.border }} />}
    {theme.features.infoStrip && (restaurant.address || hours.length > 0) && <div className="bg-[var(--menu-hero-bg-1)] px-4 py-2 text-xs text-[var(--menu-hero-text)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-1"><span className="inline-flex items-center gap-2">{restaurant.address && <><MapPin className="h-3.5 w-3.5 text-[var(--menu-hero-accent)]" />{restaurant.address}{restaurant.city ? ` · ${restaurant.city}` : ""}</>}</span>{hours[0] && <span className="inline-flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-[var(--menu-hero-accent)]" />{hours[0]}</span>}</div></div>}
    <header className="sticky top-0 z-40 border-b border-[var(--menu-border)] bg-[var(--menu-surface)]/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-3 px-4 py-2 sm:px-6">
        {logoUrl && <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[var(--menu-border)] bg-[var(--menu-bg)]"><Image src={logoUrl} alt="" fill sizes="44px" className="object-contain" /></div>}
        <div className="min-w-0 flex-1"><p className="truncate font-bold" style={{ fontFamily: "var(--menu-heading-font)" }}>{restaurant.name}</p>{restaurant.description && <p className="truncate text-xs text-[var(--menu-text-muted)]">{restaurant.description}</p>}</div>
        {hasTranslations && <select aria-label="Menu language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="min-h-11 rounded-xl border border-[var(--menu-border)] bg-[var(--menu-bg)] px-2 text-sm"><option value="en">EN</option><option value="hi">हिंदी</option><option value="mr">मराठी</option></select>}
        <button type="button" aria-label={mode === "light" ? "Switch to dark theme" : "Switch to light theme"} onClick={() => setMode((v) => v === "light" ? "dark" : "light")} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--menu-border)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--menu-brand)]">{mode === "light" ? <Moon size={18} /> : <Sun size={18} />}</button>
        {cta && <a href={cta.href} target={cta.external ? "_blank" : undefined} rel={cta.external ? "noopener noreferrer" : undefined} className="hidden min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--menu-brand)] px-5 text-sm font-bold text-white sm:inline-flex">{wa && <MessageCircle size={16} />}{theme.cta.label}</a>}
      </div>
    </header>
    <section className="relative isolate overflow-hidden bg-[linear-gradient(120deg,var(--menu-hero-bg-1),var(--menu-hero-bg-2))] text-[var(--menu-hero-text)]">
      {coverUrl && <Image src={coverUrl} alt="" fill priority sizes="100vw" className="-z-20 object-cover opacity-25" />}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--menu-hero-bg-1)_0%,transparent_100%)]" />
      {theme.hero.showWatermark && <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 hidden select-none font-black uppercase leading-none opacity-[.055] lg:block" style={{ fontFamily: "var(--menu-display-font)", fontSize: "clamp(8rem,18vw,16rem)" }}>{theme.hero.watermark}</span>}
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <p className="mb-4 text-xs font-bold uppercase tracking-[.28em] text-[var(--menu-hero-accent)]">{restaurant.cuisine?.slice(0, 3).join(" · ") || "OUR MENU"}</p>
        <h1 className="max-w-3xl text-5xl font-black uppercase leading-[.95] tracking-tight sm:text-7xl lg:text-8xl" style={{ fontFamily: "var(--menu-display-font)" }}>{theme.hero.lead} <span className="block text-[var(--menu-hero-accent)]">{theme.hero.accentWord}</span></h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-[var(--menu-hero-text)]/75 sm:text-base">{theme.hero.subline}</p>
        {cta && <a href={cta.href} target={cta.external ? "_blank" : undefined} rel={cta.external ? "noopener noreferrer" : undefined} className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--menu-brand)] px-5 font-semibold text-white sm:hidden">{theme.cta.label}</a>}
      </div>
    </section>
    <EditorialPromoPanels offers={activeOffers} specials={specials} now={now} brand={t.brand} text={t.text} onSelect={(special) => { const item = items.find((entry) => entry.id === special.item_id); if (item) setSelected(item); }} />
    <section aria-label="Menu filters" className="border-y border-[var(--menu-border)] bg-[var(--menu-surface)] px-4 py-4 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 lg:flex-row">
        {theme.features.search && <label className="relative min-w-0 flex-1"><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--menu-text-muted)]" /><input aria-label="Search menu" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes..." className="min-h-11 w-full rounded-full border border-[var(--menu-border)] bg-[var(--menu-bg)] pl-11 pr-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--menu-brand)]" /></label>}
        <div className="flex flex-wrap items-center gap-2">
          {theme.features.sort && <label className="relative"><ArrowUpDown aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" /><select aria-label="Sort menu" value={sort} onChange={(e) => setSort(e.target.value as EditorialSort)} className="min-h-11 rounded-full border border-[var(--menu-border)] bg-[var(--menu-bg)] pl-9 pr-3">{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          {theme.features.vegOnly && <button type="button" aria-pressed={vegOnly} onClick={() => setVegOnly((v) => !v)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${vegOnly ? "border-emerald-700 bg-emerald-700 text-white" : "border-[var(--menu-border)] bg-[var(--menu-bg)]"}`}><Leaf className="mr-2 inline h-4 w-4" />Veg only</button>}
          <button type="button" onClick={() => { setSearch(""); setVegOnly(false); setCategoryId(null); setSort("featured"); }} className="min-h-11 px-3 text-sm font-semibold text-[var(--menu-brand)]">Clear filters ↺</button>
        </div>
      </div>
    </section>
    <nav aria-label="Menu categories" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-5 sm:px-6">
      {[{ id: null, name: "All items" }, ...categories.map((category) => ({ id: category.id, name: toDisplayCase(lang !== "en" && category.name_i18n?.[lang] ? category.name_i18n[lang] : category.name) }))].map((category) => <button key={category.id ?? "all"} type="button" aria-pressed={categoryId === category.id} onClick={() => setCategoryId(category.id)} className={`min-h-11 shrink-0 rounded-full border px-4 text-xs font-bold uppercase tracking-wider ${categoryId === category.id ? "border-[var(--menu-brand)] bg-[var(--menu-brand)] text-white" : "border-[var(--menu-border)] bg-[var(--menu-surface)]"}`}>{category.name}</button>)}
    </nav>
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="mb-3 flex justify-between text-xs text-[var(--menu-text-muted)]"><p aria-live="polite">{visible.length} items found</p><p>Prices in {restaurant.currency || "INR"}</p></div>
      {visible.length === 0 ? <p className="rounded-xl border border-[var(--menu-border)] p-8 text-center">No dishes match these filters.</p> : <div className="space-y-7">{visibleGroups.map(({ category, items: groupItems }) => <section key={category.id} aria-labelledby={`menu-category-${category.id}`}>
        <h2 id={`menu-category-${category.id}`} className="mb-2 border-b border-[var(--menu-border)] pb-2 text-lg font-bold tracking-tight sm:text-xl" style={{ fontFamily: "var(--menu-heading-font)" }}>{toDisplayCase(lang !== "en" && category.name_i18n?.[lang] ? category.name_i18n[lang] : category.name)}</h2>
        <div className="grid gap-x-12 lg:grid-cols-2">{groupItems.map((item) => {
          const priced = computeItemPrice(item.base_price, item.id, item.category_id, activeOffers);
          const name = lang !== "en" && item.name_i18n?.[lang] ? item.name_i18n[lang] : item.name;
          const desc = lang !== "en" && item.description_i18n?.[lang] ? item.description_i18n[lang] : item.description;
          const itemImageUrl = resolveAssetUrl(item.image_url);
          const portionSummary = formatHalfFullSummary(item.variants, price);
          return <button type="button" key={item.id} onClick={() => setSelected(item)} className="group flex min-h-[82px] w-full items-start gap-3 border-b border-[var(--menu-border)] py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--menu-brand)]">
            {theme[mode].tokens.density === "comfortable" && itemImageUrl && <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[var(--menu-radius)] bg-[var(--menu-surface)]"><Image src={itemImageUrl} alt="" fill sizes="56px" className="object-cover" /></span>}
            <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug group-hover:text-[var(--menu-brand)]" style={{ fontFamily: "var(--menu-heading-font)" }}>{name}</span>{desc && <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-[var(--menu-text-muted)]">{desc}</span>}<span className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide"><span className={`h-2.5 w-2.5 rounded-sm ${item.diet === "non_veg" ? "bg-red-600" : item.diet === "egg" ? "bg-amber-500" : "bg-emerald-600"}`} aria-hidden="true" /><span>{item.diet === "non_veg" ? "Non-veg" : item.diet === "vegan" ? "Vegan" : item.diet === "egg" ? "Contains egg" : "Veg"}</span>{!item.is_available && <span className="rounded bg-zinc-500/15 px-2 py-1">Sold out</span>}</span></span>
            <span className="shrink-0 text-right"><span className="block font-black text-[var(--menu-brand)]">{price(priced.final)}</span>{priced.savings > 0 && <><span className="block text-xs text-[var(--menu-text-muted)] line-through">{price(item.base_price)}</span><span className="mt-1 inline-block rounded bg-[var(--menu-brand)]/10 px-2 py-1 text-[10px] font-bold text-[var(--menu-brand)]">{(() => { const pct = activeOffers.find((offer) => offer.discount_type === "percent" && (offer.scope === "all" || offer.targets?.some((target) => target.item_id === item.id || target.category_id === item.category_id))); return pct ? `${pct.discount_value}% off` : `Save ${price(priced.savings)}`; })()}</span></>}{portionSummary && <span className="mt-1 block text-[10px] leading-tight text-[var(--menu-text-muted)]">{portionSummary}</span>}</span>
          </button>;
        })}</div>
      </section>)}</div>}
    </main>
    <footer className="mt-12 border-t border-[var(--menu-border)] bg-[var(--menu-surface)]"><div className="mx-auto max-w-6xl space-y-3 px-4 py-8 text-sm text-[var(--menu-text-muted)] sm:px-6"><h2 className="font-bold text-[var(--menu-text)]">Find us</h2>{restaurant.address && <p>{restaurant.address}{restaurant.city ? `, ${restaurant.city}` : ""}</p>}<div className="flex flex-wrap gap-2">{links.map((link) => <a key={link.label} href={link.href} target={link.external ? "_blank" : undefined} rel={link.external ? "noopener noreferrer" : undefined} aria-label={`${link.label} ${restaurant.name}`} className="inline-flex min-h-11 items-center rounded-full border border-[var(--menu-border)] px-4">{link.label}</a>)}</div>{hours.length > 0 && <div><h3 className="font-semibold text-[var(--menu-text)]">Opening hours</h3>{hours.map((hour, i) => <p key={`${i}-${hour}`}>{hour}</p>)}</div>}<MenuFooterCredit restaurantName={restaurant.name} isEmbedded={isEmbedded} isPreview={isPreview} /></div></footer>
    {wa && theme.features.whatsappButton && !isEmbedded && <a href={wa.href} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${restaurant.name}`} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"><MessageCircle /></a>}
    <ItemSheet item={selected} offers={activeOffers} lang={lang} onClose={() => setSelected(null)} />
  </div>;
}
