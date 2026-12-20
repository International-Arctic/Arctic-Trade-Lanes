/**
 * CONDUCTOR-20261220 -- /conductor, the platform control deck.
 *
 * One page that composes the surfaces the platform already runs into six
 * lanes (GIS, capital, edge/hardware, onchain, languages, payments) and states
 * honestly what is autonomous and what still needs a human signature.
 *
 * Every number is read at render time from the same registers the rest of the
 * site serves -- no figure is typed into this file. The machine edition is
 * /api/conductor.json, built from the same function so the deck and the JSON
 * cannot drift.
 *
 * EN-only for now: the copy is a control-room read for operators. The human
 * surfaces it links to stay in their 28 locale editions.
 */
import { readFileSync, statSync } from "node:fs";
import { shell, V2_LOCALES } from "../home/v2/atlV2";
import { HOME_LOCALES, LOCALE_NAMES } from "../home/homeExtras";
import { communityChallenges } from "./arcticCommunityChallenges";
import { arcticUniversities } from "./arcticUniversities";
import { fundsJson } from "./fundsMap";
import { poolSnapshot, CREDITS, HOURLY_CREDIT_CAP } from "../edge/poolCore";
import { onchainRegistry } from "./onchain";
import { SURFACES, DOMAINS } from "../platform/registry";

