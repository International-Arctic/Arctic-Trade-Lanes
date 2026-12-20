/**
 * /arctic-economic-atlas (2026-12-14) -- the atlas as an icon map.
 *
 * The atlas historically rendered as a count table plus a GeoJSON download.
 * Every row is a *thing* though -- a port, a yard, a tanker, an icebreaker, a
 * jet on a runway, a mine, a rail spur, a rescue station -- so this page draws
 * them as small pictograms on one MapLibre canvas, class-filterable, with the
 * same sourced fields behind each pin and the fact page one click away.
 *
 * Data: ./atlas.4326.geojson (WGS84; served at /atlas/atlas.geojson).
 * Basemap: OpenFreeMap dark through MapLibre GL JS, per the GIS mandate.
 * Icons are inline SVG badges built on the server and added with map.addImage
 * -- no generated imagery, no third-party icon host, no DOM markers.
 */

import { FX_BOOT } from "../home/fxModule";import { readFileSync } from "node:fs";
import { parseSources } from "../osint/provenance";

const ORIGIN = "https://arctictradelanes.com";

type AtlasFeature = {
  type: string;
  geometry: { type: string; coordinates: any };
  properties: Record<string, any>;
};

type Row = {
  i: string;
  l: string;
  n: string;
  c: string;
  lo: number;
  la: number;
  ic: string;
  h: string;
  p: Record<string, string>;
  /* Provenance carried from the atlas row: source links, verification date,
     confidence label and the coordinate basis, so a pin can show where it
     comes from instead of only its name. */
  s?: { u: string; t: string }[];
  v?: string;
  cf?: string;
  pr?: string;
};

type LineRow = { l: string; n: string; co: [number, number][]; p: Record<string, string>; ic: string };

type LayerCfg = { id: string; label: string; color: string; group: "maritime" | "land" | "programs"; on: boolean };

const LAYERS: LayerCfg[] = [
  { id: "ports", label: "Ports", color: "#22d3ee", group: "maritime", on: true },
  { id: "shipyards", label: "Shipyards", color: "#a78bfa", group: "maritime", on: true },
  { id: "icebreakers", label: "Icebreakers", color: "#60a5fa", group: "maritime", on: true },
  { id: "tankers", label: "Tankers", color: "#f59e0b", group: "maritime", on: true },
  { id: "airports", label: "Airports", color: "#34d399", group: "land", on: true },
  { id: "industry", label: "Industry", color: "#f472b6", group: "land", on: true },
  { id: "rail", label: "Rail", color: "#fbbf24", group: "land", on: true },
  { id: "rescue", label: "Rescue", color: "#f87171", group: "land", on: true },
  { id: "cities", label: "Cities", color: "#cbd5e1", group: "land", on: true },
  { id: "lanes", label: "Lanes", color: "#38bdf8", group: "land", on: true },
  { id: "programs", label: "Programmes", color: "#94a3b8", group: "programs", on: false },
  { id: "funds", label: "Capital", color: "#fde047", group: "land", on: true },
];
const BY_LAYER = new Map(LAYERS.map((l) => [l.id, l]));

