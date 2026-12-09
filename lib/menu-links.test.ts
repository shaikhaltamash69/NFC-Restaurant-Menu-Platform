import { describe, expect, it } from "vitest";
import { getRestaurantLinks, safeHttpUrl } from "./menu-links";

const base = { name: "Cafe 101", address: "Main Road", city: "Mumbai" };

describe("restaurant contact links", () => {
  it("builds maps search from name, address, and city and uses saved maps URL when valid", () => {
    expect(getRestaurantLinks(base)[0].href).toContain(encodeURIComponent("Cafe 101 Main Road, Mumbai"));
    expect(getRestaurantLinks({ ...base, google_maps_url: "https://maps.example/place" })[0].href)
      .toBe("https://maps.example/place");
  });
  it("prefixes schemeless links, rejects unsafe protocols, and only emits existing contact methods", () => {
    expect(safeHttpUrl("instagram.com/cafe")).toBe("https://instagram.com/cafe");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    const links = getRestaurantLinks({ ...base, whatsapp: "+91 (987) 654-3210", instagram_url: "instagram.com/cafe" });
    expect(links.map(({ label }) => label)).toEqual(["Directions", "WhatsApp", "Instagram"]);
    expect(links[1].href).toBe("https://wa.me/919876543210");
  });

  it("normalizes restaurant phone and WhatsApp numbers before building contact links", () => {
    const links = getRestaurantLinks({ ...base, phone: "09136786098", whatsapp: "9136786098" });
    expect(links.find(({ label }) => label === "Call")?.href).toBe("tel:+919136786098");
    expect(links.find(({ label }) => label === "WhatsApp")?.href).toBe("https://wa.me/919136786098");
  });
});
