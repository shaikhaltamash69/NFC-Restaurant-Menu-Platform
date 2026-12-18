import { describe, expect, it } from "vitest";
import { OrderPricingError, priceOrder, type OrderLineInput } from "./pricing";
import type { MenuItem, Offer } from "@/types/database";

const item: MenuItem = {
  id: "item-1", restaurant_id: "r1", category_id: "cat-1", name: "Burger", name_i18n: {},
  description: null, description_i18n: {}, base_price: 100, image_url: null, diet: "non_veg",
  spice_level: null, tags: [], allergens: [], is_available: true, is_visible: true,
  sort_order: 1, status: "published", deleted_at: null, created_at: "", updated_at: "",
  variants: [
    { id: "half", item_id: "item-1", label: "Half", price: 60, sort_order: 1 },
    { id: "full", item_id: "item-1", label: "Full", price: 100, sort_order: 2 },
  ],
  addons: [{ id: "cheese", item_id: "item-1", label: "Cheese", price: 15, sort_order: 1 }],
};
const offer: Offer = {
  id: "offer-1", restaurant_id: "r1", title: "Ten percent", description: null,
  discount_type: "percent", discount_value: 10, scope: "all", starts_at: "2026-01-01T00:00:00Z",
  ends_at: "2027-01-01T00:00:00Z", is_active: true, created_at: "", updated_at: "",
};

describe("server-side order pricing", () => {
  it("prices selected variants and add-ons with the existing offer logic", () => {
    const result = priceOrder([{ itemId: item.id, variantId: "half", addonIds: ["cheese"], qty: 2 }], [item], [offer], new Date("2026-06-01T00:00:00Z"));
    expect(result.subtotalPaise).toBe(15000);
    expect(result.discountPaise).toBe(1200);
    expect(result.totalPaise).toBe(13800);
    expect(result.lines[0].lineTotalPaise).toBe(13800);
    expect(result.lines[0].variantSnapshot).toBe("Half");
  });
  it("prices full variants and accepts no client price field", () => {
    const result = priceOrder([{ itemId: item.id, variantId: "full", qty: 1 }], [item], [], new Date());
    expect(result.totalPaise).toBe(10000);
  });
  it.each([
    [{ itemId: "tampered", qty: 1 }, "unknown_item"],
    [{ itemId: "item-1", variantId: "other", qty: 1 }, "unknown_variant"],
    [{ itemId: "item-1", addonIds: ["unknown"], qty: 1 }, "unknown_addon"],
    [{ itemId: "item-1", qty: 21 }, "invalid_line"],
  ] as [OrderLineInput, string][])("rejects tampered input %j", (line, code) => {
    expect(() => priceOrder([line], [item], [], new Date())).toThrowError(expect.objectContaining({ code }));
  });
  it("rejects unavailable items", () => {
    expect(() => priceOrder([{ itemId: "item-1", qty: 1 }], [{ ...item, is_available: false }], [], new Date()))
      .toThrowError(new OrderPricingError("Menu item is unavailable", "unavailable"));
  });
});
