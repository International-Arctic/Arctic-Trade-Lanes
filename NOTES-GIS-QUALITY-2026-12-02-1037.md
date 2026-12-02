# GIS Quality Loop 2026-12-02 10:37 MSK

- Drift/health 10:37 MSK: none. ATL / 1ab6062e, 3996 aab80926, 4326 31b414e2, manifest eea1ab09, /data/ports.csv 91418f13 (= 1007 state); /api/health ok. UM bundle index-DqH8Mttq.js unchanged; /api/stats.json peopleOnMap 903; people.json 901 entries, 26 null coords.
- Win: ARC-FAC-334 E-Valor synthetic fuel (rafeldsneyti) facility, Bakki/Husavik: 66.0680/-17.3360 -> 66.0715139/-17.3394963 (~421 m NNW, bearing 338 deg).
  - Old pin was a 4-decimal soft pin "slight SW offset" from the ARC-FAC-332 Bakki park pin.
  - Source: Nordurthing municipality (official). The lot Dvergabakki 5 on Bakki was allocated to E-Valor ehf on 31-Oct-2024 (nordurthing.is news 13-Nov-2024). The allocation of "Dvergabakka 5, or a comparable lot" was extended under case 202511055: Skipulags- og framkvaemdarad meeting 229 (02-Dec-2025) and Sveitarstjorn meeting 159 (11-Dec-2025). Building plans are due by end-2026 and works must start by end-2027. Nordurthing news 27-Feb-2026 covers the MoU and says E-Valor already holds a lot on Bakki.
  - Pin = HMS Stadfangaskra (official Icelandic address register) point for Dvergabakki 5, 640 Husavik: hnitnum 10115609, landnr 223591, svfnr 6100. Taken from the iceaddr 0.6.2 DB, built 2026-09-04.
  - The new pin is ~356 m NW of the ARC-FAC-332 Bakki park pin; the two stay separate features.
  - city text changed to "Dvergabakki 5, Bakki industrial area, Nordurthing (lot allocated to E-Valor ehf; north of Husavik)".
  - Caveat: the 02-Dec-2025 extension says "Dvergabakki 5 or a comparable lot", so the lot could still change.
  - Dataset c9882c6 (arctic_industrial_facilities.csv + legacy data/ copy).
- Gate: Zo atlas-proj/_sync_gen_1037.py (from the 1007 template; only PIDS/REV/tmp paths changed; REV0 d1aa578, REV1 c9882c6): PASS.
  - Built from canonical atlas-proj (ref/ne_10m_land.geojson); no HELD rebuild diffs.
  - 1317 feats, order same, geom_diffs [ARC-FAC-334] only, prop diffs only FAC-334 city/sources/last_verified (traced c9882c6), port_geom [], lanes 25/25 water-routed, land 3749.0/3749.0, prog fan 20/20, ship fan 101/101.
  - No lane snapping (FAC, not a lane endpoint).
  - Published ~10:40 MSK; 255 copies in 51 dirs. New live: 3996 721dd481, 4326 ebad689d (= /atlas.4326.geojson), manifest 38b09924. ports.csv untouched (91418f13). /api/health ok. Live FAC-334 = [-17.339496, 66.071514].
- Repo sync: ATL 105 atlas copies + 3 arctic_industrial_facilities.csv mirrors (data/, dataset/, dist/data/); Dataset 15 atlas copies + these notes.
- Dead end: FAC-002 Tornio. Norsk e-Fuel and Outokumpu give only "next to the Outokumpu mill, Koivuluoto" (status Site Examination), with no YVA or plot. Their Finnish YVA is for Rauma (Ulko-Petajas), which is a different project.
- Next leads: PROG-589, PROG-604, FAC-324 (no Arkhangelsk address); PROG-298 status note (prequalification opened 24-Nov-2026); FAC-002 if a Tornio YVA or asemakaava appears.
