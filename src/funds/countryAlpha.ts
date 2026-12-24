/**
 * Country context for the funds register (2026-12-18).
 *
 * Every country that hosts a mapped fund gets a briefing on /funds and on
 * each /funds/<PROGRAM_ID> page: its languages in their own names, its
 * currency, the key manager in office, and the long-term plans that run into
 * 2026-2036 -- each item with a public source URL.
 *
 * The data lives in data/fund-country-alpha.json so it can be corrected
 * without touching code. Nothing here is inferred: a field renders only when
 * the JSON carries it, and every leader/plan carries its own source link.
 */

import { readFileSync } from "node:fs";

export type AlphaLang = { code: string; name: string; native: string };
export type AlphaCurrency = { code: string; symbol: string; name: string; native: string };
export type AlphaLeader = { name: string; title: string; since: string; source: string };
export type AlphaPlan = { title: string; window: string; summary: string; source: string };
export type CountryAlpha = {
  country: string;
  iso2: string;
  flag: string;
  native_name: string;
  languages: AlphaLang[];
  currency: AlphaCurrency;
  leader: AlphaLeader;
  plans: AlphaPlan[];
};

const DATA_URL = new URL("../../data/fund-country-alpha.json", import.meta.url);

let memo: CountryAlpha[] | null = null;

export function countryAlphaAll(): CountryAlpha[] {
  if (memo) return memo;
  try {
    memo = JSON.parse(readFileSync(DATA_URL, "utf8")) as CountryAlpha[];
  } catch {
    memo = [];
  }
  return memo;
}

export function countryAlphaFor(country: string): CountryAlpha | null {
  const key = String(country || "").trim().toLowerCase();
  return countryAlphaAll().find((a) => a.country.toLowerCase() === key) || null;
}

