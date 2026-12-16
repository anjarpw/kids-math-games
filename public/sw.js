/*
 * The service worker: keeps the app working offline once it has been opened.
 * Built files (/_next/static/...) never change under one name, so they are
 * served from the cache first; pages and everything else come from the
 * network when it is there, kept for when it is not.
 */
const CACHE = "math-games-v1";
const START = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(START)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  // Old caches go when a new worker takes over.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const keep = (response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  };
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then(keep)));
    return;
  }
  event.respondWith(
    fetch(request)
      .then(keep)
      .catch(() => caches.match(request).then((hit) => hit ?? (request.mode === "navigate" ? caches.match("/") : Response.error()))),
  );
});
