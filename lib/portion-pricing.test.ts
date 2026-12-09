import { describe, expect, it } from "vitest";
import { addHalfFullVariantDrafts, formatHalfFullSummary, getHalfFullVariants, hasIncompleteHalfFullVariants } from "./portion-pricing";

describe("optional half and full pricing", () => {
  it("adds half and full drafts while retaining other sizes", () => {
    expect(addHalfFullVariantDrafts([{ label: "Family", price: "500" }], "300")).toEqual([
      { label: "Family", price: "500" },
      { label: "Half", price: "" },
      { label: "Full", price: "300" },
    ]);
  });

  it("does not duplicate existing half and full sizes", () => {
    const variants = [{ label: "Half", price: "120" }, { label: "Full", price: "220" }];
    expect(addHalfFullVariantDrafts(variants, "250")).toEqual(variants);
  });

  it("summarizes both prices and detects incomplete size pairs", () => {
    const variants = [{ label: "Half", price: 120 }, { label: "Full", price: 220 }];
    expect(getHalfFullVariants(variants)).toEqual({ halfPrice: 120, fullPrice: 220 });
    expect(formatHalfFullSummary(variants, (price) => `₹${price}`)).toBe("Half ₹120 · Full ₹220");
    expect(hasIncompleteHalfFullVariants([{ label: "Half", price: "120" }])).toBe(true);
    expect(hasIncompleteHalfFullVariants([{ label: "Half", price: "120" }, { label: "Full", price: "220" }])).toBe(false);
    expect(formatHalfFullSummary([{ label: "Half", price: 120 }], String)).toBeNull();
  });
});
