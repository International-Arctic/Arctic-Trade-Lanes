/**
 * PUBLIC-ASSETS-20261219 -- the /public-assets page.
 *
 * Server-rendered register of publicly owned or publicly funded Arctic assets
 * (data/arctic-public-assets.json) with the live OpenFreeMap/MapLibre map as an
 * enhancement. Every record is also plain text below the map, so crawlers and
 * no-JS readers get the whole register. No private data, no invented figures.
 */
import { arcticCircleGeoJSON, arcticPublicAssets, assetsByKind, bandLabel, kindMeta, mapPins, statusLabel } from "./register";
import { publicAssetsMapScript } from "./publicAssetsMap";

const ORIGIN = "https://arctictradelanes.com";
const PATH = "/public-assets";

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const CSS = `
:root{--bg:#07121f;--card:#0c1c2e;--line:#1d3a52;--ink:#e8f1f8;--mute:#9db4c6;--gold:#fde047;--cyan:#7cc8ff}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--cyan)}a:hover{color:var(--gold)}
.atl-wrap{max-width:1180px;margin:0 auto;padding:0 18px}
.atl-bar{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--line)}
.atl-bar b{font-size:17px;letter-spacing:.02em}.atl-bar b span{color:var(--gold)}
.atl-bar nav{display:flex;flex-wrap:wrap;gap:14px;font-size:14px}
.hero{padding:34px 0 10px}.eyebrow{color:var(--gold);font-size:12px;letter-spacing:.16em;text-transform:uppercase;margin:0 0 8px}
h1{font-size:clamp(30px,5vw,52px);line-height:1.05;margin:0 0 12px;letter-spacing:-.02em}
.lede{color:var(--mute);max-width:78ch;margin:0 0 16px}
.facts{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 8px}
.facts li{border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px;color:var(--mute)}
.facts b{color:var(--ink)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:18px 0}
#pa-map{height:min(66vh,560px);border-radius:10px;background:#0a1622}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.chips button{border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer;min-height:34px}
.chips button.is-on{border-color:var(--gold);color:var(--gold)}
.chips .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:middle}
.cap{color:var(--mute);font-size:12.5px;margin:8px 0 0}
h2{font-size:24px;margin:40px 0 6px;letter-spacing:-.01em}
h2 .n{color:var(--gold);font-size:15px;font-weight:400;margin-left:8px}
h3{font-size:20px;margin:26px 0 8px;display:flex;align-items:center;gap:8px}
h3 .sw{width:12px;height:12px;border-radius:3px;display:inline-block}
.asset{border-top:1px solid var(--line);padding:16px 0;scroll-margin-top:16px}
.asset:first-of-type{border-top:0}
.asset .aid{font:12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mute)}
.asset h4{margin:4px 0 2px;font-size:18px}
.asset .sub{color:var(--mute);font-size:13.5px}
.meta{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.meta span{border:1px solid var(--line);border-radius:6px;padding:2px 8px;font-size:12px;color:var(--mute)}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:14px}
th,td{text-align:left;vertical-align:top;border-bottom:1px solid var(--line);padding:6px 8px;overflow-wrap:anywhere}
.asset table{display:block;overflow-x:auto;max-width:100%}
th{color:var(--mute);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.08em}
.g{display:inline-block;min-width:18px;text-align:center;border-radius:4px;font-size:11px;padding:1px 4px;font-weight:700}
.gA{background:#14532d;color:#bbf7d0}.gB{background:#1e3a5f;color:#bfdbfe}.gC{background:#4a3a12;color:#fde68a}
.srcs{font-size:13px;color:var(--mute);margin:6px 0 0;padding-left:18px;overflow-wrap:anywhere}.srcs a,td a{overflow-wrap:anywhere}
.machine{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.machine a{border:1px solid var(--line);border-radius:8px;padding:7px 11px;text-decoration:none;font-size:13.5px}
.note{color:var(--mute);font-size:13.5px}
footer{border-top:1px solid var(--line);margin-top:44px;padding:22px 0 40px;color:var(--mute);font-size:13px}
@media (max-width:640px){#pa-map{height:58vh}.atl-bar nav{font-size:13px}table{display:block;overflow-x:auto;max-width:100%}td{overflow-wrap:anywhere}}
@media print{.atl-bar,#pa-map,.chips,.machine{display:none}.card{border:0}.asset{break-inside:avoid}a{color:inherit}}
`;

