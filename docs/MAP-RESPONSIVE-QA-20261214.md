# Main-page map — responsive and live-state QA (2026-12-14)

Measured on the running service (`svc_UpoHDo9rDHs`, localhost:51927) in Chromium via agent-browser, viewport set per width, page loaded fresh each time, after the class-glyph and offline-tile layers landed.

## Horizontal overflow

| Viewport | innerWidth | scrollWidth | Verdict |
|---|---|---|---|
| 320 x 640 (small Android) | 320 | 320 | no sideways scroll |
| 430 x 932 (iPhone Pro Max) | 430 | 430 | no sideways scroll |
| 820 x 1180 (foldable) | 820 | 820 | no sideways scroll |
| 1024 x 768 (iPad) | 1024 | 1024 | no sideways scroll |

At 430: map canvas 430 x 578, OSINT controls and the vessel filter row fit, install chip visible, no element clipped off-screen.

## Live map state (430 x 932)

`window.__atlMapHealth` at zoom ~2 over the polar projection:

- `wrapped: [8,9,11]` (3 layers) with `wrappedLayers: 3` -- the class badges (anchor, plane, yard crane, factory, city, tanker, icebreaker, drone, yacht) are active.
- `layers: 13`, `projection: EPSG:3996`, `device: std`, `online: true`, `reachable: true`, `effectiveType: 4g`.
- `refreshes: {init: 2, pageshow: 1, ice: 1, moveend: 4}` -- the deferred-update paths fire.
- `iceDate: 2026-12-02` -- the sea-ice raster is clamped to the newest day NASA GIBS actually serves (the NRT product lags), so no silent 404 ice tiles.
- Tile counters `start: 48 / end: 47 / error: 9` on layer 6 (basemap). The 9 errors are individual missing basemap tiles at the overview zoom, not the ice layer; the map renders fully.

## Offline pill

`#atl-offline-pill` is mounted on every load. It states cache mode only when the network is genuinely unreachable (`reachable` false), and the install chip is hidden while it shows so the two cannot overlap. Offline reload, cached-tile rendering and IndexedDB search were verified earlier today (see `MAP-OFFLINE-QA-20261214.md`).

## Not changed

No code change was needed for this pass: the measurements show the map already holds at 320-1024 with no overflow and the glyph/offline layers attached. The SPA bundle remains opaque (its source is not in this repo); everything above is our `public/atl-map-icons.js` layer on top of it.
