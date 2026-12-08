import { describe, expect, it } from "vitest";
import { countUnpricedExtractedItems, requiresUnpricedConfirmation } from "./menu-price-safety";

describe("unpriced extracted menu items", () => {
  it("counts zero and null prices across categories", () => {
    expect(countUnpricedExtractedItems({
      categories: [
        { name: "Mains", items: [{ name: "A", price: 0 }, { name: "B", price: null }, { name: "C", price: 12 }] },
        { name: "Drinks", items: [{ name: "D", price: 0 }] },
      ],
    })).toBe(3);
  });

  it("returns zero for malformed or fully priced data", () => {
    expect(countUnpricedExtractedItems(null)).toBe(0);
    expect(countUnpricedExtractedItems({ categories: [{ items: [{ price: 5 }] }] })).toBe(0);
  });

  it("requires a separate confirmation for any unpriced rows", () => {
    expect(requiresUnpricedConfirmation(2, false)).toBe(true);
    expect(requiresUnpricedConfirmation(2, true)).toBe(false);
    expect(requiresUnpricedConfirmation(0, false)).toBe(false);
  });
});
