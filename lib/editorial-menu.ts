import type { MenuItem } from "@/types/database";

export type EditorialSort = "featured" | "price-asc" | "price-desc" | "name";
export function filterAndSortEditorialItems(items: MenuItem[], input: { search?: string; categoryId?: string | null; vegOnly?: boolean; sort?: EditorialSort; showSoldOut?: boolean }) {
  const q = (input.search ?? "").trim().toLocaleLowerCase();
  const filtered = items.filter((item) => {
    if (input.showSoldOut === false && !item.is_available) return false;
    if (input.categoryId && item.category_id !== input.categoryId) return false;
    if (input.vegOnly && item.diet !== "veg" && item.diet !== "vegan") return false;
    return !q || `${item.name} ${item.description ?? ""} ${(item.tags ?? []).join(" ")}`.toLocaleLowerCase().includes(q);
  });
  if (input.sort === "price-asc") filtered.sort((a, b) => a.base_price - b.base_price);
  if (input.sort === "price-desc") filtered.sort((a, b) => b.base_price - a.base_price);
  if (input.sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
  return filtered;
}
