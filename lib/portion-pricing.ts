import type { ItemVariant } from "@/types/database";

export type VariantDraft = { label: string; price: string };

const normalizeLabel = (label: string) => label.trim().toLowerCase();

export function addHalfFullVariantDrafts(variants: VariantDraft[], basePrice: string): VariantDraft[] {
  const existing = new Map(variants.map((variant) => [normalizeLabel(variant.label), variant]));
  const others = variants.filter((variant) => !["half", "full"].includes(normalizeLabel(variant.label)));
  return [
    ...others,
    existing.get("half") ?? { label: "Half", price: "" },
    existing.get("full") ?? { label: "Full", price: basePrice },
  ];
}

export function getHalfFullVariants(variants: Pick<ItemVariant, "label" | "price">[] | undefined) {
  const half = variants?.find((variant) => normalizeLabel(variant.label) === "half");
  const full = variants?.find((variant) => normalizeLabel(variant.label) === "full");
  if (!half || !full || !Number.isFinite(Number(half.price)) || !Number.isFinite(Number(full.price))) return null;
  return { halfPrice: Number(half.price), fullPrice: Number(full.price) };
}

export function formatHalfFullSummary(
  variants: Pick<ItemVariant, "label" | "price">[] | undefined,
  formatPrice: (price: number) => string,
) {
  const prices = getHalfFullVariants(variants);
  return prices ? `Half ${formatPrice(prices.halfPrice)} · Full ${formatPrice(prices.fullPrice)}` : null;
}

export function hasIncompleteHalfFullVariants(variants: VariantDraft[]) {
  const portions = variants.filter((variant) => ["half", "full"].includes(normalizeLabel(variant.label)));
  if (!portions.length) return false;
  return !["half", "full"].every((label) => {
    const variant = portions.find((entry) => normalizeLabel(entry.label) === label);
    return variant && variant.price.trim() !== "" && Number.isFinite(Number(variant.price)) && Number(variant.price) >= 0;
  });
}
