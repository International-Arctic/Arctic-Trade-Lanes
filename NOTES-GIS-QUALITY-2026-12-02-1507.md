# GIS Quality Loop 2026-12-02 15:07 MSK

- Drift/health 15:07 MSK: none. ATL / 1ab6062e, 3996 b167d558, 4326 aca4e586, manifest db215e75, ports.csv 91418f13, /api/health ok. UM index-DqH8Mttq.js, people.json 901.
- Win: ARC-FAC-327 Narvik Bulk Terminal (Viscaria concentrate export MoU): 68.4386/17.4279 -> 68.4149399/17.4159674 (~2.68 km S).
  - Old pin = Narvik town-centre point (27 m from ARC-CITY-020 Narvik; nearest address Kongens gate 44), not at the terminal.
  - Source: Kartverket address API (ws.geonorge.no/adresser) Skarvenesveien 25, 8514 Narvik, adresseid 6481829522, gnr 41/bnr 425 (Narvik 1806); stedfestingverifisert=false. Brreg: NARVIK BULKTERMINAL AS 919496827 (municipally owned; operation of municipal port/quay facilities) forretningsadresse Skarvenesveien 25. narvikhavn.no/gods-bulk lists the "Skarvenes bulk terminal"; narvikhavn.no MoU 27.01.2026 names Narvik Bulkterminal as the export route.
  - city -> "Skarvenesveien 25, 8514 Narvik (Nordland) - Skarvenes bulk terminal, Narvik Bulkterminal AS"; sources appended; last_verified 2026-12-02. Fixed port ARC-PORT-019 Narvik Port untouched (342 m from new pin).
- Gate: Zo atlas-proj/_sync_gen_1507.py (from _1438; PIDS/REV/tmp/docstring only; REV0 faa236c, REV1 7d879a4): PASS. 1317 feats, order same, geom_diffs [ARC-FAC-327], props city/sources/verified traced, port_geom [], lanes 25/25, land 3749.0, prog fan 20/20, ship fan 101/101.
  - Zo /tmp had been wiped; Dataset re-cloned to /tmp/atl_ds_1608 at faa236c before editing.
  - Published 15:10:49 MSK; 255 copies in 51 dirs. New live: 3996 046bf6ca, 4326 ff4f7cd1, manifest 618bfe8b. ports.csv untouched 91418f13.
- Dead ends: FAC-310 Tilsig AS (927023911) Brreg address is Larvik only, no Longyearbyen office address; FAC-311 Global Music Vault not in Brreg.
- Next leads: FAC-318 sea-fibre (Longyearbyen landing; needs official landing-site source); FAC-366 Lailasletta typo (metadata); FAC-376 "Bleikya" wording; FAC-395 IdunnH2; FAC-313/314 Kirkenes only with new source.
