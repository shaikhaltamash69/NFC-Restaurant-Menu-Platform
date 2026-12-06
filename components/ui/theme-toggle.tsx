"use client";

import { useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { getTheme, setTheme, useTheme } from "@/lib/theme";

interface ThemeToggleProps {
  variant?: "default" | "overlay";
}

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const { theme } = useTheme();
  const lastClickAt = useRef(0);
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={(event) => {
        const now = Date.now();
        if (now - lastClickAt.current < 150) {
          event.currentTarget.blur();
          return;
        }

        lastClickAt.current = now;
        setTheme(getTheme() === "dark" ? "light" : "dark");
        event.currentTarget.blur();
      }}
      aria-label={`Switch theme, currently ${theme} mode`}
      aria-live="polite"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        variant === "overlay"
          ? "border-white/20 bg-black/40 text-white backdrop-blur-md hover:bg-black/55"
          : "border-border bg-surface text-text hover:bg-surface-2"
      }`}
    >
      <Icon key={theme} aria-hidden="true" className="theme-toggle-icon h-5 w-5" />
    </button>
  );
}
