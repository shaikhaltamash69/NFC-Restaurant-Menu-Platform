"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowUpDown, Clock3, MapPin, Moon, Search, Sun, Leaf, MessageCircle, Sparkles, Tag } from "lucide-react";
import { ItemSheet } from "../item-sheet";
import { OfferAnnouncement } from "../offer-announcement";
import { getRestaurantLinks } from "@/lib/menu-links";
import { formatOfferBadge, isOfferActiveAt, isSpecialActiveAt, computeItemPrice } from "@/lib/pricing";
import { formatINR, toDisplayCase } from "@/lib/utils";
import { resolveAssetUrl } from "@/lib/asset-url";
import { filterAndSortEditorialItems, type EditorialSort } from "@/lib/editorial-menu";
import { parseRestaurantTheme, themeCssVariables } from "@/lib/theme-schema";
import type { MenuItem, PublicMenuData, TapSource } from "@/types/database";

type Lang = "en" | "hi" | "mr";
const sortOptions: [EditorialSort, string][] = [["featured", "Featured"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["name", "A to Z"]];

function EditorialOfferStrip({ offers, now, brand }: { offers: PublicMenuData["offers"]; now: Date; brand: string }) {
  if (!offers.length) return null;
  return <section aria-label="Current offers" className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
    <div className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {offers.map((offer) => {
        const remaining = Math.max(0, new Date(offer.ends_at).getTime() - now.getTime());
        const days = Math.floor(remaining / 86_400_000);
        const endsToday = days === 0 && remaining > 0;
        return <article key={offer.id} className="flex min-h-[82px] w-[min(82vw,290px)] shrink-0 items-center gap-3 rounded-xl border px-3 py-2.5 sm:w-[300px]" style={{ background: `color-mix(in srgb, ${brand} 7%, var(--menu-surface))`, borderColor: `color-mix(in srgb, ${brand} 30%, var(--menu-border))` }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ color: brand, background: `color-mix(in srgb, ${brand} 14%, transparent)` }}><Tag size={17} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-extrabold" style={{ color: brand }}>{formatOfferBadge(offer)}</span><span className="mt-0.5 block truncate text-xs text-[var(--menu-text)]">{offer.title}</span>{offer.description && <span className="block truncate text-[11px] text-[var(--menu-text-muted)]">{offer.description}</span>}</span>
          <span className="shrink-0 self-start rounded-full px-2 py-1 text-[10px] font-semibold" style={{ color: brand, background: `color-mix(in srgb, ${brand} 10%, transparent)` }}><Clock3 className="mr-1 inline h-3 w-3" aria-hidden="true" />{endsToday ? "Ends today" : `Ends in ${days}d`}</span>
        </article>;
      })}
    </div>
  </section>;
}

