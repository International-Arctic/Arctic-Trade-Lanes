# GIS Quality Loop 2026-12-02 10:07 MSK

- Drift/health 10:07 MSK: none. ATL / 1ab6062e, 3996 9ddb2b0a, 4326 b792a1d3, manifest 0d0798c3, /data/ports.csv 91418f13 (= 0943 state); /api/health ok. UM bundle index-DqH8Mttq.js unchanged; people.json 901.
- Win: ARC-FAC-373 Sapphire Springs Arctic char facility 50.0840/-97.4570 -> 50.2848927/-97.1688170 (~30.3 km NE).
  - Old pin was a 3-decimal soft pin near Stony Mountain; the facility is the former DFO Rockwood hatchery near Gunton.
  - Source: Manitoba Environment Act Proposal, registry file 6166.1 (manitoba.ca/sd/eal/registries/6166.1/eap.pdf, REV 2024-06-24): Parcel B Plan 64313, NE 18-15-3 EPM, south side of Road 87N; address 12103 East Rd. 87 North, Rockwood MB R0C 1H0.
  - Pin = mean of Aski Geosciences test holes TH7/TH8/TH9 "Hatchery Expansion" (Appendix F Table 1, UTM Zone 14: 5571925N/630460E, 5571912N/630451E, 5571896N/630452E; EPSG:26914 -> 4326). ~59 m south of OSM Greenwood Road 87N (way 51647846), matching "south side of Road 87N".
  - Province of Manitoba news release 2024-09-17: former DFO Rockwood Experimental Fish Hatchery, ~30 km north of Winnipeg.
  - city text corrected to "RM of Rockwood, Manitoba (12103 East Road 87 North; former DFO Rockwood hatchery, NE 18-15-3 EPM, ~30 km N of Winnipeg)".
  - Dataset c0d55b8 (arctic_industrial_facilities.csv + legacy data/ copy).
- Gate: Zo atlas-proj/_sync_gen_1007.py (from the 0943 template; only PIDS/REV/tmp paths changed; REV0 8b21b2a, REV1 c0d55b8): PASS.
  - Built from canonical atlas-proj (ref/ne_10m_land.geojson). 1317 feats, order same, geom_diffs [ARC-FAC-373] only, prop diffs only FAC-373 city/sources/last_verified (traced c0d55b8), port_geom [], lanes 25/25 water-routed, land 3749.0/3749.0, prog fan 20/20, ship fan 101/101. No lane snapping (FAC, not a lane endpoint).
  - Published ~10:12 MSK; 255 copies in 51 dirs. New live: 3996 aab80926, 4326 31b414e2, manifest eea1ab09. ports.csv untouched (91418f13). /api/health ok.
- Next leads: FAC-334 (Bakki, E-Valor MoU site), FAC-002 (Tornio Koivuluoto), PROG-589, PROG-604, FAC-324; PROG-298 status note (prequalification opened 24-Nov-2026).