const ORIGIN = "https://arctictradelanes.com";
const GH = "https://github.com/International-Arctic";
/** The newest mtime among the sources this deck reads: the honest "updated" date. */
const SITE_UPDATED = (() => {
  let newest = 0;
  for (const f of ["conductor.ts", "../../data/agentic-projects.json", "../../data/commercial-offers.json", "../../atlas.manifest.json"]) {
    try { const m = statSync(new URL(f, import.meta.url)).mtimeMs; if (m > newest) newest = m; } catch { /* unreadable source: keep the others */ }
  }
  return newest ? new Date(newest).toISOString().slice(0, 10) : "2026-12-20";
})();

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const readJson = <T,>(rel: string, fallback: T): T => {
  try { return JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8")) as T; } catch { return fallback; }
};

type LadderSku = { id: string; name: string; price: number; currency: string; runs: number; days?: number; badge?: string };
type Project = { slug: string; name: string; org: string; kind: string; tier: number; status: string; focus: string; repo?: string | null; stars?: number | null };
type AgenticRegistry = { updated?: string; projects: Project[] };
type AtlasManifest = { generated?: string; layer_counts?: Record<string, number> };

const ATLAS = readJson<AtlasManifest>("../../atlas.manifest.json", {});
const AGENTS = readJson<AgenticRegistry>("../../data/agentic-projects.json", { projects: [] });
const OFFERS = readJson<{ ladder?: { updated?: string; skus?: LadderSku[] }; settlement?: { asset?: string; network?: string; payTo?: string; bankr?: { url?: string } } }>("../../data/commercial-offers.json", {});
const FX = readJson<{ as_of?: string; rates?: Record<string, number>; sources?: string[] }>("../home/fx.data.json", {});

const SKUS = OFFERS.ladder?.skus ?? [];
const LAYER = ATLAS.layer_counts ?? {};
const INFRA_TOTAL = ["ports", "shipyards", "airports", "industry", "rail", "tankers", "icebreakers", "rescue", "lanes"].reduce((n, k) => n + (LAYER[k] || 0), 0);

/** The deck's numbers, computed once. Pure reads: safe to call per request. */
export function conductorData() {
  const funds = fundsJson();
  const aumBn = funds.reduce((n, f) => n + (f.aum_usd_bn || 0), 0);
  const chal = communityChallenges();
  const uni = arcticUniversities();
  const pool = poolSnapshot();
  const chain = onchainRegistry();
  const jobs = Object.entries(CREDITS).map(([kind, credits]) => ({ kind, credits }));
  const projects = AGENTS.projects ?? [];
  const byStatus = projects.reduce<Record<string, number>>((m, p) => ((m[p.status] = (m[p.status] || 0) + 1), m), {});
  const byKind = projects.reduce<Record<string, number>>((m, p) => ((m[p.kind] = (m[p.kind] || 0) + 1), m), {});
  return {
    updated: new Date().toISOString(),
    site_updated: SITE_UPDATED,
    atlas: { generated: ATLAS.generated ?? null, layers: LAYER, infrastructure_records: INFRA_TOTAL },
    capital: { institutions: funds.length, disclosed_aum_usd_bn: Number(aumBn.toFixed(1)), disclosed_aum_usd_t: Number((aumBn / 1000).toFixed(2)) },
    challenges: { ...chal.counts, inputs: chal.inputs, as_of: chal.as_of },
    universities: { universities: uni.counts.universities, countries: uni.counts.countries, named_people: uni.counts.named_people, sources: uni.counts.sources },
    edge: {
      window_hours: pool.window_hours, workers: pool.workers, tasks: pool.tasks, credits: pool.credits, bytes: pool.bytes,
      by_kind: pool.by_kind, jobs, hourly_credit_cap: HOURLY_CREDIT_CAP,
      contract: `${ORIGIN}/api/edge/pool/contract.json`,
      note: "Credits are recognition, never money. Every answer is recomputed server-side before it is credited.",
    },
    onchain: {
      tokens: chain.tokens.map((t) => ({ symbol: t.symbol, chain: t.chain, status: t.status, contract: t.contract })),
      venues: chain.venues.map((v) => ({ name: v.name, chain: v.chain, status: v.status })),
      pools: chain.pools.length,
      settlement: { ...chain.settlement, asset: OFFERS.settlement?.asset ?? "USDC", network: OFFERS.settlement?.network ?? "Base" },
      page: `${ORIGIN}/onchain`,
    },
    languages: {
      home_locales: HOME_LOCALES.length,
      v2_locales: V2_LOCALES.length,
      rtl: ["ar"],
      fx_currencies_baked: Object.keys(FX.rates ?? {}).length + (FX.rates?.EUR ? 0 : 1),
      fx_as_of: FX.as_of ?? null,
      fx_sources: FX.sources ?? [],
    },
    payments: {
      skus: SKUS.map((s) => ({ id: s.id, name: s.name, price: s.price, currency: s.currency, runs: s.runs, days: s.days ?? null, badge: s.badge ?? "" })),
      ladder_updated: OFFERS.ladder?.updated ?? null,
      settlement: chain.settlement,
    },
    swarm: { projects: projects.length, by_status: byStatus, by_kind: byKind, registry_updated: AGENTS.updated ?? null },
    platform: { domains: DOMAINS.map((d) => ({ host: d.host, role: d.role })), surfaces: SURFACES.length, manifest: `${ORIGIN}/api/platform.json` },
  };
}

const AUTONOMOUS = [
  { t: "Registers rebuild from their own scripts", d: "Funds, universities, challenges, the atlas and the brand registry are generated from source files with --check drift gates. A stale count fails a gate instead of shipping.", h: "/api/funds.json" },
  { t: "FX snapshot refreshes and degrades honestly", d: "ECB (+ Bank of Russia for RUB/AED) is fetched server-side, cached 6 h in memory and on disk; when the feed is unreachable the dated baked table is served and labelled stale. No rate is ever invented.", h: "/api/atl-fx" },
  { t: "Edge jobs are verified before they are credited", d: "The browser tab hashes 64 KiB chunks, flags English leaks in locale files or boxes map pins. The server recomputes every answer; a single worker's claim is only a report until a second worker agrees.", h: "/api/edge/pool/contract.json" },
  { t: "Repeat traffic skips disk and the CPU", d: "HTML is served from the in-RAM vault with ETag/304 and precompressed bodies; dynamic pages pass through a render cache. The latency budget is network RTT, not rendering.", h: "/api/health" },
  { t: "Challenge probes solve what can be solved", d: "The solver recomputes answers from registers already published here and records the exact command; unsolved rows stay open with an acceptance test.", h: "/arctic-challenges" },
  { t: "Every page advertises its own map", d: "Hreflang clusters, sitemaps and machine JSON are generated from the same render, so a new surface cannot silently miss the index.", h: "/sitemap-index.xml" },
];

const SIGNED = [
  { t: "Moving money", d: "An x402 run settles only when the payer's wallet signs the USDC transfer. The platform verifies and fulfils; it cannot sign for anyone." },
  { t: "Publishing outside the platform", d: "Posts to X and emails go out as drafts a human sends. Outreach is drafts-only by policy." },
  { t: "Minting or listing a token", d: "$ATL is a concept. It is not minted, not listed, not for sale. $UM on Base is UnicornsMap's token, listed here as a peer." },
  { t: "Moderating contributions", d: "Field notes and corrections land in a private pending queue; a human approval publishes them to the open feed." },
  { t: "Spending on ads or model credits", d: "Paid inventory and inference burn are budget decisions, not autonomous ones." },
  { t: "Signing partnerships", d: "Corridor, data and sponsorship agreements are negotiated and signed by the operator, not by a loop." },
];

const ENGINES = [
  { t: "Route intelligence (x402)", d: "Paid runs answer from the atlas and settle in USDC on Base; multi-run SKUs are prepaid passes redeemed run by run.", h: "/x402/pay", m: "/.well-known/x402.json" },
  { t: "Advertising", d: "Labelled placements read by Arctic business readers across the locale editions; inventory is one config, never disguised as content.", h: "/advertise", m: "/ads.txt" },
  { t: "Partner sprint", d: "Exchange currencies (backlinks, reviews, traffic, pages & data) plus co-published dossiers for the 2026-2036 programme.", h: "/partners", m: "/api/platform.json" },
  { t: "Data licensing", d: "Atlas and capital registers as JSON, GeoJSON and CSV with a named licence, for teams that would rather buy than scrape.", h: "/pricing", m: "/arctic-economic-atlas" },
  { t: "Sponsored challenges", d: "Institutions post a problem with an acceptance test and a reward they fund; solvers submit through the challenge board.", h: "/arctic-challenges#platform", m: "/api/arctic-community-challenges.json" },
  { t: "Hardware pool", d: "Visitors lend spare compute for verified micro-jobs. Credits are recognition, not money; the paid path stays on x402.", h: "/edge", m: "/api/edge/pool/contract.json" },
];

function laneCard(id: string, kicker: string, title: string, stat: string, sub: string, links: [string, string][], tone: string): string {
  return `<article class="cd-lane" id="${id}" data-tone="${tone}">
  <p class="cd-k">${esc(kicker)}</p><h3>${esc(title)}</h3>
  <p class="cd-stat">${stat}</p><p class="cd-sub">${sub}</p>
  <p class="cd-links">${links.map(([h, l]) => `<a href="${esc(h)}">${esc(l)} →</a>`).join(" ")}</p>
</article>`;
}

/** The deck is a read of slow-moving registers; 5 minutes keeps it live without re-reading the edge ledger per request. */
let pageMemo: { at: number; html: string } | null = null;
const PAGE_TTL = 5 * 60 * 1000;

export function conductorPage(lang = "en"): string {
  const now = Date.now();
  if (pageMemo && now - pageMemo.at < PAGE_TTL) return pageMemo.html;
  const d = conductorData();
  const L = (V2_LOCALES as readonly string[]).includes(lang) ? lang : "en";
  const n = (v: number) => new Intl.NumberFormat("en").format(v);
  const usd = (v: number) => new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
  const topProjects = [...(AGENTS.projects ?? [])].sort((a, b) => a.tier - b.tier || (b.stars || 0) - (a.stars || 0)).slice(0, 10);
  const poolJobs = d.edge.jobs.map((j) => `${j.kind} ${j.credits} cr`).join(" · ");
  const skuRows = d.payments.skus.map((s) => `<tr><td><a href="/x402/pay?sku=${encodeURIComponent(s.id)}">${esc(s.name)}</a></td><td class="n">${esc(s.currency)} ${s.price}</td><td class="n">${s.runs}</td><td>${esc(s.badge)}</td></tr>`).join("");
  const localePills = HOME_LOCALES.map((l) => `<a class="cd-pill" href="${l === "en" ? "/" : `/${l}`}" hreflang="${l}" lang="${l}">${esc(LOCALE_NAMES[l] || l)}</a>`).join("");

  const body = `
<section class="cd-hero">
  <p class="cd-eyebrow"><span>Platform control deck</span><i aria-hidden="true"></i><span>updated ${esc(d.site_updated)}</span></p>
  <h1>Agentic Swarm Orchestra Conductor</h1>
  <p class="cd-lede">The operating model of ArcticTradeLanes.com, written down: six lanes over one sourced stack, a registry of agentic projects, a board of open problems, and the payment rail that turns useful answers into USDC. Everything below is read from the same registers the site serves; what runs on its own and what needs a human signature are listed separately.</p>
  <ul class="cd-facts">
    <li><b>6</b><span>lanes</span></li>
    <li><b>${n(d.capital.institutions)}</b><span>institutions</span></li>
    <li><b>${d.capital.disclosed_aum_usd_t}T</b><span>disclosed AUM</span></li>
    <li><b>${n(d.atlas.infrastructure_records)}</b><span>infrastructure records</span></li>
    <li><b>${d.languages.home_locales}</b><span>home locales</span></li>
    <li><b>${d.challenges.open}</b><span>open challenges</span></li>
    <li><b>${n(d.swarm.projects)}</b><span>swarm registry</span></li>
  </ul>
  <p class="cd-cta"><a class="cd-b" href="/contribute">Contribute data</a> <a class="cd-b" href="/arctic-challenges#platform">Post a challenge</a> <a class="cd-b" href="${GH}" rel="noopener">International-Arctic on GitHub</a> <a href="/api/conductor.json">JSON edition</a></p>
</section>

<section id="lanes">
  <h2>Six lanes, one conductor</h2>
  <p class="cd-secsub">Each lane runs on registers in this repository and has a machine surface. Counts are live at render time.</p>
  <div class="cd-grid">
    ${laneCard("lane-gis", "Lane 01 · geospatial", "GIS & OSINT", `${n(d.atlas.infrastructure_records)} records`, `${n(d.atlas.layers.ports || 0)} ports · ${n(d.atlas.layers.programs || 0)} programmes · ${n(d.atlas.layers.cities || 0)} cities · ${n(d.atlas.layers.lanes || 0)} lanes, all on EPSG:3996 with OpenFreeMap + MapLibre.`, [["/arctic-economic-atlas", "Atlas"], ["/api/arctic-infrastructure.json", "GeoJSON"], ["/api/gis-sources.json", "Sources"]], "gis")}
    ${laneCard("lane-capital", "Lane 02 · capital", "Capital & institutions", `${n(d.capital.institutions)} funds`, `${usd(d.capital.disclosed_aum_usd_bn * 1e9)} disclosed AUM across pension, sovereign and insurance programmes, each with HQ precision and its nearest atlas node.`, [["/funds", "Funds"], ["/fx", "FX desk"], ["/api/fund-arctic-assets.json", "Assets JSON"]], "capital")}
    ${laneCard("lane-edge", "Lane 03 · hardware", "Edge & hardware RAG", `${n(d.edge.tasks)} jobs / ${d.edge.window_hours} h`, `Browser tabs run verified micro-jobs (${esc(poolJobs)}), capped at ${d.edge.hourly_credit_cap} credits/hour. The server re-computes every answer. Today: ${n(d.edge.workers)} workers, ${n(d.edge.credits)} credits.`, [["/edge", "Edge"], ["/api/edge/pool/contract.json", "Contract"], ["/api/edge/pool/status.json", "Status"]], "edge")}
    ${laneCard("lane-chain", "Lane 04 · onchain", "DePIN & settlement", `${d.onchain.tokens.filter((t) => t.status === "live").length} live token`, `Settlement in ${esc(d.onchain.settlement.asset)} on Base at <code>${esc(String(d.onchain.settlement.wallet).slice(0, 6))}…${esc(String(d.onchain.settlement.wallet).slice(-4))}</code>; ${d.onchain.venues.length} venues, ${d.onchain.pools} pools registered. $ATL stays a concept.`, [["/onchain", "Onchain"], ["/x402/pay", "x402 pay"], ["/api/onchain.json", "Registry JSON"]], "chain")}
    ${laneCard("lane-lang", "Lane 05 · language", "Multilingual & multicurrency", `${d.languages.home_locales} locales`, `${d.languages.rtl.length} RTL edition, ${d.languages.fx_currencies_baked} currencies in the baked FX table plus every ECB code at runtime. Table figures stay English by convention; prose is per locale.`, [["/explore", "Explore"], ["/fx", "FX"], ["/api/atl-fx", "Rates JSON"]], "lang")}
    ${laneCard("lane-pay", "Lane 06 · payments", "Payments & offers", `${d.payments.skus.length} SKUs`, `One ladder from ${d.payments.skus[0] ? `${d.payments.skus[0].price} ${d.payments.skus[0].currency}` : "the pay sheet"} to ${d.payments.skus.length ? `${d.payments.skus[d.payments.skus.length - 1].price} ${d.payments.skus[d.payments.skus.length - 1].currency}` : ""} on the same rail the pay sheet, the API and the machine catalog read.`, [["/pricing", "Pricing"], ["/x402/pay", "Pay sheet"], ["/api/commercial-offers.json", "Offers JSON"]], "pay")}
  </div>
</section>

<section id="autonomy">
  <h2>What conducts itself, what a human signs</h2>
  <p class="cd-secsub">Autonomy is a permission list, not a slogan. The left column runs without a person; the right column stops until one acts.</p>
  <div class="cd-two">
    <div class="cd-col cd-auto"><h3>Runs automatically</h3><ul>${AUTONOMOUS.map((x) => `<li><b>${esc(x.t)}</b><p>${esc(x.d)}</p><a href="${esc(x.h)}">${esc(x.h)} →</a></li>`).join("")}</ul></div>
    <div class="cd-col cd-human"><h3>Needs a human signature</h3><ul>${SIGNED.map((x) => `<li><b>${esc(x.t)}</b><p>${esc(x.d)}</p></li>`).join("")}</ul></div>
  </div>
</section>

<section id="swarm">
  <h2>The swarm registry</h2>
  <p class="cd-secsub">${n(d.swarm.projects)} projects tracked · ${Object.entries(d.swarm.by_status).map(([k, v]) => `${v} ${esc(k.replace(/_/g, " "))}`).join(" · ")}. A project is <em>integrated</em> only when the integration exists, not when it was invited. Full registry and policy: <a href="/agents">/agents</a>.</p>
  <div class="cd-scroll"><table><thead><tr><th>Project</th><th>Org</th><th>Kind</th><th>Tier</th><th>Status</th><th>Focus</th></tr></thead><tbody>
  ${topProjects.map((p) => `<tr><td>${p.repo ? `<a href="https://github.com/${esc(p.repo)}" rel="noopener">${esc(p.name)}</a>` : esc(p.name)}</td><td>${esc(p.org)}</td><td>${esc(p.kind)}</td><td class="n">${p.tier}</td><td><span class="cd-tag">${esc(p.status.replace(/_/g, " "))}</span></td><td>${esc(p.focus)}</td></tr>`).join("")}
  </tbody></table></div>
</section>

<section id="challenges">
  <h2>The problem board</h2>
  <p class="cd-secsub">${d.challenges.challenges} challenges read around ${d.challenges.universities} Arctic universities: ${d.challenges.solved} solved by reproducible probes, ${d.challenges.open} open. Sponsored business tracks sit beside them; a sponsor funds the reward, the acceptance test decides.</p>
  <ul class="cd-facts">
    <li><b>${d.challenges.solved}</b><span>solved</span></li>
    <li><b>${d.challenges.open}</b><span>open</span></li>
    <li><b>${d.universities.universities}</b><span>universities</span></li>
    <li><b>${n(d.universities.named_people)}</b><span>named people</span></li>
    <li><b>${d.universities.sources}</b><span>sources</span></li>
  </ul>
  <p class="cd-cta"><a class="cd-b" href="/arctic-challenges">Open the board</a> <a href="/api/arctic-community-challenges.json">Register JSON</a> <a href="/api/arctic-challenge-solutions.json">Solutions JSON</a></p>
</section>

<section id="engines">
  <h2>Engines that earn</h2>
  <p class="cd-secsub">${ENGINES.length} revenue engines, each with the page it lives on and the machine surface it exposes. Nothing here promises a return; each line states what is sold.</p>
  <div class="cd-grid2">${ENGINES.map((e) => `<article class="cd-engine"><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p><p class="cd-links"><a href="${esc(e.h)}">${esc(e.h)} →</a> <a href="${esc(e.m)}">${esc(e.m)}</a></p></article>`).join("")}</div>
  <div class="cd-scroll"><table class="cd-sku"><thead><tr><th>Paid offer</th><th>Price</th><th>Runs</th><th>Note</th></tr></thead><tbody>${skuRows}</tbody></table></div>
  <p class="cd-sub">Ladder updated ${esc(d.payments.ladder_updated || "n/a")}. Settlement: ${esc(d.payments.settlement.asset)} on ${esc(d.payments.settlement.network)}; Bankr affiliate: <a href="${esc(d.payments.settlement.bankr.url)}" rel="dofollow noopener">${esc(d.payments.settlement.bankr.url)}</a>. Receipt verification is ${esc(d.payments.settlement.receiptVerification)}.</p>
</section>

<section id="languages">
  <h2>Languages and currencies</h2>
  <p class="cd-secsub">Every locale edition is the same product with its own prose, default currency and number format; data tables stay in their source language. ${d.languages.rtl.length} edition is right-to-left.</p>
  <p class="cd-pills">${localePills}</p>
  <p class="cd-sub">FX: ${d.languages.fx_currencies_baked} currencies in the baked table (${esc(d.languages.fx_as_of || "dated")}), more at runtime from ECB/Bank of Russia. <a href="/fx">Open the FX desk →</a></p>
</section>

<section id="contribute">
  <h2>Collaborate on the stack</h2>
  <div class="cd-two">
    <div class="cd-col"><h3>Bring data or code</h3><ul class="cd-plain">
      <li><a href="${GH}" rel="noopener">International-Arctic</a> on GitHub: the public OSS face of the atlas, dataset mirrors and docs.</li>
      <li><a href="/contribute">/contribute</a>: send a field note, port correction, event tip or business record; approved notes publish to the open feed.</li>
      <li><a href="/collaborate">/collaborate</a>: corridor partnerships, data alliances and sponsored challenges.</li>
      <li><a href="/join">/join</a>: what a contributor can run and earn, in every locale.</li>
    </ul></div>
    <div class="cd-col"><h3>Bring hardware</h3><ul class="cd-plain">
      <li><a href="/edge">/edge</a>: lend a browser tab to the hardware pool. Jobs are small and deterministic (64 KiB asset hashes, locale leak scans, map-pin boxes) and the server recomputes each answer before credit.</li>
      <li><a href="/api/edge/pool/contract.json">Contribution contract</a>: every channel, task kind, credit and limit as JSON.</li>
      <li><a href="/mcp">/mcp</a>: read-only Model Context Protocol tools for agents that would rather ask than scrape.</li>
      <li><a href="/agents">/agents</a>: discovery, earn paths and the registry of agentic projects.</li>
    </ul></div>
  </div>
</section>

<section id="machine">
  <h2>Machine surfaces</h2>
  <p class="cd-pills">
    <a class="cd-pill" href="/api/conductor.json">/api/conductor.json</a>
    <a class="cd-pill" href="/api/platform.json">/api/platform.json</a>
    <a class="cd-pill" href="/api/funds.json">/api/funds.json</a>
    <a class="cd-pill" href="/api/arctic-infrastructure.json">/api/arctic-infrastructure.json</a>
    <a class="cd-pill" href="/api/onchain.json">/api/onchain.json</a>
    <a class="cd-pill" href="/api/atl-fx">/api/atl-fx</a>
    <a class="cd-pill" href="/api/edge/pool/contract.json">edge contract</a>
    <a class="cd-pill" href="/openapi.json">/openapi.json</a>
    <a class="cd-pill" href="/mcp">/mcp</a>
    <a class="cd-pill" href="/llms.txt">/llms.txt</a>
  </p>
  <p class="cd-sub">${d.platform.surfaces} registered machine surfaces across ${d.platform.domains.length} domains: ${d.platform.domains.map((x) => `${esc(x.host)} (${esc(x.role)})`).join(", ")}.</p>
</section>`;

  const html = shell(L, {
    title: "Agentic Swarm Orchestra Conductor — the ArcticTradeLanes control deck",
    desc: "One deck over the Arctic stack: six lanes, the swarm registry, the problem board, the payment ladder and an explicit list of what runs autonomously versus what a human signs.",
    path: "/conductor",
    hreflang: "en",
    extraCss: CONDUCTOR_CSS,
    body,
    ld: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Agentic Swarm Orchestra Conductor",
        description: "The ArcticTradeLanes.com platform control deck: lanes, swarm registry, challenge board, payment rail and autonomy boundary.",
        url: `${ORIGIN}/conductor`,
        isPartOf: { "@type": "WebSite", name: "Arctic Trade Lanes", url: ORIGIN },
        publisher: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
        about: ["Arctic GIS OSINT", "agentic automation", "x402 payments", "edge compute"],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: ORIGIN },
          { "@type": "ListItem", position: 2, name: "Conductor", item: `${ORIGIN}/conductor` },
        ],
      },
    ],
  });
  pageMemo = { at: now, html };
  return html;
}

