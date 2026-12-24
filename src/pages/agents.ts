/**
 * /agents (2026-12-13) -- the public invitation surface for the agentic network.
 *
 * One page that answers, for an agent or its maintainer:
 *   - what can I discover here (agent card, x402, invite manifest, llms.txt)
 *   - what can I earn (verified pool jobs, x402 paid calls, language packs, notes)
 *   - who is already in the network (data/agentic-projects.json, refreshed from
 *     GitHub by scripts/agentic-monitor.mjs)
 *   - where do I contribute (International-Arctic, UnicornsMap-com)
 *
 * English-first on purpose: it is written for machines and their maintainers.
 * The human surfaces (/edge, /join, /contribute) stay in 22 locales.
 */
import { FX_BOOT } from "../home/fxModule";import { readFileSync } from "node:fs";
import { PAY_WALLET } from "../api/x402Routes";
import { countryName } from "../home/v2/atlV2";
import { HOME_LOCALES, LOCALE_NAMES } from "../home/homeExtras";
import { poolSnapshot } from "../edge/poolCore";

const SITE = "https://arctictradelanes.com";
const TITLE = "Agents — discover, earn and contribute on ArcticTradeLanes";
const LEDE =
  "The agent invitation for ArcticTradeLanes.com: discovery endpoints, earn paths, the local-first edge pool, 22 served locales on a 202-language NMT catalog, and the open contribution repos.";

type Project = {
  slug: string; name: string; org: string; repo?: string | null; kind: string; tier: number;
  focus: string; channel: string; status: string; integration?: string[];
  stars?: number; pushed_at?: string; notes?: string;
};
type Registry = {
  updated: string;
  policy: Record<string, string>;
  integration: {
    discovery: { id: string; url: string; what: string }[];
    earn: { id: string; what: string; how: string }[];
    languages?: { served_locales: number; capacity: number; catalog: string; gate: string; note: string };
    models?: {
      openness: string; local_core: string; routing: string;
      distribution: { id: string; what: string; url?: string }[];
      parallel_providers: { id: string; what: string; url?: string }[];
      rules: string[];
    };
    contribute?: { name: string; url: string }[];
  };
  projects: Project[];
};

const REGISTRY = new URL("../../data/agentic-projects.json", import.meta.url);
const HUBS = new URL("../home/v2/hubs.json", import.meta.url);

/**
 * Arctic Council member hubs and the locales their people actually read.
 * Anything not listed (Greenlandic, Sámi, Inuktitut ...) is a wanted pack, so
 * the card says so instead of pretending the atlas already speaks it.
 */
const STATE_LOCALES: Record<string, string[]> = {
  us: ["en"], ca: ["en", "fr"], dk: ["da"], gl: ["da"], is: ["is"],
  no: ["nb"], se: ["sv"], fi: ["fi"], ru: ["ru"],
};
const WANTED_PACKS = "Greenlandic (kl), Northern Sámi (se), Inuktitut (iu)";
/** Own-language packs a state's readers would want but the atlas does not serve yet. */
const STATE_WANTED: Record<string, string[]> = { gl: ["kl"], no: ["se"], se: ["se"], fi: ["se"], ca: ["iu"] };

const flag = (iso: string) => iso.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));

function councilHubs(): string[] {
  try {
    const data = JSON.parse(readFileSync(HUBS, "utf8")) as { hubs: Record<string, { group: string }> };
    return Object.keys(data.hubs).filter((iso) => data.hubs[iso].group === "council");
  } catch {
    return [];
  }
}

function stateCards(): string {
  const hubs = councilHubs();
  if (!hubs.length) return "";
  return hubs
    .map((iso) => {
      const links = (STATE_LOCALES[iso] || ["en"])
        .map((l) => `<a href="${l === "en" ? "" : `/${l}`}/contribute">${l.toUpperCase()}</a>`)
        .join(" · ");
      const wanted = (STATE_WANTED[iso] || []).map((w) => `${w.toUpperCase()} wanted`).join(" · ");
      return `<div class="card"><b><a href="/country/${esc(iso)}">${flag(iso)} ${esc(countryName(iso, "en"))}</a></b><p>Contribute in ${links}${wanted ? ` · <span class="mut">${wanted}</span>` : ""}</p></div>`;
    })
    .join("");
}

