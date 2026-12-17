import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RestaurantContactGrid } from "./restaurant-contact-grid";

describe("RestaurantContactGrid", () => {
  it("shows accessible icon-only contact actions in balanced responsive cells", () => {
    const html = renderToStaticMarkup(<RestaurantContactGrid restaurantName="Cafe 101" links={[
      { label: "Directions", href: "https://maps.example", external: true },
      { label: "Call", href: "tel:+911234567890", external: false },
      { label: "WhatsApp", href: "https://wa.me/911234567890", external: true },
      { label: "Instagram", href: "https://instagram.com/cafe101", external: true },
      { label: "Website", href: "https://cafe101.example", external: true },
    ]} />);
    expect(html).toContain("flex w-full flex-wrap justify-center gap-2");
    for (const label of ["Directions", "Call", "WhatsApp", "Instagram", "Website"]) {
      expect(html).toContain(`aria-label=\"${label} Cafe 101\"`);
      expect(html).toContain(`title=\"${label}\"`);
      expect(html).toContain(`<span class="sr-only">${label}</span>`);
    }
    expect(html).toContain("basis-[calc(50%-0.25rem)]");
    expect(html).toContain("lg:basis-[calc(20%-0.4rem)]");
  });
});
