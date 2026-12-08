import { z } from "zod";

export const FONT_KEYS = ["anton", "bebas_neue", "oswald", "playfair", "dm_serif", "lora", "inter", "dm_sans", "plus_jakarta", "manrope"] as const;
export type FontKey = (typeof FONT_KEYS)[number];
export const TOKEN_KEYS = ["bg", "surface", "text", "textMuted", "border", "brand", "accent", "heroBg1", "heroBg2", "heroText", "heroAccent"] as const;
export type ThemeToken = (typeof TOKEN_KEYS)[number];
const hex = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
const tokens = z.object({
  bg: hex, surface: hex, text: hex, textMuted: hex, border: hex, brand: hex, accent: hex,
  heroBg1: hex, heroBg2: hex, heroText: hex, heroAccent: hex,
  radius: z.enum(["sm", "md", "lg", "pill"]), density: z.enum(["comfortable", "compact"]),
}).strict();
export const restaurantThemeSchema = z.object({
  version: z.literal(2), layout: z.enum(["classic", "editorial"]),
  preset: z.enum(["editorial-ember", "midnight-gold", "fresh-green", "royal-berry", "clean-classic"]),
  fonts: z.object({ display: z.enum(FONT_KEYS), heading: z.enum(FONT_KEYS), body: z.enum(FONT_KEYS) }).strict(),
  light: z.object({ tokens }), dark: z.object({ tokens }),
  hero: z.object({ lead: z.string().max(70), accentWord: z.string().max(40), watermark: z.string().max(32), subline: z.string().max(180), showWatermark: z.boolean() }).strict(),
  features: z.object({ search: z.boolean(), sort: z.boolean(), vegOnly: z.boolean(), whatsappButton: z.boolean(), infoStrip: z.boolean() }).strict(),
  cta: z.object({ label: z.string().max(32) }).strict(),
}).strict();
export type RestaurantTheme = z.infer<typeof restaurantThemeSchema>;

export const DEFAULT_THEME: RestaurantTheme = {
  version: 2, layout: "classic", preset: "clean-classic",
  fonts: { display: "oswald", heading: "playfair", body: "inter" },
  light: { tokens: { bg: "#f7f2e7", surface: "#fffaf0", text: "#28221d", textMuted: "#6d6257", border: "#ded5c7", brand: "#bd2828", accent: "#d9a93c", heroBg1: "#20140f", heroBg2: "#462317", heroText: "#fffaf0", heroAccent: "#f0c75e", radius: "lg", density: "comfortable" } },
  dark: { tokens: { bg: "#11100f", surface: "#1b1918", text: "#f8f4ed", textMuted: "#b8ada0", border: "#39332e", brand: "#f16b52", accent: "#e6bd56", heroBg1: "#100d0b", heroBg2: "#35190f", heroText: "#fffaf0", heroAccent: "#f0c75e", radius: "lg", density: "comfortable" } },
  hero: { lead: "FIND SOMETHING", accentWord: "DELICIOUS.", watermark: "MENU", subline: "Explore the dishes and specials made fresh for you.", showWatermark: true },
  features: { search: true, sort: true, vegOnly: true, whatsappButton: true, infoStrip: true }, cta: { label: "Order enquiry" },
};

function isHex(value: unknown): value is string { return typeof value === "string" && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value); }
export function parseRestaurantTheme(value: unknown): RestaurantTheme {
  const parsed = restaurantThemeSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  // Existing rows used { primary, font }. Keep their established classic layout.
  if (value && typeof value === "object") {
    const legacy = value as { primary?: unknown; font?: unknown };
    if (isHex(legacy.primary)) {
      const safeFont: FontKey = legacy.font === "dm_sans" ? "dm_sans" : legacy.font === "playfair" ? "playfair" : legacy.font === "plus_jakarta" ? "plus_jakarta" : "inter";
      return { ...DEFAULT_THEME, fonts: { ...DEFAULT_THEME.fonts, body: safeFont }, light: { tokens: { ...DEFAULT_THEME.light.tokens, brand: legacy.primary } }, dark: { tokens: { ...DEFAULT_THEME.dark.tokens, brand: legacy.primary } } };
    }
  }
  return DEFAULT_THEME;
}

export function getLegacyThemeControls(value: unknown): { primary: string; font: "inter" | "plus_jakarta" | "playfair" | "dm_sans" } {
  const parsed = parseRestaurantTheme(value);
  if (value && typeof value === "object" && "primary" in value) {
    const legacy = value as { primary?: unknown; font?: unknown };
    return { primary: isHex(legacy.primary) ? legacy.primary : parsed.light.tokens.brand, font: legacy.font === "playfair" || legacy.font === "plus_jakarta" || legacy.font === "dm_sans" ? legacy.font : "inter" as const };
  }
  const body = parsed.fonts.body;
  return { primary: parsed.light.tokens.brand, font: body === "playfair" || body === "plus_jakarta" || body === "dm_sans" ? body : "inter" as const };
}

export function themeCssVariables(themeInput: unknown, mode: "light" | "dark" = "light"): Record<string, string> {
  const theme = parseRestaurantTheme(themeInput);
  const selected = theme[mode].tokens;
  const out: Record<string, string> = {};
  for (const key of TOKEN_KEYS) out[`--menu-${key.replace(/[A-Z0-9]/g, (m) => `-${m.toLowerCase()}`)}`] = selected[key];
  out["--menu-radius"] = ({ sm: "0.375rem", md: "0.75rem", lg: "1rem", pill: "9999px" })[selected.radius];
  out["--menu-density"] = selected.density === "compact" ? "0.75rem" : "1rem";
  const families: Record<FontKey, string> = {
    anton: "Tap Anton", bebas_neue: "Tap Bebas Neue", oswald: "Tap Oswald", playfair: "Tap Playfair", dm_serif: "Tap DM Serif", lora: "Tap Lora", inter: "Tap Inter", dm_sans: "Tap DM Sans", plus_jakarta: "Tap Plus Jakarta", manrope: "Tap Manrope",
  };
  out["--menu-display-font"] = `"${families[theme.fonts.display]}", sans-serif`;
  out["--menu-heading-font"] = `"${families[theme.fonts.heading]}", "Tap Noto Serif Devanagari", Georgia, serif`;
  out["--menu-body-font"] = `"${families[theme.fonts.body]}", "Tap Noto Sans Devanagari", sans-serif`;
  return out;
}
