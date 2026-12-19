// First Job Guard service worker: the shift log works offline.
// Pages: network first, fall back to cache. Static assets: cache first. Photo reader API calls are never cached.
const VERSION = "fjg-v1";
const PAGES = ["/", "/start", "/shifts", "/paystub", "/act", "/near-me", "/method", "/more", "/es", "/es/start", "/es/shifts", "/es/paystub", "/es/act", "/es/more"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => Promise.allSettled(PAGES.map((p) => cache.add(p)))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/data/");
  if (isStatic) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
        return res;
      })),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (req.mode === "navigate" || url.searchParams.has("_rsc"))) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: req.mode === "navigate" });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const fallback = await caches.match(url.pathname.startsWith("/es") ? "/es/shifts" : "/shifts");
          if (fallback) return fallback;
        }
        return Response.error();
      }),
  );
});
