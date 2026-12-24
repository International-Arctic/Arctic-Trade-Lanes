/**
 * ARCTIC-UNIVERSITIES-20261219 -- /arctic-universities.
 *
 * Server-rendered register of Arctic universities with the people responsible
 * for their Arctic work (full name, role, unit, source) and the R&D / business
 * challenges ArcticTradeLanes reads around each of them. Challenge rows are our
 * analysis (grade C); people rows are sourced public records.
 *
 * Data: data/arctic-universities.json, built by scripts/build-arctic-universities.py.
 * Basemap: OpenFreeMap through MapLibre GL JS (the GIS mandate).
 */
import { readFileSync } from "node:fs";

const ORIGIN = "https://arctictradelanes.com";
const PATH = "/arctic-universities";

export type UniPerson = { name: string; role: string; unit: string; source: string; source_publisher: string };
export type UniChallenge = { theme: string; title: string; statement: string; atl_response: string; grade: "C" };
export type University = {
  id: string; name: string; local_name: string; country: string; iso2: string; city: string;
  site: string; founded?: number | null; arctic_role: string;
  location: { lat: number; lon: number; role: string; precision: string; note: string };
  people: UniPerson[]; rnd_focus: string[]; challenges: UniChallenge[];
  sources: { publisher: string; url: string; retrieved: string }[];
};
export type UniRegister = {
  schema: string; title: string; as_of: string; generated: string; origin: string; canonical: string;
  license: { data: string; attribution: string; url: string };
  method: { people: string; challenges: string; grades: Record<string, string>; themes: Record<string, string> };
  counts: { universities: number; countries: number; named_people: number; challenges: number; sources: number; by_country: Record<string, number>; by_theme: Record<string, number> };
  universities: University[];
};

let memo: UniRegister | null = null;
export function arcticUniversities(): UniRegister {
  if (!memo) memo = JSON.parse(readFileSync(new URL("../../data/arctic-universities.json", import.meta.url), "utf8")) as UniRegister;
  return memo;
}

