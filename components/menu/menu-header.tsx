"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

type LangCode = "en" | "hi" | "mr";

interface MenuHeaderProps {
  restaurantName: string;
  lang: LangCode;
  onLangChange: (lang: LangCode) => void;
  onShare?: () => void;
  shareCopied?: boolean;
  hasTranslations?: boolean; // Hide language switcher if no translations exist
  isEmbedded?: boolean; // Hide header entirely when embedded
}

export function MenuHeader({
  restaurantName,
  lang,
  onLangChange,
  onShare,
  shareCopied,
  hasTranslations = false,
  isEmbedded = false,
}: MenuHeaderProps) {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const heroRef = React.useRef<HTMLElement | null>(null);

  // Don't render header when embedded
  if (isEmbedded) return null;

  React.useEffect(() => {
    // Use IntersectionObserver instead of scroll listener
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsScrolled(!entry.isIntersecting);
      },
      { threshold: 0, rootMargin: "-80px 0px 0px 0px" }
    );

    // Find hero element
    const heroElement = document.querySelector('[data-hero]');
    if (heroElement) {
      heroRef.current = heroElement as HTMLElement;
      observer.observe(heroElement);
    }

    return () => {
      if (heroRef.current) {
        observer.unobserve(heroRef.current);
      }
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 h-16 -mb-16 transition-all duration-300 ${
        isScrolled
          ? "bg-surface/95 lg:bg-surface/80 lg:backdrop-blur-md border-b border-border shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto w-full px-4 sm:px-6 max-w-2xl lg:max-w-6xl h-full flex items-center justify-between gap-3">
        {/* Restaurant name - fades in on scroll */}
        <p
          aria-hidden="true"
          className={`font-semibold text-lg truncate transition-opacity duration-300 ${
            isScrolled ? "opacity-100" : "opacity-0"
          }`}
        >
          {restaurantName}
        </p>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Language switcher - only show if translations exist */}
          {hasTranslations && (
            <div
              className={`inline-flex items-center rounded-full p-0.5 gap-0.5 transition-colors ${
                isScrolled
                  ? "bg-surface border border-border"
                  : "bg-black/35 backdrop-blur"
              }`}
            >
              {(["en", "hi", "mr"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={(e) => {
                    onLangChange(l);
                    e.currentTarget.blur();
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                    lang === l
                      ? "bg-brand text-white"
                      : isScrolled
                      ? "text-text-muted hover:text-text"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          {/* Share button */}
          {onShare && (
            <button
              type="button"
              onClick={(e) => {
                onShare();
                e.currentTarget.blur();
              }}
              aria-label="Share menu"
              className={`h-10 w-10 inline-flex items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                isScrolled
                  ? "bg-surface hover:bg-surface-2 border border-border text-text"
                  : "bg-black/35 backdrop-blur hover:bg-black/50 text-white"
              }`}
            >
              <Share2 className="h-5 w-5" />
              {shareCopied && (
                <span className="sr-only">Link copied to clipboard</span>
              )}
            </button>
          )}

          {/* Theme toggle */}
          <div
            className={`rounded-full transition-colors ${
              isScrolled ? "" : "bg-black/35 backdrop-blur p-0.5"
            }`}
          >
            <ThemeToggle variant={isScrolled ? "default" : "overlay"} />
          </div>
        </div>
      </div>
    </header>
  );
}
