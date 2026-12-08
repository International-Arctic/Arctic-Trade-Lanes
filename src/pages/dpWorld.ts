/**
 * /dp-world (2026-12-07) — DP World global port network layer for ArcticTradeLanes.com.
 *
 * One page over the DP World GIS OSINT bundle in public/dpworld/:
 *  - dpworld.geojson          76 terminals + logistics parks (geocoded via OSM Nominatim)
 *  - dpworld-rail.geojson     14 rail intermodal terminals (map.dpworld.com rail data)
 *  - dpworld-coverage.geojson 48 countries from the official dpworld.com ports list
 *  - dpworld-routes.json      1,595 shipping-line services + 148 Unifeeder services
 *  - dpworld-manifest.json    counts and sources
 *
 * Basemap: OpenFreeMap (dark) through MapLibre GL JS, per the GIS mandate.
 * No coordinate is invented: terminals come from OSM geocoding, rail from DP World's
 * own map data, and route geometry is deliberately omitted (locode topology only).
 */
import { readFileSync } from "node:fs";import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";

const ORIGIN = "https://www.arctictradelanes.com";

type Pt = {
  n: string; c: string; cc: string; t: string; g: number; a: number;
  p?: string; m?: string; s?: string; sl: string;
};
type Manifest = {
  generated: string;
  counts: Record<string, number>;
  terminal_types: Record<string, number>;
  regions: Record<string, number>;
  sources: string[];
};
type Routes = {
  stats: { services: number; unifeeder_services: number; unique_ports_called: number };
  top_called_ports: [string, number][];
  top_dpworld_ports: [string, number][];
};

let memo: { at: number; data: { pts: Pt[]; manifest: Manifest; routes: Routes } } | null = null;