export function arcticUniversitiesJson() {
  const reg = arcticUniversities();
  return {
    ...reg,
    schema_url: `${ORIGIN}/api/schemas/arctic-universities.schema.json`,
    geojson_url: `${ORIGIN}/api/arctic-universities.geojson`,
    csv_url: `${ORIGIN}/api/arctic-universities.csv`,
  };
}
const GEOJSON_URL = new URL("../../data/arctic-universities.geojson", import.meta.url);
const CSV_URL = new URL("../../dataset/arctic_universities.csv", import.meta.url);
const SCHEMA_URL = new URL("../../data/schemas/arctic-universities.schema.json", import.meta.url);
let geoMemo: unknown = null;
let csvMemo: string | null = null;
let schemaMemo: unknown = null;
export function arcticUniversitiesGeoJSON(): unknown {
  if (!geoMemo) geoMemo = JSON.parse(readFileSync(GEOJSON_URL, "utf8"));
  return geoMemo;
}
export function arcticUniversitiesCsv(): string {
  if (csvMemo === null) csvMemo = readFileSync(CSV_URL, "utf8");
  return csvMemo;
}
export function arcticUniversitiesSchema(): unknown {
  if (!schemaMemo) schemaMemo = JSON.parse(readFileSync(SCHEMA_URL, "utf8"));
  return schemaMemo;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const PALETTE = ["#fde047", "#7cc8ff", "#34d399", "#f472b6", "#fb923c", "#a78bfa", "#22d3ee", "#f87171", "#e2e8f0"];

const CSS = `
:root{--bg:#07121f;--card:#0c1c2e;--line:#1d3a52;--ink:#e8f1f8;--mute:#9db4c6;--gold:#fde047;--cyan:#7cc8ff}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--cyan)}a:hover{color:var(--gold)}
.wrap{max-width:1180px;margin:0 auto;padding:0 18px}
.bar{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--line)}
.bar b{font-size:17px;letter-spacing:.02em}.bar b span{color:var(--gold)}
.bar nav{display:flex;flex-wrap:wrap;gap:14px;font-size:14px}
.hero{padding:34px 0 10px}.eyebrow{color:var(--gold);font-size:12px;letter-spacing:.16em;text-transform:uppercase;margin:0 0 8px}
h1{font-size:clamp(30px,5vw,52px);line-height:1.05;margin:0 0 12px;letter-spacing:-.02em}
.lede{color:var(--mute);max-width:80ch;margin:0 0 16px}
.facts{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 8px}
.facts li{border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px;color:var(--mute)}
.facts b{color:var(--ink)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:18px 0}
#un-map{height:min(62vh,520px);border-radius:10px;background:#0a1622}
.cap{color:var(--mute);font-size:12.5px;margin:8px 0 0}
h2{font-size:24px;margin:40px 0 6px;letter-spacing:-.01em}
h3{font-size:21px;margin:30px 0 4px}
.sub{color:var(--mute);font-size:14px}
.tags{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}
.tags span{border:1px solid var(--line);border-radius:999px;padding:2px 9px;font-size:12px;color:var(--mute)}
.people{margin:10px 0;padding:0;list-style:none;display:grid;gap:6px}
.people li{border-left:2px solid var(--gold);padding-left:10px;font-size:14.5px}
.people .role{color:var(--mute)}
.people a{font-size:12.5px;overflow-wrap:anywhere}
.chal{border-top:1px dashed var(--line);padding:10px 0}
.chal .theme{font:11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--gold);text-transform:uppercase;letter-spacing:.08em}
.chal b{display:block;margin:3px 0 2px}
.chal p{margin:2px 0;font-size:14.5px}
.chal .resp{color:#cfe9ff}
.chal .resp b{display:inline;color:var(--cyan)}
.g{display:inline-block;border-radius:4px;font-size:10px;padding:1px 4px;font-weight:700;background:#4a3a12;color:#fde68a;vertical-align:middle}
table{border-collapse:collapse;width:100%;font-size:13.5px}
th,td{text-align:left;border-bottom:1px solid var(--line);padding:6px 8px;vertical-align:top}
th{color:var(--mute);font-size:11.5px;text-transform:uppercase;letter-spacing:.08em}
td.n{font-variant-numeric:tabular-nums;text-align:right}
.machine{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.machine a{border:1px solid var(--line);border-radius:8px;padding:7px 11px;text-decoration:none;font-size:13.5px}
.note{color:var(--mute);font-size:13.5px}
.uni{border-top:1px solid var(--line);padding:22px 0;scroll-margin-top:16px}
.uni:first-of-type{border-top:0}
.uni .uid{font:12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mute)}
footer{border-top:1px solid var(--line);margin-top:44px;padding:22px 0 40px;color:var(--mute);font-size:13px}
@media (max-width:640px){#un-map{height:54vh}table{display:block;overflow-x:auto}}
@media print{.bar,#un-map,.machine{display:none}.card{border:0}.uni{break-inside:avoid}a{color:inherit}}
`;

function jsonLd(reg: UniRegister) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: reg.title,
    description: `Arctic universities with the full names, roles and public sources of ${reg.counts.named_people} responsible people and ${reg.counts.challenges} R&D / business challenge analyses across ${reg.counts.countries} countries.`,
    url: ORIGIN + PATH,
    license: reg.license.url,
    creator: { "@type": "Organization", name: "ArcticTradeLanes.com", url: ORIGIN },
    temporalCoverage: reg.as_of,
    spatialCoverage: { "@type": "Place", name: "Arctic states and Arctic research institutions" },
    variableMeasured: ["university", "responsible person full name", "role", "research theme", "business challenge", "source URL"],
  };
}

