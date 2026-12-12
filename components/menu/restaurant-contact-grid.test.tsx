import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RestaurantContactGrid } from "./restaurant-contact-grid";

describe("RestaurantContactGrid", () => {
  it("shows labeled brand icons in equal responsive grid cells", () => {
    const html = renderToStaticMarkup(<RestaurantContactGrid restaurantName="Cafe 101" links={[
      { label: "Directions", href: "https://maps.example", external: true },
      { label: "Call", href: "tel:+911234567890", external: false },
      { label: "WhatsApp", href: "https://wa.me/911234567890", external: true },
      { label: "Instagram", href: "https://instagram.com/cafe101", external: true },
      { label: "Website", href: "https://cafe101.example", external: true },
    ]} />);
    expect(html).toContain("grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))]");
    for (const label of ["Directions", "Call", "WhatsApp", "Instagram", "Website"]) {
      expect(html).toContain(`aria-label=\"${label} Cafe 101\"`);
      expect(html).toContain(`<span class="truncate">${label}</span>`);
    }
    expect(html).toContain("min-h-16");
  });
});
