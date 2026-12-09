"use client";

import * as React from "react";
import { X, Tag, Clock, Target, TrendingUp } from "lucide-react";
import { cn, formatINR } from "@/lib/utils";
import { formatOfferBadge } from "@/lib/pricing";
import type { Offer } from "@/types/database";

interface OfferAnnouncementProps {
  offers: Offer[];
  restaurantName: string;
  accentColor?: string;
  accentTextColor?: string;
  menuTheme?: { text: string; textMuted: string; surface: string; bg: string; border: string };
}

export function OfferAnnouncement({
  offers,
  restaurantName,
  accentColor,
  accentTextColor,
  menuTheme,
}: OfferAnnouncementProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const dialogRef = React.useRef<HTMLDialogElement>(null);

  // Show popup on mount if there are active offers, but only once per session
  React.useEffect(() => {
    if (offers.length > 0) {
      const hasSeenOffers = sessionStorage.getItem(
        `offers-seen-${restaurantName}`
      );
      if (!hasSeenOffers) {
        // Small delay for better UX (let page settle first)
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 800);
        return () => clearTimeout(timer);
      }
    }
  }, [offers.length, restaurantName]);

  React.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (isOpen && !el.open) {
      el.showModal();
      document.body.style.overflow = "hidden";
    } else if (!isOpen && el.open) {
      el.close();
      document.body.style.overflow = "";
      sessionStorage.setItem(`offers-seen-${restaurantName}`, "true");
    }
  }, [isOpen, restaurantName]);

  // Auto-rotate offers every 4 seconds
  React.useEffect(() => {
    if (!isOpen || offers.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % offers.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [isOpen, offers.length]);

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === dialogRef.current) {
      handleClose();
    }
  };

  if (offers.length === 0) return null;

  const currentOffer = offers[currentIndex];
  const badge = formatOfferBadge(currentOffer);
  const themeStyle = accentColor ? ({
    "--offer-accent": accentColor,
    "--offer-accent-text": accentTextColor ?? "#ffffff",
    "--menu-text": menuTheme?.text,
    "--menu-text-muted": menuTheme?.textMuted,
    "--menu-surface": menuTheme?.surface,
    "--menu-bg": menuTheme?.bg,
    "--menu-border": menuTheme?.border,
  } as React.CSSProperties) : undefined;

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      className="m-auto bg-transparent p-0 outline-none w-[calc(100%-2rem)] max-w-md backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      {/* Animated backdrop glow */}
      <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200%] h-[200%] bg-gradient-radial from-orange-500/20 via-transparent to-transparent animate-pulse" />
      </div>

      <div style={{ ...themeStyle, background: "linear-gradient(135deg, color-mix(in srgb, var(--offer-accent, #f97316) 9%, var(--menu-surface, #fff)), var(--menu-surface, #fff))", borderColor: "color-mix(in srgb, var(--offer-accent, #f97316) 25%, transparent)", color: "var(--menu-text, #18181b)" }} className="relative rounded-3xl shadow-2xl overflow-hidden border">
        {/* Decorative background pattern */}
        <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.08]">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')]" />
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close offers"
          className="absolute top-3 right-3 z-10 h-10 w-10 inline-flex items-center justify-center rounded-full border border-[var(--menu-border,#d4d4d8)] bg-[var(--menu-surface,#fff)] text-[var(--menu-text,#18181b)] backdrop-blur-sm transition-colors shadow-sm hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--offer-accent,#f97316)]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Content */}
        <div className="relative p-6 sm:p-8">
          {/* Header with icon */}
          <div className="flex items-center justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 rounded-full blur-xl opacity-30 animate-pulse" style={{ backgroundColor: "var(--offer-accent, #f97316)" }} />
              <div className="relative h-12 w-12 rounded-full flex items-center justify-center shadow-lg" style={{ backgroundColor: "var(--offer-accent, #f97316)" }}>
                <Tag className="h-6 w-6 text-white" />
              </div>
            </div>
          </div>

          <h2 className="text-center text-xl sm:text-2xl font-bold mb-2" style={{ color: "var(--menu-text, #18181b)" }}>
            Special Offers
          </h2>
          <p className="text-center text-sm mb-5" style={{ color: "var(--menu-text-muted, #52525b)" }}>
            Available now at {restaurantName}
          </p>

          {/* Offer card with slide animation */}
          <div
            key={currentOffer.id}
            className="rounded-2xl p-4 shadow-sm border animate-in fade-in slide-in-from-right-5 duration-500"
            style={{ backgroundColor: "var(--menu-bg, #fff)", color: "var(--menu-text, #18181b)", borderColor: "color-mix(in srgb, var(--offer-accent, #f97316) 18%, var(--menu-border, #e4e4e7))" }}
          >
            {/* Discount badge */}
            <div className="flex items-center justify-between mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold shadow-sm" style={{ backgroundColor: "var(--offer-accent, #f97316)", color: "var(--offer-accent-text, #fff)" }}>
                <Tag className="h-4 w-4" />
                {badge}
              </div>
              {currentOffer.scope === "all" && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium">
                  <TrendingUp className="h-3 w-3" />
                  All Items
                </div>
              )}
            </div>

            {/* Title and description */}
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--menu-text, #18181b)" }}>
              {currentOffer.title}
            </h3>
            {currentOffer.description && (
              <p className="text-sm mb-4 line-clamp-2" style={{ color: "var(--menu-text-muted, #52525b)" }}>
                {currentOffer.description}
              </p>
            )}

            {/* Validity */}
            <div className="flex items-center gap-2 text-xs" style={{ color: "var(--menu-text-muted, #71717a)" }}>
              <Clock className="h-3.5 w-3.5" />
              <span>
                Valid until{" "}
                {new Date(currentOffer.ends_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>

            {/* Scope info */}
            {currentOffer.scope !== "all" && (
              <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-700">
                <p className="text-xs" style={{ color: "var(--menu-text-muted, #71717a)" }}>
                  <span className="inline-flex items-center gap-1.5"><Target className="h-3.5 w-3.5" aria-hidden="true" />{currentOffer.scope === "category"
                    ? "Applies to specific categories"
                    : "Applies to selected items"}</span>
                </p>
              </div>
            )}
          </div>

          {/* Pagination dots */}
          {offers.length > 1 && (
            <div className="flex items-center justify-center gap-2 mt-5">
              {offers.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`View offer ${idx + 1}`}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    idx === currentIndex
                      ? "w-8"
                      : "w-2 bg-zinc-300 dark:bg-zinc-600 hover:bg-zinc-400 dark:hover:bg-zinc-500"
                  )}
                  style={idx === currentIndex ? { backgroundColor: "var(--offer-accent, #f97316)" } : undefined}
                />
              ))}
            </div>
          )}

          {/* CTA */}
          <button
            type="button"
            onClick={handleClose}
            className="w-full mt-4 min-h-11 px-6 py-3 rounded-xl text-white font-semibold shadow-sm transition-all duration-200 active:scale-[0.98]"
            style={{ backgroundColor: "var(--offer-accent, #f97316)", color: "var(--offer-accent-text, #fff)" }}
          >
            Browse Menu
          </button>

          {/* Footer note */}
          <p className="text-center text-xs mt-4" style={{ color: "var(--menu-text-muted, #71717a)" }}>
            {offers.length > 1
              ? `${offers.length} active offers available`
              : "Look for items with offer badges"}
          </p>
        </div>
      </div>
    </dialog>
  );
}