/* ---------- pictograms (24x24, drawn once, coloured per layer) ---------- */
const G: Record<string, string> = {
  plane:
    '<path d="M2.5 12.8 L9 11 L12 4 Q12.4 2.6 13.7 3 Q14.9 3.4 14.7 4.8 L13.6 11 L20.4 9.8 Q22 9.5 22 11.3 Q22 12.7 20.4 12.9 L13.6 13.6 L13 19.6 Q12.8 21 11.6 20.8 Q10.5 20.6 10.5 19.3 L10.8 13.9 L4.3 14.9 Q2.8 15.1 2.4 14.2 Q2.1 13.4 2.5 12.8 Z"/>',
  jet:
    '<path d="M12 2 C13.2 2 13.8 3.4 13.8 5 L13.8 8.6 L21.5 13.6 Q22 13.9 22 14.7 L22 16 L13.8 13.2 L13.8 18.4 L16.2 20.2 L16.2 21.4 L12 20.3 L7.8 21.4 L7.8 20.2 L10.2 18.4 L10.2 13.2 L2 16 L2 14.7 Q2 13.9 2.5 13.6 L10.2 8.6 L10.2 5 C10.2 3.4 10.8 2 12 2 Z"/>',
  heli:
    '<path d="M2 4.6 H22" fill="none" stroke-width="2"/><path d="M12 4.6 V9" fill="none" stroke-width="1.6"/><path d="M6 12 C6 9 9 9 12 10 L17 12 L20 10 L21 11 L18 14 L20 16 L19 17 L16 15 H10 C7 15 6 14 6 12 Z"/><path d="M8 19 H14" fill="none" stroke-width="1.8"/>',
  yacht:
    '<path d="M12 2 L12 15 L4 15 C5 10 8 5 12 2 Z"/><path d="M13.4 5 C16.4 8 18 12 18 15 L13.4 15 Z"/><path d="M2 17 H22 L19 21 H5 Z"/>',
  ship:
    '<path d="M2 17 H22 L19 21 H5 Z"/><path d="M6 11 H15 V17 H6 Z"/><path d="M16 8 H19 V17 H16 Z"/><path d="M9 7 H12 V11 H9 Z"/>',
  icebreaker:
    '<path d="M2 16 H20 L22 19 L19 21 H5 L3 19 Z"/><path d="M7 11 H16 V16 H7 Z"/><path d="M17 9 H20 V16 H17 Z"/><path d="M1 22 L4 20 M5 23 L8 21" fill="none" stroke-width="1.6"/>',
  tanker:
    '<path d="M1 17 H23 L20 21 H4 Z"/><path d="M4 14 H20 V17 H4 Z"/><circle cx="7" cy="12.4" r="1.5"/><circle cx="11" cy="12.4" r="1.5"/><circle cx="15" cy="12.4" r="1.5"/><path d="M19 10 H22 V14 H19 Z"/>',
  gastanker:
    '<path d="M1 17 H23 L20 21 H4 Z"/><path d="M4 14 H20 V17 H4 Z"/><path d="M5 14 a2 2 0 0 1 4 0 Z"/><path d="M10 14 a2 2 0 0 1 4 0 Z"/><path d="M15 14 a2 2 0 0 1 4 0 Z"/><path d="M20 10 H22 V14 H20 Z"/>',
  cargo:
    '<path d="M1 17 H23 L20 21 H4 Z"/><path d="M4 14 H20 V17 H4 Z"/><rect x="6" y="11" width="3" height="3"/><rect x="10" y="11" width="3" height="3"/><rect x="14" y="11" width="3" height="3"/><path d="M19 9 H22 V14 H19 Z"/>',
  supply:
    '<path d="M2 17 H22 L19 21 H5 Z"/><path d="M5 12 H16 V17 H5 Z"/><path d="M10 5 V12 M6 5 H14" fill="none" stroke-width="1.6"/><path d="M17 10 H20 V17 H17 Z"/>',
  anchor:
    '<path d="M12 3.4 a1.8 1.8 0 1 0 0 3.6 a1.8 1.8 0 1 0 0-3.6 Z"/><path d="M11.2 7 H12.8 V18 H11.2 Z"/><path d="M8 9 H16 V10.6 H8 Z"/><path d="M4 13 H2.2 C2.2 18 6.6 21.4 12 21.4 C17.4 21.4 21.8 18 21.8 13 H20 C20 16.4 16.6 19.4 12 19.4 C7.4 19.4 4 16.4 4 13 Z"/>',
  shipyard:
    '<path d="M2 18 H15 L13 21 H4 Z"/><path d="M5 14 H12 V18 H5 Z"/><path d="M17 3 V21" fill="none" stroke-width="1.8"/><path d="M17 4 H8" fill="none" stroke-width="1.8"/><path d="M8 4 V8" fill="none" stroke-width="1.4"/><path d="M7 8 H10 V10.5 H7 Z"/>',
  factory:
    '<path d="M3 21 V11 L8 14 V11 L13 14 V11 L18 14 V21 Z"/><path d="M19 3 H22 V10 H19 Z"/><path d="M19 3 a1.5 1.5 0 0 1 3 0" fill="none" stroke-width="1.4"/>',
  train:
    '<path d="M7 3 H17 Q19 3 19 6 V15 Q19 18 17 18 H7 Q5 18 5 15 V6 Q5 3 7 3 Z" fill="none" stroke-width="2"/><path d="M8 6 H16 V11 H8 Z" fill="none" stroke-width="1.6"/><circle cx="8.5" cy="15" r="1.3"/><circle cx="15.5" cy="15" r="1.3"/><path d="M6 21 L8 18 M18 21 L16 18" fill="none" stroke-width="1.6"/>',
  city:
    '<path d="M2 21 V12 H7 V21 Z"/><path d="M8 21 V5 H14 V21 Z"/><path d="M15 21 V14 H21 V21 Z"/><path d="M10 9 H12 M10 12 H12 M10 15 H12" fill="none" stroke-width="1.2"/>',
  rocket:
    '<path d="M12 2 C15 5 16 9 16 13 L13.5 17 H10.5 L8 13 C8 9 9 5 12 2 Z"/><path d="M8 14 L5 18 L9 17 Z"/><path d="M16 14 L19 18 L15 17 Z"/><path d="M10.5 17 L12 22 L13.5 17 Z"/><circle cx="12" cy="9" r="1.6" fill="#07141d"/>',
  grant:
    '<path d="M6 2 H16 L19 5 V22 H6 Z" fill="none" stroke-width="2"/><path d="M9 7 H16 M9 11 H16 M9 15 H13" fill="none" stroke-width="1.8"/><circle cx="15" cy="18" r="3.4" fill="none" stroke-width="1.8"/>',
  dot: '<circle cx="12" cy="12" r="5.5"/>',
  bank:
    '<path d="M2 9 L12 3 L22 9 Z"/><path d="M4 11 H20 V13 H4 Z"/><path d="M5 14 H7 V20 H5 Z"/><path d="M9 14 H11 V20 H9 Z"/><path d="M13 14 H15 V20 H13 Z"/><path d="M17 14 H19 V20 H17 Z"/><path d="M2 21 H22 V23 H2 Z"/>',
};

const TANKER_CARGO: Record<string, string> = {};
function glyphFor(layer: string, p: Record<string, any>): string {
  const text = (v: any) => String(v ?? "");
  if (layer === "airports") {
    const t = text(p.type) + " " + text(p.name);
    if (/helipad|helicopter|heliport/i.test(t)) return "heli";
    return /international|jet|runway\s*[3-9]\d{3}|runway[^0-9]{0,8}[3-9]\d{3}/i.test(t) ? "jet" : "plane";
  }
  if (layer === "shipyards") return /yacht|superyacht|pleasure|boat\b/i.test(text(p.specialization) + " " + text(p.type)) ? "yacht" : "shipyard";
  if (layer === "tankers") {
    const c = text(p.cargo);
    if (/lng|lpg|gas/i.test(c)) return "gastanker";
    if (/offshore supply|supply/i.test(c)) return "supply";
    if (/container|general cargo|ro-ro|ro\/ro|bulk/i.test(c)) return "cargo";
    return "tanker";
  }
  if (layer === "icebreakers") return "icebreaker";
  if (layer === "ports") return /marina|yacht|pleasure/i.test(text(p.name) + " " + text(p.type)) ? "yacht" : "anchor";
  if (layer === "industry") return /spaceport|rocket|space\b/i.test(text(p.type) + " " + text(p.name)) ? "rocket" : "factory";
  if (layer === "rail") return "train";
  if (layer === "rescue") return "heli";
  if (layer === "cities") return "city";
  if (layer === "programs") return "grant";
  if (layer === "funds") return "bank";
  return "dot";
}

/* ---------- data shaping ---------- */
const KEEP: Record<string, string[]> = {
  ports: ["unlocode", "max_depth_m", "ice_class_support", "operator"],
  shipyards: ["specialization", "arctic_capable", "operator"],
  icebreakers: ["operator", "ice_class", "power_kw", "route"],
  tankers: ["operator", "ice_class", "cargo", "dwt"],
  airports: ["type", "city", "runway_m", "iata"],
  industry: ["type", "city", "capacity"],
  rail: ["type", "city"],
  rescue: ["type", "city", "capacity"],
  cities: ["region", "population", "gdp_usd"],
  programs: ["type", "status", "city"],
  funds: ["AUM (USD bn)", "AUM (local)", "AUM as of", "Manager", "Founded", "Assets", "Arctic assets", "Arctic relevance", "Label", "Confidence"],
  lanes: ["difficulty", "distance_nm", "icebreaker_required", "season"],
};

function clean(v: any): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.slice(0, 6).map((x) => clean(x)).filter(Boolean).join(", ");
  if (typeof v === "object") {
    try { return JSON.stringify(v).slice(0, 160); } catch { return ""; }
  }
  const s = String(v).replace(/\s+/g, " ").trim();
  return s.length > 180 ? s.slice(0, 179) + "…" : s;
}

