"use client";

import * as React from "react";
import { toDisplayCase } from "@/lib/utils";
import type { Category } from "@/types/database";

type LangCode = "en" | "hi" | "mr";

interface CategoryNavProps {
  categories: Category[];
  activeId: string;
  onCategoryClick: (id: string) => void;
  lang: LangCode;
}

export function CategoryNav({
  categories,
  activeId,
  onCategoryClick,
  lang,
}: CategoryNavProps) {
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  // Keep the active pill centered by scrolling only the horizontal rail.
  React.useEffect(() => {
    const rail = railRef.current;
    const btn = tabRefs.current[activeId];
    if (!rail || !btn) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    rail.scrollTo({
      left: btn.offsetLeft - (rail.clientWidth - btn.offsetWidth) / 2,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [activeId]);

  const getCategoryLabel = (cat: Category) => {
    const name = lang !== "en" && cat.name_i18n?.[lang]
      ? cat.name_i18n[lang]
      : cat.name;
    return toDisplayCase(name);
  };

  return (
    <nav
      className="lg:hidden sticky top-[var(--header-h)] z-20 bg-surface/95 border-b border-border"
      style={{ height: "var(--nav-h)" }}
      aria-label="Menu categories"
    >
      <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl">
        <div
          ref={railRef}
          className="category-nav-scroll relative flex gap-2 overflow-x-auto no-scrollbar py-3 -mx-4 px-4"
          style={{ scrollSnapType: "none" }}
        >
          {categories.map((cat) => {
            const isActive = cat.id === activeId;
            return (
              <button
                key={cat.id}
                data-category-id={cat.id}
                ref={(el) => {
                  tabRefs.current[cat.id] = el;
                }}
                type="button"
                onClick={() => onCategoryClick(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors shrink-0 min-h-[44px] ${
                  isActive
                    ? "bg-brand text-white shadow-md"
                    : "bg-surface border border-border text-text hover:bg-surface-2"
                }`}
                aria-current={isActive ? "true" : undefined}
              >
                {getCategoryLabel(cat)}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
