"use client";

import * as React from "react";
import { Search, X, Flame, Tag } from "lucide-react";
import type { MenuFilters } from "./use-menu-filters";

interface FilterBarProps {
  filters: MenuFilters;
  onToggleFilter: (key: keyof Omit<MenuFilters, "search">) => void;
  onSearchChange: (value: string) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
  resultCount: number;
}

export function FilterBar({
  filters,
  onToggleFilter,
  onSearchChange,
  onClearFilters,
  hasActiveFilters,
  resultCount,
}: FilterBarProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="sticky top-[52px] z-30 bg-background border-b border-border">
      <div className="mx-auto max-w-2xl px-4 py-3 space-y-3">
        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search dishes..."
            value={filters.search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full h-11 pl-10 pr-10 rounded-xl border border-border bg-surface text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent transition-shadow"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-full hover:bg-surface-2 text-text-muted hover:text-text transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <FilterChip
            active={filters.veg}
            onClick={() => onToggleFilter("veg")}
            label="Veg"
            icon={<span className="text-sm">🟢</span>}
          />
          <FilterChip
            active={filters.nonVeg}
            onClick={() => onToggleFilter("nonVeg")}
            label="Non-veg"
            icon={<span className="text-sm">🔴</span>}
          />
          <FilterChip
            active={filters.vegan}
            onClick={() => onToggleFilter("vegan")}
            label="Vegan"
            icon={<span className="text-sm">🌱</span>}
          />
          <FilterChip
            active={filters.spicy}
            onClick={() => onToggleFilter("spicy")}
            label="Spicy"
            icon={<Flame className="h-3.5 w-3.5" />}
          />
          <FilterChip
            active={filters.onOffer}
            onClick={() => onToggleFilter("onOffer")}
            label="On Offer"
            icon={<Tag className="h-3.5 w-3.5" />}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="ml-auto px-3 py-1.5 rounded-full text-xs font-medium text-brand hover:bg-brand-soft transition-colors whitespace-nowrap shrink-0"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Result count */}
        {hasActiveFilters && (
          <p
            className="text-xs text-text-muted"
            role="status"
            aria-live="polite"
          >
            {resultCount} {resultCount === 1 ? "item" : "items"} found
          </p>
        )}
      </div>
    </div>
  );
}

interface FilterChipProps {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}

function FilterChip({ active, onClick, label, icon }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all shrink-0 min-h-[44px] active:scale-95 ${
        active
          ? "bg-brand text-white shadow-sm"
          : "bg-surface border border-border text-text hover:bg-surface-2"
      }`}
    >
      {icon}
      {label}
      {active && <X className="h-3 w-3 ml-0.5" />}
    </button>
  );
}