function jsonLd(reg: ReturnType<typeof arcticPublicAssets>) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: reg.title,
    description:
      "Curated OSINT register of publicly owned or publicly funded Arctic assets: nuclear icebreakers, scientific stations, satellite ground stations, spaceports, Norwegian public structures, icebreakers, coast guard and research vessels.",
    url: ORIGIN + PATH,
    license: reg.license.url,
    creator: { "@type": "Organization", name: "ArcticTradeLanes.com", url: ORIGIN },
    temporalCoverage: reg.as_of,
    spatialCoverage: { "@type": "Place", name: "Arctic and Subarctic" },
    variableMeasured: ["latitude", "longitude", "owner or operator", "status", "facts with source grade"],
  };
}

function head(reg: ReturnType<typeof arcticPublicAssets>): string {
  const title = "Arctic public assets: nuclear icebreakers, research stations and public structures | ArcticTradeLanes";
  const desc = `A sourced OSINT register of ${reg.counts.total} publicly owned Arctic assets across ${Object.keys(reg.counts.by_country).length} countries: nuclear icebreakers, scientific stations, satellite ground stations, spaceports, Norwegian public structures, icebreakers and research vessels. Every fact graded and linked.`;
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${ORIGIN}${PATH}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${PATH}"><link rel="alternate" hreflang="x-default" href="${ORIGIN}${PATH}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${ORIGIN}${PATH}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd(reg)).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css"><style>${CSS}</style></head>`;
}

