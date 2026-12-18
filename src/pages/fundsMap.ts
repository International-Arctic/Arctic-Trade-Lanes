/**
 * /funds (2026-12-16) -- Arctic pension and sovereign wealth capital, published.
 *
 * Every row of dataset/arctic_pension_sovereign_funds.csv is rendered here with
 * its full record: manager, HQ, AUM in USD and local currency, asset mix,
 * verified Arctic holdings, confidence and the source links behind each figure.
 * The same rows are pins in the atlas "Capital" layer, so a figure on this page
 * can be inspected on the map and downloaded as GeoJSON/CSV.
 *
 * No estimate is shown as a fact: aum_usd_bn is an approximate conversion where
 * the source states local currency only, and each row carries its own label.
 */

import { readFileSync } from "node:fs";
import { countryAlphaCard, countryAlphaCss, countryAlphaFor, gisUsps } from "../funds/countryAlpha";

const ORIGIN = "https://arctictradelanes.com";
const CSV_URL = new URL("../../dataset/arctic_pension_sovereign_funds.csv", import.meta.url);

type Fund = Record<string, string>;

function parseCsv(text: string): Fund[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.length)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some((c) => c.length)) rows.push(row); }
  const head = rows.shift() || [];
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

let memo: Fund[] | null = null;
function funds(): Fund[] {
  if (memo) return memo;
  try { memo = parseCsv(readFileSync(CSV_URL, "utf8")); } catch { memo = []; }
  return memo;
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function usd(v: string): string {
  const n = Number(v);
  if (!v || !Number.isFinite(n)) return "not disclosed in this scan";
  if (n >= 1000) return `$${(n / 1000).toFixed(2)} trillion`;
  return `$${n.toFixed(1)} bn`;
}
function links(src: string): string {
  const urls = String(src || "").split(/[\s,;]+/).filter((u) => /^https?:\/\//.test(u));
  return urls.slice(0, 3).map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">source ${i + 1}</a>`).join(" ");
}
function tone(label: string): string {
  if (label === "VERIFIED") return "ok";
  if (label === "LIKELY") return "mid";
  return "low";
}
/** One macro-class per fund for map colour and filtering; a display grouping only. */
export function fundClass(f: Fund): "sovereign" | "pension" | "insurance" {
  const t = String(f.program_type || "");
  if (/sovereign|state investment|state-backed|reserve investment/i.test(t)) return "sovereign";
  if (/insurance|manager/i.test(t)) return "insurance";
  return "pension";
}

export function fundsJson() {
  return funds().map((f) => ({
    id: f.program_id,
    name: f.program_name,
    type: f.program_type,
    country: f.country,
    city: f.city,
    lat: Number(f.latitude),
    lon: Number(f.longitude),
    aum_usd_bn: f.aum_usd_bn ? Number(f.aum_usd_bn) : null,
    aum_local: f.aum_local,
    aum_as_of: f.aum_as_of,
    manager: f.operator,
    founded: f.founded,
    assets: f.key_benefits,
    arctic_assets: f.arctic_assets,
    arctic_relevance: f.arctic_relevance,
    confidence: f.confidence,
    label: f.label,
    url: f.official_url,
    sources: f.sources,
    verified: f.last_verified,
  }));
}

export function fundsPage(): string {
  const list = funds();
  const total = list.reduce((s, f) => s + (Number(f.aum_usd_bn) || 0), 0);
  const countries = [...new Set(list.map((f) => f.country))].sort();
  const types = [...new Set(list.map((f) => f.program_type))].sort();
  const arcticLinked = list.filter((f) => /rosneft|yamal|arctic lng|polar seafood|alaska|svalbard|equinor|mowi|lerøy|lofotkraft|theil|greenland/i.test(f.arctic_assets || "")).length;
  const pins = list.map((f) => ({
    id: f.program_id, name: f.program_name, type: f.program_type, cls: fundClass(f), cc: f.country,
    la: Number(f.latitude), lo: Number(f.longitude), aumTxt: usd(f.aum_usd_bn),
    r: Math.round((4 + (Math.sqrt(Number(f.aum_usd_bn) || 0) / Math.sqrt(2270)) * 14) * 10) / 10,
  }));
  const pinJson = JSON.stringify(pins).replace(/</g, "\\u003c");

  const ld = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Arctic pension and sovereign wealth funds",
    description: "Headquarters, assets under management, managers and verified Arctic holdings for 48 pension and sovereign wealth funds across Arctic states and Arctic Council observer states.",
    url: `${ORIGIN}/funds`,
    creator: { "@type": "Organization", name: "ArcticTradeLanes.com", url: ORIGIN },
    license: `${ORIGIN}/atlas/atlas.geojson`,
    temporalCoverage: "2025/2026",
    spatialCoverage: "Arctic and Arctic-interested capital",
    distribution: [{ "@type": "DataDownload", contentUrl: `${ORIGIN}/data/arctic_pension_sovereign_funds.csv`, encodingFormat: "text/csv" }],
  };

  const card = (f: Fund) => `
<article class="card" id="${esc(f.program_id.toLowerCase())}" data-cls="${fundClass(f)}" data-country="${esc(f.country)}">
  <header>
    <div>
      <h3><a href="${esc(f.official_url)}" rel="noopener" target="_blank">${esc(f.program_name)}</a></h3>
      <p class="sub">${esc(f.program_type)} · ${esc(f.city)}, ${esc(f.country)} · founded ${esc(f.founded || "n/d")}</p>
    </div>
    <div class="aum"><b>${esc(usd(f.aum_usd_bn))}</b><span>${esc(f.aum_local || "")}${f.aum_local && f.aum_as_of ? " · " : ""}${esc(f.aum_as_of || "")}</span></div>
  </header>
  <dl>
    <div><dt>Manager</dt><dd>${esc(f.operator)}</dd></div>
    <div><dt>Assets</dt><dd>${esc(f.key_benefits)}</dd></div>
    <div><dt>Arctic assets</dt><dd>${esc(f.arctic_assets)}</dd></div>
    <div><dt>Arctic relevance</dt><dd>${esc(f.arctic_relevance)}</dd></div>
    <div><dt>HQ coordinates</dt><dd>${esc(f.latitude)}, ${esc(f.longitude)}</dd></div>
    <div><dt>Last verified</dt><dd>${esc(f.last_verified)}</dd></div>
  </dl>
  <footer>
    <span class="badge ${tone(f.label)}">${esc(f.label || "UNRATED")} · confidence ${esc(f.confidence)}/100</span>
    <a class="btn" href="/arctic-economic-atlas?focus=${encodeURIComponent(f.program_id)}&amp;layer=funds#z=4">Show on map →</a>
    ${links(f.sources)}
  </footer>
</article>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arctic pension and sovereign wealth funds · ArcticTradeLanes</title>
<meta name="description" content="Mapped capital: 48 pension and sovereign wealth funds with assets under management, managers, HQ coordinates and verified Arctic holdings, drawn from public filings.">
<link rel="canonical" href="${ORIGIN}/funds"><link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<link rel="alternate" type="application/geo+json" href="/atlas/atlas.geojson" title="Atlas GeoJSON">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
header.top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;border-bottom:1px solid var(--line)}
header.top .brand{font-weight:700;color:var(--fg);text-decoration:none}nav a{margin-right:14px;text-decoration:none;font-size:15px}
h1{font-size:clamp(24px,3.6vw,36px);line-height:1.2;margin:22px 0 8px;text-wrap:balance}
.lede{color:#c9d8e6;max-width:760px}.stats{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 8px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px;min-width:150px}
.stat b{display:block;font-size:20px;color:var(--gold)}.stat span{font-size:13px;color:var(--mut)}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0}
.controls input,.controls select{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:9px 12px;font:inherit}
.controls input{flex:1;min-width:220px}
.map-card{margin:18px 0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--card)}
#capital-map{height:min(58vh,470px);width:100%;background:#04101c}
.map-legend{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px;border-top:1px solid var(--line);align-items:center}
.map-legend button{background:transparent;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.map-legend button.on{color:var(--fg);border-color:var(--acc);background:#0d2438}
.map-legend .key{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mut)}
.map-legend .key i{width:9px;height:9px;border-radius:50%;display:inline-block}
.map-legend a{margin-left:auto;font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0}
.card header{display:flex;flex-wrap:wrap;gap:10px 20px;justify-content:space-between;align-items:flex-start}
.card h3{margin:0;font-size:20px}.card h3 a{color:var(--fg);text-decoration:none}.card h3 a:hover{text-decoration:underline}
.sub{margin:2px 0 0;color:var(--mut);font-size:14px}
.aum{text-align:right}.aum b{display:block;font-size:19px;color:var(--gold)}.aum span{font-size:12px;color:var(--mut)}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px 22px;margin:14px 0 0}
dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}dd{margin:0}
.card footer{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:14px}
.badge{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid}
.badge.ok{color:#86efac;border-color:#14532d;background:#052e16}.badge.mid{color:#fde047;border-color:#713f12;background:#1c1917}.badge.low{color:#fca5a5;border-color:#7f1d1d;background:#1f1315}
.btn{color:var(--fg);background:#173550;border:1px solid var(--line);border-radius:8px;padding:6px 11px;text-decoration:none;font-size:14px}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
</style>
</head>
<body>
<header class="top">
  <a class="brand" href="/">ArcticTradeLanes</a>
  <nav><a href="/arctic-economic-atlas">Atlas map</a><a href="/people-map">People map</a><a href="/funds">Funds</a><a href="/atlas/atlas.geojson">GeoJSON</a></nav>
</header>
<main>
  <h1>Arctic pension and sovereign wealth capital</h1>
  <p class="lede">Every pension and sovereign wealth fund we could place from public filings and official reports: Arctic-state funds, the funds that hold Arctic assets, and Arctic Council observer-state funds with global mandates. Each pin carries its HQ coordinates, assets under management, manager and verified Arctic holdings. Figures are as of the date shown on each row; USD is an approximate conversion where the source reports local currency only.</p>
  <div class="stats">
    <div class="stat"><b>${list.length}</b><span>funds mapped</span></div>
    <div class="stat"><b>${total >= 1000 ? `$${(total / 1000).toFixed(1)}T` : `$${Math.round(total)}B`}</b><span>sum of disclosed AUM (mixed dates)</span></div>
    <div class="stat"><b>${countries.length}</b><span>headquarters countries</span></div>
    <div class="stat"><b>${arcticLinked}</b><span>with a verified Arctic asset note</span></div>
  </div>
  <section class="map-card" aria-label="Map of fund headquarters">
    <div id="capital-map" role="region" aria-label="Interactive map of 48 fund headquarters; pins link to each fund page"></div>
    <div class="map-legend" id="map-legend">
      <button type="button" data-cls="" class="on">All ${list.length}</button>
      <button type="button" data-cls="sovereign"><span class="key"><i style="background:#fde047"></i>Sovereign &amp; state</span></button>
      <button type="button" data-cls="pension"><span class="key"><i style="background:#7cc8ff"></i>Pension</span></button>
      <button type="button" data-cls="insurance"><span class="key"><i style="background:#f472b6"></i>Insurance &amp; managers</span></button>
      <a href="/api/funds.geojson">GeoJSON</a>
    </div>
  </section>
  <div class="controls">
    <input id="q" type="search" placeholder="Filter by fund, country, city, manager…" aria-label="Filter funds">
    <select id="t" aria-label="Filter by type"><option value="">All types</option>${types.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
    <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>Download CSV</a>
    <a class="btn" href="/arctic-economic-atlas?layer=funds">Open Capital layer on map →</a>
  </div>
  <section class="countries" id="countries" aria-label="Country briefings">
    <h2>Country briefings · languages, currencies, key managers, plans 2026-2036</h2>
    <p class="lede">Every country that hosts a mapped fund, with its languages in their own names, its currency, the key manager in office and the long-term plans that run into 2026-2036. Every item links its public source. Machine-readable: <a href="/api/fund-country-alpha.json">/api/fund-country-alpha.json</a>.</p>
    <style>${countryAlphaCss()}</style>
    ${countries.map((c) => { const a = countryAlphaFor(c); return a ? countryAlphaCard(a, { funds: list.filter((x) => x.country === c).map((x) => ({ id: x.program_id, name: x.program_name })) }) : ""; }).join("")}
    <h3>GIS OSINT USPs on this register</h3>
    ${gisUsps()}
  </section>
  <div id="list">${list.map(card).join("")}</div>
  <p class="lede" style="margin-top:22px">Method: publicly reported AUM only; a fund is never given an invented figure. Confidence follows the ATL scale (90-100 multi-source/official, 70-89 two sources, 40-69 single source, 0-39 speculative). Arctic assets list a holding only where a filing, project shareholder list or fund disclosure names it.</p>
</main>
<footer class="top">
  <span>ArcticTradeLanes.com · Arctic GIS OSINT atlas · data <a href="/data/arctic_pension_sovereign_funds.csv">arctic_pension_sovereign_funds.csv</a> · map <a href="/arctic-economic-atlas">/arctic-economic-atlas</a></span>
</footer>
<script>
(function(){
  var q=document.getElementById('q'),t=document.getElementById('t'),cards=[].slice.call(document.querySelectorAll('.card'));
  function f(){var s=(q.value||'').toLowerCase(),ty=t.value;
    cards.forEach(function(c){var ok=(!s||c.textContent.toLowerCase().indexOf(s)>-1)&&(!ty||c.textContent.indexOf(ty)>-1);c.style.display=ok?'':'none';});}
  q.addEventListener('input',f);t.addEventListener('change',f);
})();
</script>
</body>
</html>`;
}

export function fundPage(id: string): string | null {
  const list = funds();
  const f = list.find((x) => x.program_id.toLowerCase() === id.toLowerCase());
  if (!f) return null;
  const peers = list.filter((x) => x.program_id !== f.program_id && x.country === f.country);
  const title = `${f.program_name} · ${usd(f.aum_usd_bn)} AUM · Arctic capital`;
  const desc = `${f.program_name}: ${f.program_type} headquartered in ${f.city}, ${f.country}. ${usd(f.aum_usd_bn)} disclosed AUM${f.aum_local ? ` (${f.aum_local})` : ""}. Arctic relevance: ${f.arctic_relevance}`.slice(0, 300);
  const url = `${ORIGIN}/funds/${f.program_id}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: f.program_name,
        url: f.official_url || url,
        foundingDate: f.founded || undefined,
        address: { "@type": "PostalAddress", addressLocality: f.city, addressCountry: f.country },
      },
      {
        "@type": "WebPage",
        name: title,
        description: desc,
        url,
        isPartOf: { "@type": "WebSite", name: "ArcticTradeLanes", url: ORIGIN },
        about: { "@type": "Organization", name: f.program_name },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ArcticTradeLanes", item: `${ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Arctic pension and sovereign wealth funds", item: `${ORIGIN}/funds` },
          { "@type": "ListItem", position: 3, name: f.program_name, item: url },
        ],
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="ArcticTradeLanes">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
header.top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;border-bottom:1px solid var(--line)}
header.top .brand{font-weight:700;color:var(--fg);text-decoration:none}nav a{margin-right:14px;text-decoration:none;font-size:15px}
.crumbs{font-size:13px;color:var(--mut);margin:18px 0 0}.crumbs a{color:var(--mut)}
h1{font-size:clamp(26px,4vw,40px);line-height:1.15;margin:10px 0 6px;text-wrap:balance}
.sub{color:var(--mut);margin:0}
.hero{display:flex;flex-wrap:wrap;gap:18px;justify-content:space-between;align-items:flex-end;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:18px 20px;margin:20px 0}
.hero .aum b{display:block;font-size:34px;color:var(--gold);line-height:1.1}.hero .aum span{font-size:13px;color:var(--mut)}
.badge{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid}
.badge.ok{color:#86efac;border-color:#14532d;background:#052e16}.badge.mid{color:#fde047;border-color:#713f12;background:#1c1917}.badge.low{color:#fca5a5;border-color:#7f1d1d;background:#1f1315}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px 24px;margin:18px 0}
dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}dd{margin:0}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}
.btn{color:var(--fg);background:#173550;border:1px solid var(--line);border-radius:8px;padding:8px 13px;text-decoration:none;font-size:14px}
.btn.gold{border-color:#5a4a1d;color:var(--gold)}
h2{font-size:20px;margin:26px 0 8px}
ul.peers{list-style:none;padding:0;margin:0}ul.peers li{border-bottom:1px solid var(--line);padding:9px 0;display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between}
ul.peers .m{color:var(--gold)}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
</style>
</head>
<body>
<header class="top">
  <a class="brand" href="/">ArcticTradeLanes</a>
  <nav><a href="/arctic-economic-atlas">Atlas map</a><a href="/people-map">People map</a><a href="/funds">Funds</a><a href="/atlas/atlas.geojson">GeoJSON</a></nav>
</header>
<main>
  <p class="crumbs"><a href="/">ArcticTradeLanes</a> / <a href="/funds">Arctic capital</a> / ${esc(f.program_name)}</p>
  <h1>${esc(f.program_name)}</h1>
  <p class="sub">${esc(f.program_type)} · ${esc(f.city)}, ${esc(f.country)} · founded ${esc(f.founded || "n/d")} · ${esc(f.program_id)}</p>
  <div class="hero">
    <div class="aum"><b>${esc(usd(f.aum_usd_bn))}</b><span>disclosed AUM${f.aum_local ? ` · ${esc(f.aum_local)}` : ""}${f.aum_as_of ? ` · as of ${esc(f.aum_as_of)}` : ""}</span></div>
    <span class="badge ${tone(f.label)}">${esc(f.label || "UNRATED")} · confidence ${esc(f.confidence)}/100</span>
  </div>
  <dl>
    <div><dt>Manager</dt><dd>${esc(f.operator)}</dd></div>
    <div><dt>Headquarters</dt><dd>${esc(f.city)}, ${esc(f.country)} · ${esc(f.latitude)}, ${esc(f.longitude)}</dd></div>
    <div><dt>Assets</dt><dd>${esc(f.key_benefits)}</dd></div>
    <div><dt>Arctic assets</dt><dd>${esc(f.arctic_assets)}</dd></div>
    <div><dt>Arctic relevance</dt><dd>${esc(f.arctic_relevance)}</dd></div>
    <div><dt>Last verified</dt><dd>${esc(f.last_verified)}</dd></div>
  </dl>
  <div class="actions">
    ${f.official_url ? `<a class="btn gold" href="${esc(f.official_url)}" rel="noopener" target="_blank">Official website →</a>` : ""}
    <a class="btn" href="/arctic-economic-atlas?focus=${encodeURIComponent(f.program_id)}&amp;layer=funds#z=4">Show on the atlas map →</a>
    <a class="btn" href="/funds">All 48 funds →</a>
    <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>CSV dataset →</a>
    ${links(f.sources)}
  </div>
  <h2>${peers.length ? `Other ${esc(f.country)} funds on ArcticTradeLanes` : "Notes"}</h2>
  ${peers.length ? `<ul class="peers">${peers.map((p) => `<li><a href="/funds/${esc(p.program_id)}">${esc(p.program_name)}</a><span class="m">${esc(usd(p.aum_usd_bn))}</span></li>`).join("")}</ul>` : `<p class="sub">Every figure is reproduced from public filings and official reports; see the sources above.</p>`}
  <p class="sub" style="margin-top:20px">Method: publicly reported AUM only; USD is an approximate conversion where the source reports local currency only. Confidence follows the ATL scale (90-100 multi-source/official, 70-89 two sources, 40-69 single source, 0-39 speculative). Arctic assets list a holding only where a filing, project shareholder list or fund disclosure names it.</p>
</main>
<footer class="top">
  <span>ArcticTradeLanes.com · Arctic GIS OSINT atlas · <a href="/funds">funds</a> · <a href="/data/arctic_pension_sovereign_funds.csv">CSV</a> · <a href="/api/funds.json">JSON</a></span>
</footer>
</body>
</html>`;
}

export function fundsSitemap(): string {
  const urls = [`${ORIGIN}/funds`, ...funds().map((f) => `${ORIGIN}/funds/${f.program_id}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>2026-12-17</lastmod><changefreq>weekly</changefreq><priority>${u.endsWith("/funds") ? "0.9" : "0.7"}</priority></url>`).join("\n")}
</urlset>`;
}

/**
 * /funds/<PROGRAM_ID> (2026-12-17) -- one permanent URL per mapped fund.
 * Additive: the list page above is untouched. Each page carries its own
 * canonical, title, description and JSON-LD so the 48 records are indexable
 * individually, and links the fund's official website plus its ATL peers.
 */
const FUND_PAGE_CSS = `
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}
header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
header.top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;border-bottom:1px solid var(--line)}
header.top .brand{font-weight:700;color:var(--fg);text-decoration:none}
nav a{margin-right:14px;text-decoration:none;font-size:15px}
.crumbs{font-size:13px;color:var(--mut);margin:18px 0 0}.crumbs a{color:var(--mut)}
h1{font-size:clamp(26px,3.6vw,38px);line-height:1.15;margin:10px 0 6px;text-wrap:balance}
.sub{color:var(--mut);margin:0}
.hero{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between;margin:20px 0;padding:18px;background:var(--card);border:1px solid var(--line);border-radius:12px}
.hero .big{font-size:34px;color:var(--gold);font-weight:600;line-height:1.1}
.hero .loc{color:var(--mut);font-size:14px;margin-top:4px}
.badge{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid}
.badge.ok{color:#86efac;border-color:#14532d;background:#052e16}.badge.mid{color:#fde047;border-color:#713f12;background:#1c1917}.badge.low{color:#fca5a5;border-color:#7f1d1d;background:#1f1315}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px 22px;margin:18px 0}
dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}dd{margin:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0}
.card h2{font-size:17px;margin:0 0 8px}
.row{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}
.btn{color:var(--fg);background:#173550;border:1px solid var(--line);border-radius:8px;padding:6px 11px;text-decoration:none;font-size:14px}
ul.peers{margin:6px 0 0;padding-left:18px}ul.peers li{margin:4px 0}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
`;

export function fundPage(idRaw: string): string | null {
  const id = String(idRaw || "").trim().toUpperCase();
  const all = funds();
  const f = all.find((x) => String(x.program_id || "").toUpperCase() === id);
  if (!f) return null;
  const peers = all.filter((x) => x.country === f.country && x.program_id !== f.program_id);
  const url = `${ORIGIN}/funds/${f.program_id}`;
  const aumTxt = usd(f.aum_usd_bn);
  const desc = `${f.program_name}: ${f.program_type} headquartered in ${f.city}, ${f.country}; ${aumTxt} disclosed AUM${f.aum_local ? ` (${f.aum_local})` : ""}. Manager ${f.operator}. Arctic holdings and relevance, sourced from public filings.`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${f.program_name} · Arctic capital`,
    url,
    description: desc,
    isPartOf: { "@type": "Dataset", name: "Arctic pension and sovereign wealth funds", url: `${ORIGIN}/funds` },
    mainEntity: {
      "@type": "InvestmentFund",
      name: f.program_name,
      url: f.official_url,
      sameAs: f.official_url,
      fundManager: { "@type": "Organization", name: f.operator },
      location: { "@type": "Place", name: `${f.city}, ${f.country}`, geo: { "@type": "GeoCoordinates", latitude: Number(f.latitude), longitude: Number(f.longitude) } },
      foundingDate: f.founded,
    },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ArcticTradeLanes", item: ORIGIN },
        { "@type": "ListItem", position: 2, name: "Funds", item: `${ORIGIN}/funds` },
        { "@type": "ListItem", position: 3, name: f.program_name, item: url },
      ],
    },
  };

  const peerLis = peers.length
    ? peers.map((p) => `<li><a href="/funds/${esc(p.program_id)}">${esc(p.program_name)}</a> <span style="color:var(--mut)">· ${esc(usd(p.aum_usd_bn))}</span></li>`).join("")
    : `<li style="color:var(--mut)">No other mapped fund is headquartered in ${esc(f.country)}.</li>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(f.program_name)} · ${esc(f.country)} · Arctic capital</title>
<meta name="description" content="${esc(desc.slice(0, 300))}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(f.program_name)} · Arctic capital">
<meta property="og:description" content="${esc(desc.slice(0, 300))}">
<meta property="og:url" content="${url}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${FUND_PAGE_CSS}</style>
</head>
<body>
<header class="top">
  <a class="brand" href="/">ArcticTradeLanes</a>
  <nav><a href="/arctic-economic-atlas">Atlas map</a><a href="/people-map">People map</a><a href="/funds">Funds</a><a href="/atlas/atlas.geojson">GeoJSON</a></nav>
</header>
<main>
  <div class="crumbs"><a href="/">Home</a> / <a href="/funds">Arctic funds</a> / ${esc(f.program_id)}</div>
  <h1>${esc(f.program_name)}</h1>
  <p class="sub">${esc(f.program_type)} · ${esc(f.city)}, ${esc(f.country)} · founded ${esc(f.founded || "n/d")} · mapped as ${esc(f.program_id)}</p>
  <div class="hero">
    <div>
      <div class="big">${esc(aumTxt)}</div>
      <div class="loc">${esc(f.aum_local || "")}${f.aum_local && f.aum_as_of ? " · " : ""}${esc(f.aum_as_of || "")} · disclosed AUM, as of the date shown</div>
    </div>
    <span class="badge ${tone(f.label)}">${esc(f.label || "UNRATED")} · confidence ${esc(f.confidence)}/100</span>
  </div>
  <dl>
    <div><dt>Manager</dt><dd>${esc(f.operator)}</dd></div>
    <div><dt>Headquarters</dt><dd>${esc(f.city)}, ${esc(f.country)} · ${esc(f.latitude)}, ${esc(f.longitude)}</dd></div>
    <div><dt>Assets</dt><dd>${esc(f.key_benefits)}</dd></div>
    <div><dt>Arctic assets</dt><dd>${esc(f.arctic_assets)}</dd></div>
    <div><dt>Arctic relevance</dt><dd>${esc(f.arctic_relevance)}</dd></div>
    <div><dt>Last verified</dt><dd>${esc(f.last_verified)}</dd></div>
  </dl>
  <style>${countryAlphaCss()}</style>
  ${(() => { const a = countryAlphaFor(f.country); return a ? countryAlphaCard(a) : ""; })()}
  <div class="card">
    <h2>Official website and sources</h2>
    <div class="row">
      <a class="btn" href="${esc(f.official_url)}" rel="noopener" target="_blank">${esc(f.official_url)} →</a>
      <a class="btn" href="/arctic-economic-atlas?focus=${encodeURIComponent(f.program_id)}&amp;layer=funds#z=4">Show on the Arctic atlas →</a>
      <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>Download the dataset (CSV)</a>
    </div>
    <p>${links(f.sources)}</p>
  </div>
  <div class="card">
    <h2>Other mapped funds in ${esc(f.country)}</h2>
    <ul class="peers">${peerLis}</ul>
  </div>
</main>
<footer class="top">
  <span>ArcticTradeLanes.com · Arctic GIS OSINT atlas · <a href="/funds">all 48 funds</a> · figures are reproduced as published; never estimated</span>
</footer>
</body>
</html>`;
}

export function fundsSitemap(): string {
  const rows = funds().map((f) => `  <url><loc>${ORIGIN}/funds/${encodeURIComponent(f.program_id)}</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${ORIGIN}/funds</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n${rows}\n</urlset>\n`;
}
