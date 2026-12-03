import { describe, expect, it } from "vitest";
import { computeItemPrice, isOfferActiveAt, isSpecialActiveAt } from "./pricing";
import type { DailySpecial, Offer } from "@/types/database";

const baseOffer: Offer = {
  id: "offer-1",
  restaurant_id: "rest-1",
  title: "Test Offer",
  description: null,
  discount_type: "percent",
  discount_value: 20,
  scope: "all",
  starts_at: "2026-01-01T00:00:00.000Z",
  ends_at: "2026-12-31T23:59:59.000Z",
  is_active: true,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

describe("computeItemPrice", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  it("applies percentage discount across whole menu", () => {
    const res = computeItemPrice(250, "item-1", "cat-1", [baseOffer], now);
    expect(res.original).toBe(250);
    expect(res.final).toBe(200);
    expect(res.savings).toBe(50);
    expect(res.label).toBe("20% OFF");
  });

  it("applies category-scoped offer only to matching category", () => {
    const catOffer: Offer = {
      ...baseOffer,
      id: "offer-cat",
      scope: "category",
      targets: [{ id: "t1", offer_id: "offer-cat", category_id: "cat-starters", item_id: null }],
    };

    const match = computeItemPrice(300, "item-1", "cat-starters", [catOffer], now);
    expect(match.final).toBe(240);

    const noMatch = computeItemPrice(300, "item-2", "cat-mains", [catOffer], now);
    expect(noMatch.final).toBe(300);
    expect(noMatch.label).toBeNull();
  });

  it("applies item-scoped flat discount and clamps at 0", () => {
    const flatOffer: Offer = {
      ...baseOffer,
      id: "offer-flat",
      discount_type: "flat",
      discount_value: 120,
      scope: "items",
      targets: [{ id: "t2", offer_id: "offer-flat", category_id: null, item_id: "item-chai" }],
    };

    const normal = computeItemPrice(440, "item-chai", "cat-1", [flatOffer], now);
    expect(normal.final).toBe(320);
    expect(normal.label).toBe("₹120 OFF");

    const clamped = computeItemPrice(70, "item-chai", "cat-1", [flatOffer], now);
    expect(clamped.final).toBe(0);
    expect(clamped.savings).toBe(70);
  });

  it("picks the highest saving offer without stacking", () => {
    const tenPercent: Offer = {
      ...baseOffer,
      id: "o-10",
      discount_type: "percent",
      discount_value: 10,
      scope: "all",
    };
    const flat80: Offer = {
      ...baseOffer,
      id: "o-80",
      discount_type: "flat",
      discount_value: 80,
      scope: "all",
    };

    // On ₹500: 10% = ₹50 off, flat ₹80 = ₹80 off -> flat ₹80 wins
    const res1 = computeItemPrice(500, "item-1", "cat-1", [tenPercent, flat80], now);
    expect(res1.final).toBe(420);
    expect(res1.offerId).toBe("o-80");

    // On ₹1000: 10% = ₹100 off -> 10% wins
    const res2 = computeItemPrice(1000, "item-1", "cat-1", [tenPercent, flat80], now);
    expect(res2.final).toBe(900);
    expect(res2.offerId).toBe("o-10");
  });

  it("ignores inactive or out-of-window offers", () => {
    const inactive: Offer = { ...baseOffer, is_active: false };
    const expired: Offer = {
      ...baseOffer,
      starts_at: "2026-01-01T00:00:00.000Z",
      ends_at: "2026-05-01T00:00:00.000Z",
    };
    const upcoming: Offer = {
      ...baseOffer,
      starts_at: "2026-07-01T00:00:00.000Z",
      ends_at: "2026-08-01T00:00:00.000Z",
    };

    expect(isOfferActiveAt(inactive, now)).toBe(false);
    expect(isOfferActiveAt(expired, now)).toBe(false);
    expect(isOfferActiveAt(upcoming, now)).toBe(false);

    const res = computeItemPrice(400, "item-1", "cat-1", [inactive, expired, upcoming], now);
    expect(res.final).toBe(400);
    expect(res.savings).toBe(0);
  });
});

describe("isSpecialActiveAt", () => {
  it("respects expires_at timestamp", () => {
    const special: DailySpecial = {
      id: "sp-1",
      restaurant_id: "rest-1",
      item_id: null,
      title: "Special",
      description: null,
      image_url: null,
      valid_date: "2026-06-15",
      expires_at: "2026-06-15T18:00:00.000Z",
      created_at: "2026-06-15T00:00:00.000Z",
      updated_at: "2026-06-15T00:00:00.000Z",
    };
    expect(isSpecialActiveAt(special, new Date("2026-06-15T12:00:00.000Z"))).toBe(true);
    expect(isSpecialActiveAt(special, new Date("2026-06-15T19:00:00.000Z"))).toBe(false);
  });
});
