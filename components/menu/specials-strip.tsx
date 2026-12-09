"use client";

import * as React from "react";
import Image from "next/image";
import { Star } from "lucide-react";
import { resolveAssetUrl } from "@/lib/asset-url";
import type { DailySpecial } from "@/types/database";

type LangCode = "en" | "hi" | "mr";

interface SpecialsStripProps {
  specials: DailySpecial[];
  lang: LangCode;
  onClick: (special: DailySpecial) => void;
}

export function SpecialsStrip({ specials, lang, onClick }: SpecialsStripProps) {
  if (specials.length === 0) return null;

  return (
    <section className="py-4">
      {/* Section header */}
      <div className="flex items-center gap-2 mb-3">
        <Star className="h-5 w-5 text-brand" />
        <h2 className="text-lg font-bold">Today's Specials</h2>
      </div>

      {/* Horizontal scrolling cards */}
      <div
        className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {specials.map((special) => {
          const imageUrl = resolveAssetUrl(special.image_url);
          return (
            <article
              key={special.id}
              onClick={() => onClick(special)}
              className="relative flex-shrink-0 w-[75%] sm:w-72 h-40 rounded-2xl overflow-hidden border border-border bg-surface cursor-pointer transition-all duration-200 hover:shadow-lg active:scale-[0.98] snap-start group"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClick(special);
                }
              }}
            >
              {/* Background image with overlay */}
              {imageUrl && (
                <>
                  <Image
                    src={imageUrl}
                    alt={special.title}
                    fill
                    sizes="(max-width: 640px) 75vw, 288px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
                </>
              )}

              {/* Content overlay */}
              <div className="relative h-full flex flex-col justify-between p-4">
                {/* Top badge */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand/90 backdrop-blur-sm text-white text-xs font-bold">
                    <Star className="h-3 w-3" />
                    Today's Special
                  </div>
                </div>

                {/* Bottom content */}
                <div>
                  <h3 className="font-bold text-white text-lg mb-1 line-clamp-1">
                    {special.title}
                  </h3>
                  {special.description && (
                    <p className="text-white/80 text-xs line-clamp-2">
                      {special.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Fallback for no image */}
              {!imageUrl && (
                <div
                  className="absolute inset-0 bg-gradient-to-br from-brand/20 to-brand-soft"
                  style={{ zIndex: -1 }}
                />
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
