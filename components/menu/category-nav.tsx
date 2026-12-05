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
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  // Auto-scroll active tab into view
  React.useEffect(() => {
    const btn = tabRefs.current[activeId];
    if (btn) {
      btn.scrollIntoView({
        behavior: "auto",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeId]);

  const getCategoryLabel = (cat: Category) => {
    const name = lang !== "en" && cat.name_i18n?.[lang]
      ? cat.name_i18n[lang]
      : cat.name;
    return toDisplayCase(name);
  };

  return (
    <nav
      className="lg:hidden sticky top-[var(--header-h)] z-20 bg-background border-b border-border"
      style={{ height: "var(--nav-h)" }}
      aria-label="Menu categories"
    >
      <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl">
        <div className="category-nav-scroll flex gap-2 overflow-x-auto no-scrollbar py-3 -mx-4 px-4">
          {categories.map((cat) => {
            const isActive = cat.id === activeId;
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  tabRefs.current[cat.id] = el;
                }}
                type="button"
                onClick={() => onCategoryClick(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all shrink-0 min-h-[44px] ${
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
