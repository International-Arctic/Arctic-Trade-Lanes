#!/usr/bin/env node
/**
 * Builds public/atlas/arctic-land-110m.json: Natural Earth 110m land, kept at
 * the rings that reach north of 45 N, simplified (Douglas-Peucker, 0.4 deg)
 * and rounded to 1 decimal for the polar fund map. Natural Earth is public
 * domain; the output is a derived schematic basemap, not a navigational chart.
 *
 *   node scripts/build-arctic-land.mjs <path-to-ne_110m_land.geojson>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src) { console.error("usage: node scripts/build-arctic-land.mjs ne_110m_land.geojson"); process.exit(2); }
const MIN_LAT = 45, TOL = 0.4;
const out = fileURLToPath(new URL("../public/atlas/arctic-land-110m.json", import.meta.url));

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const sq = tol * tol;
  const segDist = (p, a, b) => {
    let [x, y] = a, dx = b[0] - x, dy = b[1] - y;
    if (dx || dy) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) [x, y] = b; else if (t > 0) { x += dx * t; y += dy * t; }
    }
    dx = p[0] - x; dy = p[1] - y;
    return dx * dx + dy * dy;
  };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let idx = -1, max = 0;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i], pts[a], pts[b]); if (d > max) { max = d; idx = i; } }
    if (max > sq && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const j = JSON.parse(readFileSync(src, "utf8"));
const rings = [];
for (const f of j.features || []) {
  const g = f.geometry || {};
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  for (const poly of polys) for (const ring of poly) {
    if (!ring.some((c) => c[1] >= MIN_LAT)) continue;
    const s = simplify(ring, TOL).map(([lon, lat]) => [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10]);
    if (s.length >= 4) rings.push(s);
  }
}
writeFileSync(out, JSON.stringify({ source: "Natural Earth 110m land (public domain)", minLat: MIN_LAT, toleranceDeg: TOL, rings }));
console.log(`${out}: ${rings.length} rings, ${rings.reduce((s, r) => s + r.length, 0)} points`);
