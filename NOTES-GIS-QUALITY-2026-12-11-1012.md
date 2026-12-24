# GIS Quality Loop 2026-12-11 10:12 MSK

- Drift before publish: none. Live atlas 3996 daa9a119 / 4326 0f8d5611 / manifest 93139535, 1320 features; /api/health ok. UM stats geoPinned 1515 / peopleOnMap 1177; bundle index-Bjca_7IV.js.
- Pin win: ARC-PROG-508 NIB — Sindal Biogas. Rounded pin 57.4806/10.2 -> 57.4587960/10.1969700 (~2.43 km south), the Danmarks Adresseregister address point for Ugiltvej 20A, 9870 Sindal (Hørmested).
  - Company register: Sindal Biogas A/S, CVR 41538996, production unit address Ugiltvej 20A, 9870 Sindal, industry "Produktion af gas" (https://cvrapi.dk/api?search=41538996&country=dk).
  - Address point: OSM node/7222425585, tags source=Danmarks Adresseregister, osak:identifier 3dfdf20b-e626-4241-b83d-a884b7c5fa99, 57.4587960, 10.1969700.
  - Not co-sited: no other dataset pin within 3 km of the old or new point.
- Dataset a1eb8fa: entrepreneur_programs.csv, ARC-PROG-508 latitude/longitude/sources/last_verified only.
- Gate: canonical Zo atlas-proj with ref/ne_10m_land.geojson present. Base rebuilt from Dataset 942af91, try from a1eb8fa. Rebuild-vs-rebuild: only ARC-PROG-508 geometry plus sources/verified. Publish gate PASS: 1320 features, order same, geometry diffs [ARC-PROG-508] only, property diffs sources/verified traced to a1eb8fa, lanes 25/27 water_routed unchanged, land_km 3749.0 unchanged, prog_fan 19/19, ship_water_fan 101/101, port geometry unchanged.
- Published 10:18:03 MSK. Live https://arctictradelanes.com/data/atlas.3996.geojson md5 0f06c880, 4326/wgs84/atlas.geojson fefa2504, manifest 75804c16. PROG-508 live coordinates [10.19697, 57.458796], verified 2026-12-11.
- Left parked, not re-raised: Homer ARC-PORT-067 (dedupe decision), FAC-381 Sukhodol (co-sited PROG-702), FAC-391 Provideniya (co-site nudge), UM Sydney speaker swap, Issue #62 reply.
