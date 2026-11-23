# UM people geo-filter spec v2: `/api/people.json` + dedupe (2026-11-23)

This doc extends [`UM-BAD-GEO-FILTER-SPEC.md`](UM-BAD-GEO-FILTER-SPEC.md) (2026-11-09). That one audited the main bundle and `profiles-rail.json`. This one covers the people API feed and adds dedupe rules. It is docs only. No UnicornsMap.com data, code or deploy was changed.

## Live audit (read-only, fetched 2026-11-23 09:45 MSK)

Inputs: `https://unicornsmap.com/api/people.json` (`count` 535, `updated` 2026-11-23T06:44:13Z), `/api/stats.json` (geoPinned 653, peopleOnMap 537) and the main bundle `assets/index-D072dq9N.js`.

| Check | `/api/people.json` | main bundle `index-D072dq9N.js` |
|---|---|---|
| Records with lat/lng keys | 535 | 897 `lat:…,lng:…` literals |
| Null lat/lng | **26**: 19 with no city, and 7 with a city (`shweta-rajpal-kohli` New Delhi; `lisa-yu`, `anandamoy-roychowdhary`, `joanna-ossinger` Singapore; `kojiro-moriwaka` Tokyo; `mathias-ruch` Zug; `ahmed-bin-sulayem` Dubai) | n/a |
| Null island (0,0) | 0 | 0 |
| Out of range / lat-lng swapped | 0 | **22**, the same EMERGENCE personas as on 2026-11-09: 15 × `lat:151.2093,lng:-33.8688` (Sydney), 6 × `lat:144.9631,lng:-37.8136` (Melbourne) and 1 × `lat:138.6007,lng:-34.9285` (Adelaide). These are still unfixed. |
| Same person, same pin (dedupe) | **3 pairs**: `alexdolbun` / `aleksei-dolgikh` (same handle `@alexdolbun`), `michael-jerlis` / `michel-jerlis` (same name) and `emcd` / `emcd-io` (same name). All of them are at identical coordinates. | n/a |
| Empty `name` | 6, of which 5 are plotted (`alexey-chekunkov`, `andrey-chibis`, `aisen-nikolaev`, `artyom-dovlatov` and `vladimir-panov`) and 1 is `tr`, with no name, handle, city or coords | n/a |
| `geo` sub-object disagrees with top-level lat/lng | 0 | n/a |
| Duplicate `slug` | 0 | n/a |

Note: `peopleOnMap` 537 is greater than the 509 people in `people.json` that have coordinates. The stats counter therefore counts from another source (bundle plus rail), so it is not the API's plotted count. Report both numbers whenever the filter ships.

## Rules (in order)

1. **Null or NaN coords** go to quarantine. Do not geocode `city` on the client, because that would invent a location. List `null_coords_with_city` separately, since a source-side fix is cheap for those.
2. **Null island** (|lat| and |lng| < 1e-6) goes to quarantine.
3. **Out of range** (|lat| > 90 or |lng| > 180). If the pair is valid when swapped (|lat| ≤ 180 and |lng| ≤ 90), swap it and mark it `swapped: true`, then `console.warn` it so the source literal gets fixed. Otherwise send it to quarantine.
4. **Dedupe**. When a record has the same normalized `handle` (case-folded, without `@`) or the same normalized `name` as an earlier accepted record, and its pin is within 1e-4° of that record's pin, mark it `aliasOf`, keep only the first one and send nothing to quarantine. Different pins under the same name are **kept** (they could be different people or a real move), and a human reviews them.
5. **Empty name** is a flag only (`empty_name_kept`). The record is not dropped.
6. City-level stacks (many people on one city centroid) are **not** duplicates. Handle them with clustering or spiderfy, as in `UM-STACK-SPIDERFY-2026-10-20.md`.

## Reference function (pure JS, no deps)

```js
// Pure, side-effect free. Never invents a location; only drops, un-swaps or groups.
// people: array of {slug, name, handle, city, lat, lng, geo?:{lat,lng}}
// bundle-style point records use the same shape (lat/lng keys).
export function filterPeopleGeo(people, opts = {}) {
  const eps = opts.dupeEpsDeg ?? 1e-4;            // ~11 m: "same pin"
  const accepted = [], quarantine = [], aliases = [];
  const reasons = {};
  const bump = (r) => { reasons[r] = (reasons[r] || 0) + 1; };
  const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
  const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/^@/, '').replace(/\s+/g, ' ');
  const seen = new Map();                         // dedupe key -> kept record

  for (const p of people) {
    let lat = num(p.lat), lng = num(p.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {   // 1. null / NaN
      quarantine.push({ ...p, reason: p.city ? 'null_coords_with_city' : 'null_coords' });
      bump(p.city ? 'null_coords_with_city' : 'null_coords'); continue;
    }
    if (Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6) {     // 2. null island
      quarantine.push({ ...p, reason: 'null_island' }); bump('null_island'); continue;
    }
    let swapped = false;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {         // 3. out of range
      if (Math.abs(lat) <= 180 && Math.abs(lng) <= 90) {     //    unambiguous swap
        [lat, lng] = [lng, lat]; swapped = true; bump('swapped_fixed');
      } else { quarantine.push({ ...p, reason: 'out_of_range' }); bump('out_of_range'); continue; }
    }
    const name = norm(p.name), handle = norm(p.handle);
    const keys = [handle && 'h:' + handle, name && 'n:' + name].filter(Boolean);
    const hit = keys.map((k) => seen.get(k)).find((k) =>          // 4. dedupe: same handle or
      k && Math.abs(k.lat - lat) <= eps && Math.abs(k.lng - lng) <= eps); //    same name, same pin
    if (hit) { aliases.push({ slug: p.slug, aliasOf: hit.slug }); bump('duplicate_alias'); continue; }
    const out = { ...p, lat, lng, ...(swapped ? { swapped: true } : {}) };
    for (const k of keys) if (!seen.has(k)) seen.set(k, out);
    if (!name) bump('empty_name_kept');                      //    flag only
    accepted.push(out);
  }
  return { accepted, quarantine, aliases,
           stats: { input: people.length, accepted: accepted.length,
                    quarantined: quarantine.length, aliased: aliases.length, reasons } };
}
```

Expected output on today's feed: `{"input":535,"accepted":506,"quarantined":26,"aliased":3,"reasons":{"duplicate_alias":3,"empty_name_kept":5,"null_coords_with_city":7,"null_coords":19}}`.
Smoke test: `{lat:151.2093,lng:-33.8688}` returns `{lat:-33.8688,lng:151.2093,swapped:true}`, `(0,0)` returns `null_island`, `(200,200)` returns `out_of_range`, and `null` with a city returns `null_coords_with_city`.

## Better than the filter: source fixes (UM owner's call)

- Swap the 22 EMERGENCE persona literals in the bundle source.
- Add coords for the 7 null-with-city people from a sourced city table.
- Merge the 3 alias pairs, or pick one canonical slug and redirect the other.
- Fill or remove the 5 empty-name records and the `tr` stub.
