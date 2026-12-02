# GIS Quality Loop 2026-12-02 11:11 MSK

- Drift/health 11:12 MSK: none. ATL / 1ab6062e, 3996 721dd481, 4326 ebad689d, manifest 38b09924, /data/ports.csv 91418f13 (same as the 1037 state); /api/health ok. UM bundle index-DqH8Mttq.js unchanged; /api/stats.json peopleOnMap 903; people.json 901 entries, 26 null coords.
- Win (metadata-only, pin unchanged 66.9800/-51.3000): ARC-PROG-298, the Greenland large-scale hydropower tender for Tasersiaq and Tarsartuup Tasersua.
  - status changed from "Framework finalized - tender opening expected H2/end-2026" to "Prequalification (RfQ) open since 24-Nov-2026; applications due 1-May-2027 12:00 Greenland time; shortlist during 2027, then final tender".
  - Sources appended, superseding the old TIMING CAVEAT:
    - Naalakkersuisut press release 13-Nov-2026 (naalakkersuisut.gl/Nyheder/2026/11/1311_udbuddet).
    - hydropower.gl "Facts about the Prequalification process (the RfQ)" 24-Nov-2026: Tasersiaq 07.e ~820 MW and Tarsartuup Tasersua 06.g ~280 MW; RfQ fee DKK 225,000 via EU-Supply; application deadline 1-May-2027 12:00.
    - Naalakkersuisut delay notice 26-Oct-2026 (defence and security agreement).
  - last_verified set to 2026-12-02.
  - Dataset 6d1233f (entrepreneur_programs.csv; there is no legacy data/ copy and no ATL mirror).
- Gate: Zo atlas-proj/_sync_gen_1111.py (from the 1037 template; only PIDS={} plus REV/tmp paths changed; REV0 96c1637, REV1 6d1233f): PASS.
  - Built from canonical atlas-proj (ref/ne_10m_land.geojson); no HELD rebuild diffs.
  - 1317 feats, order same, geom_diffs [], prop diffs only PROG-298 status/sources/verified (traced to 6d1233f), port_geom [], lanes 25/25 water-routed, land 3749.0/3749.0, prog fan 20/20, ship fan 101/101.
  - Published ~11:14 MSK; 255 copies in 51 dirs. New live: 3996 2f2b6a50, 4326 661467db, manifest 7d154808. ports.csv untouched (91418f13). /api/health ok.
- Repo sync: ATL 105 atlas copies; Dataset 15 atlas copies plus these notes.
- Dead end: PROG-589 Eco-Gas campsite (Apatity-Kirovsk). The official KRDV/Murmansk text says only "site of demolished emergency housing of Apatity builders, ~1 km from the Apatity city border, ~10 km to Kirovsk". The only named place, "possibly the former settlement Molodyozhny", is SeverPost speculation. There is no cadastral number, so the pin stays.
- Next leads: PROG-604 (AIDEA ANWR tracts; would need the BLM tract polygons), FAC-324 (no Arkhangelsk address), PROG-589 if a KRDV land allocation or cadastral number appears; other soft facility/program pins that are not on the Issue #65 list.