function mapScript(reg: UniRegister): string {
  const pins = reg.universities.map((u) => ({
    id: u.id, n: u.name, c: u.city, co: u.country, la: u.location.lat, lo: u.location.lon, p: u.people.length, k: u.challenges.length,
  }));
  const countries = [...new Set(reg.universities.map((u) => u.country))];
  const colours: string[] = [];
  countries.forEach((c, i) => colours.push(c, PALETTE[i % PALETTE.length]));
  return `<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var el=document.getElementById('un-map'); if(!el||!window.maplibregl) return;
  var COARSE=matchMedia&&matchMedia('(pointer:coarse)').matches;
  var pins=${JSON.stringify(pins).replace(/</g, "\\u003c")};
  var map=new maplibregl.Map({container:'un-map',style:'https://tiles.openfreemap.org/styles/dark',center:[12,68],zoom:1.7,antialias:false,fadeDuration:120,attributionControl:{compact:true},maxTileCacheSize:COARSE?50:140});
  if(!COARSE) map.addControl(new maplibregl.NavigationControl({showCompass:true}),'top-right');
  map.addControl(new maplibregl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-left');
  map.getCanvas().setAttribute('tabindex','0');
  map.getCanvas().setAttribute('aria-label','Map of Arctic universities. The register below lists every record as text.');
  map.on('load',function(){
    map.addSource('un',{type:'geojson',data:{type:'FeatureCollection',features:pins.map(function(p){return{type:'Feature',properties:p,geometry:{type:'Point',coordinates:[p.lo,p.la]}};})}});
    map.addLayer({id:'un-pts',type:'circle',source:'un',paint:{'circle-color':${JSON.stringify(["match", ["get", "co"], ...colours, "#94a3b8"])},'circle-radius':['interpolate',['linear'],['zoom'],0,4.5,3,7,6,10.5],'circle-stroke-color':'rgba(4,18,28,.9)','circle-stroke-width':1.4,'circle-opacity':.94}});
    map.addLayer({id:'un-lab',type:'symbol',source:'un',minzoom:2.2,layout:{'text-field':['get','n'],'text-size':['interpolate',['linear'],['zoom'],2.2,10,5,12.5],'text-offset':[0,1.2],'text-anchor':'top','text-allow-overlap':false,'text-optional':true,'text-max-width':12},paint:{'text-color':'#dbeafe','text-halo-color':'rgba(4,18,28,.92)','text-halo-width':1.2}});
    map.on('click','un-pts',function(ev){var f=ev.features&&ev.features[0];if(!f)return;var p=f.properties;new maplibregl.Popup({offset:10,maxWidth:'300px'}).setLngLat(f.geometry.coordinates).setHTML('<strong>'+p.n+'</strong><br><span style="font-size:12px;opacity:.85">'+p.c+' · '+p.co+'</span><br><span style="font-size:12px;opacity:.85">'+p.p+' named people · '+p.k+' challenges</span><br><a style="font-size:12px" href="#'+p.id+'">open register entry</a>').addTo(map);});
    map.on('mouseenter','un-pts',function(){map.getCanvas().style.cursor='pointer';});
    map.on('mouseleave','un-pts',function(){map.getCanvas().style.cursor='';});
  });
})();
</script>`;
}

export function arcticUniversitiesPage(): Response {
  const reg = arcticUniversities();
  const c = reg.counts;
  const themes = Object.entries(c.by_theme);
  const title = "Arctic universities: R&D and business challenges, responsible people named | ArcticTradeLanes";
  const desc = `A sourced directory of ${c.universities} Arctic universities in ${c.countries} countries with ${c.named_people} named responsible people (full name, role, unit, source) and ${c.challenges} R&D / business challenge analyses.`;
  const rows = reg.universities.map((u) => `<tr><td><a href="#${esc(u.id)}">${esc(u.name)}</a></td><td>${esc(u.country)}</td><td class="n">${u.people.length}</td><td class="n">${u.challenges.length}</td><td>${u.challenges.map((x) => esc(reg.method.themes[x.theme] ?? x.theme)).filter((v, i, a) => a.indexOf(v) === i).join(", ")}</td></tr>`).join("");
  const sections = reg.universities.map((u) => `
<article class="uni" id="${esc(u.id)}">
  <div class="uid">${esc(u.id)} · ${esc(u.iso2)}</div>
  <h3>${esc(u.name)}</h3>
  <div class="sub">${esc(u.local_name)} · ${esc(u.city)}, ${esc(u.country)}${u.founded ? ` · founded ${u.founded}` : ""} · <a href="${esc(u.site)}" rel="noopener" target="_blank">${esc(u.site.replace(/^https?:\/\//, ""))}</a></div>
  <p>${esc(u.arctic_role)}</p>
  <div class="tags">${u.rnd_focus.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
  <h4 style="margin:12px 0 4px;font-size:15px">Responsible people <span class="sub">(${u.people.length})</span></h4>
  <ul class="people">${u.people.map((p) => `<li><b>${esc(p.name)}</b> <span class="role">-- ${esc(p.role)}${p.unit ? `, ${esc(p.unit)}` : ""}</span> <a href="${esc(p.source)}" rel="noopener nofollow" target="_blank">source</a></li>`).join("")}</ul>
  <h4 style="margin:12px 0 4px;font-size:15px">Challenges <span class="sub">(${u.challenges.length}, our analysis)</span></h4>
  ${u.challenges.map((x) => `<div class="chal"><div class="theme">${esc(reg.method.themes[x.theme] ?? x.theme)} <span class="g">${esc(x.grade)}</span></div><b>${esc(x.title)}</b><p>${esc(x.statement)}</p><p class="resp"><b>ATL answer:</b> ${esc(x.atl_response)}</p></div>`).join("")}
</article>`).join("");

  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${ORIGIN}${PATH}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${PATH}"><link rel="alternate" hreflang="x-default" href="${ORIGIN}${PATH}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${ORIGIN}${PATH}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd(reg)).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css"><style>${CSS}</style></head>
