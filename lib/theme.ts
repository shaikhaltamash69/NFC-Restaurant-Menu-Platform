"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "theme";

export function getTheme(): Theme {
  if (typeof document === "undefined") return "light";

  const theme = document.documentElement.getAttribute("data-theme");
  return theme === "dark" ? "dark" : "light";
}

export function setTheme(next: Theme): void {
  if (typeof document === "undefined") return;

  const html = document.documentElement;
  html.classList.add("theme-switching");
  html.setAttribute("data-theme", next);
  html.style.colorScheme = next;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Theme changes should still work when storage is unavailable.
  }

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      html.classList.remove("theme-switching");
    });
  });
}

function subscribe(callback: () => void): () => void {
  if (typeof document === "undefined") return () => {};

  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;

    const next = event.newValue === "dark" || event.newValue === "light"
      ? event.newValue
      : window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";

    setTheme(next);
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    observer.disconnect();
    window.removeEventListener("storage", handleStorage);
  };
}

const getServerTheme = (): Theme => "light";

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);

  const toggle = () => {
    setTheme(getTheme() === "dark" ? "light" : "dark");
  };

  return { theme, toggle, setTheme };
}
