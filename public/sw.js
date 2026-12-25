// First Job Guard service worker: the shift log works offline.
// Pages: network first, fall back to cache. Static assets: cache first. Photo reader API calls are never cached.
const VERSION = "fjg-v4";
const PAGES = ["/", "/start", "/shifts", "/paystub", "/act", "/story", "/near-me", "/method", "/more", "/privacy", "/es", "/es/start", "/es/shifts", "/es/paystub", "/es/act", "/es/story", "/es/more", "/es/privacy"];

// Rules and help data in /data/ (548 KB total), saved at install so a first visit made offline can still use them.
// tests/pwa/sw-precache.test.ts fails if a file in public/data is missing from this list.
const STATES = ["AK", "AL", "AR", "AS", "AZ", "CA", "CO", "CT", "DC", "DE", "FL", "GA", "GU", "HI", "IA", "ID", "IL", "IN", "KS", "KY", "LA", "MA", "MD", "ME", "MI", "MN", "MO", "MP", "MS", "MT", "NC", "ND", "NE", "NH", "NJ", "NM", "NV", "NY", "OH", "OK", "OR", "PA", "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VA", "VI", "VT", "WA", "WI", "WV", "WY"];
const DATA = ["/data/numbers.json", "/data/industries.json", "/data/near-me/index.json", "/data/near-me/zip-county-CA.json", ...STATES.map((s) => `/data/near-me/by-state/${s}.json`)];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => Promise.allSettled([...PAGES, ...DATA].map((p) => cache.add(p)))).then(() => self.skipWaiting()),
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
          // A page is saved under its plain address, so nothing after a ? or # (like facts from the Chrome extension) is kept.
          const key = req.mode === "navigate" ? url.origin + url.pathname : req;
          caches.open(VERSION).then((c) => c.put(key, copy));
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
