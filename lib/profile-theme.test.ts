import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "./theme-schema";
import { mergeProfileTheme } from "./profile-theme";

describe("mergeProfileTheme", () => {
  it("preserves Theme Studio configuration when profile fields are unchanged", () => {
    expect(mergeProfileTheme(DEFAULT_THEME, {})).toEqual(DEFAULT_THEME);
  });

  it("updates requested legacy controls without dropping modern theme settings", () => {
    const updated = mergeProfileTheme(DEFAULT_THEME, { primary: "#123456", font: "playfair" });
    expect(updated).toMatchObject({
      layout: DEFAULT_THEME.layout,
      preset: DEFAULT_THEME.preset,
      hero: DEFAULT_THEME.hero,
      light: { tokens: { brand: "#123456", bg: DEFAULT_THEME.light.tokens.bg } },
      dark: { tokens: { brand: "#123456", bg: DEFAULT_THEME.dark.tokens.bg } },
      fonts: { ...DEFAULT_THEME.fonts, body: "playfair" },
    });
  });

  it("continues to save legacy theme rows", () => {
    expect(mergeProfileTheme({ primary: "#123456", font: "inter" }, { font: "dm_sans" })).toEqual({ primary: "#123456", font: "dm_sans" });
  });
});
