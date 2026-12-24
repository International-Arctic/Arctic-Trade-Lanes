# GIS Quality Loop 2026-12-02 11:35 MSK

- Drift/health 11:36 MSK: none. ATL / 1ab6062e, 3996 2f2b6a50, 4326 661467db, /data/ports.csv 91418f13 (= 1111 state); /api/health ok. UM bundle index-DqH8Mttq.js unchanged; /api/stats.json peopleOnMap 903; people.json 901.
- Win: ARC-FAC-377 Helgeland Aqua Service AS (Sleneset, Lurøy): 66.3637/12.6086 -> 66.3701704/12.5866507 (~1.21 km WNW, bearing 306 deg).
  - Old pin: OSM Nominatim postcode-area geocode; reverse = Straumholmveien 2 (Kartverket gnr 12 bnr 47), not the company address.
  - Source: Brønnøysundregistrene (data.brreg.no) org 926808001 forretningsadresse + underenhet 926836382 beliggenhetsadresse = Industriveien 19, 8762 Sleneset (kommune 1834 Lurøy). Kartverket Geonorge adresse-API: Industriveien 19 = gnr 8 bnr 129, representasjonspunkt 66.37017038/12.58665074 (EUREF89).
  - city text -> "Industriveien 19, 8762 Sleneset, Lurøy Municipality, Nordland"; sources appended; last_verified 2026-12-02.
  - Dataset 3eb3745 (arctic_industrial_facilities.csv + legacy data/ copy).
- Gate: Zo atlas-proj/_sync_gen_1135.py (from _1037 template; only PIDS/REV/tmp paths/docstring changed; REV0 e359d8d, REV1 3eb3745): PASS. Canonical atlas-proj (ref/ne_10m_land.geojson), no HELD diffs. 1317 feats, order same, geom_diffs [ARC-FAC-377] only, prop diffs only FAC-377 city/sources/verified (traced 3eb3745), port_geom [], lanes 25/25 water-routed, land 3749.0/3749.0, prog fan 20/20, ship fan 101/101. No lane snapping (FAC).
  - Published ~11:38 MSK; 255 copies in 51 dirs. New live: 3996 033eda60, 4326 a5cf8ec4, manifest e76e156b. ports.csv untouched (91418f13). /api/health ok. Live FAC-377 = [12.586651, 66.37017].
- Repo sync: ATL 105 atlas copies + 3 facilities CSV mirrors (data/, dataset/, dist/data/); Dataset 15 atlas copies + these notes.
- Next leads: other Brreg/Kartverket-addressable Norwegian soft pins (FAC-329 Horvnes, FAC-358 GreenH Hammerfest, FAC-376 Andøya, FAC-366 Narvik NGA, FAC-350 Bodø), FAC-355 Helguvik (HMS Stadfangaskra), SHIP-009 Helsinki 3-dp pin; PROG-604, FAC-324 still blocked.
