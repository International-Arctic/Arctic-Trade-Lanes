# DP World GIS OSINT layer

Global port-operator layer for ArcticTradeLanes.com, served at `/dp-world`.
One map over DP World's published network: marine and inland terminals,
logistics parks, rail intermodal nodes and the shipping-line topology.

## What is here

| File | Content |
| --- | --- |
| `dpworld.geojson` | 76 terminals, inland hubs and logistics parks, geocoded via OSM Nominatim |
| `dpworld-rail.geojson` | rail intermodal terminals from map.dpworld.com rail data |
| `dpworld-coverage.geojson` | country anchors from the official dpworld.com ports country list |
| `dpworld-routes.json` | 1,595 shipping-line services + 148 Unifeeder services (UN/LOCODE topology, no invented geometry) |
| `dpworld-manifest.json` | counts, sources, generation timestamp |

Raw sources are kept next to the builders (`dp_*.json`) for provenance.

## Build

```bash
python3 build_dpworld.py     # geocode terminals/parks (OSM Nominatim, 1 req/s, cached in geocode_cache.json)
python3 assemble_dataset.py  # rail + routes + coverage + manifest -> ../public/dpworld/
```

The geocode cache makes reruns cheap and deterministic; delete a key to
re-query. Nominatim usage policy applies (1 request/second, custom
User-Agent, attribution ODbL).

## Rules

- No coordinate is invented. Every point either comes from DP World's own
  published map data or from OSM geocoding, and each row carries
  `geocode_precision` (`terminal` / `port-area` / `city-centroid`) plus a
  `confidence` label.
- Capacity, depth and TEU figures are omitted rather than guessed; DP World
  publishes them per terminal page and they must be scraped from the
  official source before they enter this layer.
- Route geometry is deliberately omitted: `dpworld-routes.json` is locode
  topology exactly as the operator publishes it.

## Sources

- https://www.dpworld.com/en/ports-terminals (country coverage)
- https://map.dpworld.com (logistics parks, rail, shipping lines, Unifeeder)
- https://nominatim.openstreetmap.org (terminal geocoding)
- https://searates.com (terminal enumeration cross-reference)

Corrections go through the ATL GitHub issue forms (`data-correction`).
