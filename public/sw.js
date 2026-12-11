/* Arctic Trade Lanes offline worker (2026-12-08).
   Conservative by design:
   - never touches /api, /v1, /x402, non-GET, Range requests or cross-origin URLs
     (the money path must always hit the network);
   - navigations are network-first, so a cached page is only ever served offline;
   - static assets are cache-first with a background refresh, bounded to 120
     entries / 30 days so the cache cannot grow without limit.
   The /dp-world tile cache stays in its own scoped worker (/dpworld-sw.js). */
const VERSION = "atl-edge-v3";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const OFFLINE = "/offline.html";
const PRECACHE = [OFFLINE, "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];
const MAX_PAGES = 40;
const MAX_ASSETS = 120;
const ASSET_TTL = 30 * 24 * 3600 * 1000;

/* Device profile (2026-12-11): the page reports what kind of hardware it runs
   on (memory, cores, Save-Data) so the cache budget and the background refresh
   scale to phones, foldables, TVs and routers instead of assuming a laptop.
   Defaults are the old behaviour, so a page that never reports stays safe. */
const DEVICE = { tier: "std", saveData: false };
function assetCap() {
  return DEVICE.tier === "lite" ? 60 : MAX_ASSETS;
}
const ASSET_RE = /\.(?:css|js|mjs|json|woff2?|ttf|otf|png|jpe?g|webp|avif|gif|svg|ico|webmanifest|geojson|csv|txt|md|xml)$/i;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(ASSETS)
      .then((c) => Promise.all(PRECACHE.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
  if (e.data && e.data.type === "device-profile") {
    DEVICE.tier = e.data.tier === "lite" || e.data.tier === "full" ? e.data.tier : "std";
    DEVICE.saveData = !!e.data.saveData;
  }
});

function eligible(req) {
  if (req.method !== "GET") return null;
  if (req.headers.has("range")) return null;
  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return null;
  }
  if (url.origin !== self.location.origin) return null;
  if (/^\/(?:api|v1)\//.test(url.pathname) || url.pathname.includes("/x402/")) return null;
  return url;
}

function isMoney(pathname) {
  return /^\/(?:api|v1)\//.test(pathname) || pathname.includes("/x402/");
}

self.addEventListener("fetch", (e) => {
  let url;
  try {
    url = new URL(e.request.url);
  } catch (_) {
    return;
  }
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(navigate(e.request, isMoney(url.pathname)));
  } else if (eligible(e.request) && ASSET_RE.test(url.pathname)) {
    e.respondWith(asset(e.request));
  }
});

async function navigate(req, money) {
  if (money) {
    try {
      return await fetch(req);
    } catch (_) {
      const off = await caches.match(OFFLINE, { ignoreSearch: true });
      return off || Response.error();
    }
  }
  const cache = await caches.open(PAGES);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok && /text\/html/i.test(fresh.headers.get("content-type") || "")) {
      cache.put(req, fresh.clone()).then(() => trim(cache, MAX_PAGES)).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    const off = await caches.match(OFFLINE);
    return off || Response.error();
  }
}

async function asset(req) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(req);
  if (hit) {
    const at = Number(hit.headers.get("x-sw-cached-at") || 0);
    if (at && Date.now() - at > ASSET_TTL) cache.delete(req).catch(() => {});
    /* Save-Data: a cache hit is the whole answer; never revalidate an asset
       that is already on disk on a metered connection. */
    if (!DEVICE.saveData) refresh(req, cache);
    return hit;
  }
  const res = await fetch(req)
    .then((r) => store(req, cache, r))
    .catch(() => null);
  return res || Response.error();
}

function refresh(req, cache) {
  fetch(req)
    .then((r) => store(req, cache, r))
    .catch(() => {});
}

function store(req, cache, res) {
  if (res && res.ok && res.type === "basic") {
    const copy = res.clone();
    const headers = new Headers(copy.headers);
    headers.set("x-sw-cached-at", String(Date.now()));
    cache
      .put(req, new Response(copy.body, { status: copy.status, statusText: copy.statusText, headers }))
      .then(() => trim(cache, assetCap()))
      .catch(() => {});
  }
  return res;
}


async function trim(cache, max) {
  try {
    const keys = await cache.keys();
    if (keys.length > max) for (const k of keys.slice(0, keys.length - max)) cache.delete(k);
  } catch (_) {}
}
