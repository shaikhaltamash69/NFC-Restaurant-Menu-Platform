"use client";

import * as React from "react";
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
        inline: "nearest",
      });
    }
  }, [activeId]);

  const getCategoryLabel = (cat: Category) => {
    if (lang !== "en" && cat.name_i18n?.[lang]) {
      return cat.name_i18n[lang];
    }
    return cat.name;
  };

  return (
    <nav
      className="sticky top-[160px] z-20 bg-background border-b border-border"
      aria-label="Menu categories"
    >
      <div className="mx-auto max-w-2xl">
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 py-3">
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
                    ? "bg-brand text-white shadow-sm scale-105"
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
