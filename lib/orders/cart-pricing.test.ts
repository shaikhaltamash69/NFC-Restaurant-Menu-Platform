import { describe, expect, it } from "vitest";
import { priceOrder } from "./pricing";
import { getCartDisplayLines } from "./cart-pricing";
import type { MenuItem } from "@/types/database";

const item = {
  id: "10000000-0000-4000-8000-000000000001", restaurant_id: "20000000-0000-4000-8000-000000000001",
  category_id: "30000000-0000-4000-8000-000000000001", name: "Demo dish", name_i18n: { hi: "नमूना पकवान", mr: "नमुना पदार्थ" },
  description: null, description_i18n: {}, base_price: 100, image_url: null, diet: "veg" as const, spice_level: null,
  tags: [], allergens: [], is_available: true, is_visible: true, sort_order: 0, status: "published" as const,
  deleted_at: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  variants: [{ id: "40000000-0000-4000-8000-000000000001", item_id: "10000000-0000-4000-8000-000000000001", label: "Large", price: 150, sort_order: 0 }],
  addons: [{ id: "50000000-0000-4000-8000-000000000001", item_id: "10000000-0000-4000-8000-000000000001", label: "Extra sauce", price: 20, sort_order: 0 }],
} satisfies MenuItem;
const entries = [
  { itemId: item.id, qty: 2, addonIds: [] },
  { itemId: item.id, variantId: item.variants![0].id, addonIds: [item.addons![0].id], qty: 1 },
];

describe("cart display price parity", () => {
  it("matches server priceOrder line, subtotal, discount and total values", () => {
    const server = priceOrder(entries, [item], []);
    const display = getCartDisplayLines(entries, [item], []);
    expect(display.map((line) => line.lineTotalPaise)).toEqual(server.lines.map((line) => line.lineTotalPaise));
    expect(display.reduce((sum, line) => sum + (line.lineTotalPaise ?? 0), 0)).toBe(server.totalPaise);
    expect(server.subtotalPaise).toBe(37000);
    expect(server.discountPaise).toBe(0);
    expect(server.totalPaise).toBe(37000);
  });

  it("uses a guest-selected menu language and marks stale or forged item IDs unavailable", () => {
    expect(getCartDisplayLines([entries[0]], [item], [], "hi")[0].name).toBe("नमूना पकवान");
    const forged = getCartDisplayLines([{ itemId: "90000000-0000-4000-8000-000000000001", qty: 1, addonIds: [] }], [item], []);
    expect(forged[0].unavailable).toBe(true);
    expect(forged[0].lineTotalPaise).toBeNull();
  });
});
