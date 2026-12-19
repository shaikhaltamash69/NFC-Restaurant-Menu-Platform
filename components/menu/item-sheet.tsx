"use client";

import * as React from "react";
import Image from "next/image";
import { Flame, AlertTriangle } from "lucide-react";
import { DietBadge } from "./diet-badge";
import { formatINR } from "@/lib/utils";
import { computeItemPrice } from "@/lib/pricing";
import { resolveAssetUrl } from "@/lib/asset-url";
import { ModalDialog } from "@/components/ui/dialog";
import type { MenuItem, Offer } from "@/types/database";
import { useOrdering } from "@/components/orders/ordering-experience";

type LangCode = "en" | "hi" | "mr";

interface ItemSheetProps {
  item: MenuItem | null;
  offers: Offer[];
  lang: LangCode;
  onClose: () => void;
}

export function ItemSheet(props: ItemSheetProps) {
  if (!props.item) return null;
  return <ItemSheetContent key={props.item.id} {...props} item={props.item} />;
}

function ItemSheetContent({ item, offers, lang, onClose }: ItemSheetProps & { item: MenuItem }) {
  const ordering = useOrdering();
  const [selectedVariant, setSelectedVariant] = React.useState<string | null>(null);
  const [selectedAddons, setSelectedAddons] = React.useState<Set<string>>(new Set());
  const imageUrl = resolveAssetUrl(item.image_url);

  const { final: finalPrice, savings } = computeItemPrice(
    item.base_price,
    item.id,
    item.category_id,
    offers
  );

  const hasOffer = savings > 0;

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

  // Calculate live total
  const calculateTotal = () => {
    let total = hasOffer ? finalPrice : item.base_price;

    // Replace base with selected variant price
    if (selectedVariant && item.variants) {
      const variant = item.variants.find((v) => v.id === selectedVariant);
      if (variant) {
        total = computeItemPrice(variant.price, item.id, item.category_id, offers).final;
      }
    }

    // Add selected addons
    if (item.addons) {
      for (const addon of item.addons) {
        if (selectedAddons.has(addon.id)) {
          total += addon.price;
        }
      }
    }

    return total;
  };

  const liveTotal = calculateTotal();
  const hasSelections = selectedVariant !== null || selectedAddons.size > 0;

  return (
    <ModalDialog
      open={!!item}
      onClose={onClose}
      title={getItemName()}
      variant="sheet"
    >
      <div className="space-y-4">
        {/* Image */}
        {imageUrl && (
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-muted -mt-5 -mx-5 mb-4">
            <Image
              src={imageUrl}
              alt={getItemName()}
              fill
              sizes="(max-width: 768px) 100vw, 576px"
              className="object-cover"
            />
          </div>
        )}

        {/* Diet + Spice */}
        <div className="flex items-center gap-3">
          <DietBadge diet={item.diet} />
          {(item.spice_level ?? 0) > 0 && (
            <div
              className="flex items-center gap-1"
              aria-label={`Spice level ${item.spice_level}`}
            >
              {Array.from({ length: item.spice_level ?? 0 }).map((_, i) => (
                <Flame key={i} className="h-4 w-4 text-danger fill-danger" />
              ))}
              <span className="text-sm text-text-muted ml-1">Spicy</span>
            </div>
          )}
        </div>

        {/* Description */}
        {getItemDescription() && (
          <p className="text-sm text-text leading-relaxed">
            {getItemDescription()}
          </p>
        )}

        {/* Allergens */}
        {item.allergens && item.allergens.length > 0 && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-warning/10 border border-warning/20">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-text mb-1">
                Contains allergens:
              </p>
              <p className="text-xs text-text-muted">
                {item.allergens.join(", ")}
              </p>
            </div>
          </div>
        )}

        {/* Variants */}
        {item.variants && item.variants.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2">Choose size:</h4>
            <div className="space-y-2">
              {item.variants.map((v) => {
                const isSelected = selectedVariant === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(isSelected ? null : v.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                      isSelected
                        ? "border-brand bg-brand-soft"
                        : "border-border hover:border-brand/50"
                    }`}
                  >
                    <span className={`text-sm font-medium ${isSelected ? "text-brand" : ""}`}>
                      {v.label}
                    </span>
                    <span className={`text-sm font-bold tabular-nums ${isSelected ? "text-brand" : ""}`}>
                      {formatINR(v.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Addons */}
        {item.addons && item.addons.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2">Add extras:</h4>
            <div className="space-y-2">
              {item.addons.map((a) => {
                const isSelected = selectedAddons.has(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      const newSet = new Set(selectedAddons);
                      if (isSelected) {
                        newSet.delete(a.id);
                      } else {
                        newSet.add(a.id);
                      }
                      setSelectedAddons(newSet);
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                      isSelected
                        ? "border-brand bg-brand-soft"
                        : "border-border hover:border-brand/50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-5 w-5 rounded border-2 flex items-center justify-center transition-colors ${
                          isSelected
                            ? "bg-brand border-brand"
                            : "border-border"
                        }`}
                      >
                        {isSelected && (
                          <svg
                            className="h-3 w-3 text-white"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={3}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        )}
                      </div>
                      <span className={`text-sm ${isSelected ? "font-medium" : ""}`}>
                        {a.label}
                      </span>
                    </div>
                    <span className={`text-sm font-medium tabular-nums ${isSelected ? "text-brand" : ""}`}>
                      +{formatINR(a.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Price */}
        <div className="pt-4 border-t border-border space-y-3">
          {/* Base price */}
          <div className="flex items-baseline gap-3">
            <span className="text-sm text-text-muted">Base price:</span>
            {hasOffer ? (
              <>
                <span className="text-lg font-bold text-text tabular-nums">
                  {formatINR(finalPrice)}
                </span>
                <span className="text-sm text-text-muted line-through tabular-nums">
                  {formatINR(item.base_price)}
                </span>
                <span className="text-sm font-bold text-brand">
                  Save {formatINR(savings)}
                </span>
              </>
            ) : (
              <span className="text-lg font-bold text-text tabular-nums">
                {formatINR(item.base_price)}
              </span>
            )}
          </div>

          {/* Live total */}
          {hasSelections && (
            <div className="flex items-baseline justify-between p-3 rounded-xl bg-brand-soft border border-brand/30">
              <span className="text-sm font-semibold text-brand">Total with selections:</span>
              <span className="text-2xl font-bold text-brand tabular-nums">
                {formatINR(liveTotal)}
              </span>
            </div>
          )}

          {ordering?.enabled && item.is_available ? (
            <button type="button" onClick={() => {
              const selected = selectedVariant ? item.variants?.find((variant) => variant.id === selectedVariant) : undefined;
              const base = selected?.price ?? item.base_price;
              const discounted = computeItemPrice(base, item.id, item.category_id, offers).final;
              const addons = (item.addons ?? []).filter((addon) => selectedAddons.has(addon.id));
              ordering.addLine({
                itemId: item.id, name: getItemName(),
                ...(selected ? { variantId: selected.id, variantLabel: selected.label } : {}),
                addonIds: addons.map((addon) => addon.id), addonLabels: addons.map((addon) => addon.label),
                displayUnitPrice: Math.round(discounted * 100) + addons.reduce((total, addon) => total + Math.round(addon.price * 100), 0),
              });
              onClose();
            }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 font-semibold text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              Add to order <span aria-hidden="true">·</span> {formatINR(liveTotal)}
            </button>
          ) : (
            <p className="text-xs text-text-muted text-center pt-2">
              {item.is_available ? "Prices are for display only. No ordering available." : "This item is currently unavailable."}
            </p>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
