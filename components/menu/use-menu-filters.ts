import * as React from "react";
import type { MenuItem } from "@/types/database";

export interface MenuFilters {
  search: string;
  veg: boolean;
  nonVeg: boolean;
  vegan: boolean;
  spicy: boolean;
  onOffer: boolean;
}

export interface UseMenuFiltersOptions {
  items: MenuItem[];
  showSoldOut: boolean;
  activeOfferItemIds?: Set<string>;
}

export function useMenuFilters({
  items,
  showSoldOut,
  activeOfferItemIds = new Set(),
}: UseMenuFiltersOptions) {
  const [filters, setFilters] = React.useState<MenuFilters>({
    search: "",
    veg: false,
    nonVeg: false,
    vegan: false,
    spicy: false,
    onOffer: false,
  });

  const toggleFilter = React.useCallback((key: keyof Omit<MenuFilters, "search">) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
    
    // Haptic feedback
    try {
      if ("vibrate" in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore
    }
  }, []);

  const setSearch = React.useCallback((value: string) => {
    setFilters((prev) => ({ ...prev, search: value }));
  }, []);

  const clearFilters = React.useCallback(() => {
    setFilters({
      search: "",
      veg: false,
      nonVeg: false,
      vegan: false,
      spicy: false,
      onOffer: false,
    });
  }, []);

  const hasActiveFilters = React.useMemo(() => {
    return (
      filters.search.trim() !== "" ||
      filters.veg ||
      filters.nonVeg ||
      filters.vegan ||
      filters.spicy ||
      filters.onOffer
    );
  }, [filters]);

  const filteredItems = React.useMemo(() => {
    return items.filter((item) => {
      // Sold out filter
      if (!showSoldOut && !item.is_available) return false;

      // Search filter
      if (filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        const haystack = [
          item.name,
          item.name_i18n?.hi ?? "",
          item.name_i18n?.mr ?? "",
          item.description ?? "",
          ...(item.tags ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      // Diet filters (OR logic within diet filters)
      const dietFiltersActive = filters.veg || filters.nonVeg || filters.vegan;
      if (dietFiltersActive) {
        const matchesDiet =
          (filters.veg && item.diet === "veg") ||
          (filters.nonVeg && item.diet === "non_veg") ||
          (filters.vegan && item.diet === "vegan");
        if (!matchesDiet) return false;
      }

      // Spicy filter
      if (filters.spicy && (item.spice_level ?? 0) === 0) return false;

      // On offer filter
      if (filters.onOffer && !activeOfferItemIds.has(item.id)) return false;

      return true;
    });
  }, [items, showSoldOut, filters, activeOfferItemIds]);

  return {
    filters,
    toggleFilter,
    setSearch,
    clearFilters,
    hasActiveFilters,
    filteredItems,
    filteredCount: filteredItems.length,
    totalCount: items.length,
  };
}
