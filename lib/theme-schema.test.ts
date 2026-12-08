import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, parseRestaurantTheme, themeCssVariables } from "./theme-schema";
import { contrastRatio, THEME_PRESETS, themeContrastPairs } from "./theme-presets";

describe("restaurant themes", () => {
  it("keeps classic defaults and maps legacy themes safely", () => {
    expect(parseRestaurantTheme(null).layout).toBe("classic");
    expect(parseRestaurantTheme({ primary: "#123456", font: "playfair" }).light.tokens.brand).toBe("#123456");
  });
  it.each(["red;}body{display:none", "url(https://evil.test)", "expression(alert(1))", "x".repeat(5000)])("rejects unsafe color strings: %s", (value) => {
    expect(parseRestaurantTheme({ ...DEFAULT_THEME, light: { tokens: { ...DEFAULT_THEME.light.tokens, bg: value } } })).toEqual(DEFAULT_THEME);
  });
  it("maps only validated values to CSS properties", () => {
    const vars = themeCssVariables({ ...DEFAULT_THEME, light: { tokens: { ...DEFAULT_THEME.light.tokens, brand: "red;}body{display:none" } } });
    expect(vars["--menu-brand"]).toBe(DEFAULT_THEME.light.tokens.brand);
    expect(vars["--menu-hero-bg-1"]).toBe(DEFAULT_THEME.light.tokens.heroBg1);
    expect(Object.keys(vars).every((key) => key.startsWith("--menu-"))).toBe(true);
  });
  it("provides accessible text pairs in every preset and mode", () => {
    for (const { theme } of Object.values(THEME_PRESETS)) {
      for (const mode of ["light", "dark"] as const) {
        for (const [, foreground, background] of themeContrastPairs(theme, mode)) {
          expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