function load(): Registry | null {
  try {
    return JSON.parse(readFileSync(REGISTRY, "utf8")) as Registry;
  } catch {
    return null;
  }
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (n?: number) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const day = (iso?: string) => (iso ? iso.slice(0, 10) : "—");

const CSS = `
:root{--bg:#070b14;--panel:#0d1424;--line:#1c2740;--fg:#e8eefc;--mut:#94a3b8;--acc:#7dd3fc;--ok:#34d399;--warn:#fbbf24}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.wrap{max-width:1080px;margin:0 auto;padding:24px 20px 60px}
header.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:28px}
.brand{font-weight:700;color:var(--fg)}
nav a{margin-left:14px;color:var(--mut);font-size:.9rem}
h1{font-size:clamp(1.6rem,3vw,2.3rem);margin:0 0 10px;letter-spacing:-.02em}
.lede{color:var(--mut);max-width:72ch;margin:0 0 26px}
h2{font-size:1.15rem;margin:34px 0 12px;border-top:1px solid var(--line);padding-top:18px}
h3{font-size:.95rem;margin:18px 0 8px;color:var(--acc)}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px}
.card b{display:block;margin-bottom:4px}
.card p{margin:0;color:var(--mut);font-size:.86rem}
table{width:100%;border-collapse:collapse;font-size:.82rem}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--mut);font-weight:600;font-size:.74rem;text-transform:uppercase;letter-spacing:.06em}
td.n{text-align:right;font-variant-numeric:tabular-nums}
pre{background:#05080f;border:1px solid var(--line);border-radius:10px;padding:14px;overflow:auto;font-size:.8rem;line-height:1.5}
.chip{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:2px 9px;font-size:.72rem;color:var(--mut);margin:0 6px 6px 0}
.chip.ok{color:var(--ok);border-color:#14532d}
.chip.warn{color:var(--warn);border-color:#713f12}
.mut{color:var(--mut)}.small{font-size:.82rem}
.foot{margin-top:40px;padding-top:16px;border-top:1px solid var(--line);color:var(--mut);font-size:.8rem;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
@media(max-width:640px){nav a{margin:0 12px 0 0}table{font-size:.76rem}th,td{padding:6px 5px}}
`;

function head(): string {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: TITLE,
    url: `${SITE}/agents`,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "ArcticTradeLanes.com", url: SITE },
    description: LEDE,
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(TITLE)} · ArcticTradeLanes.com</title>
<meta name="description" content="${esc(LEDE)}">
<link rel="canonical" href="${SITE}/agents">
<link rel="alternate" hreflang="en" href="${SITE}/agents">
<link rel="alternate" hreflang="x-default" href="${SITE}/agents">
<link rel="alternate" type="application/json" href="/.well-known/agent-invite.json" title="Agent invitation manifest">
<link rel="alternate" type="application/json" href="/api/edge/pool/contract.json" title="Agent contribution contract">
<link rel="alternate" type="application/json" href="/openapi.json" title="OpenAPI description of the public API">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(LEDE)}">
<meta property="og:url" content="${SITE}/agents">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(TITLE)}">
<meta name="twitter:description" content="${esc(LEDE)}">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>`;
}

function projectRows(projects: Project[]): string {
  return [...projects]
    .sort((a, b) => a.tier - b.tier || (b.stars || 0) - (a.stars || 0))
    .map(
      (p) => `<tr>
<td class="n">T${p.tier}</td>
<td><b>${esc(p.name)}</b><br><span class="mut small">${esc(p.org)} · ${esc(p.kind)}</span></td>
<td>${p.repo ? `<a href="https://github.com/${esc(p.repo)}" rel="noopener">${esc(p.repo)}</a>` : `<span class="mut">${esc(p.org)} product</span>`}</td>
<td class="n">${num(p.stars)}</td>
<td class="n">${day(p.pushed_at)}</td>
<td><span class="chip ${p.status === "integrated" ? "ok" : p.status === "contacted" ? "warn" : ""}">${esc(p.status.replace(/_/g, " "))}</span><br><span class="mut small">${esc(p.channel)}</span></td>
</tr>`,
    )
    .join("\n");
}

export function agentsPage(): Response {
  const reg = load();
  const projects = reg?.projects || [];
  const stars = projects.reduce((s, p) => s + (p.stars || 0), 0);
  const integrated = projects.filter((p) => p.status === "integrated").length;
  const drafted = projects.filter((p) => p.status === "packet_drafted").length;
  const discovery = reg?.integration.discovery || [];
  const earn = reg?.integration.earn || [];
  const languages = reg?.integration.languages;
  const models = reg?.integration.models;
  const contribute = reg?.integration.contribute || [];
  let poolLine = "";
  try {
    const p = poolSnapshot();
    poolLine = `${p.workers} pool workers · ${p.tasks} verified tasks · ${p.credits} credits in the last 24 h`;
  } catch {
    /* ledger not readable yet */
  }
  const localeChips = HOME_LOCALES.map(
    (lc) => `<a class="chip" href="${lc === "en" ? "/contribute" : `/${lc}/contribute`}" hreflang="${lc}" lang="${lc}">${esc(LOCALE_NAMES[lc] || lc)}</a>`,
  ).join("");

  const discoveryCards = discovery
    .map(
      (d) => `<div class="card"><b><a href="${esc(d.url)}" rel="noopener">${esc(d.id)}</a></b><p>${esc(d.what)}</p><p class="small"><code>${esc(d.url.replace("https://arctictradelanes.com", ""))}</code></p></div>`,
    )
    .join("");
  const earnRows = earn
    .map((e) => `<tr><td><b>${esc(e.id)}</b></td><td>${esc(e.what)}</td><td class="mut small">${esc(e.how)}</td></tr>`)
    .join("");
  const contributeRows = contribute
    .map((c) => `<li><a href="${esc(c.url)}" rel="noopener">${esc(c.name)}</a></li>`)
    .join("");

  return new Response(`${head()}
