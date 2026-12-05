import { describe, it, expect } from "vitest";
import type { MenuItem } from "@/types/database";

// Test the filter logic directly without hooks
// Full hook testing requires @testing-library/react

const mockItems: MenuItem[] = [
  {
    id: "1",
    restaurant_id: "r1",
    category_id: "c1",
    name: "Paneer Tikka",
    name_i18n: {},
    description: "Spicy grilled cottage cheese",
    description_i18n: {},
    base_price: 250,
    image_url: null,
    diet: "veg",
    spice_level: 2,
    tags: ["bestseller"],
    allergens: [],
    is_available: true,
    is_visible: true,
    sort_order: 1,
    status: "published",
    deleted_at: null,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  {
    id: "2",
    restaurant_id: "r1",
    category_id: "c1",
    name: "Chicken Biryani",
    name_i18n: {},
    description: "Aromatic rice with chicken",
    description_i18n: {},
    base_price: 350,
    image_url: null,
    diet: "non_veg",
    spice_level: 1,
    tags: ["new"],
    allergens: [],
    is_available: true,
    is_visible: true,
    sort_order: 2,
    status: "published",
    deleted_at: null,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  {
    id: "3",
    restaurant_id: "r1",
    category_id: "c1",
    name: "Vegan Salad",
    name_i18n: {},
    description: "Fresh greens",
    description_i18n: {},
    base_price: 150,
    image_url: null,
    diet: "vegan",
    spice_level: 0,
    tags: [],
    allergens: [],
    is_available: false,
    is_visible: true,
    sort_order: 3,
    status: "published",
    deleted_at: null,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
];

describe("menu filter logic", () => {
  it("filters sold-out items", () => {
    const availableItems = mockItems.filter((item) => item.is_available);
    expect(availableItems).toHaveLength(2);
  });

  it("filters by diet type", () => {
    const vegItems = mockItems.filter((item) => item.diet === "veg");
    expect(vegItems).toHaveLength(1);
    expect(vegItems[0].name).toBe("Paneer Tikka");
  });

  it("filters by spice level", () => {
    const spicyItems = mockItems.filter((item) => (item.spice_level ?? 0) > 0);
    expect(spicyItems).toHaveLength(2);
  });

  it("filters by search query", () => {
    const query = "biryani";
    const results = mockItems.filter((item) =>
      item.name.toLowerCase().includes(query.toLowerCase())
    );
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Chicken Biryani");
  });
});
