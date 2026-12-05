"use client";

import * as React from "react";
import Image from "next/image";
import { X, Flame, AlertTriangle } from "lucide-react";
import { DietBadge } from "./diet-badge";
import { formatINR } from "@/lib/utils";
import { computeItemPrice } from "@/lib/pricing";
import { ModalDialog } from "@/components/ui/dialog";
import type { MenuItem, Offer } from "@/types/database";

type LangCode = "en" | "hi" | "mr";

interface ItemSheetProps {
  item: MenuItem | null;
  offers: Offer[];
  lang: LangCode;
  onClose: () => void;
}

export function ItemSheet({ item, offers, lang, onClose }: ItemSheetProps) {
  if (!item) return null;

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

  return (
    <ModalDialog
      open={!!item}
      onClose={onClose}
      title={getItemName()}
      variant="sheet"
    >
      <div className="space-y-4">
        {/* Image */}
        {item.image_url && (
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-muted -mt-5 -mx-5 mb-4">
            <Image
              src={item.image_url}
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
            <h4 className="text-sm font-semibold mb-2">Available sizes:</h4>
            <div className="space-y-2">
              {item.variants.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-border"
                >
                  <span className="text-sm font-medium">{v.label}</span>
                  <span className="text-sm font-bold tabular-nums">
                    {formatINR(v.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Addons */}
        {item.addons && item.addons.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2">Add-ons:</h4>
            <div className="space-y-2">
              {item.addons.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-border"
                >
                  <span className="text-sm">{a.label}</span>
                  <span className="text-sm font-medium tabular-nums">
                    +{formatINR(a.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Price */}
        <div className="flex items-baseline gap-3 pt-4 border-t border-border">
          <span className="text-sm text-text-muted">Base price:</span>
          {hasOffer ? (
            <>
              <span className="text-2xl font-bold text-text tabular-nums">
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
            <span className="text-2xl font-bold text-text tabular-nums">
              {formatINR(item.base_price)}
            </span>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