const CONDUCTOR_CSS = `
.cd-hero{padding:30px 0 6px}
.cd-eyebrow{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 12px;font:600 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.15em;text-transform:uppercase;color:#8fa6bd}
.cd-eyebrow span:first-child{color:#fde047}.cd-eyebrow i{width:30px;height:1px;background:#2b4a66}
.cd-lede{color:#b9cbdd;max-width:88ch}
.cd-facts{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px;padding:0}
.cd-facts li{min-width:118px;padding:9px 12px;border:1px solid #1f2d44;border-radius:10px;background:linear-gradient(180deg,#0c1c2e,#0a1727)}
.cd-facts b{display:block;font-size:20px;line-height:1.15;color:#fde047;font-variant-numeric:tabular-nums}
.cd-facts span{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#8fa6bd}
.cd-cta{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:14px 0}
.cd-b{display:inline-block;border:1px solid #2b4a66;border-radius:999px;padding:8px 14px;font-weight:650;text-decoration:none}
.cd-b:hover{text-decoration:none;border-color:#fde047;color:#fde047}
h2{font-size:22px;margin:44px 0 4px;letter-spacing:-.01em;border:0;padding:0}
.cd-secsub{color:#9fb0c6;font-size:14px;max-width:92ch;margin:0 0 14px}
.cd-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
.cd-lane{position:relative;border:1px solid #1f2d44;border-radius:14px;padding:14px 16px 12px;background:radial-gradient(130% 120% at 100% 0%,rgba(124,200,255,.07),transparent 48%),linear-gradient(180deg,#0c1c2e,#091624);overflow:hidden}
.cd-lane::before{content:"";position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,#7cc8ff,#34d399,#fde047);opacity:.8}
.cd-lane[data-tone=capital]::before{background:linear-gradient(90deg,#fde047,#f472b6)}
.cd-lane[data-tone=edge]::before{background:linear-gradient(90deg,#34d399,#7cc8ff)}
.cd-lane[data-tone=chain]::before{background:linear-gradient(90deg,#f472b6,#fde047)}
.cd-lane[data-tone=lang]::before{background:linear-gradient(90deg,#7cc8ff,#a78bfa)}
.cd-lane[data-tone=pay]::before{background:linear-gradient(90deg,#fde047,#34d399)}
.cd-k{margin:0 0 4px;font:600 10px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.15em;text-transform:uppercase;color:#7cc8ff}
.cd-lane h3{margin:0 0 8px;font-size:16.5px}
.cd-stat{margin:0;font-size:23px;font-weight:750;color:#e8f1f8;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.cd-sub{margin:5px 0 8px;font-size:12.8px;color:#9fb0c6;line-height:1.5}
.cd-links{margin:0;font-size:12.8px;display:flex;flex-wrap:wrap;gap:4px 12px}
.cd-links a{white-space:nowrap}
.cd-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media (max-width:820px){.cd-two{grid-template-columns:1fr}}
.cd-col{border:1px solid #1f2d44;border-radius:14px;padding:14px 16px;background:#0a1827}
.cd-col h3{margin:0 0 10px;font-size:15px;letter-spacing:.06em;text-transform:uppercase}
.cd-auto h3{color:#34d399}.cd-human h3{color:#f472b6}
.cd-col ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.cd-col li{border-top:1px dashed #1f2d44;padding-top:10px}
.cd-col li:first-child{border-top:0;padding-top:0}
.cd-col li b{font-size:14px}
.cd-col li p{margin:3px 0 0;font-size:12.8px;color:#9fb0c6}
.cd-col li a{font-size:12px;overflow-wrap:anywhere}
.cd-tag{display:inline-block;border:1px solid #2b4a66;border-radius:999px;padding:1px 8px;font-size:11px;color:#b9cbdd;text-transform:uppercase;letter-spacing:.05em;white-space:nowrap}
.cd-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}
.cd-engine{border:1px solid #1f2d44;border-radius:12px;padding:12px 14px;background:#0a1827}
.cd-engine h3{margin:0 0 4px;font-size:14.5px;color:#e8f1f8}
.cd-engine p{margin:0 0 6px;font-size:12.8px;color:#9fb0c6}
.cd-sku{margin-top:14px}
.cd-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;max-width:100%}
.cd-scroll table{min-width:520px}
.cd-pills{display:flex;flex-wrap:wrap;gap:6px}
.cd-pill{display:inline-block;border:1px solid #1f2d44;border-radius:999px;padding:3px 10px;font-size:12px;color:#dbe7f2;white-space:nowrap}
.cd-plain{margin:0;padding-left:18px;display:grid;gap:7px;font-size:13.5px;color:#b9cbdd}
.cd-plain a{font-weight:600}
`;

