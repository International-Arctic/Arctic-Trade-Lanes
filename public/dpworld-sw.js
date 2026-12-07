/* DP World layer tile cache (2026-12-07), scoped to /dp-world.
   CacheFirst for tiles.openfreemap.org only, bounded to 600 entries / 7 days.
   Every other request passes through untouched. */
const CACHE = "openfreemap-v1";
const HOST = "tiles.openfreemap.org";
const MAX = 600;
const TTL = 7 * 24 * 3600 * 1000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.hostname !== HOST) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      let hit = null;
      try { hit = await cache.match(req); } catch (_) {}
      if (hit) {
        const at = Number(hit.headers.get("x-sw-cached-at") || 0);
        if (!at || Date.now() - at < TTL) return hit;
        cache.delete(req).catch(() => {});
      }
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type !== "opaque") {
          const copy = res.clone();
          const headers = new Headers(copy.headers);
          headers.set("x-sw-cached-at", String(Date.now()));
          cache
            .put(req, new Response(copy.body, { status: copy.status, statusText: copy.statusText, headers }))
            .then(() => trim(cache))
            .catch(() => {});
        } else if (res && res.type === "opaque") {
          cache.put(req, res.clone()).then(() => trim(cache)).catch(() => {});
        }
        return res;
      } catch (err) {
        if (hit) return hit;
        throw err;
      }
    }),
  );
});

async function trim(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX) for (const k of keys.slice(0, keys.length - MAX)) cache.delete(k);
  } catch (_) {}
}
