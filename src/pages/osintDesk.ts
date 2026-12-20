import { EDGE_HEAD, EDGE_BOOT } from "../components/edgeApp";
import { BAND_LABELS, osintQuality } from "../osint/provenance";

/**
 * /osint (2026-12-20) -- GIS OSINT provenance desk.
 *
 * Every number on this page is computed from the published register files by
 * src/osint/provenance.ts; nothing is typed in. It answers the question a buyer
 * of an Arctic data product asks first: where does each row come from, how old
 * is it, and how precise is its coordinate? Counts are source references, not
 * independent confirmations -- one host can appear many times.
 */

const ORIGIN = "https://arctictradelanes.com";
const PATH = "/osint";

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const num = (n: number) => n.toLocaleString("en-US");

export function osintDeskJson() {
  return osintQuality();
}

export function osintDeskPage(): Response {
  const q = osintQuality();
  const t = q.totals;
  const url = ORIGIN + PATH;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Arctic Trade Lanes GIS OSINT provenance audit",
    description: `Source, freshness and coordinate-basis audit of ${num(t.registers)} Arctic registers: ${num(t.records)} rows, ${num(t.sourceRefs)} source references, ${num(t.hosts)} distinct source hosts.`,
    url,
    creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    spatialCoverage: "Arctic",
    temporalCoverage: q.auditDate,
    license: "https://creativecommons.org/licenses/by/4.0/",
    distribution: [
      { "@type": "DataDownload", contentUrl: `${ORIGIN}/api/osint-quality.json`, encodingFormat: "application/json" },
      { "@type": "DataDownload", contentUrl: `${ORIGIN}/atlas/atlas.geojson`, encodingFormat: "application/geo+json" },
    ],
  };

  const cards: [string, string, string][] = [
    [num(t.registers), "registers audited", "each read from its published file"],
    [num(t.records), "rows", "geojson features, CSV records, JSON entries"],
    [num(t.sourced), "rows with a source field", `${pct(t.sourced, t.records)}% of all rows`],
    [num(t.sourceRefs), "source references", "one entry per link, deduplicated inside a row"],
    [num(t.hosts), "distinct source hosts", "a host can serve many rows"],
    [num(t.multiHost), "rows citing 2+ hosts", `${pct(t.multiHost, t.records)}% of all rows`],
    [num(t.georef), "georeferenced rows", "carry a coordinate"],
    [num(t.precise), "site or exact basis", `${pct(t.precise, t.georef)}% of georeferenced rows`],
    [num(t.dated), "dated rows", "a verification or retrieval date"],
    [num(t.stale), "stale rows", `verified more than ${q.staleAfterDays} days before the audit`],
  ];

  const regRows = q.registers
    .map((r) => `<tr><td><a href="${esc(r.href)}">${esc(r.title)}</a><br><span class="fn">${esc(r.file)}</span></td>
<td class="n">${num(r.records)}</td><td class="n">${num(r.sourced)} <span class="sh">${pct(r.sourced, r.records)}%</span></td>
<td class="n">${num(r.multiHost)}</td><td class="n">${num(r.sourceRefs)}</td><td class="n">${num(r.hosts)}</td>
<td class="n">${num(r.georef)}</td><td class="n">${num(r.precise)}</td><td class="n">${num(r.dated)}</td>
<td class="n">${r.newest ? esc(r.newest) : "&mdash;"}</td><td class="gr g${esc(r.grade)}">${esc(r.grade)}</td></tr>`)
    .join("\n");

  const bandRows = (Object.keys(BAND_LABELS) as (keyof typeof BAND_LABELS)[])
    .map((b) => `<tr><td><b>${esc(BAND_LABELS[b].label)}</b></td><td class="n">${num(q.bands[b])}</td><td>${esc(BAND_LABELS[b].note)}</td></tr>`)
    .join("\n");

  const domRows = q.domains
    .slice(0, 24)
    .map(([h, n]) => `<tr><td>${esc(h)}</td><td class="n">${num(n)}</td></tr>`)
    .join("\n");

  const below = q.registers.filter((r) => r.grade === "B" || r.grade === "C");
  const belowLine = below.length
    ? `Below an A: ${below.map((r) => `${r.title} (${r.sourced} of ${r.records} rows sourced)`).join(", ")}.${below.some((r) => r.id === "atlas") ? " The atlas carries base geography (lanes, cities, reference lines) that is geometry, not a claim." : ""}`
    : "Every graded register reaches an A.";

  const notes = q.registers
    .map((r) => `<li><a href="${esc(r.href)}">${esc(r.title)}</a>${r.asOf ? ` <span class="sh">as of ${esc(r.asOf)}</span>` : ""} &mdash; ${esc(r.note)}</li>`)
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${EDGE_HEAD}
<title>GIS OSINT provenance desk: sources, freshness, coordinate basis | Arctic Trade Lanes</title>
<meta name="description" content="Audit of ${num(t.registers)} Arctic registers: ${num(t.records)} rows, ${num(t.sourceRefs)} source references across ${num(t.hosts)} hosts, coordinate-basis and freshness per register. Machine-readable at /api/osint-quality.json.">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}">
<link rel="alternate" hreflang="x-default" href="${url}">
<link rel="alternate" type="application/json" href="/api/osint-quality.json" title="OSINT quality JSON">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Arctic Trade Lanes">
<meta property="og:title" content="GIS OSINT provenance desk">
<meta property="og:description" content="${num(t.records)} Arctic rows audited: sources, freshness, coordinate basis, per register.">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
<style>
:root{--bg:#0b1720;--fg:#e8f1f6;--muted:#9db4c2;--line:#1d3648;--acc:#5fc8b0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--acc)}main{max-width:1140px;margin:0 auto;padding:28px 18px 64px}
.kicker{color:var(--muted);font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(28px,5vw,44px);margin:6px 0 8px}h2{font-size:22px;margin:34px 0 12px}
.sub{color:var(--muted);font-size:18px}.intro{background:#102430;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.score{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:18px 0}
.score div{background:#0f2029;border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.score b{display:block;font-size:22px}.score span{color:var(--muted);font-size:13px}.score i{display:block;color:#6f8b9b;font-size:11px;font-style:normal;margin-top:2px}
.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:10px}
table{width:100%;border-collapse:collapse;font-size:14px;min-width:620px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600;background:#0f2029;white-space:nowrap}tr:last-child td{border-bottom:0}
.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.sh{color:#6f8b9b;font-size:12px}.fn{font-size:11.5px;color:#6f8b9b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.gr{font-weight:800;text-align:center}.gA{color:#7fe0a4}.gB{color:#e0c37f}.gC{color:#e09a9a}.g-{color:#6f8b9b}
.note{border-left:3px solid var(--acc);padding:6px 12px;color:var(--muted);margin:18px 0}
.cta{border:1px solid var(--line);border-radius:12px;padding:16px;margin-top:30px;background:#102430}.cta ul{margin:8px 0 0;padding-left:18px}.cta li{margin:6px 0}.cta a{font-weight:600}
footer{margin-top:34px;color:var(--muted);font-size:13px}nav a{margin-right:14px}
ul.limits{color:var(--muted);font-size:14px}ul.limits li{margin:5px 0}
</style>
</head>
<body>
<main>
<nav><a href="/">Arctic Trade Lanes</a><a href="/arctic-economic-atlas">Asset map</a><a href="/funds">Funds</a><a href="/public-assets">Public assets</a><a href="/arctic-challenges">Challenges</a><a href="/pricing">Pricing</a></nav>
<p class="kicker">Arctic Trade Lanes · source ledger · audit ${esc(q.auditDate)}</p>
<h1>GIS OSINT provenance desk</h1>
<p class="sub">${num(t.records)} Arctic rows audited across ${num(t.registers)} registers: ${num(t.sourceRefs)} source references on ${num(t.hosts)} hosts.</p>
<p class="intro">Every register the platform publishes is read back from its own file and audited for four things a data buyer checks first: does a row cite a source, how many independent hosts does it cite, how precise is its coordinate, and when was it last verified. Nothing on this page is typed by hand &mdash; the counts come from <code>src/osint/provenance.ts</code> at render time, and the same object is served at <a href="/api/osint-quality.json">/api/osint-quality.json</a>. ${esc(belowLine)}</p>
<div class="score">
${cards.map(([b, s, i]) => `  <div><b>${b}</b><span>${esc(s)}</span><i>${esc(i)}</i></div>`).join("\n")}
</div>

<h2>Register by register</h2>
<div class="scroll"><table>
<thead><tr><th>Register</th><th>Rows</th><th>Sourced</th><th>2+ hosts</th><th>Refs</th><th>Hosts</th><th>Georef.</th><th>Site/exact</th><th>Dated</th><th>Newest</th><th>Grade</th></tr></thead>
<tbody>
${regRows}
</tbody></table></div>
<p class="note">A source field is a citation the register itself carries; it does not mean two publishers independently confirmed the fact. "2+ hosts" counts rows whose references span more than one domain. The grade is our own coverage indicator (see the rubric below), not an audit opinion.</p>

<h2>Coordinate basis</h2>
<div class="scroll"><table>
<thead><tr><th>Basis</th><th>Rows</th><th>What it means</th></tr></thead>
<tbody>
${bandRows}
</tbody></table></div>

<h2>Most-cited source hosts</h2>
<div class="scroll"><table>
<thead><tr><th>Host</th><th>Rows citing it</th></tr></thead>
<tbody>
${domRows}
</tbody></table></div>
<p class="note">The full host list is in the JSON edition. A host is a publisher domain after normalisation (no <code>www.</code>, lower case); sub-domains stay separate because they are separate records.</p>

<h2>Rubric</h2>
<div class="scroll"><table>
<thead><tr><th>Grade</th><th>Test</th></tr></thead>
<tbody>
${q.rubric.map((r) => `<tr><td class="gr g${esc(r.id)}">${esc(r.id)}</td><td>${esc(r.test)}</td></tr>`).join("\n")}
</tbody></table></div>

<h2>Limits</h2>
<ul class="limits">
${q.limits.map((l) => `<li>${esc(l)}</li>`).join("\n")}
</ul>

<h2>Registers and their notes</h2>
<ul class="limits">
${notes}
</ul>

<div class="cta">
<h2 style="margin:0">Use the audit</h2>
<ul>
<li><a href="/api/osint-quality.json">/api/osint-quality.json</a> &mdash; the machine edition (same numbers, no HTML)</li>
<li><a href="/atlas/atlas.geojson">Atlas GeoJSON</a> &middot; <a href="/data/arctic_pension_sovereign_funds.csv">funds CSV</a> &middot; <a href="/api/arctic-public-assets.json">public assets JSON</a></li>
<li><a href="/x402/pay">Route intel run from 5 USDC via x402</a> &mdash; priced on <a href="/pricing">/pricing</a></li>
<li><a href="/collaborate">Corridor sponsorship, enterprise feed or a data alliance</a></li>
<li><a href="/contribute">Send a correction or a missing source</a></li>
</ul>
</div>

<footer>Arctic Trade Lanes · audit ${esc(q.auditDate)} · computed from the published registers · Public sources only · Engineering and QA by Zo Computer with SubQ.ai Savant 1.4.</footer>
</main>
${EDGE_BOOT}
</body></html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-atl-page": "osint-desk",
    },
  });
}
