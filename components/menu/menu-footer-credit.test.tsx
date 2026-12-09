import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MenuFooterCredit } from "./menu-footer-credit";

describe("MenuFooterCredit", () => {
  it("renders both contacts and a restaurant-specific WhatsApp message", () => {
    const html = renderToStaticMarkup(<MenuFooterCredit restaurantName="Momo House" isEmbedded={false} isPreview={false} />);
    expect(html).toContain("Made by Vyapaar · +91 93721 94085 · +91 91367 86098");
    expect(html).toContain("wa.me/919372194085");
    expect(html).toContain("wa.me/919136786098");
    expect(html).toContain("Momo+House");
    expect(html).toContain("Powered by TapMenu · Vyapaar");
    expect(html).toContain("/?src=menu-footer");
  });

  it("is absent from embedded menus and owner previews", () => {
    expect(MenuFooterCredit({ restaurantName: "Cafe 101", isEmbedded: true, isPreview: false })).toBeNull();
    expect(MenuFooterCredit({ restaurantName: "Cafe 101", isEmbedded: false, isPreview: true })).toBeNull();
  });
});
