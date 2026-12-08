import { describe, expect, it } from "vitest";
import { filterAndSortEditorialItems } from "./editorial-menu";
import type { MenuItem } from "@/types/database";

const rows = [
  { id: "a", category_id: "c1", name: "Zesty Paneer", description: "grilled", tags: [], diet: "veg", base_price: 120, is_available: true },
  { id: "b", category_id: "c2", name: "Chicken Roll", description: "spicy", tags: [], diet: "non_veg", base_price: 80, is_available: true },
  { id: "c", category_id: "c1", name: "Vegan Bowl", description: null, tags: [], diet: "vegan", base_price: 160, is_available: false },
] as unknown as MenuItem[];

describe("editorial menu filters", () => {
  it("filters search, category, vegetarian items, and sold out rows", () => {
    expect(filterAndSortEditorialItems(rows, { search: "grill" }).map((x) => x.id)).toEqual(["a"]);
    expect(filterAndSortEditorialItems(rows, { categoryId: "c1", showSoldOut: false }).map((x) => x.id)).toEqual(["a"]);
    expect(filterAndSortEditorialItems(rows, { vegOnly: true, showSoldOut: false }).map((x) => x.id)).toEqual(["a"]);
    expect(filterAndSortEditorialItems(rows, { vegOnly: true, showSoldOut: true }).map((x) => x.id)).toEqual(["a", "c"]);
  });
  it("sorts prices and names", () => {
    expect(filterAndSortEditorialItems(rows, { sort: "price-asc" }).map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(filterAndSortEditorialItems(rows, { sort: "name" }).map((x) => x.name)).toEqual(["Chicken Roll", "Vegan Bowl", "Zesty Paneer"]);
  });
});
