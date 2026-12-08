"use client";

import * as React from "react";
import { Clock, Tag } from "lucide-react";
import { formatOfferBadge } from "@/lib/pricing";
import type { Offer } from "@/types/database";

interface OfferCarouselProps {
  offers: Offer[];
  now: Date; // Parent passes now to avoid hydration mismatch
  brandColor?: string;
}

export function OfferCarousel({ offers, now, brandColor }: OfferCarouselProps) {
  const [currentTime, setCurrentTime] = React.useState(now);

  // Update countdown every second for offers ending within 24h
  React.useEffect(() => {
    const hasUrgentOffer = offers.some((offer) => {
      if (!offer.ends_at) return false;
      const endsAt = new Date(offer.ends_at);
      const hoursLeft = (endsAt.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursLeft > 0 && hoursLeft < 24;
    });

    if (!hasUrgentOffer) return;

    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, [offers, now]);

  if (offers.length === 0) return null;

  const getCountdownText = (offer: Offer) => {
    if (!offer.ends_at) return null;

    try {
      const endsAt = new Date(offer.ends_at);
      if (isNaN(endsAt.getTime())) return null; // Guard invalid dates

      const msLeft = endsAt.getTime() - currentTime.getTime();
      if (msLeft <= 0) return null;

      const hoursLeft = msLeft / (1000 * 60 * 60);

      // If ends within 24h, show live HH:MM:SS countdown
      if (hoursLeft < 24) {
        const totalSeconds = Math.floor(msLeft / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return (
          <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-danger/10 text-danger text-xs font-bold">
            <Clock className="h-3 w-3" />
            {hours.toString().padStart(2, "0")}:
            {minutes.toString().padStart(2, "0")}:
            {seconds.toString().padStart(2, "0")}
          </div>
        );
      }

      // Otherwise show static "Ends <date>"
      const daysLeft = Math.floor(hoursLeft / 24);
      return (
        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-warning/10 text-warning text-xs font-medium">
          <Clock className="h-3 w-3" />
          Ends in {daysLeft}d
        </div>
      );
    } catch {
      return null;
    }
  };

  return (
    <section className="py-4">
      <div
        className={`flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0 ${
          offers.length === 2 ? "lg:grid lg:grid-cols-2" : offers.length >= 3 ? "lg:grid lg:grid-cols-3" : ""
        }`}
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {offers.map((offer) => {
          const badge = formatOfferBadge(offer);
          const countdown = getCountdownText(offer);

          return (
            <div
              key={offer.id}
              className={`flex-shrink-0 w-[85%] sm:w-80 p-4 rounded-2xl bg-gradient-to-br from-brand/10 via-brand-soft to-brand/5 border border-brand/30 shadow-sm snap-start ${
                offers.length >= 2 ? "lg:w-auto lg:flex-1 lg:max-w-sm" : ""
              }`}
              style={brandColor ? {
                background: `linear-gradient(135deg, color-mix(in srgb, ${brandColor} 12%, transparent), color-mix(in srgb, ${brandColor} 4%, transparent))`,
                borderColor: `color-mix(in srgb, ${brandColor} 35%, transparent)`,
              } : undefined}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-brand/10" style={brandColor ? { backgroundColor: `color-mix(in srgb, ${brandColor} 12%, transparent)` } : undefined}>
                    <Tag className="h-4 w-4 text-brand" style={brandColor ? { color: brandColor } : undefined} />
                  </div>
                  <span className="font-bold text-brand text-lg" style={brandColor ? { color: brandColor } : undefined}>{badge}</span>
                </div>
                {countdown}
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
