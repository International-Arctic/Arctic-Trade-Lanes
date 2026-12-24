/* Atlas asset map tile cache (2026-12-14), scoped to /arctic-economic-atlas.
   CacheFirst for tiles.openfreemap.org only. Two bounded buckets:
   - vector tiles + style JSON: 800 entries / 14 days
   - glyphs + sprites (immutable-ish): 300 entries / 30 days
   Every other request passes through untouched, so nothing on the money path
   or any other page is ever served from here. */
const VERSION = "atlas-map-v1";
const TILES = VERSION + "-tiles";
const FONTS = VERSION + "-fonts";
const TILE_MAX = 800;
const FONT_MAX = 300;
const TILE_TTL = 14 * 24 * 3600 * 1000;
const FONT_TTL = 30 * 24 * 3600 * 1000;
const HOST = "tiles.openfreemap.org";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);

function bucketFor(url) {
  if (/\/fonts\/|\/sprites?\//.test(url.pathname)) return { name: FONTS, max: FONT_MAX, ttl: FONT_TTL };
  return { name: TILES, max: TILE_MAX, ttl: TILE_TTL };
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.hostname !== HOST) return;
  const bucket = bucketFor(url);
  e.respondWith(
    caches.open(bucket.name).then(async (cache) => {
      let hit = null;
      try { hit = await cache.match(req); } catch (_) {}
      if (hit) {
        const at = Number(hit.headers.get("x-sw-cached-at") || 0);
        if (!at || Date.now() - at < bucket.ttl) return hit;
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
            .then(() => trim(cache, bucket.max))
            .catch(() => {});
        } else if (res && res.type === "opaque") {
          cache.put(req, res.clone()).then(() => trim(cache, bucket.max)).catch(() => {});
        }
        return res;
      } catch (err) {
        if (hit) return hit;
        throw err;
      }
    }),
  );
});

async function trim(cache, max) {
  try {
    const keys = await cache.keys();
    if (keys.length > max) for (const k of keys.slice(0, keys.length - max)) cache.delete(k);
  } catch (_) {}
}
