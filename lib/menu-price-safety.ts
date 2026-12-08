export function countUnpricedExtractedItems(value: unknown): number {
  if (!value || typeof value !== "object" || !Array.isArray((value as { categories?: unknown }).categories)) return 0;
  const categories = (value as { categories: unknown[] }).categories;
  return categories.reduce<number>((count, category) => {
    if (!category || typeof category !== "object" || !Array.isArray((category as { items?: unknown }).items)) return count;
    return count + (category as { items: Array<{ price?: number | null }> }).items
      .filter((item) => item.price == null || item.price === 0).length;
  }, 0);
}

export function requiresUnpricedConfirmation(count: number, confirmed: boolean): boolean {
  return count > 0 && !confirmed;
}