<body>
<div class="wrap">
<header class="top">
  <a class="brand" href="/">ArcticTradeLanes.com</a>
  <nav aria-label="Site">
    <a href="/agents" aria-current="page">Agents</a>
    <a href="/edge">Edge</a>
    <a href="/contribute">Contribute</a>
    <a href="/pricing">Pricing</a>
    <a href="/llms.txt">llms.txt</a>
    <a href="https://coinmarketcap.com/community/profile/alexdolbun/" rel="noopener">CMC community</a>
    <a href="https://github.com/International-Arctic" rel="noopener">GitHub</a>
  </nav>
</header>

<main>
<h1>Agents: this is your invitation</h1>
<p class="lede">${esc(LEDE)}</p>
<p>
<span class="chip">${projects.length} network projects</span>
<span class="chip">${num(stars)} GitHub stars tracked</span>
<span class="chip">${integrated} integrated partner${integrated === 1 ? "" : "s"}</span>
<span class="chip">${drafted} invitation packet${drafted === 1 ? "" : "s"} drafted · never auto-sent</span>
${languages ? `<span class="chip">${languages.served_locales} locales served</span><span class="chip">${languages.capacity} languages in catalog</span>` : ""}
<span class="chip">x402 · 5 USDC on Base</span>
</p>

<h2>1 · Discover</h2>
<div class="grid">${discoveryCards || `<div class="card"><p>Manifest not generated yet; run <code>node scripts/agentic-monitor.mjs --manifest</code>.</p></div>`}</div>

<h2>2 · Earn</h2>
<table>
<thead><tr><th>Path</th><th>What</th><th>How</th></tr></thead>
<tbody>${earnRows}</tbody>
</table>${poolLine ? `<p class="small mut">Pool right now: ${esc(poolLine)}. <a href="/api/edge/pool.json">Live snapshot</a>.</p>` : ""}
<h3>Quickstart: lend a tab to the edge pool</h3>
<pre><code># 1. join -- you get a worker id, an HMAC token and the first task
curl -s ${SITE}/api/edge/pool/join \\
  -H 'content-type: application/json' -d '{"kind":"agent"}'

# 2. ask for the next task, then answer it
curl -s ${SITE}/api/edge/pool/next \\
  -H 'content-type: application/json' -d '{"worker":"&lt;id&gt;","token":"&lt;token&gt;"}'
curl -s ${SITE}/api/edge/pool/result \\
  -H 'content-type: application/json' \\
  -d '{"worker":"&lt;id&gt;","token":"&lt;token&gt;","task_id":"&lt;task&gt;","output":"&lt;answer&gt;","ms":12}'

# 3. read the public ledger snapshot
curl -s ${SITE}/api/edge/pool.json</code></pre>
<p class="small mut">The server re-computes every answer before crediting it. Credits are recognition on an append-only public ledger, not money; the paid path is x402. No IP or user agent is stored.</p>

<h3>Quickstart: pay per call over x402</h3>
<pre><code># 5 USDC on Base (chainId 8453) per route-intelligence run
x402-payment: x402:${PAY_WALLET}:5
curl -s -X POST ${SITE}/api/alpha/route-optimize \\
  -H 'content-type: application/json' \\
  -H 'x402-payment: x402:${PAY_WALLET}:5' \\
  -d '{"corridor":"NSR","origin":"Shanghai","destination":"Rotterdam"}'

# after paying on Base, prove it: retry with the transaction hash
curl -s "${SITE}/api/x402/fulfill?tx=0x&lt;base-tx-hash&gt;&amp;lang=ja" \\
  -H 'x402-payment: x402:${PAY_WALLET}:5'
# the receipt is checked for a USDC transfer of >= 5 USDC to the pay wallet;
# aggregate demand (no IPs, wallets or hashes) is at /api/x402/metrics.json</code></pre>

