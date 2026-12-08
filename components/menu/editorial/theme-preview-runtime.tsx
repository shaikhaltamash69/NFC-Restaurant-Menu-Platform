"use client";

import * as React from "react";
import { EditorialMenu } from "./editorial-menu";
import { MenuViewerRedesign } from "../menu-viewer-redesign";
import { parseRestaurantTheme } from "@/lib/theme-schema";
import { THEME_PRESETS } from "@/lib/theme-presets";
import type { PublicMenuData } from "@/types/database";

export function ThemePreviewRuntime({ data, isEmbedded = false }: { data: PublicMenuData; isEmbedded?: boolean }) {
  const [draft, setDraft] = React.useState(() => parseRestaurantTheme(data.restaurant.theme));
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const preset = params.get("themePreset") as keyof typeof THEME_PRESETS | null;
    if (preset && preset in THEME_PRESETS) setDraft({ ...THEME_PRESETS[preset].theme, layout: "editorial" });
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== "tapmenu-theme-preview") return;
      setDraft(parseRestaurantTheme(event.data.theme));
    };
    window.addEventListener("message", receive);
    window.parent.postMessage({ type: "tapmenu-theme-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  const previewData = { ...data, restaurant: { ...data.restaurant, theme: draft } };
  return draft.layout === "editorial"
    ? <EditorialMenu data={previewData} isPreview isEmbedded={isEmbedded} />
    : <MenuViewerRedesign data={previewData} isPreview isEmbedded={isEmbedded} />;
}
