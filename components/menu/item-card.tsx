"use client";

import * as React from "react";
import Image from "next/image";
import { Flame } from "lucide-react";
import { DietBadge } from "./diet-badge";
import { formatINR } from "@/lib/utils";
import { computeItemPrice } from "@/lib/pricing";
import { resolveAssetUrl } from "@/lib/asset-url";
import { formatHalfFullSummary } from "@/lib/portion-pricing";
import type { MenuItem, Offer } from "@/types/database";

type LangCode = "en" | "hi" | "mr";

const TAG_LABELS: Record<string, string> = {
  bestseller: "Bestseller",
  chefs_special: "Chef's Special",
  new: "New",
};

interface ItemCardProps {
  item: MenuItem;
  offers: Offer[];
  lang: LangCode;
  onClick: () => void;
  priority?: boolean;
  categoryHasMixedImages?: boolean; // True if category has both images and no-image items
}

export function ItemCard({
  item,
  offers,
  lang,
  onClick,
  priority = false,
  categoryHasMixedImages = false,
}: ItemCardProps) {
  const { final: finalPrice, savings, offerId } = computeItemPrice(
    item.base_price,
    item.id,
    item.category_id,
    offers
  );

  const hasOffer = savings > 0;
  const isAvailable = item.is_available;
  const imageUrl = resolveAssetUrl(item.image_url);
  const portionSummary = formatHalfFullSummary(item.variants, formatINR);

  const getItemName = () => {
    if (lang !== "en" && item.name_i18n?.[lang]) {
      return item.name_i18n[lang];
    }
    return item.name;
  };

  const getItemDescription = () => {
    if (lang !== "en" && item.description_i18n?.[lang]) {
      return item.description_i18n[lang];
    }
    return item.description;
  };

  // Show max 2 tags
  const visibleTags = (item.tags ?? []).slice(0, 2);
  const extraTagCount = Math.max(0, (item.tags ?? []).length - 2);

  // Compact text-only layout for items without images
  // If category has mixed images, use standard layout with placeholder thumbnail
  if (!imageUrl && !categoryHasMixedImages) {
    return (
      <article
        className={`group relative p-3 rounded-2xl border border-border bg-surface transition-all duration-200 ${
          isAvailable
            ? "hover:shadow-md active:scale-[0.98] cursor-pointer"
            : "opacity-60 cursor-not-allowed"
        }`}
        onClick={isAvailable ? onClick : undefined}
        role="button"
        tabIndex={isAvailable ? 0 : -1}
        onKeyDown={(e) => {
          if (isAvailable && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onClick();
          }
        }}
      >
        {/* Name + diet + spice on first row */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-semibold text-sm sm:text-base leading-snug flex-1">
            {getItemName()}
          </h3>
          <div className="flex items-center gap-1 shrink-0">
            <DietBadge diet={item.diet} />
            {(item.spice_level ?? 0) > 0 && (
              <div className="flex" aria-label={`Spice level ${item.spice_level}`}>
                {Array.from({ length: item.spice_level ?? 0 }).map((_, i) => (
                  <Flame key={i} className="h-3 w-3 text-danger fill-danger" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Description */}
        {getItemDescription() && (
          <p className="text-xs sm:text-sm text-text-muted line-clamp-2 mb-2">
            {getItemDescription()}
          </p>
        )}

        {/* Tags and price on same row */}
        <div className="flex items-center justify-between gap-3">
          {/* Tags */}
          {visibleTags.length > 0 && (
            <div className="flex flex-wrap gap-1 flex-1">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-brand-soft text-brand text-[10px] font-medium"
                >
                  {TAG_LABELS[tag] || tag}
                </span>
              ))}
              {extraTagCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-muted text-text-muted text-[10px] font-medium">
                  +{extraTagCount}
                </span>
              )}
            </div>
          )}

          {/* Price with offer badge inline */}
          <div className="flex shrink-0 flex-col items-end gap-1">
            <div className="flex items-center gap-2">
            {hasOffer && isAvailable && offerId && (
              <span className="px-1.5 py-0.5 rounded-md bg-brand text-white text-[10px] font-bold">
                {Math.round((savings / item.base_price) * 100)}% OFF
              </span>
            )}
            <div className="flex items-baseline gap-1.5">
              {hasOffer ? (
                <>
                  <span className="text-base sm:text-lg font-bold text-text tabular-nums">
                    {formatINR(finalPrice)}
                  </span>
                  <span className="text-xs text-text-muted line-through tabular-nums">
                    {formatINR(item.base_price)}
                  </span>
                </>
              ) : (
                <span className="text-base sm:text-lg font-bold text-text tabular-nums">
                  {formatINR(item.base_price)}
                </span>
              )}
            </div>
            </div>
            {portionSummary && <span className="text-[10px] leading-tight text-text-muted">{portionSummary}</span>}
          </div>
        </div>

        {/* Unavailable overlay */}
        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/10 dark:bg-black/20 rounded-2xl">
            <span className="px-2 py-1 rounded-md bg-black/60 text-white text-xs font-medium">
              Unavailable
            </span>
          </div>
        )}
      </article>
    );
  }

  // Standard layout with image
  return (
    <article
      className={`group relative flex gap-3 p-3 rounded-2xl border border-border bg-surface transition-all duration-200 ${
        isAvailable
          ? "hover:shadow-md active:scale-[0.98] cursor-pointer"
          : "opacity-60 cursor-not-allowed"
      }`}
      onClick={isAvailable ? onClick : undefined}
      role="button"
      tabIndex={isAvailable ? 0 : -1}
      onKeyDown={(e) => {
        if (isAvailable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Image or Placeholder */}
      <div
        className={`relative shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden ${
          imageUrl ? "bg-muted" : "bg-brand-soft"
        } ${!isAvailable && "grayscale"}`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={getItemName()}
            fill
            sizes="(max-width: 640px) 96px, 112px"
            className="object-cover"
            priority={priority}
          />
        ) : (
          // Placeholder icon for mixed-image categories
          <div className="w-full h-full flex items-center justify-center">
            <svg
              className="w-10 h-10 text-brand/40"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
              />
            </svg>
          </div>
        )}

        {/* Unavailable overlay */}
        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="px-2 py-1 rounded-md bg-black/60 text-white text-xs font-medium">
              Unavailable
            </span>
          </div>
        )}

        {/* Offer badge on image */}
        {hasOffer && isAvailable && offerId && (
          <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md bg-brand text-white text-[10px] font-bold shadow-sm">
            {Math.round((savings / item.base_price) * 100)}% OFF
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          {/* Name + diet + spice */}
          <div className="flex items-start gap-2 mb-1">
            <h3 className="font-semibold text-sm sm:text-base leading-snug line-clamp-2 flex-1">
              {getItemName()}
            </h3>
            <div className="flex items-center gap-1 shrink-0">
              <DietBadge diet={item.diet} />
              {(item.spice_level ?? 0) > 0 && (
                <div className="flex" aria-label={`Spice level ${item.spice_level}`}>
                  {Array.from({ length: item.spice_level ?? 0 }).map((_, i) => (
                    <Flame
                      key={i}
                      className="h-3 w-3 text-danger fill-danger"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          {getItemDescription() && (
            <p className="text-xs sm:text-sm text-text-muted line-clamp-2 mb-2">
              {getItemDescription()}
            </p>
          )}

          {/* Tags */}
          {visibleTags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-brand-soft text-brand text-[10px] font-medium"
                >
                  {TAG_LABELS[tag] || tag}
                </span>
              ))}
              {extraTagCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-muted text-text-muted text-[10px] font-medium">
                  +{extraTagCount}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Price */}
        <div className="ml-auto flex flex-col items-end gap-1">
          <div className="flex items-baseline gap-2">
          {hasOffer ? (
            <>
              <span className="text-base sm:text-lg font-bold text-text tabular-nums">
                {formatINR(finalPrice)}
              </span>
              <span className="text-xs sm:text-sm text-text-muted line-through tabular-nums">
                {formatINR(item.base_price)}
              </span>
            </>
          ) : (
            <span className="text-base sm:text-lg font-bold text-text tabular-nums">
              {formatINR(item.base_price)}
            </span>
          )}
          </div>
          {portionSummary && <span className="text-[10px] leading-tight text-text-muted">{portionSummary}</span>}
        </div>
      </div>
    </article>
  );
}