function propsFor(layer: string, p: Record<string, any>): Record<string, string> {
  const out: Record<string, string> = {};
  const keys = KEEP[layer] || ["type", "status", "operator"];
  for (const k of keys) {
    const v = clean(p[k]);
    if (v) out[k] = v;
  }
  return out;
}
/** The provenance block of one atlas row, trimmed for page weight. */
function provenanceOf(p: Record<string, any>): Pick<Row, "s" | "v" | "cf" | "pr"> {
  const refs = parseSources(p.sources);
  const gs = typeof p.geo_source === "string" && /^https?:\/\//i.test(p.geo_source) ? [{ url: p.geo_source, text: "coordinate source", host: "" }] : [];
  const s = [...refs, ...gs].slice(0, 8).map((x) => ({ u: x.url, t: x.text.slice(0, 120) }));
  const pr = [p.geo_precision ? "geo: " + String(p.geo_precision) : "", p.position_quality ? String(p.position_quality).replace(/_/g, " ") : ""].filter(Boolean).join(" · ");
  return { s, v: p.verified ? clean(p.verified) : "", cf: p.confidence != null ? String(p.confidence) : "", pr };
}

/* Fact-page linking: the atlas rows and the generated fact pages share the
 * same slugify() contract. Replicated here (build script is not importable
 * without running the whole build) and resolved against the route manifest so
 * a collision suffix (-2) still lands on the right page. */
const CYR: Record<string, string> = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"kh",ц:"ts",ч:"ch",ш:"sh",щ:"shch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
const SPECIAL: Record<string, string> = { ø:"o", æ:"ae", œ:"oe", ß:"ss", ł:"l", đ:"d", ð:"d", þ:"th", ı:"i", "&":" and " };
function slugify(name: string): string {
  let s = String(name).replace(/\s*\([^)]*\)\s*/g, " ").toLowerCase();
  s = [...s].map((c) => CYR[c] ?? SPECIAL[c] ?? c).join("");
  s = s.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (s.length > 60) { s = s.slice(0, 61); s = s.includes("-") ? s.slice(0, s.lastIndexOf("-")) : s.slice(0, 60); }
  return s.replace(/-+$/g, "");
}

let routeSet: Set<string> | null = null;
function routes(): Set<string> {
  if (routeSet) return routeSet;
  try {
    const raw = JSON.parse(readFileSync(new URL("../../factpages/.routes.json", import.meta.url), "utf8")) as { routes?: Record<string, string> };
    routeSet = new Set(Object.keys(raw.routes || {}));
  } catch { routeSet = new Set(); }
  return routeSet;
}

const KIND: Record<string, string> = { ports: "port", shipyards: "shipyard", airports: "airport" };
const hrefMemo = new Map<string, string>();
function factHref(layer: string, name: string): string {
  const key = layer + "\u0000" + name;
  const hit = hrefMemo.get(key);
  if (hit) return hit;
  const kind = KIND[layer];
  let href = "/" + layer;
  if (kind) {
    const base = "/" + kind + "/" + slugify(name);
    const rs = routes();
    if (rs.has(base)) href = base;
    else {
      let best = "";
      for (const r of rs) if (r.startsWith(base + "-") && (!best || r.length < best.length)) best = r;
      if (best) href = best;
    }
  }
  hrefMemo.set(key, href);
  return href;
}

type AtlasData = { assets: Row[]; lines: LineRow[]; refs: LineRow[]; band: any; icons: Record<string, string>; chips: Record<string, string> };

function pointOf(f: AtlasFeature): [number, number] | null {
  const g = f.geometry || ({} as any);
  if (g.type === "Point" && Array.isArray(g.coordinates)) return [Number(g.coordinates[0]), Number(g.coordinates[1])];
  const a = f.properties?.position_anchor;
  if (Array.isArray(a) && a.length >= 2) return [Number(a[0]), Number(a[1])];
  return null;
}

let dataMemo: AtlasData | null = null;
function data(): AtlasData {
  if (dataMemo) return dataMemo;
  const atlas = JSON.parse(readFileSync(new URL("../../atlas.4326.geojson", import.meta.url), "utf8")) as { features: AtlasFeature[] };
  const assets: Row[] = [];
  const lines: LineRow[] = [];
  const refs: LineRow[] = [];
  let band: any = null;
  const icons: Record<string, string> = {};
  const chips: Record<string, string> = {};

  for (const f of atlas.features || []) {
    const p = f.properties || {};
    const layer = String(p.layer || "");
    if (!BY_LAYER.has(layer)) {
      const g = f.geometry || ({} as any);
      if (layer === "band" && g.type === "Polygon") band = { type: "Feature", properties: {}, geometry: g };
      if (layer === "reference" && g.type === "LineString") refs.push({ l: layer, n: String(p.name || "Reference"), co: g.coordinates, p: {}, ic: "" });
      continue;
    }
    if (layer === "lanes") {
      const g = f.geometry || ({} as any);
      if (g.type === "LineString") lines.push({ l: layer, n: String(p.name || "Lane"), co: g.coordinates, p: propsFor(layer, p), ic: "" });
      continue;
    }
    const pt = pointOf(f);
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
    const glyph = glyphFor(layer, p);
    const ic = layer + "-" + glyph;
    const cfg = BY_LAYER.get(layer)!;
    if (!icons[ic]) icons[ic] = badgeSvg(glyph, cfg.color, 44);
    if (!chips[layer]) chips[layer] = badgeSvg(glyph, cfg.color, 20);
    assets.push({
      i: String(p.id || layer + "-" + assets.length),
      l: layer,
      n: String(p.name || p.id || "Unnamed"),
      c: String(p.country || ""),
      lo: pt[0],
      la: pt[1],
      ic,
      h: factHref(layer, String(p.name || "")),
      p: propsFor(layer, p),
      ...provenanceOf(p),
    });
  }
  for (const l of LAYERS) if (!chips[l.id]) chips[l.id] = badgeSvg("dot", l.color, 20);
  dataMemo = { assets, lines, refs, band, icons, chips };
  return dataMemo;
}
/** Exposed for the atlas-map QA: the shaped rows, icon sprite and chips. */
export function atlasMapData() {
  return data();
}

function badgeSvg(glyph: string, color: string, size: number): string {
  const g = G[glyph] || G.dot;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle cx="22" cy="22" r="18" fill="${color}" fill-opacity=".95" stroke="#04121c" stroke-width="2.2"/><g transform="translate(10,10)" fill="#04121c" stroke="#04121c" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">${g}</g></svg>`;
}

/* ---------- page ---------- */
const PAGE_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "public, max-age=300, stale-while-revalidate=3600",
  "x-atl-page": "atlas-map",
};

let pageMemo: { at: number; html: string } | null = null;
const PAGE_MEMO_MS = 5 * 60 * 1000;