export function publicAssetsPage(): Response {
  const reg = arcticPublicAssets();
  const groups = assetsByKind();
  const pins = mapPins();
  const countries = Object.keys(reg.counts.by_country).length;

  const chips = `<button type="button" data-k="all" class="is-on" aria-pressed="true">All · ${reg.counts.total}</button>` +
    groups.map((g) => `<button type="button" data-k="${esc(g.kind)}" aria-pressed="false"><span class="dot" style="background:${g.meta.color}"></span>${esc(g.meta.label)} · ${g.assets.length}</button>`).join("");

  const sections = groups.map((g) => `
<h3 id="kind-${esc(g.kind)}"><span class="sw" style="background:${g.meta.color}"></span>${esc(g.meta.label)} <span class="n" style="color:var(--mute);font-size:14px;font-weight:400">${g.assets.length}</span></h3>
${g.assets.map((a) => `
<article class="asset" id="${esc(a.id)}">
  <div class="aid">${esc(a.id)}</div>
  <h4>${esc(a.name)}${a.name_local ? ` <span class="sub">· ${esc(a.name_local)}</span>` : ""}</h4>
  <div class="sub">${esc(a.operator)} · ${esc(a.country)}${a.class ? ` · ${esc(a.class)}` : ""}${a.commissioned ? ` · commissioned ${a.commissioned}` : ""}</div>
  <div class="meta">
    <span>${esc(kindMeta(a.kind).short)}</span><span>${esc(statusLabel(a.status))}</span><span>${esc(a.ownership)}</span>
    <span>${esc(a.location.place)}</span><span>${esc(a.location.role)}${a.location.precision_m ? ` · ±${a.location.precision_m} m` : ""}</span><span>${esc(bandLabel(a.location.arctic_band))}</span>
    <span>${a.location.lat.toFixed(4)}, ${a.location.lon.toFixed(4)}</span>
  </div>
  ${a.note ? `<p class="note">${esc(a.note)}</p>` : ""}
  <table><thead><tr><th>Fact</th><th>Value</th><th>Grade</th><th>Source</th></tr></thead><tbody>
  ${a.facts.map((f) => `<tr><td>${esc(f.k)}</td><td>${esc(f.v)}</td><td><span class="g g${esc(f.grade)}">${esc(f.grade)}</span></td><td>${f.src.map((i) => `<a href="${esc(a.sources[i]?.url ?? "#")}" rel="noopener nofollow" target="_blank">[${i + 1}]</a>`).join(" ")}</td></tr>`).join("")}
  </tbody></table>
  <ol class="srcs">${a.sources.map((s, i) => `<li value="${i + 1}">${esc(s.publisher)}${s.title ? `, ${esc(s.title)}` : ""} -- <a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.url)}</a>${s.license ? ` (${esc(s.license)})` : ""}</li>`).join("")}</ol>
</article>`).join("")}`).join("");

  const html = `${head(reg)}
<body>
<div class="atl-wrap">
<header class="atl-bar"><b>ArcticTrade<span>Lanes</span></b><nav aria-label="Primary">
<a href="/">Home</a><a href="/funds">Funds</a><a href="/arctic-economic-atlas">Atlas</a><a href="/fx">FX desk</a><a href="/public-assets" aria-current="page">Public assets</a><a href="/arctic-universities">Universities</a>
</nav></header>
<section class="hero">
<p class="eyebrow">Arctic OSINT register · public layer</p>
<h1>Arctic public assets</h1>
<p class="lede">${reg.counts.total} publicly owned or publicly funded assets north of the data line: nuclear icebreakers and a nuclear cargo ship, ${reg.counts.by_kind.research_station} scientific stations, satellite ground stations, a spaceport, Norwegian public structures, coast guard vessels, icebreakers and research ships -- across ${countries} countries, with ${reg.counts.facts} graded facts and ${reg.counts.sources} sources. Every coordinate states its precision; every fact carries its source index.</p>
<ul class="facts">
<li><b>${reg.counts.total}</b> assets</li><li><b>${Object.keys(reg.counts.by_kind).length}</b> kinds</li><li><b>${countries}</b> countries</li><li><b>${reg.counts.facts}</b> facts</li><li><b>${reg.counts.sources}</b> sources</li><li>as of <b>${esc(reg.as_of)}</b></li>
</ul>
</section>
<section class="card" id="map" aria-label="Map of Arctic public assets">
<div id="pa-map" role="application" aria-label="Interactive map of Arctic public assets"></div>
<div class="chips" id="pa-chips" aria-label="Filter by asset kind">${chips}</div>
<p class="cap" id="pa-count">${pins.length} of ${pins.length} assets shown.</p>
<p class="cap">OpenFreeMap vector basemap (OpenStreetMap data) via MapLibre GL JS. The map is an enhancement: the register below carries every record as text, with the same coordinates.</p>
<noscript><p class="cap">The interactive map needs JavaScript; the register below is complete without it.</p></noscript>
</section>
<section class="machine" aria-label="Machine-readable surfaces">
<a href="/api/arctic-public-assets.json">Register JSON</a><a href="/api/arctic-public-assets.geojson">GeoJSON</a><a href="/api/arctic-public-assets.csv">CSV</a><a href="/api/schemas/arctic-public-assets.schema.json">JSON Schema</a><a href="https://github.com/International-Arctic/Arctic-Trade-Lanes/blob/main/docs/ARCTIC-PUBLIC-ASSETS.md" rel="noopener">Method (GitHub)</a>
</section>
<h2>Register</h2>
<p class="note">Scope: only assets with a public owner or public funder. A vessel is public here because a state or public institution operates it, not because of who is aboard. Facts are graded A (primary record), B (reliable secondary record) or C (our inference or settlement-level placement); the grade sits on every row.</p>
${sections}
<section class="card" aria-label="License and attribution">
<h2 style="margin-top:0">Use and attribution</h2>
<p class="note">Data: ${esc(reg.license.data)} -- ${esc(reg.license.attribution)}. Basemap: OpenStreetMap contributors, ODbL. Coordinates are WGS84 (EPSG:4326) with the EPSG:3996 polar view used on the funds surfaces. This register names only public institutions and public assets; it maps no private residence and no individual.</p>
</section>
<footer>ArcticTradeLanes.com · ${ORIGIN}${PATH} · generated ${esc(reg.generated)}</footer>
</div>
${publicAssetsMapScript(pins, arcticCircleGeoJSON())}
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, stale-while-revalidate=3600" } });
}
