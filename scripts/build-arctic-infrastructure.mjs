#!/usr/bin/env bun
/**
 * INFRA-GIS-20261218 -- compiles the infrastructure overlay of the funds map
 * from the Arctic atlas (atlas.wgs84.geojson) plus the sea-ice reference edge.
 *
 * Output: data/arctic-infrastructure.json
 *   { schema, as_of, source, counts, entries:[{id,n,cat,co,la,lo,href,rank,t}],
 *     lanes:[{n,co}], ice:{parts,source},
 *     fleet:[{k,n,co,la,lo,t,href}], cities:[{n,co,la,lo,pop,href}] }
 *
 * `fleet` (icebreakers + tankers) and `cities` are the rest of the main atlas
 * map's layers, so the funds map can carry the same picture without fetching
 * the 2.4 MB atlas GeoJSON on a phone.
 *
 * Every row is an existing public atlas record; nothing is invented. The
 * category is a display class derived from the row's own `type` text, and
 * `rank` only decides at which zoom the icon appears (3 = key, 1 = detail).
 *
 * Usage: bun scripts/build-arctic-infrastructure.mjs [--check]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const ROOT = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const OUT = new URL("data/arctic-infrastructure.json", ROOT);

const atlas = JSON.parse(read("atlas.wgs84.geojson"));
const ice = JSON.parse(read("public/atlas/arctic-ice-sept-median.json"));

const LAYERS = { ports: "port", shipyards: "shipyard", rail: "rail", airports: "airport", rescue: "rescue", industry: "industry" };

function classify(type, name) {
  const t = `${type || ""} ${name || ""}`.toLowerCase();
  if (/nuclear|reactor|\batom\b/.test(t)) return "nuclear";
  if (/mining|\bmine\b|ore processing|smelter|quarry/.test(t)) return "mine";
  if (/hydro|hydropower|\bdam\b|reservoir/.test(t)) return "hydro";
  if (/wind farm|wind power|geothermal|solar/.test(t)) return "power";
  if (/power plant|energy facility|electric|chp\b/.test(t)) return "power";
  if (/data cent/.test(t)) return "data";
  if (/\blng\b|\bgas\b|oil\b|petro/.test(t)) return "energy";
  if (/steel|ferrochrome|aluminium|aluminum|metallurg/.test(t)) return "industry";
  return "industry";
}

const RANK = { nuclear: 3, port: 2, mine: 2, hydro: 2, power: 2, shipyard: 1, rail: 1, airport: 1, rescue: 1, industry: 1, data: 2, energy: 2 };

function pointOf(f) {
  const g = f.geometry || {};
  if (g.type === "Point" && Array.isArray(g.coordinates)) return [Number(g.coordinates[0]), Number(g.coordinates[1])];
  if (g.type === "LineString" && Array.isArray(g.coordinates) && g.coordinates.length) {
    const m = g.coordinates[Math.floor(g.coordinates.length / 2)];
    return [Number(m[0]), Number(m[1])];
  }
  const a = f.properties?.position_anchor;
  if (Array.isArray(a) && a.length >= 2) return [Number(a[0]), Number(a[1])];
  return null;
}

const r4 = (x) => Math.round(x * 1e4) / 1e4;
const entries = [];
for (const f of atlas.features || []) {
  const p = f.properties || {};
  const layer = String(p.layer || "");
  const base = LAYERS[layer];
  if (!base) continue;
  const pt = pointOf(f);
  if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
  const cat = base === "industry" ? classify(p.type, p.name) : base;
  const id = String(p.id || `${layer}-${entries.length}`);
  let rank = RANK[cat] ?? 1;
  if (cat === "port") {
    const calls = Number(p.annual_vessel_calls) || 0;
    const depth = Number(p.max_depth_m) || 0;
    rank = calls >= 1000 || depth >= 15 ? 2 : 1;
  }
  const name = String(p.name || id).replace(/\s+/g, " ").trim();
  entries.push({
    id,
    n: name.length > 92 ? name.slice(0, 89) + "…" : name,
    cat,
    co: String(p.iso2 || p.country || "").slice(0, 3),
    la: r4(pt[1]),
    lo: r4(pt[0]),
    href: `/arctic-economic-atlas?layers=${layer}&sel=${encodeURIComponent(id)}`,
    rank,
    t: String(p.type || layer).replace(/\s+/g, " ").trim().slice(0, 70),
  });
}
entries.sort((a, b) => b.rank - a.rank || a.cat.localeCompare(b.cat) || a.id.localeCompare(b.id));

const FLEET_LAYERS = { icebreakers: "icebreaker", tankers: "tanker" };
const fleet = [];
const cities = [];
for (const f of atlas.features || []) {
  const p = f.properties || {};
  const layer = String(p.layer || "");
  const kind = FLEET_LAYERS[layer];
  if (!kind && layer !== "cities") continue;
  const pt = pointOf(f);
  if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
  const id = String(p.id || `${layer}-${fleet.length + cities.length}`);
  const name = String(p.name || id).replace(/\s+/g, " ").trim();
  const n = name.length > 80 ? name.slice(0, 77) + "…" : name;
  if (kind) {
    fleet.push({
      k: kind,
      n,
      co: String(p.iso2 || p.country || "").slice(0, 3),
      la: r4(pt[1]),
      lo: r4(pt[0]),
      t: String(p.cargo || p.ice_class || p.operator || layer).replace(/\s+/g, " ").trim().slice(0, 60),
      href: `/arctic-economic-atlas?layers=${layer}&sel=${encodeURIComponent(id)}`,
    });
  } else {
    cities.push({
      n,
      co: String(p.iso2 || p.country || "").slice(0, 3),
      la: r4(pt[1]),
      lo: r4(pt[0]),
      pop: Number(p.population) || 0,
      href: `/arctic-economic-atlas?layers=cities&sel=${encodeURIComponent(id)}`,
    });
  }
}
fleet.sort((a, b) => a.k.localeCompare(b.k) || a.n.localeCompare(b.n));
cities.sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));

const lanes = (atlas.features || [])
  .filter((f) => f.properties?.layer === "lanes" && f.geometry?.type === "LineString")
  .map((f) => ({ n: String(f.properties.name || "Arctic lane"), co: f.geometry.coordinates.map(([lo, la]) => [r4(lo), r4(la)]) }));

const counts = {};
for (const e of entries) counts[e.cat] = (counts[e.cat] || 0) + 1;

const payload = {
  schema: "atl-arctic-infrastructure/2",
  as_of: "2026-12-19",
  source: "Arctic Trade Lanes atlas (atlas.wgs84.geojson: ports, industry, shipyards, rail, airports, rescue, icebreakers, tankers, cities) + NSIDC Sea Ice Index v4.0 September median (public/atlas/arctic-ice-sept-median.json)",
  counts,
  entries,
  lanes,
  ice: { parts: ice.parts, source: ice.source, citation: ice.citation },
  fleet_counts: { icebreaker: fleet.filter((r) => r.k === "icebreaker").length, tanker: fleet.filter((r) => r.k === "tanker").length },
  atlas_counts: { icebreakers: fleet.filter((r) => r.k === "icebreaker").length, tankers: fleet.filter((r) => r.k === "tanker").length, cities: cities.length },
  fleet,
  cities,
};

const text = JSON.stringify(payload);
if (process.argv.includes("--check")) {
  const old = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  const same = createHash("sha256").update(old).digest("hex") === createHash("sha256").update(text).digest("hex");
  console.log(same ? `arctic-infrastructure.json up to date (${entries.length} entries, ${lanes.length} lanes)` : "arctic-infrastructure.json is STALE -- rerun without --check");
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, text);
console.log(`wrote data/arctic-infrastructure.json: ${entries.length} entries ${JSON.stringify(counts)} · ${lanes.length} lanes · ice ${ice.parts.length} parts · fleet ${fleet.length} · cities ${cities.length} · ${(text.length / 1024).toFixed(0)} KB`);