export function atlasMapPage(): Response {
  if (!pageMemo || Date.now() - pageMemo.at >= PAGE_MEMO_MS) pageMemo = { at: Date.now(), html: render() };
  return new Response(pageMemo.html, { headers: PAGE_HEADERS });
}

const js = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

function render(): string {
  const d = data();
  const counts: Record<string, number> = {};
  d.assets.forEach((a) => { counts[a.l] = (counts[a.l] || 0) + 1; });
  counts.lanes = d.lines.length;
  const total = d.assets.length + d.lines.length;
  const cfg = Object.fromEntries(LAYERS.map((l) => [l.id, { label: l.label, color: l.color, group: l.group, on: l.on }]));
  const chips = LAYERS.filter((l) => (counts[l.id] || 0) > 0)
    .map((l) => `<button type="button" class="chip" data-layer="${l.id}" aria-pressed="${l.on}"><span class="ic">${d.chips[l.id]}</span>${l.label} <span class="n">${counts[l.id] || 0}</span></button>`)
    .join("");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Arctic economic atlas asset map",
    description: `${total} mapped Arctic assets: ports, shipyards, icebreakers, tankers, airports, industry, rail, rescue, cities and trade lanes.`,
    url: `${ORIGIN}/arctic-economic-atlas`,
    creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    spatialCoverage: "Arctic",
    distribution: [
      { "@type": "DataDownload", contentUrl: `${ORIGIN}/atlas/atlas.geojson`, encodingFormat: "application/geo+json" },
      { "@type": "DataDownload", contentUrl: `${ORIGIN}/atlas/atlas.manifest.json`, encodingFormat: "application/json" },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Arctic asset map: ports, ships, tankers, jets | Arctic Trade Lanes</title>
<meta name="description" content="${total} Arctic assets as icons: ports, shipyards, icebreakers, tankers, airports, industry, rail, rescue, cities, 27 lanes. Filter, inspect fields, export GeoJSON.">
<link rel="canonical" href="${ORIGIN}/arctic-economic-atlas">
<meta property="og:type" content="website">
<meta property="og:title" content="Arctic asset map — every port, ship, tanker and icebreaker as an icon">
<meta property="og:description" content="${total} assets from the Arctic Trade Lanes atlas, drawn as class icons with sourced details.">
<meta property="og:url" content="${ORIGIN}/arctic-economic-atlas">
<meta property="og:image" content="${ORIGIN}/og/funds/atlas-funds.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="Arctic economic atlas: every Arctic asset as an icon, with the pension and sovereign wealth capital behind it">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@alexdolbun">
<meta name="twitter:image" content="${ORIGIN}/og/funds/atlas-funds.png">
<link rel="alternate" type="application/geo+json" href="/atlas/atlas.geojson" title="Atlas GeoJSON">
<link rel="alternate" type="application/json" href="/atlas/atlas.manifest.json" title="Atlas manifest">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root{--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff;--panel:rgba(8,22,34,.95)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061019;color:var(--ink);height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 16px;border-bottom:1px solid var(--line);background:#08161f;flex-wrap:wrap}
header a.brand{font-weight:700;font-size:14px;color:var(--ice);text-decoration:none;letter-spacing:.01em}
header nav a{color:var(--mut);font-size:12px;text-decoration:none;margin-left:12px}
header nav a:hover{color:#fff}
@media(max-width:640px){header nav a{padding:10px 0;display:inline-flex;align-items:center;min-height:44px;font-size:12.5px}}
.hero{display:flex;gap:18px;align-items:flex-end;justify-content:space-between;padding:10px 16px 8px;border-bottom:1px solid var(--line);background:linear-gradient(180deg,#0a1b27,#07141d)}
.hero h1{font-size:16px;letter-spacing:.01em}
.hero p{font-size:11.5px;color:#8fa8b8;margin-top:3px;max-width:78ch;line-height:1.45}
.hero .sum{font-size:10.5px;color:#5d7b8d;white-space:nowrap;text-align:right;line-height:1.4}
.hero .sum b{color:#cfe3ee;font-size:14px;display:block;font-variant-numeric:tabular-nums}
@media(max-width:760px){.hero{align-items:flex-start;flex-direction:column;gap:4px}.hero .sum{text-align:left;white-space:normal}.hero .sum b{display:inline;font-size:12px}}
.bar{display:flex;align-items:center;gap:8px;padding:8px 16px;border-bottom:1px solid var(--line);overflow-x:auto;background:#07141d;scrollbar-width:thin}
.chip{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 11px 0 6px;border-radius:999px;border:1px solid #23445c;background:#0c2231;color:#cfe3ee;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap}
.chip .ic{display:inline-flex;width:20px;height:20px}
.chip .n{color:#6f8b9c;font-variant-numeric:tabular-nums}
.chip[aria-pressed="true"]{border-color:var(--ice);background:#12394f;color:#fff;box-shadow:0 0 0 1px var(--ice) inset}
.chip.act{border-style:dashed;padding:0 10px}
.bar .sp{flex:1}
.bar .srch{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid #23445c;background:#0c2231;color:#6f8b9c}
.bar .srch input{background:transparent;border:0;outline:0;color:#cfe3ee;font:inherit;font-size:11px;width:180px}
.bar .srch input::placeholder{color:#5d7b8d}
.bar .srch:focus-within{border-color:var(--ice);box-shadow:0 0 0 1px var(--ice) inset}
.bar .meta{font-size:10.5px;color:#5d7b8d;white-space:nowrap;font-variant-numeric:tabular-nums}@media(min-width:900px){.bar{flex-wrap:wrap;overflow-x:visible}}
@media(max-width:640px){.bar .srch{min-height:40px}.bar .srch input{width:128px;font-size:16px}.bar .meta{display:none}}
main{position:relative;flex:1;display:flex;min-height:0}
#map{flex:1;min-height:0}
#peek{position:absolute;z-index:20;pointer-events:none;max-width:250px;padding:7px 10px;border-radius:10px;border:1px solid #2c5670;background:rgba(6,18,26,.97);font-size:11.5px;line-height:1.35;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
#peek.on{opacity:1;transform:translateY(0)}
#peek b{display:block;color:#fff;font-size:12.5px}
#peek em{display:block;font-style:normal;color:#9fb6c4;font-size:10.5px;margin-top:1px}
#panel{width:350px;max-width:46vw;border-left:1px solid var(--line);background:var(--panel);overflow-y:auto;padding:14px 16px;display:none}
#panel.on{display:block;z-index:30}#panel h2{font-size:15px;margin-bottom:2px;line-height:1.3}
#panel .sub{font-size:11px;color:#9fb6c4;margin-bottom:8px}
#panel .kv{font-size:11px;color:#88a2b2;margin:4px 0;display:flex;gap:8px;justify-content:space-between;border-bottom:1px dotted #1d3648;padding-bottom:3px}
#panel .kv b{color:#dbe9f2;font-weight:600;text-align:right;max-width:64%;overflow-wrap:anywhere}
#panel .act{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}
#panel a.act{flex:1;min-width:130px;text-align:center;padding:9px 10px;border-radius:8px;font-size:11px;font-weight:700;border:1px solid #23445c;background:#0c2231;color:#cfe3ee;text-decoration:none}
#panel a.act:hover{border-color:var(--ice);color:#fff}
#panel .src{margin-top:10px;font-size:10px;color:#5d7b8d;line-height:1.4}
#panel .prov{margin-top:10px;border-top:1px dashed #23445c;padding-top:8px;font-size:10.5px;color:#9fb6c4}
#panel .prov-h{margin:6px 0 3px;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:#5d7b8d}
#panel .prov .kv{display:flex;gap:8px;justify-content:space-between}
#panel .prov .kv b{color:#cfe3ee;font-weight:600;text-align:right}
#panel .prov-s{margin:2px 0 0;padding-left:16px;line-height:1.45;overflow-wrap:anywhere}
#panel .prov-s li{margin:2px 0}
#panel .prov-s a{color:#7dd3fc}
#panel .close{background:transparent;border:0;color:#9fb6c4;font-size:18px;cursor:pointer;padding:2px 6px;line-height:1}
.panel-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
#empty{position:absolute;z-index:22;left:50%;top:46%;transform:translate(-50%,-50%);display:flex;gap:10px;align-items:center;padding:12px 16px;border:1px solid #2c5670;border-radius:12px;background:rgba(6,18,26,.96);font-size:12px;color:#cfe3ee;max-width:88vw}
#empty[hidden]{display:none}
#empty button{border:1px solid #23445c;background:#12394f;color:#fff;border-radius:8px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap}
.maplibregl-ctrl-attrib{font-size:10px;line-height:1.3;max-width:min(72vw,420px)}.maplibregl-ctrl-attrib a{font-size:10px}
@media(pointer:coarse){#panel .close{min-width:44px;min-height:44px;font-size:22px}.chip{min-height:44px}}
footer{padding:6px 16px;border-top:1px solid var(--line);font-size:10px;color:#5d7b8d;display:flex;gap:12px;flex-wrap:wrap}
footer a{color:#7fa4b8;text-decoration:none}
@media(max-width:820px){#panel{position:absolute;right:0;left:0;bottom:0;top:auto;width:auto;max-width:none;max-height:46vh;max-height:46dvh;border-left:0;border-top:1px solid var(--line);border-radius:14px 14px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.6);padding-bottom:calc(14px + env(safe-area-inset-bottom))}}
body.panel-open #panel{z-index:30}
@media(max-width:820px){body.panel-open .maplibregl-ctrl-bottom-left,body.panel-open .maplibregl-ctrl-bottom-right{bottom:46dvh}}
body.panel-open .maplibregl-ctrl-scale{display:none}
@media(prefers-reduced-motion:reduce){#peek{transition:none}}
</style>
</head>
<body>
<header>
  <a class="brand" href="/">Arctic Trade Lanes</a>
  <nav><a href="/">Home</a><a href="/people-map">People map</a><a href="/dp-world">DP World</a><a href="/pricing">Pricing</a><a href="/atlas/atlas.geojson">GeoJSON</a></nav>
</header>
<div class="hero">
  <div>
    <h1>Arctic asset map</h1>
    <p>Every atlas layer as a pictogram: ports and harbours, shipyards, icebreakers, tankers, airports and jets, industry, rail, rescue helicopters and cities, plus Arctic pension and sovereign wealth capital, with the 27 trade lanes drawn underneath, and the pension and sovereign wealth capital behind them. Tap a pin for its sourced fields; the fact page is one click away.</p>
  </div>
  <div class="sum"><b>${total}</b> mapped assets · ${Object.keys(counts).length} layers<br>OpenFreeMap / OpenStreetMap basemap</div>
</div>
<div class="bar" role="toolbar" aria-label="Asset filters">
  <button type="button" class="chip act" id="allBtn">All</button>
  <button type="button" class="chip act" id="noneBtn">None</button>
  <button type="button" class="chip act" id="t3d" aria-pressed="false"><span aria-hidden="true">▮</span>3D towers</button>
  ${chips}
  <span class="sp"></span>
  <label class="srch" for="q"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="Search name, country, operator" autocomplete="off" spellcheck="false"></label>
  <span class="meta" id="meta">${total} shown</span>
</div>
<main>
  <div id="map" role="region" tabindex="0" aria-label="Arctic asset icon map"></div>
  <div id="peek" aria-hidden="true"></div>
  <aside id="panel" aria-live="polite" aria-label="Asset details"></aside>
  <div id="empty" hidden role="status"><span>No assets match this filter.</span><button type="button" id="emptyReset">Reset</button></div>
</main>
<footer>
  <span>Atlas: <a href="/atlas/atlas.geojson">atlas.geojson</a> · <a href="/atlas/atlas.manifest.json">manifest</a> · <a href="/data/ports.csv">ports.csv</a> · <a href="/data/arctic_industrial_facilities.csv">facilities.csv</a> · <a href="/data/arctic_pension_sovereign_funds.csv">funds.csv</a></span>
  <span>Basemap OpenFreeMap / OpenStreetMap · icons are class badges, not photographs · every row is a sourced public record</span>
</footer>
<script>
window.__ASSETS__=${js(d.assets)};
window.__LINES__=${js(d.lines)};
window.__REFS__=${js(d.refs)};
window.__BAND__=${js(d.band)};
window.__ICONS__=${js(d.icons)};
window.__CFG__=${js(cfg)};
</script>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
${CLIENT}
</script>
${FX_BOOT}
</body>
</html>`;
}

const CLIENT = String.raw`
(function(){
  var ASSETS = window.__ASSETS__ || [];
  var LINES = window.__LINES__ || [];
  var REFS = window.__REFS__ || [];
  var BAND = window.__BAND__ || null;
  var ICONS = window.__ICONS__ || {};
  var CFG = window.__CFG__ || {};
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var COARSE = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  var GROUPS = ['maritime','land','programs'];
  var byId = {};
  ASSETS.forEach(function(a){ byId[a.i] = a; });
  var active = {};
  Object.keys(CFG).forEach(function(k){ active[k] = !!CFG[k].on; });
  var q = '', selected = null;
  var T3D = false;

  var map = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/dark',
    center: [18, 66], zoom: 2.1,
    antialias: false, fadeDuration: 120,
    attributionControl: { compact: false },
    maxTileCacheSize: COARSE ? 50 : 120
  });
  map.getCanvas().setAttribute('aria-label', 'Arctic asset icon map. Use the layer chips and search to filter.');
  if (!COARSE) map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');  window.__ATLAS_MAP__ = map;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/atlas-map-sw.js', { scope: '/arctic-economic-atlas' }).catch(function(){});
  }

  var peek = document.getElementById('peek');
  var panel = document.getElementById('panel');
  var meta = document.getElementById('meta');
  var empty = document.getElementById('empty');

  // --- URL state -------------------------------------------------------
  function urlState(){
    var u = new URLSearchParams(location.search);
    var ls = u.get('layers') || u.get('layer');
    if (ls != null){
      Object.keys(active).forEach(function(k){ active[k] = false; });
      ls.split(/[,\s]+/).filter(Boolean).forEach(function(k){ if (k in active) active[k] = true; });
    }
    if (u.get('q')) q = u.get('q');
    var sel = u.get('sel');
    if (sel && byId[sel]) selected = byId[sel];
  }
  function syncURL(){
    var u = new URLSearchParams();
    var on = Object.keys(active).filter(function(k){ return active[k]; });
    u.set('layers', on.join(','));
    if (q) u.set('q', q);
    if (selected) u.set('sel', selected.i);
    var s = u.toString();
    try { history.replaceState(null, '', s ? '?' + s : location.pathname); } catch(_) {}
  }

  // --- filtering -------------------------------------------------------
  function matchQ(a){
    if (!q) return true;
    return (a.n + ' ' + (a.c || '') + ' ' + (a.p && a.p.operator || '') + ' ' + a.l).toLowerCase().indexOf(q) >= 0;
  }
  function rowsFor(g){
    return ASSETS.filter(function(a){ return active[a.l] && CFG[a.l].group === g && matchQ(a); });
  }
  function fc(rows){
    return { type: 'FeatureCollection', features: rows.map(function(a){
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [a.lo, a.la] },
        properties: { i: a.i, l: a.l, n: a.n, ic: a.ic } };
    }) };
  }
  function linesFC(rows){
    return { type: 'FeatureCollection', features: rows.map(function(l, idx){
      return { type: 'Feature', geometry: { type: 'LineString', coordinates: l.co },
        properties: { idx: idx, l: l.l, n: l.n, dif: l.p && l.p.difficulty || '' } };
    }) };
  }

  function updateMeta(){
    var shown = ASSETS.filter(function(a){ return active[a.l] && matchQ(a); }).length;
    var laneOn = active.lanes && LINES.length ? LINES.length : 0;
    meta.textContent = shown + (laneOn ? ' + ' + laneOn + ' lanes' : '') + ' shown';
    empty.hidden = shown > 0 || laneOn > 0;
    document.querySelectorAll('.chip[data-layer]').forEach(function(b){
      b.setAttribute('aria-pressed', String(!!active[b.dataset.layer]));
    });
  }

  var iconSprite = {};
  function loadIcons(){
    var keys = Object.keys(ICONS);
    return Promise.all(keys.map(function(k){
      return new Promise(function(res){
        var img = new Image();
        img.onload = function(){ try { map.addImage('atl-' + k, img, { pixelRatio: 2 }); iconSprite[k] = 1; } catch(_){} res(); };
        img.onerror = function(){ res(); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICONS[k]);
      });
    }));
  }

  function iconExpr(){
    var e = ['match', ['get', 'ic']];
    var keys = Object.keys(iconSprite);
    if (!keys.length) return 'atl-dot';
    keys.forEach(function(k){ e.push(k, 'atl-' + k); });
    e.push('atl-' + keys[0]);
    return e;
  }

  function aumOf(a){
    var v = a.p && a.p['AUM (USD bn)'];
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
    return isFinite(n) ? n : 0;
  }
  /* 3D towers: capital scales with disclosed AUM, infrastructure with a fixed
     height per class. Same filtered rows as the pin map, so the extrusion can
     never show an asset the chips have hidden. */
  function extrudeFC(){
    var feats = [];
    ASSETS.forEach(function(a){
      if (!active[a.l] || !matchQ(a)) return;
      var h = 0, r = 0;
      if (a.l === 'funds') { h = 180 + 30 * Math.sqrt(aumOf(a) || 1); r = 0.05; }
      else if (a.l === 'ports') { h = 260; r = 0.02; }
      else if (a.l === 'industry') { h = 210; r = 0.02; }
      else if (a.l === 'shipyards') { h = 180; r = 0.02; }
      else return;
      feats.push({ type: 'Feature', properties: { l: a.l, h: h, col: (CFG[a.l] && CFG[a.l].color) || '#9fe8ff' },
        geometry: { type: 'Polygon', coordinates: [[ [a.lo - r, a.la - r], [a.lo + r, a.la - r], [a.lo + r, a.la + r], [a.lo - r, a.la + r], [a.lo - r, a.la - r] ]] } });
    });
    return { type: 'FeatureCollection', features: feats };
  }

  function addLayerSafe(def){
    try { if (!map.getLayer(def.id)) map.addLayer(def); } catch(e){ console.warn('layer', def.id, e && e.message); }
  }
  function addSourceSafe(id, def){
    try { if (!map.getSource(id)) map.addSource(id, def); } catch(e){ console.warn('source', id, e && e.message); }
  }

  function addLayers(){
    if (BAND) {
      addSourceSafe('atl-band', { type: 'geojson', data: BAND });
      addLayerSafe({ id: 'atl-band-fill', type: 'fill', source: 'atl-band', paint: { 'fill-color': '#0b2236', 'fill-opacity': 0.35 } });
      addLayerSafe({ id: 'atl-band-line', type: 'line', source: 'atl-band', paint: { 'line-color': '#1e3a52', 'line-width': 1, 'line-opacity': 0.8 } });
    }
    var ac = []; for (var lo = -180; lo <= 180; lo += 2) ac.push([lo, 66.5622]);
    addSourceSafe('atl-arccircle', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: ac }, properties: {} } });
    addLayerSafe({ id: 'atl-arccircle', type: 'line', source: 'atl-arccircle', paint: { 'line-color': '#9fe8ff', 'line-width': 1, 'line-opacity': 0.22, 'line-dasharray': [2, 4] } });
    if (REFS.length) {
      addSourceSafe('atl-ref', { type: 'geojson', data: linesFC(REFS) });
      addLayerSafe({ id: 'atl-ref-line', type: 'line', source: 'atl-ref', paint: { 'line-color': '#64748b', 'line-width': 1, 'line-opacity': 0.5, 'line-dasharray': [5, 4] } });
    }
    addSourceSafe('atl-lanes', { type: 'geojson', data: linesFC(LINES) });
    addLayerSafe({ id: 'atl-lanes-glow', type: 'line', source: 'atl-lanes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#38bdf8', 'line-width': 7, 'line-opacity': 0.10, 'line-blur': 5 } });
    addLayerSafe({ id: 'atl-lanes-line', type: 'line', source: 'atl-lanes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
      'line-color': ['match', ['get', 'dif'], 'easy', '#38bdf8', 'moderate', '#fbbf24', 'hard', '#fb7185', 'extreme', '#ef4444', '#38bdf8'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 1.6, 8, 2.4],
      'line-opacity': 0.55
    } });

    addSourceSafe('atl-3d', { type: 'geojson', data: extrudeFC() });
    addLayerSafe({ id: 'atl-3d', type: 'fill-extrusion', source: 'atl-3d', layout: { visibility: 'none' }, paint: {
      'fill-extrusion-color': ['get', 'col'],
      'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': 0.72,
      'fill-extrusion-vertical-gradient': true
    } });

    GROUPS.forEach(function(g){
      addSourceSafe('src-' + g, { type: 'geojson', data: fc(rowsFor(g)), cluster: true, clusterRadius: 30, clusterMaxZoom: g === 'programs' ? 4 : 1 });
      addLayerSafe({ id: g + '-clusters', type: 'circle', source: 'src-' + g, filter: ['has', 'point_count'], paint: {
        'circle-color': '#0c2231', 'circle-stroke-color': CFG[Object.keys(CFG).filter(function(k){return CFG[k].group===g;})[0]].color || '#9fe8ff',
        'circle-stroke-width': 1.6, 'circle-opacity': 0.94,
        'circle-radius': ['step', ['get', 'point_count'], 13, 10, 17, 50, 21, 200, 25]
      } });
      addLayerSafe({ id: g + '-cluster-count', type: 'symbol', source: 'src-' + g, filter: ['has', 'point_count'], layout: {
        'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true
      }, paint: { 'text-color': '#eaf7ff' } });
      addLayerSafe({ id: g + '-glow', type: 'circle', source: 'src-' + g, filter: ['!', ['has', 'point_count']], paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 6, 4, 9, 8, 14, 12, 18],
        'circle-color': ['match', ['get', 'l'], 'ports', '#22d3ee', 'shipyards', '#a78bfa', 'icebreakers', '#60a5fa', 'tankers', '#f59e0b', 'airports', '#34d399', 'industry', '#f472b6', 'rail', '#fbbf24', 'rescue', '#f87171', 'cities', '#cbd5e1', 'programs', '#94a3b8', '#9fe8ff'],
        'circle-opacity': 0.14, 'circle-blur': 1
      } });
      addLayerSafe({ id: g + '-icons', type: 'symbol', source: 'src-' + g, filter: ['!', ['has', 'point_count']], layout: {
        'icon-image': iconExpr(),
        'icon-size': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 3, 0.6, 6, 0.78, 9, 0.95, 12, 1.12],
        'icon-allow-overlap': false, 'icon-ignore-placement': false,
        'text-field': ['step', ['zoom'], '', 5, ['get', 'n']],
        'text-font': ['Noto Sans Regular'], 'text-size': 10.5,
        'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-max-width': 8,
        'text-optional': true, 'symbol-sort-key': ['match', ['get', 'l'], 'cities', 9, 'programs', 8, 1]
      }, paint: { 'text-color': '#dbe9f2', 'text-halo-color': '#04121c', 'text-halo-width': 1.4 } });

      map.on('click', g + '-clusters', function(e){
        var f = e.features && e.features[0]; if (!f) return;
        var src = map.getSource('src-' + g);
        if (!src || !src.getClusterExpansionZoom) return;
        src.getClusterExpansionZoom(f.properties.cluster_id, function(err, z){
          if (err) return;
          go([f.geometry.coordinates[0], f.geometry.coordinates[1]], z || Math.min(map.getZoom() + 2, 8));
        });
      });
      map.on('click', g + '-icons', function(e){
        var f = e.features && e.features[0]; if (!f) return;
        var a = byId[f.properties.i]; if (!a) return;
        select(a);
      });
      bindPeek(g + '-icons');
    });

    map.on('click', 'atl-lanes-line', function(e){
      var f = e.features && e.features[0]; if (!f) return;
      var ln = LINES[f.properties.idx]; if (!ln) return;
      showLine(ln);
    });
    ['atl-lanes-line'].forEach(function(id){
      map.on('mouseenter', id, function(){ map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function(){ map.getCanvas().style.cursor = ''; });
    });

    var selSrc = { type: 'FeatureCollection', features: [] };
    addSourceSafe('atl-sel', { type: 'geojson', data: selSrc });
    addLayerSafe({ id: 'atl-sel-ring', type: 'circle', source: 'atl-sel', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 14, 6, 20, 12, 28],
      'circle-color': 'rgba(255,255,255,0.01)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.6, 'circle-stroke-opacity': 0.85
    } });

    updateMeta(); syncURL();
    if (selected) select(selected, true);
  }

  function bindPeek(id){
    /* Coarse pointers (phones, tablets) emulate hover on tap and never fire
       mouseleave, so the peek tooltip stuck over the map. A tap already opens
       the full record panel -- no hover layer on touch. */
    if(matchMedia('(pointer:coarse)').matches) return;
    map.on('mouseenter', id, function(e){
      var f = e.features && e.features[0]; if (!f) return;
      var a = byId[f.properties.i]; if (!a) return;
      peek.innerHTML = '<b>' + esc(a.n) + '</b><em>' + esc(CFG[a.l].label) + (a.c ? ' · ' + esc(a.c) : '') + '</em>';
      peek.classList.add('on');
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mousemove', id, function(e){
      var r = map.getContainer().getBoundingClientRect();
      var x = e.originalEvent ? e.originalEvent.clientX - r.left : e.point.x;
      var y = e.originalEvent ? e.originalEvent.clientY - r.top : e.point.y;
      peek.style.left = Math.min(r.width - 260, x + 14) + 'px';
      peek.style.top = Math.min(r.height - 70, y + 14) + 'px';
    });
    map.on('mouseleave', id, function(){ peek.classList.remove('on'); map.getCanvas().style.cursor = ''; });
  }

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function panelPad(){
    if (panel.classList.contains('on') && !COARSE) return { right: 360 };
    if (panel.classList.contains('on') && COARSE) return { bottom: Math.round(window.innerHeight * 0.4) };
    return {};
  }
  function go(center, zoom){
    var opts = { center: center, zoom: zoom, padding: panelPad(), duration: 600 };
    if (RM) map.jumpTo({ center: opts.center, zoom: opts.zoom, padding: opts.padding });
    else map.easeTo(opts);
  }
  function flyTo(center, zoom){ go(center, Math.max(zoom || map.getZoom(), 4)); }

  function humanize(k){
    return String(k).replace(/_/g, ' ').replace(/\b\w/g, function(c){ return c.toUpperCase(); });
  }
  function rowsHTML(p){
    return Object.keys(p || {}).map(function(k){
      var v = p[k];
      if (v == null || v === '') return '';
      return '<div class="kv"><span>' + esc(humanize(k)) + '</span><b>' + esc(v) + '</b></div>';
    }).join('');
  }  function provHTML(a){
    var rows = [];
    if (a.v) rows.push(['Verified', a.v]);
    if (a.cf) rows.push(['Confidence', a.cf]);
    if (a.pr) rows.push(['Coordinate basis', a.pr]);
    var src = a.s || [];
    var head = rows.length ? '<div class="prov-h">Provenance</div>' + rows.map(function(r){ return '<div class="kv"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') : '';
    var list = src.length ? '<div class="prov-h">Sources (' + src.length + ')</div><ul class="prov-s">' + src.map(function(x){
      return x.u ? '<li><a href="' + esc(x.u) + '" rel="noopener noreferrer nofollow" target="_blank">' + esc(x.t || x.u) + '</a></li>' : '<li>' + esc(x.t) + '</li>';
    }).join('') + '</ul>' : '';
    return (head || list) ? '<div class="prov">' + head + list + '</div>' : '';
  }
  function select(a, silent){
    selected = a;
    peek.classList.remove('on');
    if (document.body) document.body.classList.add('panel-open');
    panel.innerHTML = '<div class="panel-head"><div><h2>' + esc(a.n) + '</h2><div class="sub">' + esc(CFG[a.l].label) + (a.c ? ' · ' + esc(a.c) : '') + '</div></div><button type="button" class="close" aria-label="Close">×</button></div>'
      + rowsHTML(a.p)
      + provHTML(a)
      + '<div class="act"><a class="act" href="' + esc(a.h) + '">Open fact page →</a><a class="act" href="' + esc(location.origin) + '/atlas/atlas.geojson" download>Download GeoJSON</a></div>'
      + '<div class="src">Source: Arctic Trade Lanes atlas · atlas.4326.geojson · coordinates WGS84. Public-record placement, not a live position.<br>Basemap © OpenStreetMap contributors · OpenFreeMap.</div>';
    panel.classList.add('on');
    panel.querySelector('.close').addEventListener('click', closePanel);
    var src = map.getSource('atl-sel');
    if (src) src.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lo, a.la] }, properties: {} }] });
    if (!silent) go([a.lo, a.la], Math.max(map.getZoom(), 4.5));
    syncURL();
  }
  function showLine(ln){
    selected = null;
    peek.classList.remove('on');
    if (document.body) document.body.classList.add('panel-open');
    panel.innerHTML = '<div class="panel-head"><div><h2>' + esc(ln.n) + '</h2><div class="sub">Trade lane · ' + esc(ln.p && ln.p.difficulty || 'mapped') + '</div></div><button type="button" class="close" aria-label="Close">×</button></div>'
      + rowsHTML(ln.p)
      + '<div class="act"><a class="act" href="/lanes">Open lane index →</a><a class="act" href="/atlas/atlas.geojson" download>Download GeoJSON</a></div>'
      + '<div class="src">Source: Arctic Trade Lanes atlas · lane geometry is a published corridor, not a vessel track.<br>Basemap © OpenStreetMap contributors · OpenFreeMap.</div>';
    panel.classList.add('on');
    panel.querySelector('.close').addEventListener('click', closePanel);
    var mid = ln.co[Math.floor(ln.co.length / 2)] || ln.co[0];
    go(mid, Math.max(map.getZoom(), 3));
  }
  function closePanel(){
    panel.classList.remove('on');
    if (document.body) document.body.classList.remove('panel-open');
    var src = map.getSource('atl-sel');
    if (src) src.setData({ type: 'FeatureCollection', features: [] });
    selected = null; syncURL();
  }

  function refresh(){
    GROUPS.forEach(function(g){
      var src = map.getSource('src-' + g);
      if (src) src.setData(fc(rowsFor(g)));
    });
    var s3 = map.getSource('atl-3d');
    if (s3) s3.setData(extrudeFC());
    try { map.setLayoutProperty('atl-lanes-line', 'visibility', active.lanes ? 'visible' : 'none'); } catch(_) {}
    try { map.setLayoutProperty('atl-lanes-glow', 'visibility', active.lanes ? 'visible' : 'none'); } catch(_) {}
    updateMeta();
  }

  function bindUI(){
    document.querySelectorAll('.chip[data-layer]').forEach(function(b){
      b.addEventListener('click', function(){
        active[b.dataset.layer] = !active[b.dataset.layer];
        refresh(); syncURL();
      });
    });
    document.getElementById('allBtn').addEventListener('click', function(){
      Object.keys(active).forEach(function(k){ active[k] = true; });
      refresh(); syncURL();
    });
    document.getElementById('noneBtn').addEventListener('click', function(){
      Object.keys(active).forEach(function(k){ active[k] = false; });
      refresh(); syncURL();
    });
    var qi = document.getElementById('q');
    qi.value = q;
    var t = null;
    qi.addEventListener('input', function(){
      clearTimeout(t);
      t = setTimeout(function(){ q = qi.value.trim().toLowerCase(); refresh(); syncURL(); }, 120);
    });
    var t3 = document.getElementById('t3d');
    if (t3) t3.addEventListener('click', function(){
      T3D = !T3D;
      t3.setAttribute('aria-pressed', String(T3D));
      try { map.setLayoutProperty('atl-3d', 'visibility', T3D ? 'visible' : 'none'); } catch(_) {}
      var opts = { pitch: T3D ? 50 : 0, duration: RM ? 0 : 600 };
      if (T3D && map.getZoom() < 2.4) { opts.zoom = 2.4; opts.center = [20, 66]; }
      if (RM) map.jumpTo(opts); else map.easeTo(opts);
    });
    document.getElementById('emptyReset').addEventListener('click', function(){
      Object.keys(active).forEach(function(k){ active[k] = CFG[k].on; });
      q = ''; qi.value = ''; closePanel(); refresh(); syncURL();
    });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closePanel(); });
  }

  map.on('load', function(){
    loadIcons().then(function(){ addLayers(); bindUI(); refresh(); if (selected) { select(selected, true); go([selected.lo, selected.la], 6); } });
  });

  urlState();
})();
`;

