#!/usr/bin/env node
/**
 * Builds public/atlas/arctic-land-50m.json for the polar funds map.
 *
 * Natural Earth land (public domain) is kept only for the rings that reach
 * north of 45 N, simplified with Douglas-Peucker, and rings whose simplified
 * bbox is smaller than --min-area are dropped (they are specks at 640 px).
 * The output is a schematic basemap, not a navigational chart.
 *
 *   node scripts/build-arctic-land.mjs <path-to-ne_50m_land.geojson>
 *     [--tol 0.12] [--min-area 0.01] [--out public/atlas/arctic-land-50m.json]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const src = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
if (!src) {
  console.error("usage: node scripts/build-arctic-land.mjs ne_50m_land.geojson [--tol 0.12] [--min-area 0.01]");
  process.exit(2);
}
const MIN_LAT = 45;
const TOL = Number(opt("tol", 0.12));
const MIN_AREA = Number(opt("min-area", 0.01));
const out = opt("out")
  ? fileURLToPath(new URL(`../${opt("out")}`, import.meta.url))
  : fileURLToPath(new URL("../public/atlas/arctic-land-50m.json", import.meta.url));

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

function bboxArea(ring) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return (x1 - x0) * (y1 - y0);
}

const j = JSON.parse(readFileSync(src, "utf8"));
const rings = [];
let dropped = 0;
for (const f of j.features || []) {
  const g = f.geometry || {};
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  for (const poly of polys) for (const ring of poly) {
    if (!ring.some((c) => c[1] >= MIN_LAT)) continue;
    const s = simplify(ring, TOL).map(([lon, lat]) => [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10]);
    if (s.length < 4 || bboxArea(s) < MIN_AREA) { dropped++; continue; }
    rings.push(s);
  }
}
const points = rings.reduce((n, r) => n + r.length, 0);
writeFileSync(out, JSON.stringify({
  source: "Natural Earth 50m land (public domain)",
  minLat: MIN_LAT,
  toleranceDeg: TOL,
  minRingAreaDeg2: MIN_AREA,
  rings,
}));
console.log(`${out}: ${rings.length} rings, ${points} points, ${dropped} dropped (${TOL} deg tolerance)`);