function load() {
  if (memo && Date.now() - memo.at < 300_000) return memo.data;
  const dir = new URL("../../public/dpworld/", import.meta.url);
  const read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
  const terminal = read("dpworld.geojson");
  const rail = read("dpworld-rail.geojson");
  const coverage = read("dpworld-coverage.geojson");
  const manifest = read("dpworld-manifest.json") as Manifest;
  const routes = read("dpworld-routes.json") as Routes;
  const pts: Pt[] = [];
  for (const f of terminal.features) {
    const p = f.properties;
    pts.push({
      n: p.name, c: p.country || "", cc: p.iso2 || "", t: p.terminal_type || "marine",
      g: f.geometry.coordinates[0], a: f.geometry.coordinates[1],
      p: p.geocode_precision || "", m: p.geocode_match || "", s: p.status || "",
    });
  }
  for (const f of rail.features) {
    const p = f.properties;
    pts.push({
      n: p.name, c: p.country || "", cc: p.country === "GBR" ? "GB" : (p.country || ""), t: "rail",
      g: f.geometry.coordinates[0], a: f.geometry.coordinates[1],
      p: "terminal", m: "map.dpworld.com rail-data", s: p.city || "",
    });
  }
  for (const f of coverage.features) {
    if (!f.geometry) continue;
    const p = f.properties;
    pts.push({
      n: p.name, c: p.name, cc: p.iso2 || "", t: "country",
      g: f.geometry.coordinates[0], a: f.geometry.coordinates[1],
      p: "country-anchor", m: "dpworld.com/en/ports-terminals country list",
      s: p.terminal_count ? String(p.terminal_count) + " mapped terminal(s)" : "",
    });
  }
  const seen: Record<string, number> = {};
  for (const p of pts) {
    const base = slugify(p.n) + "-" + (p.cc || "xx").toLowerCase();
    const n = (seen[base] = (seen[base] || 0) + 1);
    p.sl = n === 1 ? base : base + "-" + n;
  }
  memo = { at: Date.now(), data: { pts, manifest, routes } };
  return memo.data;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "port";

const TYPES: Record<string, string> = {
  marine: "Marine terminal",
  inland: "Inland terminal",
  "logistics-park": "Logistics park",
  rail: "Rail intermodal",
  country: "Country (official list)",
};

export function dpWorldPage(): string {
  const { pts, manifest, routes } = load();
  const terminals = pts
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.t === "marine" || p.t === "inland" || p.t === "logistics-park");
  const counts = manifest.counts;
  const rows = terminals
    .slice()
    .sort((x, y) => x.p.c.localeCompare(y.p.c) || x.p.n.localeCompare(y.p.n))
    .map(
      ({ p, i }) =>
        `<tr data-i="${i}" data-slug="${esc(p.sl)}" id="t-${esc(p.sl)}" tabindex="0"><td>${esc(p.n)}</td><td>${esc(p.c)}</td><td><span class="ty t-${esc(p.t)}">${esc(TYPES[p.t] || p.t)}</span></td><td class="num">${p.a.toFixed(4)}</td><td class="num">${p.g.toFixed(4)}</td><td>${esc(p.p || "n/a")}</td></tr>`,
    )
    .join("\n");
  const topPorts = routes.top_called_ports
    .slice(0, 12)
    .map(([lc, n]) => `<span class="lc"><b>${esc(lc)}</b> ${n}</span>`)
    .join(" ");
  const topDpw = routes.top_dpworld_ports
    .slice(0, 10)
    .map(([lc, n]) => `<span class="lc"><b>${esc(lc)}</b> ${n}</span>`)
    .join(" ");
  const regions = Object.entries(manifest.regions)
    .filter(([k]) => k)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<li><span>${esc(k)}</span><b>${v}</b></li>`)
    .join("");

  const jsonld = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "DP World global port network GIS OSINT layer",
    description: `${counts.terminals_and_parks} geocoded DP World terminals and logistics parks, ${counts.countries_official_list} countries on the official port list, ${counts.rail_terminals} rail intermodal nodes and ${counts.shipping_services} shipping-line services across ${counts.unique_ports_called} ports.`,
    url: `${ORIGIN}/dp-world`,
    creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "Global" },
    creditText: "Terminal data from DP World public sources; coordinates (c) OpenStreetMap contributors (ODbL)",
    distribution: [
      { "@type": "DataDownload", name: "Terminals and logistics parks (GeoJSON)", encodingFormat: "application/geo+json", contentUrl: `${ORIGIN}/dpworld/dpworld.geojson` },
      { "@type": "DataDownload", name: "Rail intermodal nodes (GeoJSON)", encodingFormat: "application/geo+json", contentUrl: `${ORIGIN}/dpworld/dpworld-rail.geojson` },
      { "@type": "DataDownload", name: "Country coverage anchors (GeoJSON)", encodingFormat: "application/geo+json", contentUrl: `${ORIGIN}/dpworld/dpworld-coverage.geojson` },
      { "@type": "DataDownload", name: "Shipping-line topology (JSON, locodes only)", encodingFormat: "application/json", contentUrl: `${ORIGIN}/dpworld/dpworld-routes.json` },
      { "@type": "DataDownload", name: "Terminal table (CSV)", encodingFormat: "text/csv", contentUrl: `${ORIGIN}/dpworld/dpworld-terminals.csv` },
    ],
  }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>DP World global port network: terminals, parks, rail and shipping lines on one map | Arctic Trade Lanes</title>
<meta name="description" content="DP World GIS OSINT layer: ${counts.terminals_and_parks} geocoded terminals and logistics parks, ${counts.countries_official_list} countries from the official port list, ${counts.rail_terminals} rail intermodal nodes, ${counts.shipping_services} shipping-line services across ${counts.unique_ports_called} ports, ${counts.unifeeder_services} Unifeeder services. Open data, machine-readable GeoJSON, no invented coordinates.">
<link rel="canonical" href="${ORIGIN}/dp-world">
<meta property="og:title" content="DP World global port network on one map">
<meta property="og:description" content="${counts.terminals_and_parks} terminals and parks, ${counts.shipping_services} shipping services, ${counts.unique_ports_called} ports called - a GIS OSINT layer by Arctic Trade Lanes.">
<meta property="og:type" content="website">
<meta property="og:url" content="${ORIGIN}/dp-world">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:image" content="${ORIGIN}/og/atl-dpworld-network.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DP World terminal constellation on a dark world map">
<meta name="twitter:image" content="${ORIGIN}/og/atl-dpworld-network.jpg">
<link rel="alternate" type="application/geo+json" href="/dpworld/dpworld.geojson" title="DP World terminals and parks GeoJSON">
<link rel="alternate" type="text/csv" href="/dpworld/dpworld-terminals.csv" title="DP World terminal table CSV">
<script type="application/ld+json">${jsonld}</script>
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<style>
:root{--bg:#070d18;--card:#0d1728;--line:#1d2c44;--ink:#e6eefc;--mute:#8ea2c0;--acc:#f0a24a;--acc2:#7dd3fc}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--acc2);text-decoration:none}a:hover{text-decoration:underline}
header{border-bottom:1px solid var(--line);padding:10px 18px;display:flex;gap:18px;align-items:center;flex-wrap:wrap}
header .brand{font-weight:800;letter-spacing:.06em;color:var(--ink)}
header nav{display:flex;gap:14px;flex-wrap:wrap}
header nav a{color:var(--mute);font-size:14px}
header nav a.on{color:var(--acc)}
main{max-width:1180px;margin:0 auto;padding:22px 18px 60px}
.kick{color:var(--acc);font-size:12px;letter-spacing:.14em;font-weight:700;margin:18px 0 4px}
h1{font-size:clamp(24px,4vw,38px);line-height:1.12;margin:0 0 10px}
.lede{color:var(--mute);max-width:78ch;margin:0 0 16px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 20px}
.chip{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:5px 12px;font-size:13px}
.chip b{color:var(--acc)}
#map{height:min(62vh,560px);min-height:340px;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.filters button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;cursor:pointer;min-height:36px}
.filters button.on{border-color:var(--acc);color:var(--acc)}
.filters button:focus-visible,a:focus-visible,tr:focus-visible{outline:2px solid var(--acc2);outline-offset:2px}.tbltools{display:flex;gap:10px;align-items:center;margin:0 0 10px;flex-wrap:wrap}
.tbltools input{flex:1 1 260px;min-width:0;background:var(--card);border:1px solid var(--line);color:var(--ink);border-radius:8px;padding:9px 12px;font:inherit;font-size:14px;min-height:40px}
.tbltools input:focus-visible{outline:2px solid var(--acc2);outline-offset:2px}
@media (pointer:coarse),(max-width:640px){.filters button{min-height:44px;padding:9px 14px}}
.tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px}
.tools input{flex:1 1 260px;min-width:0;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:9px 12px;font:inherit;font-size:14px;min-height:40px}
.tools input:focus-visible{outline:2px solid var(--acc2);outline-offset:2px}
h2{font-size:20px;margin:34px 0 10px}
.tblwrap{overflow:auto;border:1px solid var(--line);border-radius:12px;max-height:460px}
table{border-collapse:collapse;width:100%;font-size:13.5px;min-width:640px}
th,td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
th{position:sticky;top:0;background:var(--card);z-index:2;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
td.num{text-align:right;font-variant-numeric:tabular-nums}
tbody tr{cursor:pointer}tbody tr:hover{background:#12203a}
.ty{border-radius:6px;padding:1px 7px;font-size:12px;border:1px solid var(--line)}
.t-marine{color:#f5b971;border-color:#63451d}.t-inland{color:#93c5fd;border-color:#1e3a5f}.t-logistics-park{color:#6ee7b7;border-color:#14532d}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:14px 0}
@media(max-width:900px){.grid2{grid-template-columns:1fr}.grid2>*{min-width:0}}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.card h3{margin:0 0 8px;font-size:15px}
.card ul{list-style:none;padding:0;margin:0}
.card li{display:flex;justify-content:space-between;border-bottom:1px dashed var(--line);padding:4px 0;font-size:14px}
.card li:last-child{border-bottom:0}
.lc{display:inline-block;border:1px solid var(--line);border-radius:8px;padding:2px 8px;margin:2px 4px 2px 0;font-size:13px}
.lc b{color:var(--acc2)}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.note{color:var(--mute);font-size:13px}
.cta{margin:26px 0 8px;border:1px solid var(--acc);background:linear-gradient(135deg,#1a2338,#0d1728);border-radius:12px;padding:16px 18px;display:flex;gap:14px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.cta a.btn{background:var(--acc);color:#101522;font-weight:700;border-radius:8px;padding:9px 16px;min-height:40px;display:inline-flex;align-items:center}
footer{border-top:1px solid var(--line);padding:16px 18px;color:var(--mute);font-size:12.5px;display:flex;gap:14px;flex-wrap:wrap}
.maplibregl-popup-content{background:#0d1728;color:#e6eefc;border:1px solid #1d2c44;font-size:13px}
.maplibregl-popup-content b{color:#f0a24a}
.maplibregl-popup-tip{border-top-color:#0d1728!important;border-bottom-color:#0d1728!important}
</style>
${EDGE_HEAD}</head>
<body>
<header>
  <a class="brand" href="/">ARCTIC TRADE LANES</a>
  <nav>
    <a href="/arctic-economic-atlas">Arctic atlas</a>
    <a href="/people-map">People map</a>
    <a class="on" href="/dp-world" aria-current="page">DP World network</a>
    <a href="/pricing">Pricing</a>
    <a href="/join">Join</a>
  </nav>
</header>
<main>
  <p class="kick">GIS OSINT &middot; GLOBAL PORTS LAYER &middot; ${esc(manifest.generated.slice(0, 10))}</p>
  <h1>DP World global port network, on one map</h1>
  <p class="lede">DP World operates ports, terminals, logistics parks and rail hubs on six continents. This layer collects what is officially published &mdash; terminal names and country coverage from dpworld.com, rail and shipping data from map.dpworld.com &mdash; and geocodes each terminal against OpenStreetMap. Coordinates are sourced, never invented; where only a city centre is known, the row says so.</p>
  <div class="chips">
    <span class="chip"><b>${counts.terminals_and_parks}</b> terminals &amp; parks</span>
    <span class="chip"><b>${counts.countries_official_list}</b> countries on the official port list</span>
    <span class="chip"><b>${counts.rail_terminals}</b> rail intermodal nodes</span>
    <span class="chip"><b>${counts.shipping_services.toLocaleString("en-US")}</b> shipping-line services</span>
    <span class="chip"><b>${counts.unique_ports_called}</b> ports called</span>
    <span class="chip"><b>${counts.unifeeder_services}</b> Unifeeder services</span>
  </div>

  <div class="filters" role="group" aria-label="Filter map layers">
    <button data-f="all" class="on" aria-pressed="true">All</button>
    <button data-f="marine" aria-pressed="false">Marine terminals</button>
    <button data-f="inland" aria-pressed="false">Inland terminals</button>
    <button data-f="logistics-park" aria-pressed="false">Logistics parks</button>
    <button data-f="rail" aria-pressed="false">Rail intermodal</button>
    <button data-f="country" aria-pressed="false">Country anchors</button>
  </div>
  <div id="map" role="application" aria-label="DP World terminals world map" tabindex="0"></div>
  <p class="note">Click a point for its name, country, type and coordinate provenance. Country anchors are the centroid of mapped terminals in that country, not a border geometry.</p>

  <h2>Terminals and logistics parks</h2>
  <p class="note">${terminals.length} rows &middot; geocoded from OpenStreetMap Nominatim &middot; click a row to locate it on the map. Capacity figures are shown only when an official source publishes them.</p>
  <div class="tools">
    <input id="q" type="search" placeholder="Filter by terminal, country or type" aria-label="Filter terminals" autocomplete="off">
    <span class="note" id="qn">${terminals.length} / ${terminals.length}</span>
  </div>
  <div class="tbltools"><input id="q" type="search" placeholder="Filter terminals by name, country or type" aria-label="Filter terminals" autocomplete="off"><span class="note" id="qn"></span></div>
  <div class="tblwrap">
    <table id="tbl">
      <thead><tr><th>Terminal</th><th>Country</th><th>Type</th><th>Lat</th><th>Lon</th><th>Coord. precision</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>

  <div class="grid2">
    <div class="card">
      <h3>Most-called ports in DP World shipping lines</h3>
      <p class="note">UN/LOCODE call counts across ${routes.stats.services.toLocaleString("en-US")} published services.</p>
      <p>${topPorts}</p>
    </div>
    <div class="card">
      <h3>Most-called DP World ports</h3>
      <p class="note">Calls flagged as DP World terminals by the operator's own data.</p>
      <p>${topDpw}</p>
    </div>
    <div class="card">
      <h3>Terminal mix</h3>
      <ul>
        <li><span>Marine terminals</span><b>${manifest.terminal_types.marine ?? 0}</b></li>
        <li><span>Inland terminals</span><b>${manifest.terminal_types.inland ?? 0}</b></li>
        <li><span>Logistics parks</span><b>${manifest.terminal_types["logistics-park"] ?? 0}</b></li>
        <li><span>Rail intermodal</span><b>${counts.rail_terminals}</b></li>
      </ul>
    </div>
    <div class="card">
      <h3>Regional spread (mapped terminals)</h3>
      <ul>${regions}</ul>
    </div>
  </div>

  <h2>Machine-readable data</h2>
  <p>Every layer is a plain file you can pull into a GIS client (QGIS, MapLibre, DuckDB):</p>
  <ul class="mono">
    <li><a href="/dpworld/dpworld.geojson">/dpworld/dpworld.geojson</a> &mdash; terminals + parks (EPSG:4326)</li>
    <li><a href="/dpworld/dpworld-terminals.csv">/dpworld/dpworld-terminals.csv</a> &mdash; the terminal table as CSV for spreadsheets</li>
    <li><a href="/dpworld/dpworld-rail.geojson">/dpworld/dpworld-rail.geojson</a> &mdash; rail intermodal nodes</li>
    <li><a href="/dpworld/dpworld-coverage.geojson">/dpworld/dpworld-coverage.geojson</a> &mdash; country coverage anchors</li>
    <li><a href="/dpworld/dpworld-routes.json">/dpworld/dpworld-routes.json</a> &mdash; shipping-line topology (locodes, no invented geometry)</li>
    <li><a href="/dpworld/dpworld-manifest.json">/dpworld/dpworld-manifest.json</a> &mdash; counts, sources, generation date</li>
  </ul>

  <div class="cta">
    <div><b>Need this cross-referenced with Arctic exposure?</b><br><span class="note">Route intel and corridor sponsorship run on x402 in USDC.</span></div>
    <a class="btn" href="/pricing">See pricing</a>
  </div>

  <h2>Sources &amp; confidence</h2>
  <p class="note">Country list: dpworld.com/en/ports-terminals. Logistics parks, rail corridors, rail hubs, shipping-line and Unifeeder services: map.dpworld.com published map data. Terminal enumeration cross-checked against SeaRates. Coordinates: OpenStreetMap Nominatim (1 req/s, attribution ODbL). Capacity and depth figures are omitted rather than guessed &mdash; this layer prefers empty fields over wrong numbers. Corrections are welcome through the ATL GitHub issue forms.</p>
</main>
<footer>
  <span>&copy; Arctic Trade Lanes 2026&ndash;2036</span>
  <span>basemap OpenFreeMap / OpenStreetMap &middot; geocoding OSM Nominatim</span>
  <span><a href="/join">List your port or corridor</a></span>
</footer>
<script>window.__DPW__=${JSON.stringify(pts)};</script>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var PT = window.__DPW__ || [];
  var COL = {marine:'#f0a24a', inland:'#93c5fd', 'logistics-park':'#6ee7b7', rail:'#c4b5fd', country:'#94a3b8'};
  var MQ = window.matchMedia ? window.matchMedia.bind(window) : null;
  var COARSE = !!(MQ && MQ('(pointer:coarse)').matches);
  var RM = !!(MQ && MQ('(prefers-reduced-motion: reduce)').matches);
  var map = new maplibregl.Map({container:'map', style:'https://tiles.openfreemap.org/styles/dark', center:[15,18], zoom:1.45,
    antialias:false, fadeDuration:120, attributionControl:{compact:false},
    maxTileCacheSize: COARSE ? 50 : 120});
  // GIS mandate: zoom/compass controls are desktop-only; pinch and keyboard stay everywhere.
  if(!COARSE && window.innerWidth > 1024) map.addControl(new maplibregl.NavigationControl({showCompass:true}), 'top-right');
  map.addControl(new maplibregl.ScaleControl({maxWidth:100}), 'bottom-left');

  function intlCountry(cc){
    try{
      if(cc && /^[A-Za-z]{2}$/.test(cc) && window.Intl && Intl.DisplayNames)
        return new Intl.DisplayNames(navigator.languages || ['en'], {type:'region'}).of(cc.toUpperCase()) || '';
    }catch(e){}
    return '';
  }
  function dms(v, lat){
    var h = v < 0 ? (lat ? 'S' : 'W') : (lat ? 'N' : 'E');
    v = Math.abs(v);
    var d = Math.floor(v), m = Math.floor((v - d) * 60), s = Math.round(((v - d) * 60 - m) * 60);
    if(s === 60){ s = 0; m += 1; }
    if(m === 60){ m = 0; d += 1; }
    return d + '\u00b0' + m + '\u2032' + s + '\u2033' + h;
  }
  function popupHtml(p){
    var cn = intlCountry(p.cc);
    return '<b>'+esc(p.n)+'</b><br>'+((p.c || cn) ? '<span>'+esc(cn || p.c)+(cn && p.c && cn !== p.c ? ' &middot; ' + esc(p.c) : '')+'</span><br>' : '')+
      '<em>'+esc(p.t)+'</em>'+(p.s?' &middot; '+esc(p.s):'')+'<br>'+
      '<span style="color:#8ea2c0">'+p.a.toFixed(4)+', '+p.g.toFixed(4)+' &middot; '+dms(p.a,true)+' '+dms(p.g,false)+'</span>'+
      (p.p?'<br><span style="color:#8ea2c0">precision: '+esc(p.p)+'</span>':'')+
      (p.m?'<br><span style="color:#8ea2c0">match: '+esc(p.m).slice(0,90)+'</span>':'');
  }
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

  map.on('load', function(){
    var feats = PT.map(function(p,i){return {type:'Feature', id:i, geometry:{type:'Point',coordinates:[p.g,p.a]},
      properties:{i:i, n:p.n, c:p.c, t:p.t, cc:p.cc, sl:p.sl}};});
    map.addSource('dpw', {type:'geojson', data:{type:'FeatureCollection',features:feats}, cluster:true, clusterRadius:42, clusterMaxZoom:7});
    map.addLayer({id:'clusters', type:'circle', source:'dpw', filter:['has','point_count'],
      paint:{'circle-color':'#f0a24a','circle-opacity':0.82,'circle-radius':['step',['get','point_count'],14,10,18,40,24],'circle-stroke-width':1,'circle-stroke-color':'#0d1728'}});
    map.addLayer({id:'cluster-count', type:'symbol', source:'dpw', filter:['has','point_count'],
      layout:{'text-field':['get','point_count_abbreviated'],'text-size':12,'text-font':['Noto Sans Regular']}, paint:{'text-color':'#101522'}});
    map.addLayer({id:'pts', type:'circle', source:'dpw', filter:['!',['has','point_count']],
      paint:{'circle-color':['match',['get','t'],'marine',COL.marine,'inland',COL.inland,'logistics-park',COL['logistics-park'],'rail',COL.rail,'country',COL.country,'#fff'],
        'circle-radius':['case',['==',['get','t'],'country'],3.4,5.2], 'circle-opacity':0.92,
        'circle-stroke-width':['case',['boolean',['feature-state','hover'],false],2.6,1],
        'circle-stroke-color':['case',['boolean',['feature-state','hover'],false],'#ffffff','#0d1728']}});
    map.on('click','clusters', function(e){
      var f = map.queryRenderedFeatures(e.point,{layers:['clusters']})[0];
      if(!f) return;
      map.getSource('dpw').getClusterExpansionZoom(f.properties.cluster_id).then(function(z){
        if(RM) map.jumpTo({center:f.geometry.coordinates, zoom:z});
        else map.easeTo({center:f.geometry.coordinates, zoom:z});
      });
    });
    map.on('click','pts', function(e){
      var f = e.features[0];
      openPoint(PT[f.properties.i]);
    });
    map.on('mouseenter','clusters', function(){ map.getCanvas().style.cursor='pointer'; });
    map.on('mouseleave','clusters', function(){ map.getCanvas().style.cursor=''; });
    var hoverId = null;
    map.on('mousemove','pts', function(e){
      var f = e.features && e.features[0];
      if(!f) return;
      map.getCanvas().style.cursor='pointer';
      if(hoverId === f.id) return;
      if(hoverId !== null) map.setFeatureState({source:'dpw', id:hoverId}, {hover:false});
      hoverId = f.id;
      map.setFeatureState({source:'dpw', id:hoverId}, {hover:true});
    });
    map.on('mouseleave','pts', function(){
      if(hoverId !== null) map.setFeatureState({source:'dpw', id:hoverId}, {hover:false});
      hoverId = null;
      map.getCanvas().style.cursor='';
    });
    var pop = null;
    function openPoint(p){
      if(RM) map.jumpTo({center:[p.g,p.a], zoom:9});
      else map.flyTo({center:[p.g,p.a], zoom:9, speed:1.4});
      if(pop) pop.remove();
      pop = new maplibregl.Popup({closeButton:true, maxWidth:'320px'}).setLngLat([p.g,p.a]).setHTML(popupHtml(p)).addTo(map);
    }
    window.__fly = function(i, silent){
      var p = PT[i];
      if(!p) return;
      if(!silent && history.replaceState) history.replaceState(null, '', '#' + p.sl);
      openPoint(p);
    };
    if(location.hash.length > 1){
      var h = decodeURIComponent(location.hash.slice(1));
      for(var hi = 0; hi < PT.length; hi++){ if(PT[hi].sl === h){ window.__fly(hi, true); break; } }
    } else if(window.__pending != null){
      window.__fly(window.__pending);
      window.__pending = null;
    }
    window.addEventListener('hashchange', function(){
      var h = decodeURIComponent(location.hash.slice(1));
      for(var hi = 0; hi < PT.length; hi++){ if(PT[hi].sl === h){ window.__fly(hi, true); break; } }
    });
    filterButtons.forEach(function(b){
      b.addEventListener('click', function(){
        var f = b.dataset.f;
        filterButtons.forEach(function(x){ x.classList.toggle('on', x===b); x.setAttribute('aria-pressed', String(x===b)); });
        var subset = f==='all' ? feats : feats.filter(function(ft){ return ft.properties.t===f; });
        map.getSource('dpw').setData({type:'FeatureCollection', features:subset});
      });
    });
  });
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll('.filters button'));
  var rows = Array.prototype.slice.call(document.querySelectorAll('#tbl tbody tr'));
  rows.forEach(function(tr){
    function go(){ if(window.__fly) window.__fly(parseInt(tr.dataset.i,10)); else window.__pending = parseInt(tr.dataset.i,10); }
    tr.addEventListener('click', go);
    tr.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } });
  });
  var q = document.getElementById('q');
  var qn = document.getElementById('qn');
  function applyQ(){
    var v = (q.value || '').trim().toLowerCase();
    var shown = 0;
    rows.forEach(function(tr){
      var ok = !v || (tr.textContent + ' ' + (tr.dataset.slug || '')).toLowerCase().indexOf(v) !== -1;
      tr.style.display = ok ? '' : 'none';
      if(ok) shown++;
    });
    if(qn) qn.textContent = shown + ' / ' + rows.length;
  }
  if(q){
    q.addEventListener('input', applyQ);
    if(qn) qn.textContent = rows.length + ' / ' + rows.length;
  }
  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('/dpworld-sw.js', {scope: '/dp-world'}).catch(function(){});
    });
  }
})();
</script>
${EDGE_BOOT}</body>
</html>`;
}