<body><div class="wrap">
<header class="bar"><b>ArcticTrade<span>Lanes</span></b><nav aria-label="Primary">
<a href="/">Home</a><a href="/funds">Funds</a><a href="/arctic-economic-atlas">Atlas</a><a href="/fx">FX desk</a><a href="/public-assets">Public assets</a><a href="/arctic-universities" aria-current="page">Universities</a><a href="/arctic-challenges">Challenges</a>
</nav></header>
<section class="hero">
<p class="eyebrow">Arctic OSINT register · knowledge layer</p>
<h1>Arctic universities, the people responsible, and the challenges worth solving</h1>
<p class="lede">${c.universities} universities across ${c.countries} countries, ${c.named_people} people named with their full name, role, unit and a public source, and ${c.challenges} R&amp;D / business challenge analyses. The people rows are public records; the challenge rows are ArcticTradeLanes analysis (grade C) and are never attributed to a university as its statement.</p>
<ul class="facts"><li><b>${c.universities}</b> universities</li><li><b>${c.countries}</b> countries</li><li><b>${c.named_people}</b> named people</li><li><b>${c.challenges}</b> challenges</li><li><b>${c.sources}</b> sources</li><li>as of <b>${esc(reg.as_of)}</b></li></ul>
</section>
<section class="card" id="map" aria-label="Map of Arctic universities">
<div id="un-map" role="application" aria-label="Interactive map of Arctic universities"></div>
<p class="cap">OpenFreeMap vector basemap (OpenStreetMap data) via MapLibre GL JS. Pins sit at the university's home city, not a campus building. The register below carries every record as text.</p>
<noscript><p class="cap">The map needs JavaScript; the register below is complete without it.</p></noscript>
</section>
<section class="machine" aria-label="Machine-readable surfaces">
<a href="/api/arctic-universities.json">Register JSON</a><a href="/api/arctic-universities.geojson">GeoJSON</a><a href="/api/arctic-universities.csv">CSV</a><a href="/api/schemas/arctic-universities.schema.json">JSON Schema</a>
</section>
<h2>Challenge matrix</h2>
<p class="note">Theme counts across the register. Themes are a fixed vocabulary in the JSON (<code>method.themes</code>); a theme with zero rows is not rendered.</p>
<div class="card" style="overflow-x:auto"><table><thead><tr><th>University</th><th>Country</th><th>People</th><th>Challenges</th><th>Themes</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2>By theme</h2>
<div class="tags">${themes.map(([k, n]) => `<span>${esc(reg.method.themes[k] ?? k)} · ${n}</span>`).join("")}</div>
<h2>Register</h2>
<p class="note">${esc(reg.method.people)} ${esc(reg.method.challenges)}</p>
${sections}
<section class="card"><h2 style="margin-top:0">Use and attribution</h2>
<p class="note">Data: ${esc(reg.license.data)} -- ${esc(reg.license.attribution)}. Basemap: OpenStreetMap contributors, ODbL. Coordinates WGS84 (EPSG:4326). Only public institutional records are named; no private contact data is published.</p></section>
<footer>ArcticTradeLanes.com · ${ORIGIN}${PATH} · generated ${esc(reg.generated)}</footer>
</div>
${mapScript(reg)}
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, stale-while-revalidate=3600" } });
}
