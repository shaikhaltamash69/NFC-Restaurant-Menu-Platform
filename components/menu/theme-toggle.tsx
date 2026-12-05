"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  isOverHero?: boolean;
}

export function ThemeToggle({ isOverHero = false }: ThemeToggleProps) {
  const [theme, setTheme] = React.useState<"light" | "dark">("light");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    // Read from document on mount to sync with the inline script
    const currentTheme = document.documentElement.getAttribute("data-theme");
    if (currentTheme === "light" || currentTheme === "dark") {
      setTheme(currentTheme);
    }
  }, []);

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
    
    try {
      localStorage.setItem("theme", newTheme);
    } catch {
      // Ignore storage errors
    }

    // Haptic feedback on supported devices
    try {
      if ("vibrate" in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore vibrate errors
    }

    // Blur to remove focus ring
    e.currentTarget.blur();
  };

  if (!mounted) {
    return (
      <div
        className={`h-10 w-10 rounded-full border ${
          isOverHero
            ? "bg-transparent border-white/20"
            : "bg-surface border-border"
        }`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      className={`h-10 w-10 inline-flex items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        isOverHero
          ? "bg-transparent hover:bg-white/10 text-white border-transparent"
          : "bg-surface hover:bg-surface-2 border border-border text-text"
      }`}
    >
      {theme === "light" ? (
        <Moon className="h-5 w-5 transition-transform duration-200" />
      ) : (
        <Sun className="h-5 w-5 transition-transform duration-200" />
      )}
    </button>
  );
}
