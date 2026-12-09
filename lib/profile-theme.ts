import { DEFAULT_THEME, restaurantThemeSchema, type RestaurantTheme } from "./theme-schema";

type LegacyFont = "inter" | "plus_jakarta" | "playfair" | "dm_sans";

export function mergeProfileTheme(
  current: unknown,
  updates: { primary?: string; font?: LegacyFont },
): RestaurantTheme | { primary: string; font: LegacyFont } {
  const parsed = restaurantThemeSchema.safeParse(current);
  if (parsed.success) {
    const theme = parsed.data;
    return {
      ...theme,
      fonts: { ...theme.fonts, ...(updates.font ? { body: updates.font } : {}) },
      light: { tokens: { ...theme.light.tokens, ...(updates.primary ? { brand: updates.primary } : {}) } },
      dark: { tokens: { ...theme.dark.tokens, ...(updates.primary ? { brand: updates.primary } : {}) } },
    };
  }

  const legacy = current && typeof current === "object" ? current as { primary?: unknown; font?: unknown } : {};
  return {
    primary: updates.primary ?? (typeof legacy.primary === "string" ? legacy.primary : DEFAULT_THEME.light.tokens.brand),
    font: updates.font ?? (legacy.font === "playfair" || legacy.font === "plus_jakarta" || legacy.font === "dm_sans" ? legacy.font : "inter"),
  };
}
