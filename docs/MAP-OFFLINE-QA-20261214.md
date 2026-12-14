# Main-map offline + edge QA (2026-12-14)

Scope: the polar map on `/` (OpenLayers SPA bundle, hooked by `public/atl-map-icons.js`) and the
root offline worker `public/sw.js`. No SPA source was touched.

## What changed

- `public/sw.js` (atl-edge-v4): OpenFreeMap and NASA GIBS tile buckets, CacheFirst with TTL
  (tiles 800/14d, glyphs+sprites 300/30d, GIBS ice 300/7d), caps scale by device tier
  (lite 300, full 1200). Money paths (`/api`, `/v1`, `/x402`), non-GET and Range requests are
  still never touched; every other origin passes through.
- `public/atl-map-icons.js` v3: classifies the device from browser floor readings
  (`deviceMemory`, `hardwareConcurrency`, Save-Data, `effectiveType`), scales decorative glyphs
  per device/link, registers the offline worker from `/`, shows an `Offline · cached map` pill in
  22 locales while the link is down, and clamps the sea-ice raster to the newest day NASA GIBS
  actually serves (probe back from yesterday, 21 days max, session-cached).
- `public/atl-edge.js`: the install chip hides while offline so it cannot cover the map pill.
- `.github/workflows/community-pr-checks.yml`: JS/MJS syntax gate on changed files.

## Why the ice clamp

The SPA requests `gibs.earthdata.nasa.gov/.../<yesterday>/...`. The NRT MODIS sea-ice product
lagged (last served day 2026-12-02 while the page asked 2026-12-13), so every ice tile was a 404
and the polar cap silently lost its ice overlay.

## Verified (Chromium, localhost:51927)

- Online: SW `sw.js?v=4` active, GIBS layer resolves `2026-12-02` (200 tiles), no console errors
  from this code, `window.__atlMapNet = {online:true, effectiveType:"4g", tier:"std", icons:1}`.
- Offline (network emulated off, reload): page served from the pages cache, map renders with
  atlas vectors, ice overlay and class glyphs, pill reads `Offline · cached map`, install chip
  hidden. Caches after the reload: assets 55, pages 2 (`/`, `/ja`), ice 101 (NASA GIBS tiles for the clamped day). There is no OpenFreeMap tile bucket on this page because the vector basemap layer is hidden and nothing is requested from `tiles.openfreemap.org`; the bucket fills on pages that do request it.
- Back online without reload: pill hides, `__atlMapNet.online` flips to true.
- Money path: `/x402/pay` is never put in the pages cache (only `/` and `/ja` were).
- Layouts checked at 1440x900 and 430x932; all routes 200 (`/`, `/edge`, `/people-map`,
  `/sovereign-ai`, `/onchain`, `/arctic-economic-atlas`, `/ja`, `/ko/sovereign-ai`).
