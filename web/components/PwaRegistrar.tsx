"use client";

import * as React from "react";

export function PwaRegistrar() {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      if ("caches" in window) {
        void caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys.filter((key) => key.startsWith("circuvo-")).map((key) => caches.delete(key)),
            ),
          )
          .catch(() => undefined);
      }

      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(
            registrations.map(async (registration) => {
              const subscription = await registration.pushManager?.getSubscription().catch(() => null);
              if (!subscription) {
                await registration.unregister().catch(() => undefined);
              } else {
                await registration.update().catch(() => undefined);
              }
            }),
          ),
        )
        .catch(() => undefined);
      return;
    }

    let cancelled = false;

    const register = () => {
      if (cancelled) return;
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Ignore registration failures in unsupported contexts (e.g. private browsing).
        });
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("load", register);
    };
  }, []);

  return null;
}
