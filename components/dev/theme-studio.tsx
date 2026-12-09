"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save, RotateCcw, Eye, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { updateRestaurantThemeAction } from "@/app/actions/dev";
import { DEFAULT_THEME, TOKEN_KEYS, parseRestaurantTheme, type RestaurantTheme, type ThemeToken } from "@/lib/theme-schema";
import { THEME_PRESETS, contrastRatio, themeContrastPairs } from "@/lib/theme-presets";
import type { Restaurant } from "@/types/database";

const fontLabels = { anton: "Anton", bebas_neue: "Bebas Neue", oswald: "Oswald", playfair: "Playfair Display", dm_serif: "DM Serif Display", lora: "Lora", inter: "Inter", dm_sans: "DM Sans", plus_jakarta: "Plus Jakarta Sans", manrope: "Manrope" } as const;
const tokenLabels: Record<ThemeToken, string> = { bg: "Page background", surface: "Card surface", text: "Text", textMuted: "Muted text", border: "Border", brand: "Brand / prices", accent: "Accent", heroBg1: "Hero gradient start", heroBg2: "Hero gradient end", heroText: "Hero text", heroAccent: "Hero highlight" };

function updateToken(theme: RestaurantTheme, mode: "light" | "dark", token: ThemeToken, value: string): RestaurantTheme {
  return { ...theme, [mode]: { tokens: { ...theme[mode].tokens, [token]: value } } };
}
function mixHex(source: string, target: "#000000" | "#ffffff", amount: number) {
  const s = source.slice(1);
  const rgb = (s.length === 3 ? s.split("").map((x) => x + x) : s.match(/.{2}/g) ?? []).map((x) => parseInt(x, 16));
  const mixed = rgb.map((channel) => Math.round(channel + ((target === "#ffffff" ? 255 : 0) - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
function autoFixContrast(theme: RestaurantTheme, mode: "light" | "dark"): RestaurantTheme {
  let next = { ...theme, [mode]: { tokens: { ...theme[mode].tokens } } } as RestaurantTheme;
  const fix = (foreground: ThemeToken, backgrounds: ThemeToken[]) => {
    const tokens = next[mode].tokens;
    const source = tokens[foreground];
    const backgroundColors = backgrounds.map((key) => tokens[key]);
    const passes = (color: string) => backgroundColors.every((background) => contrastRatio(color, background) >= 4.5);
    if (passes(source)) return;
    const candidates: { color: string; amount: number }[] = [];
    for (const target of ["#000000", "#ffffff"] as const) {
      for (let step = 1; step <= 100; step += 1) {
        const amount = step / 100;
        const color = mixHex(source, target, amount);
        if (passes(color)) { candidates.push({ color, amount }); break; }
      }
    }
    const best = candidates.sort((a, b) => a.amount - b.amount)[0];
    if (best) next = updateToken(next, mode, foreground, best.color);
  };
  fix("text", ["bg", "surface"]); fix("textMuted", ["bg", "surface"]); fix("brand", ["bg", "surface"]); fix("heroText", ["heroBg1", "heroBg2"]); fix("heroAccent", ["heroBg1", "heroBg2"]);
  return next;
}

export function ThemeStudio({ restaurant, initialTheme }: { restaurant: Restaurant; initialTheme: RestaurantTheme }) {
  const router = useRouter();
  const [theme, setTheme] = React.useState<RestaurantTheme>(() => ({ ...initialTheme, layout: "editorial" }));
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [savedSlug, setSavedSlug] = React.useState<string | null>(null);
  const [hexDraft, setHexDraft] = React.useState<Record<string, string>>({});
  const frame = React.useRef<HTMLIFrameElement>(null);
  const pairs = themeContrastPairs(theme, mode);
  const failures = pairs.filter(([, fg, bg]) => contrastRatio(fg, bg) < 4.5);

  React.useEffect(() => {
    const pushDraft = () => frame.current?.contentWindow?.postMessage({ type: "tapmenu-theme-preview", theme, mode }, window.location.origin);
    pushDraft();
    const timer = window.setInterval(pushDraft, 750);
    return () => window.clearInterval(timer);
  }, [theme, mode]);

  async function save() {
    setBusy(true); setMessage(""); setSavedSlug(null);
    try {
      await updateRestaurantThemeAction(restaurant.id, theme);
      setMessage("Theme saved. Public menu cache refreshed.");
      setSavedSlug(restaurant.slug);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save theme.");
    } finally { setBusy(false); }
  }

  function choosePreset(id: RestaurantTheme["preset"]) {
    const base = THEME_PRESETS[id].theme;
    setTheme({ ...base, hero: { ...theme.hero, ...base.hero }, features: { ...theme.features, ...base.features }, cta: { ...theme.cta, ...base.cta } });
  }

  return <main className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-zinc-500">Developer only · Drafts preview live</p><h1 className="text-2xl font-bold">Theme Studio · {restaurant.name}</h1><p className="text-sm text-zinc-500">No restaurant is switched until you save its theme.</p></div><div className="flex gap-2"><Button variant="outline" onClick={() => setTheme({ ...THEME_PRESETS[theme.preset].theme, layout: "editorial" })}><RotateCcw size={16} />Reset to preset</Button><Button onClick={save} disabled={busy}><Save size={16} />{busy ? "Saving…" : "Save theme"}</Button></div></div>
    {message && <p role="status" className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">{message}{savedSlug && <a href={`/r/${encodeURIComponent(savedSlug)}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">Open saved menu</a>}</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(360px,520px)_minmax(0,1fr)]">
      <section className="space-y-5 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="theme-preset">Preset</Label><Select id="theme-preset" value={theme.preset} onChange={(e) => choosePreset(e.target.value as RestaurantTheme["preset"])}>{Object.entries(THEME_PRESETS).map(([id, preset]) => <option key={id} value={id}>{preset.label}</option>)}</Select></div><div><Label htmlFor="theme-layout">Layout</Label><Select id="theme-layout" value={theme.layout} onChange={(e) => setTheme({ ...theme, layout: e.target.value as RestaurantTheme["layout"] })}><option value="editorial">Editorial</option><option value="classic">Classic</option></Select></div></div>
        <div className="flex gap-2" role="tablist" aria-label="Theme mode"><Button variant={mode === "light" ? "default" : "outline"} onClick={() => setMode("light")}>Light</Button><Button variant={mode === "dark" ? "default" : "outline"} onClick={() => setMode("dark")}>Dark</Button></div>
        <div className="grid gap-3 sm:grid-cols-2">{TOKEN_KEYS.map((key) => { const field = `${mode}-${key}`; const value = theme[mode].tokens[key]; return <div key={key}><Label htmlFor={field}>{tokenLabels[key]}</Label><div className="flex gap-2"><input id={field} aria-label={`${mode} ${tokenLabels[key]} color`} type="color" value={value} onChange={(e) => { setTheme(updateToken(theme, mode, key, e.target.value)); setHexDraft((current) => { const next = { ...current }; delete next[field]; return next; }); }} className="h-11 w-12 rounded border"/><Input value={hexDraft[field] ?? value} aria-label={`${mode} ${tokenLabels[key]} hex`} onChange={(e) => { const nextValue = e.target.value; setHexDraft((current) => ({ ...current, [field]: nextValue })); if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(nextValue)) setTheme(updateToken(theme, mode, key, nextValue)); }} onBlur={() => { setHexDraft((current) => { const next = { ...current }; delete next[field]; return next; }); }} /></div></div>; })}</div>
        <div className="grid gap-3 sm:grid-cols-3">{(["display", "heading", "body"] as const).map((role) => <div key={role}><Label htmlFor={`font-${role}`}>{role} font</Label><Select id={`font-${role}`} value={theme.fonts[role]} onChange={(e) => setTheme({ ...theme, fonts: { ...theme.fonts, [role]: e.target.value as RestaurantTheme["fonts"][typeof role] } })}>{Object.entries(fontLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></div>)}</div>
        <fieldset className="space-y-3"><legend className="font-semibold">Hero copy</legend><div className="grid gap-3 sm:grid-cols-2">{(["lead", "accentWord", "watermark", "subline"] as const).map((key) => <div key={key}><Label htmlFor={`hero-${key}`}>{key === "accentWord" ? "Accent word" : key === "lead" ? "Headline" : key === "subline" ? "Subline" : "Watermark"}</Label><Input id={`hero-${key}`} maxLength={key === "subline" ? 180 : 70} value={theme.hero[key]} onChange={(e) => setTheme({ ...theme, hero: { ...theme.hero, [key]: e.target.value } })}/></div>)}</div><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={theme.hero.showWatermark} onChange={(e) => setTheme({ ...theme, hero: { ...theme.hero, showWatermark: e.target.checked } })}/>Show watermark</label></fieldset>
        <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="cta-label">CTA label</Label><Input id="cta-label" maxLength={32} value={theme.cta.label} onChange={(e) => setTheme({ ...theme, cta: { label: e.target.value } })}/></div><div><Label htmlFor="density">Density</Label><Select id="density" value={theme[mode].tokens.density} onChange={(e) => setTheme({ ...theme, [mode]: { tokens: { ...theme[mode].tokens, density: e.target.value as "comfortable" | "compact" } } })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></Select></div></div>
        <fieldset className="grid gap-1 sm:grid-cols-2"><legend className="mb-2 font-semibold">Features</legend>{(Object.keys(theme.features) as (keyof RestaurantTheme["features"])[]).map((key) => <label className="flex min-h-11 items-center gap-2" key={key}><input type="checkbox" checked={theme.features[key]} onChange={(e) => setTheme({ ...theme, features: { ...theme.features, [key]: e.target.checked } })}/>{key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)}</label>)}</fieldset>
        <section aria-live="polite" className="rounded-xl border p-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Contrast check</h2><Button variant="outline" onClick={() => setTheme(autoFixContrast(theme, mode))}><SlidersHorizontal size={15}/>Auto-fix</Button></div>{failures.length ? <ul className="mt-2 list-inside list-disc text-sm text-amber-700">{failures.map(([name]) => <li key={name}>{name} is below WCAG AA (4.5:1)</li>)}</ul> : <p className="mt-2 text-sm text-emerald-700">All checked text pairs meet WCAG AA.</p>}</section>
      </section>
      <section className="min-w-0 space-y-2"><div className="flex items-center gap-2 text-sm font-medium"><Eye size={16}/>Live preview · {restaurant.slug}</div><iframe ref={frame} title={`Live theme preview for ${restaurant.name}`} src={`/r/${encodeURIComponent(restaurant.slug)}?preview=1`} className="h-[78vh] min-h-[620px] w-full rounded-2xl border border-zinc-300 bg-white dark:border-zinc-700" /></section>
    </div>
  </main>;
}

export function getInitialStudioTheme(value: unknown) { return parseRestaurantTheme(value ?? DEFAULT_THEME); }
