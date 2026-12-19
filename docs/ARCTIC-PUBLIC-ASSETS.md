# Arctic public assets register

A curated, source-graded OSINT register of publicly owned or publicly funded Arctic assets: nuclear icebreakers and nuclear cargo ships, scientific stations, satellite ground stations, spaceports, Norwegian public structures, icebreakers, coast guard vessels and research vessels.

Live page: <https://arctictradelanes.com/public-assets>
Schema: <https://arctictradelanes.com/api/schemas/arctic-public-assets.schema.json>
Register: <https://arctictradelanes.com/api/arctic-public-assets.json>
GeoJSON: <https://arctictradelanes.com/api/arctic-public-assets.geojson>
CSV: `dataset/arctic_public_assets.csv` in this repository.

## Why this register exists

ArcticTradeLanes.com already maps ports, lanes, shipyards, industry and capital. This register adds the *public* layer: the ships, stations, ground stations and civic structures that states and public institutions own or fund. It is a demonstration of GIS OSINT done carefully: every fact is tied to a named source, every coordinate has a stated precision, and nothing that is not public is published.

## Scope

| Kind | What counts | Examples |
|------|-------------|----------|
| `nuclear_icebreaker` | Nuclear-powered icebreakers, in service, building, museum or laid up | NS Arktika, NS Lenin, NS Rossiya |
| `nuclear_cargo_ship` | Nuclear-powered merchant ships | NS Sevmorput |
| `research_station` | Fixed scientific stations and observatories | Summit Station, CHARS, Cape Baranov |
| `satellite_ground_station` | Civil and commercial satellite ground stations | SvalSat, Tromsø Satellite Station |
| `spaceport` | Orbital or suborbital launch sites | Andøya Spaceport |
| `public_structure` | Publicly owned civic structures of note | Svalbard Global Seed Vault, Arctic Cathedral |
| `coast_guard_vessel` | State coast guard and naval patrol vessels | NoCGV Svalbard, ICGV Þór |
| `icebreaker` | Non-nuclear state and research icebreakers | USCGC Healy, IB Oden |
| `research_vessel` | Ice-capable public research ships | R/V Sikuliaq, R/V Polarstern |

Only assets with a public owner or public funder are included. Commercial vessels, private buildings and individual homes are out of scope. A vessel is a public asset here because a state or public institution operates it, not because of who is aboard.

## Record shape

Each asset in `data/arctic-public-assets.json` has:

- `id` - stable `ARC-PA-...` identifier.
- `kind`, `name`, `name_local`, `country`, `iso2` - identity.
- `operator`, `ownership` - who runs it and what kind of public body owns it.
- `status` - `in_service`, `under_construction`, `launched`, `laid_up`, `museum`, `decommissioned`, `seasonal` or `planned`.
- `class`, `commissioned` - optional vessel/programme class and year.
- `location` - `lat`, `lon`, `place`, `role`, `precision`, `precision_m`, `arctic_band`.
- `facts` - a list of `{ k, v, grade, src }`. `src` indexes into the asset's `sources`.
- `sources` - publisher, title, URL, retrieval date, kind and licence.
- `tags` - free labels for filtering.
- `note` - optional caveat, e.g. a homeport instead of a live position.
- `vessel`, `station`, `structure` - optional typed sub-records (`ice_class`, `length_m`, `reactor`, `elevation_m`, `architect`, ...).

## Provenance grades

Every fact carries a grade, and the page shows it:

- **A** - primary record: an operator, government, institute, law or official register.
- **B** - reliable secondary record: Wikipedia, an OpenStreetMap object, press reporting, a filed report.
- **C** - our own inference or a settlement-level placement. Used sparingly and always labelled.

A fact is never published without at least one source index. Source URLs are kept on the record so a reader can reproduce the claim.

## Coordinate policy

Coordinates are never invented.

- A fixed site uses a published coordinate or an OSM object (for example OSM way 438236362 for the Seed Vault).
- A station inside a research village (Ny-Ålesund) is pinned at the village with `precision: "locality"` unless a distinct building object exists; the fact says so.
- A mobile asset - an icebreaker, coast guard vessel or research ship - is pinned at its **homeport, builder or museum berth**, with `location.role` naming which. It is never presented as a live AIS position.
- A drifting platform (`Severny Polyus`) is pinned at its operator's homeport and marked seasonal; its field position changes.
- `precision_m` is the honest uncertainty radius, not a false decimal promise.

## Arctic band

`arctic` means north of the Arctic Circle (66.5622 N). `subarctic` is 60-66.56 N. `gateway` is south of 60 N - a homeport, builder or operator headquarters that serves Arctic assets. The band describes the pin, not the asset's whole operating area.

## Build and verify

```bash
python3 scripts/build-arctic-public-assets.py   # validate + write JSON, GeoJSON, CSV
node scripts/qa-public-assets.mjs               # contract checks against the output
```

The builder enforces unique ids, enum values, coordinate ranges, source-index integrity, at least one fact per asset, one source per fact, typed sub-record provenance and a circumpolar minimum (at least eight countries). It also checks that the published JSON Schema enums match the builder's own enums, so schema and data cannot drift silently.

## Licensing and reuse

The register text and structure are published by ArcticTradeLanes.com. Source material keeps its own licence: OpenStreetMap data is ODbL 1.0, Wikipedia text is CC BY-SA 4.0, and operator pages are quoted only as facts. Reuse the register with attribution to ArcticTradeLanes.com and to the source URLs on each record.

## Snapshot

As of 2026-12-19: 68 assets, 9 kinds, 15 countries or territories, 201 graded facts, 111 source links. 49 pins are Arctic, 8 subarctic and 11 gateway placements.