export function countryAlphaJson(): CountryAlpha[] {
  return countryAlphaAll();
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function src(u: string, label: string): string {
  if (!/^https?:\/\//.test(String(u || ""))) return "";
  return `<a href="${esc(u)}" rel="noopener" target="_blank">${esc(label)}</a>`;
}

export function countryAlphaCss(): string {
  return `
.c-alpha{background:var(--card,#0b1a2b);border:1px solid var(--line,#18324d);border-radius:12px;padding:0;margin:14px 0}
.c-alpha details{padding:0}
.c-alpha summary{cursor:pointer;padding:14px 18px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:baseline;list-style:none}
.c-alpha summary::-webkit-details-marker{display:none}
.c-alpha summary .fl{font-size:20px}
.c-alpha summary b{font-size:17px}
.c-alpha summary .nat{color:var(--mut,#8fa6bb);font-size:14px}
.c-alpha summary .meta{margin-left:auto;color:var(--mut,#8fa6bb);font-size:13px}
.c-alpha .body{padding:0 18px 16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px 24px}
.c-alpha dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut,#8fa6bb)}
.c-alpha dd{margin:0}
.c-alpha .chip{display:inline-block;border:1px solid var(--line,#18324d);border-radius:999px;padding:1px 9px;margin:2px 6px 2px 0;font-size:12.5px}
.c-alpha .win{color:var(--gold,#fde047);font-size:12.5px;font-weight:600}
.c-alpha ul.plans{margin:4px 0 0;padding-left:18px}
.c-alpha ul.plans li{margin:6px 0}
.c-alpha ul.plans .t{font-weight:600}
.c-alpha ul.plans .s{color:#c9d8e6;font-size:14px}
.c-alpha .funds a{font-size:13.5px;margin-right:10px}
.c-alpha h2{margin:0 0 6px}
.gis-usp{background:var(--card,#0b1a2b);border:1px solid var(--line,#18324d);border-radius:12px;padding:14px 18px;margin:14px 0}
.gis-usp ul{margin:6px 0 0;padding-left:18px}
.gis-usp li{margin:3px 0;font-size:14.5px}
`;
}

/**
 * The GIS/OSINT selling points of this register -- only capabilities that
 * actually exist on ArcticTradeLanes, each one linked where it lives.
 */
export function gisUsps(): string {
  return `<div class="gis-usp" id="gis-usps">
<h3 style="margin:0;font-size:16px">GIS OSINT USPs on this register</h3>
<ul>
<li><b>Every HQ is a GIS pin</b> on the Arctic atlas Capital layer, in MapLibre over OpenFreeMap vector tiles -- <a href="/arctic-economic-atlas?layer=funds">open the map</a>.</li>
<li><b>Open data out</b>: the same rows as <a href="/api/funds.json">JSON</a>, <a href="/api/funds.geojson">GeoJSON</a> and <a href="/data/arctic_pension_sovereign_funds.csv" download>CSV</a>, so a desk can join them to its own GIS stack.</li>
<li><b>Provenance on every row</b>: VERIFIED / LIKELY / UNVERIFIED labels with a 0-100 confidence score and the source links behind each figure -- no estimate is shown as a fact.</li>
<li><b>One of 49 sourced Arctic GIS data sources</b> -- the registry stars each source with access tier, formats and licence: <a href="/api/gis-sources.json">/api/gis-sources.json</a>.</li>
<li><b>Local currency first</b>: AUM in the fund's own currency (${"NOK, EUR, RUB, KRW, JPY, CNY, USD, CAD, DKK, ISK, SEK, SGD, SAR, AED, QAR, KWD"}) plus a USD conversion, and the country's currency, languages and managers per briefing below.</li>
<li><b>Key people pinned</b>: every named leader of a mapped fund is a pin on that fund's headquarters on the polar map -- titles from the UnicornsMap.com register, no contact data, no personal address (<a href="/api/fund-leaders.json">/api/fund-leaders.json</a>).</li>
<li><b>One register for three kinds of investor</b>: each 2026-2036 horizon event is tagged with who can act on it -- <b>Retail</b> (an IPO book, a dividend), <b>B2B</b> (a shipping slot, an offtake, a licence) and <b>B2G</b> (procurement, policy, a state fund) -- and how they reach it.</li>
<li><b>Time is a URL, never hidden state</b>: a slice is a shareable link -- <code>/funds?hz_year=2029&amp;hz_cat=route&amp;hz_aud=b2b</code> -- and the map rings the headquarters it concerns. Filtered views stay out of search indexes (noindex, follow) while the clean edition keeps its canonical.</li><li><b>Arctic-hardened map</b>: the polar projection is inline SVG -- no tile server, no WebGL, no client JS -- so every pin is a real link that survives crawlers, text browsers and offline reads, over the 50m Natural Earth coastline with the NSIDC September sea-ice edge.</li>
<li><b>Agent-ready</b>: <a href="/mcp">MCP</a> and <a href="/openapi.json">OpenAPI</a> surfaces, and paid deep runs settle as USDC over x402 -- <a href="/x402/pay">/x402/pay</a>.</li>
</ul>
</div>`;
}

/**
 * One country briefing. On /funds it is an expandable block per country; on a
 * fund page pass { funds: [...] } to list the fund's peers from the register.
 */
export function countryAlphaCard(a: CountryAlpha, opts: { funds?: { id: string; name: string }[] } = {}): string {
  const funds = opts.funds || [];
  const langs = (a.languages || []).map((l) => `<span class="chip" title="${esc(l.name)}">${esc(l.native)} <span style="color:var(--mut,#8fa6bb)">${esc(l.code)}</span></span>`).join(" ");
  const c = a.currency;
  const plans = (a.plans || []).map((p) => `<li><span class="t">${esc(p.title)}</span>${p.window ? ` <span class="win">${esc(p.window)}</span>` : ""}<div class="s">${esc(p.summary)} ${src(p.source, "source →")}</div></li>`).join("");
  return `<section class="c-alpha" id="country-${esc(String(a.iso2 || "").toLowerCase())}" data-country="${esc(a.country)}">
<details${funds.length ? "" : " open"}>
<summary><span class="fl" aria-hidden="true">${esc(a.flag)}</span> <b>${esc(a.country)}</b> <span class="nat">${esc(a.native_name)}</span> <span class="meta"><bdi>${esc(c.code)} ${esc(c.symbol)}</bdi> · <bdi>${(a.languages || []).length} language${(a.languages || []).length === 1 ? "" : "s"}</bdi>${funds.length ? ` · <bdi>${funds.length} fund${funds.length === 1 ? "" : "s"}</bdi>` : ""}</span></summary>
<div class="body">
<div><dt>Languages</dt><dd>${langs || "not recorded"}</dd></div>
<div><dt>Currency</dt><dd><span class="chip">${esc(c.code)} ${esc(c.symbol)}</span> ${esc(c.name)} · ${esc(c.native)}</dd></div>
<div><dt>Key manager</dt><dd><b>${esc(a.leader?.name)}</b> -- ${esc(a.leader?.title)}${a.leader?.since ? `, since ${esc(a.leader.since)}` : ""} ${src(a.leader?.source || "", "source →")}</dd></div>
<div style="grid-column:1/-1"><dt>Long-term plans 2026-2036</dt><dd><ul class="plans">${plans || "<li>none recorded</li>"}</ul></dd></div>
${funds.length ? `<div class="funds" style="grid-column:1/-1"><dt>Funds of this country on the register</dt><dd>${funds.map((f) => `<a href="/funds/${esc(f.id)}">${esc(f.name)}</a>`).join("")}</dd></div>` : ""}
</div>
</details>
</section>`;
}