function EditorialSpecials({ specials, now, brand, onSelect }: { specials: PublicMenuData["specials"]; now: Date; brand: string; onSelect: (special: PublicMenuData["specials"][number]) => void }) {
  const active = specials.filter((special) => isSpecialActiveAt(special, now));
  if (!active.length) return null;
  return <section aria-labelledby="editorial-specials-title" className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
    <div className="mb-2 flex items-center gap-2"><Sparkles className="h-4 w-4" style={{ color: brand }} /><h2 id="editorial-specials-title" className="text-sm font-bold">Today&apos;s specials</h2></div>
    <div className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {active.map((special) => {
        const imageUrl = resolveAssetUrl(special.image_url);
        return <button type="button" key={special.id} onClick={() => onSelect(special)} className="flex min-h-[76px] w-[min(82vw,290px)] shrink-0 items-center gap-3 rounded-xl border border-[var(--menu-border)] bg-[var(--menu-surface)] p-2.5 text-left shadow-sm transition hover:border-[var(--menu-brand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--menu-brand)] sm:w-[300px]">
          {imageUrl ? <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--menu-bg)]"><Image src={imageUrl} alt="" fill sizes="56px" className="object-cover" /></span> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ color: brand, background: `color-mix(in srgb, ${brand} 12%, transparent)` }}><Sparkles size={17} aria-hidden="true" /></span>}
          <span className="min-w-0 flex-1"><span className="mb-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white" style={{ backgroundColor: brand }}>Today&apos;s special</span><span className="block truncate text-sm font-bold text-[var(--menu-text)]">{special.title.replace(/^today['’]s special\s*:?\s*/i, "")}</span>{special.description && <span className="mt-0.5 block truncate text-xs text-[var(--menu-text-muted)]">{special.description}</span>}</span>
        </button>;
      })}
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
    {!isPreview && !isEmbedded && <OfferAnnouncement offers={activeOffers} restaurantName={restaurant.name} accentColor={t.brand} />}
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
    <EditorialOfferStrip offers={activeOffers} now={now} brand={t.brand} />
    <EditorialSpecials specials={specials} now={now} brand={t.brand} onSelect={(special) => { const item = items.find((entry) => entry.id === special.item_id); if (item) setSelected(item); }} />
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
      {visible.length === 0 ? <p className="rounded-xl border border-[var(--menu-border)] p-8 text-center">No dishes match these filters.</p> : <div className="grid gap-x-12 lg:grid-cols-2">{visible.map((item) => {
        const category = categories.find((entry) => entry.id === item.category_id);
        const priced = computeItemPrice(item.base_price, item.id, item.category_id, activeOffers);
        const name = lang !== "en" && item.name_i18n?.[lang] ? item.name_i18n[lang] : item.name;
        const desc = lang !== "en" && item.description_i18n?.[lang] ? item.description_i18n[lang] : item.description;
        const itemImageUrl = resolveAssetUrl(item.image_url);
        return <button type="button" key={item.id} onClick={() => setSelected(item)} className="group flex min-h-[88px] w-full items-start gap-3 border-b border-[var(--menu-border)] py-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--menu-brand)]">
          {theme[mode].tokens.density === "comfortable" && itemImageUrl && <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[var(--menu-radius)] bg-[var(--menu-surface)]"><Image src={itemImageUrl} alt="" fill sizes="64px" className="object-cover" /></span>}
          <span className="min-w-0 flex-1"><span className="mb-1 block text-[10px] font-bold uppercase tracking-[.16em] text-[var(--menu-text-muted)]">{category?.name}</span><span className="block font-semibold leading-snug group-hover:text-[var(--menu-brand)]" style={{ fontFamily: "var(--menu-heading-font)" }}>{name}</span>{desc && <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-[var(--menu-text-muted)]">{desc}</span>}<span className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide"><span className={`h-2.5 w-2.5 rounded-sm ${item.diet === "non_veg" ? "bg-red-600" : item.diet === "egg" ? "bg-amber-500" : "bg-emerald-600"}`} aria-hidden="true" /><span>{item.diet === "non_veg" ? "Non-veg" : item.diet === "vegan" ? "Vegan" : item.diet === "egg" ? "Contains egg" : "Veg"}</span>{!item.is_available && <span className="rounded bg-zinc-500/15 px-2 py-1">Sold out</span>}</span></span>
          <span className="shrink-0 text-right"><span className="block font-black text-[var(--menu-brand)]">{price(priced.final)}</span>{priced.savings > 0 && <><span className="block text-xs text-[var(--menu-text-muted)] line-through">{price(item.base_price)}</span><span className="mt-1 inline-block rounded bg-[var(--menu-brand)]/10 px-2 py-1 text-[10px] font-bold text-[var(--menu-brand)]">{(() => { const pct = activeOffers.find((offer) => offer.discount_type === "percent" && (offer.scope === "all" || offer.targets?.some((target) => target.item_id === item.id || target.category_id === item.category_id))); return pct ? `${pct.discount_value}% off` : `Save ${price(priced.savings)}`; })()}</span></>}</span>
        </button>;
      })}</div>}
    </main>
    <footer className="mt-12 border-t border-[var(--menu-border)] bg-[var(--menu-surface)]"><div className="mx-auto max-w-6xl space-y-3 px-4 py-8 text-sm text-[var(--menu-text-muted)] sm:px-6"><h2 className="font-bold text-[var(--menu-text)]">Find us</h2>{restaurant.address && <p>{restaurant.address}{restaurant.city ? `, ${restaurant.city}` : ""}</p>}<div className="flex flex-wrap gap-2">{links.map((link) => <a key={link.label} href={link.href} target={link.external ? "_blank" : undefined} rel={link.external ? "noopener noreferrer" : undefined} aria-label={`${link.label} ${restaurant.name}`} className="inline-flex min-h-11 items-center rounded-full border border-[var(--menu-border)] px-4">{link.label}</a>)}</div>{hours.length > 0 && <div><h3 className="font-semibold text-[var(--menu-text)]">Opening hours</h3>{hours.map((hour, i) => <p key={`${i}-${hour}`}>{hour}</p>)}</div>}<p className="border-t border-[var(--menu-border)] pt-4 text-center text-xs">Powered by TapMenu</p></div></footer>
    {wa && theme.features.whatsappButton && !isEmbedded && <a href={wa.href} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${restaurant.name}`} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"><MessageCircle /></a>}
    <ItemSheet item={selected} offers={activeOffers} lang={lang} onClose={() => setSelected(null)} />
  </div>;
}
