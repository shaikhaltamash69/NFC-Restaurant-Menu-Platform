"use client";

import * as React from "react";
import { Clock, Tag } from "lucide-react";
import { formatOfferBadge } from "@/lib/pricing";
import type { Offer } from "@/types/database";

interface OfferCarouselProps {
  offers: Offer[];
}

export function OfferCarousel({ offers }: OfferCarouselProps) {
  if (offers.length === 0) return null;

  return (
    <section className="px-4 py-3">
      <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory">
        {offers.map((offer) => {
          const badge = formatOfferBadge(offer);
          const endsAt = new Date(offer.ends_at);
          const now = new Date();
          const hoursLeft = Math.floor(
            (endsAt.getTime() - now.getTime()) / (1000 * 60 * 60)
          );

          return (
            <div
              key={offer.id}
              className="flex-shrink-0 w-[85%] sm:w-auto sm:min-w-[300px] p-4 rounded-2xl bg-gradient-to-br from-brand/10 to-brand-soft border border-brand/20 snap-start"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-brand" />
                  <span className="font-bold text-brand text-lg">{badge}</span>
                </div>
                {hoursLeft > 0 && hoursLeft < 48 && (
                  <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-warning/10 text-warning text-xs font-medium">
                    <Clock className="h-3 w-3" />
                    {hoursLeft}h left
                  </div>
                )}
              </div>
              <h3 className="font-semibold text-sm mb-1">{offer.title}</h3>
              {offer.description && (
                <p className="text-xs text-text-muted line-clamp-2">
                  {offer.description}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