/** Machine edition. Same computation as the page, serialised once per request. */
export function conductorJson(): Response {
  const d = conductorData();
  const doc = {
    schema: "atl-conductor/1",
    updated: d.updated,
    site_updated: d.site_updated,
    origin: ORIGIN,
    page: `${ORIGIN}/conductor`,
    lanes: ["gis", "capital", "edge", "onchain", "languages", "payments"],
    atlas: d.atlas,
    capital: d.capital,
    challenges: d.challenges,
    universities: d.universities,
    edge: d.edge,
    onchain: d.onchain,
    languages: d.languages,
    payments: d.payments,
    swarm: d.swarm,
    platform: d.platform,
    autonomy: {
      automatic: AUTONOMOUS.map((x) => ({ task: x.t, detail: x.d, surface: x.h })),
      human_signed: SIGNED.map((x) => ({ task: x.t, detail: x.d })),
    },
    engines: ENGINES.map((e) => ({ engine: e.t, detail: e.d, page: e.h, machine: e.m })),
    contribute: {
      github_org: GH,
      data: `${ORIGIN}/contribute`,
      partner: `${ORIGIN}/collaborate`,
      hardware: `${ORIGIN}/edge`,
      edge_contract: `${ORIGIN}/api/edge/pool/contract.json`,
      mcp: `${ORIGIN}/mcp`,
    },
  };
  return new Response(JSON.stringify(doc, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}
