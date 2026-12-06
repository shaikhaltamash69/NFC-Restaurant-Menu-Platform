"use client";

import * as React from "react";

export function PwaRegister() {
  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
        return;
      }

      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister()))
        )
        .catch(() => {});

      if ("caches" in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith("tapmenu"))
                .map((key) => window.caches.delete(key))
            )
          )
          .catch(() => {});
      }
    }
  }, []);

  return null;
}
