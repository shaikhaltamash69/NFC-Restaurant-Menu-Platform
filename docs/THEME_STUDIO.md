# Theme Studio (Phase 1)

Theme Studio is a developer-only, per-restaurant editor at `/dev/restaurants/<id>/theme`. It offers five curated light/dark palettes, allowlisted fonts, hero copy, feature toggles, density, contrast checks, and the classic/editorial layout switch. The editorial menu uses validated CSS tokens and the existing public-menu data/cache; it does not make additional database reads.

## Rollout safety

- The database is not migrated or bulk-updated. Existing legacy `{ primary, font }` values parse to the current classic layout and remain unchanged.
- A restaurant changes only after a developer explicitly saves Theme Studio. The canteen has not been switched by this feature work.
- Saving validates the complete version 2 object, checks developer access in the server action, writes the restaurant JSONB theme, audits the preset/layout, and invalidates the public menu cache.
- Preview is served from `/r/<slug>?preview=1`. It accepts drafts only through a same-origin `postMessage` whose sender is the parent frame. Preview does not save, track a menu visit, or show the offer popup.
- Light/dark tabs drive the preview mode, and editorial offer cards use the selected mode's brand color. After saving, Theme Studio offers a direct link to the public menu for verification.
- The old admin profile accent setting remains available. It does not expose Theme Studio.

## Fonts

Font files are latin-subset WOFF2 static assets in `public/theme-fonts/`; the browser requests only selected families. Noto Sans/Serif Devanagari assets are unicode-range fallbacks for Hindi and Marathi glyphs. Font assets are not imported into Worker JavaScript. License texts are in `docs/licenses/`.

## Checks and visual review

`lib/theme-schema.test.ts` checks legacy/invalid parsing, injection-shaped values, token mapping, and WCAG AA contrast for preset text pairs in both modes. `lib/editorial-menu.test.ts` covers category/search/veg/sold-out filters and sorting. `app/actions/dev-theme.test.ts` verifies an owner is rejected before the write.

Visual screenshots for 375, 768, and 1440 pixels across all five presets and both color modes should be recorded in `docs/screenshots/theme-studio/report.json`; keep no more than three optimized PNGs there, each under 300 KB. A manual phone review is still required before choosing Editorial for a live restaurant.

## Scope boundary

This phase adds curated tokens and one editorial presentation. It does not add custom CSS, drag-and-drop page building, AI design generation, or a database migration. Palette suggestions, content suggestions, menu health checks, and combo support remain later work.
