"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

type LangCode = "en" | "hi" | "mr";

interface MenuHeaderProps {
  restaurantName: string;
  lang: LangCode;
  onLangChange: (lang: LangCode) => void;
  onShare?: () => void;
  shareCopied?: boolean;
}

export function MenuHeader({
  restaurantName,
  lang,
  onLangChange,
  onShare,
  shareCopied,
}: MenuHeaderProps) {
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 100);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        isScrolled
          ? "bg-surface/80 backdrop-blur-lg border-b border-border shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto max-w-2xl px-4 py-3 flex items-center justify-between gap-3">
        {/* Restaurant name - fades in on scroll */}
        <h1
          className={`font-semibold text-lg truncate transition-opacity duration-300 ${
            isScrolled ? "opacity-100" : "opacity-0"
          }`}
        >
          {restaurantName}
        </h1>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Language switcher */}
          <div className="inline-flex items-center rounded-full bg-surface border border-border p-0.5 gap-0.5">
            {(["en", "hi", "mr"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLangChange(l)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-w-[44px] ${
                  lang === l
                    ? "bg-brand text-white"
                    : "text-text-muted hover:text-text"
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Share button */}
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label="Share menu"
              className="h-10 w-10 inline-flex items-center justify-center rounded-full bg-surface hover:bg-surface-2 border border-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              <Share2 className="h-5 w-5 text-text" />
              {shareCopied && (
                <span className="sr-only">Link copied to clipboard</span>
              )}
            </button>
          )}

          {/* Theme toggle */}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
