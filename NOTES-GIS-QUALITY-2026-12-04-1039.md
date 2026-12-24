# GIS Quality Loop 2026-12-04 10:39 MSK
- Drift 10:40 MSK: none. ATL / 1ab6062e, /api/health ok, 3996 69a53a90, 4326 27be1181, manifest 79b01efb (= 10:11 publish). UM index-DqH8Mttq.js, stats geoPinned 1173 / peopleOnMap 905.
- Win: ARC-FAC-383 STaX Franklin Bluffs (DNR LAS 35555): 69.4667/-149.5167 -> 69.717750/-148.704243 (~42.1 km NE). Old rounded pin lay ~42 km SW of Franklin Bluffs, west of the Dalton Hwy and outside the permitted section.
  - Sources: Alaska DNR Division of Oil & Gas LAS 35555 approval (2025-07-02): state-owned Franklin Bluffs gravel pad, east side of the Dalton Hwy ~35 mi S of Deadhorse, Sec. 9 T4N R14E Umiat Meridian. ADEC Contaminated Sites Site Report Hazard ID 14, Alyeska Franklin Bluffs Camp (Mile 377.3 Dalton Hwy): 69.717750, -148.704243 WGS84 (pinned). BLM AK protracted PLSS section U004N014E09: lat 69.7086-69.7231, lon -148.7307 to -148.6890 (the pin lies inside it).
  - Dataset 44b34cc (root + data/ copies; city/sources/last_verified).
- Gate: Zo atlas-proj/_sync_gen_1204_1039.py: PASS. 1317 feats, order same, geom_diffs [ARC-FAC-383], props city/sources/verified traced to 44b34cc, port_geom [], lanes water_routed 25/25, land 3749.0, prog fan 20/20, ship fan 101/101.
  - Published 10:44:40 MSK; 255 copies in 51 dirs. New live: 3996 154900ad, 4326 e091a8d9, manifest 58945b0a.
- Commits: Dataset 44b34cc + d93bd65 (atlas sync, 15 files); ATL 11b421e (105 atlas copies). The ATL facilities CSV mirrors are older versions, so they were left as they are.
- Flag (not changed): the LAS 35555 grantee signature is Sparrow Mahoney (CEO, stax.energy email), while key_benefits says STAK Energy (Sparrow Mahoney) is a separate company from STaX. The disambiguation needs review.
