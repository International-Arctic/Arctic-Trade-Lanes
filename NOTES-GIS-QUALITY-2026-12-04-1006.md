# GIS Quality Loop 2026-12-04 10:06 MSK
- Drift 10:07 MSK: none. ATL / 1ab6062e, /api/health ok, 3996 576f8f6a, 4326 e56f2f2c, manifest 7f4ed5d9 (= 09:38 publish). UM index-DqH8Mttq.js, stats geoPinned 1173 / peopleOnMap 905.
- Win: ARC-FAC-396 Red Dog Mine Life Extension: 68.0331/-163.9586 -> 68.0713889/-162.8680556 (~45.7 km E). Old pin lay ~46 km west of the mine.
  - Source: Alaska DEC APDES permit fact sheet AK0038652 (Teck Alaska, Red Dog Mine; 2017): facility location 68 04'17"N 162 52'05"W. Current APDES permit AK0038652 (signed 2026-04-09, effective 2026-05-01): Outfall 001 68 04'17"N 162 52'52"W (~0.54 km W, same site). EPA NPDES AK-003865-2 (2010) Outfall 001 68 04'17"N 162 52'5"W.
  - Dataset 57deb07 (root + data/ copies; city/sources/last_verified; the stale "68.03N -163.96W" in the disambiguation text corrected).
- Gate: Zo atlas-proj/_sync_gen_1204_1006.py: PASS. 1317 feats, order same, geom_diffs [ARC-FAC-396], props city/sources/verified traced to 57deb07, port_geom [], lanes water_routed 25/25, land 3749.0, prog fan 20/20, ship fan 101/101.
  - Published 10:11:28 MSK; 255 copies in 51 dirs. New live: 3996 69a53a90, 4326 27be1181, manifest 79b01efb.
- Commits: Dataset 57deb07 + acf51b0 (atlas sync, 15 files); ATL c8f264f (105 atlas copies). ATL facilities CSV mirrors (data/, dataset/, dist/data/) are older versions, so they were left as they are.
