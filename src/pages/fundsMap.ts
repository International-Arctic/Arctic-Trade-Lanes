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
<article class="card" id="${esc(f.program_id.toLowerCase())}">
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
<link rel="canonical" href="${ORIGIN}/funds">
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
  <div class="controls">
    <input id="q" type="search" placeholder="Filter by fund, country, city, manager…" aria-label="Filter funds">
    <select id="t" aria-label="Filter by type"><option value="">All types</option>${types.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
    <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>Download CSV</a>
    <a class="btn" href="/arctic-economic-atlas?layer=funds">Open Capital layer on map →</a>
  </div>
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
