"use client";

import { useEffect } from "react";

/** Installs the service worker that keeps the app working offline: in a built app only, so it never caches the dev server's pages. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // No offline, then; the app still works online.
    });
  }, []);
  return null;
}