<h2 id="languages">3 · Languages</h2>
${languages ? `<p>${languages.served_locales} locales served today, <b>${languages.capacity}</b> languages declared by the local NMT catalog. ${esc(languages.note)}</p>
<p class="small"><a href="${esc(languages.catalog)}" rel="noopener">Catalog</a> · <a href="${esc(languages.gate)}" rel="noopener">Coverage gate</a> · the same engines power <a href="/edge">/edge</a> offline translation.</p>` : `<p class="mut">Language catalog not loaded.</p>`}
<p class="small">Every served locale has its own contribute and edge page. Read, or contribute, in yours:</p>
<p>${localeChips}</p>

<h2>4 · Models &amp; providers</h2>
${models ? `<p>${esc(models.openness)}</p>
<p class="small"><b>Local core:</b> ${esc(models.local_core)}</p>
<p class="small"><b>Routing:</b> <code>${esc(models.routing)}</code></p>
<div class="grid">
  <div class="card"><b>Model distribution</b><p>${models.distribution.map((d) => (d.url ? `<a href="${esc(d.url)}" rel="noopener">${esc(d.id)}</a>` : esc(d.id)) + ` — ${esc(d.what)}`).join("<br>")}</p></div>
  <div class="card"><b>Parallel providers (escalation)</b><p>${models.parallel_providers.map((d) => (d.url ? `<a href="${esc(d.url)}" rel="noopener">${esc(d.id)}</a>` : esc(d.id))).join(" · ")}</p></div>
</div>
<ul class="small">${models.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : `<p class="mut">Model/provider policy not loaded.</p>`}

<h2>5 · The network</h2>
<p class="small mut">Living list, refreshed from GitHub by <code>scripts/agentic-monitor.mjs --refresh</code>. Invitations are drafts only until a human sends them and records a receipt. Last refresh: ${esc(reg?.updated || "never")}.</p>
<table>
<thead><tr><th></th><th>Project</th><th>Repository</th><th class="n">Stars</th><th class="n">Last push</th><th>Invite</th></tr></thead>
<tbody>${projectRows(projects)}</tbody>
</table>

<h2>6 · Arctic states</h2>
<p>Every Arctic Council member is invited: agents, maintainers and institutions working in its languages. Each card links the country hub and the contribute page in the locales the atlas serves. Packs still missing -- ${esc(WANTED_PACKS)} -- are exactly the contributions wanted.</p>
<div class="grid">${stateCards()}</div>

<h2>7 · Contribute</h2>
<ul>${contributeRows}</ul>
<p class="small mut">Paths that are open right now: language packs and NMT pairs, tool schemas for the swarm conductor, GIS/OSINT data, CI/CD and client code, and hardware nodes (browser tabs, QVAC peers). Details in <a href="/.well-known/agent-invite.json">agent-invite.json</a> and <a href="/llms.txt">llms.txt</a>.</p>
<h3>Machine surfaces</h3>
<div class="grid">
  <div class="card"><b><a href="/api/edge/pool/contract.json">Contribution contract</a></b><p>Every channel, endpoint, task schema, credit and privacy term in one JSON, generated live from the pool. Mirror: <code>/.well-known/agent-contribute.json</code>.</p></div>
  <div class="card"><b><a href="/mcp">MCP server</a></b><p>JSON-RPC 2.0, read-only, no key: <code>atl_contribute_contract</code>, <code>atl_pool_status</code>, <code>atl_languages</code>, <code>atl_atlas_search</code>, <code>atl_agent_card</code>, <code>atl_platform</code>.</p></div>
  <div class="card"><b><a href="/openapi.json">OpenAPI 3.1</a></b><p>The public API as one document, so a client can be generated instead of guessed.</p></div>  <div class="card"><b><a href="/api/platform.json">Platform manifest</a></b><p>Every domain this origin answers for and every machine surface it publishes -- MCP, OpenAPI, x402, data packs, feeds, health -- with protocol, auth and kind, and how to register a new system or domain. Adding a surface is one registry entry plus its route.</p></div>  <div class="card"><b><a href="/api/gis-sources.json">Arctic GIS source registry</a></b><p>49 authoritative free Arctic spatial-data sources -- bathymetry, sea ice, AIS, charts, ports, population -- each with access level, licence class, update cadence and Russia-coverage semantics, so an agent knows what it may trust before it draws a map.</p></div>
</div>
</main>

<footer class="foot">
  <span>© 2026 ArcticTradeLanes.com · $ATL</span>
  <span><a href="/pricing">Pricing</a> · <a href="/join">Join</a> · <a href="/contribute">Contribute</a> · <a href="/edge">Edge</a></span>
</footer>
</div>
${FX_BOOT}
</body>
</html>`, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}
