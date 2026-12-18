/**
 * Server-rendered HTML for the Arctic horizon 2026-2036.
 *
 * Two surfaces: the full timeline on /funds and a per-fund card on every
 * /funds/<PROGRAM_ID> page. Both are inline HTML with real <a href> source
 * links -- no client JS, no map, so they survive crawlers and offline reads.
 */

import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  horizonByYear,
  horizonCounts,
  horizonDateLabel,
  horizonEntries,
  horizonForFund,
  horizonWindow,
} from "./horizon";
import type { HorizonEntry } from "./horizon";

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const CAT_ICON: Record<string, string> = { icebreaker: "❄", route: "➜", financial: "¤", liquidity: "⇄" };

export const HORIZON_CSS = `
.hz-cat{display:inline-block;font-size:11.5px;font-weight:600;letter-spacing:.03em;text-transform:uppercase;border:1px solid #2b4a66;border-radius:999px;padding:2px 9px;color:#a9cbe8;white-space:nowrap}
.hz-cat.hz-icebreaker{border-color:#1e5f8a;color:#9fd8ff}.hz-cat.hz-route{border-color:#14532d;color:#86efac}.hz-cat.hz-financial{border-color:#713f12;color:#fde047}.hz-cat.hz-liquidity{border-color:#5b2160;color:#f0abfc}
.hz-status{font-size:11.5px;color:#8fa6bb}
.hz-list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:10px}
.hz-item{border:1px solid #18324d;border-radius:10px;padding:10px 12px;background:#0a1827}
.hz-item h4{margin:0 0 4px;font-size:15.5px;line-height:1.35}
.hz-item p{margin:4px 0;font-size:14px;color:#c9d8e6}
.hz-meta{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:12.5px;color:#8fa6bb}
.hz-src a{font-size:12.5px;margin-right:8px}
.hz-year{display:flex;gap:12px;align-items:baseline;margin:22px 0 4px;padding-bottom:6px;border-bottom:1px solid #18324d}
.hz-year b{font-size:22px;color:#fde047;font-variant-numeric:tabular-nums}
.hz-year span{font-size:13px;color:#8fa6bb}
.hz-counts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.hz-counts .hz-cat{font-size:12.5px;padding:4px 11px}
.hz-sub{color:#8fa6bb;font-size:14px;margin:4px 0 0}
.hz-empty{color:#8fa6bb;font-size:14px;margin:8px 0 0}
`;

function entryItem(e: HorizonEntry, opts: { showCountries?: boolean } = {}): string {
  const srcs = e.sources.slice(0, 3).map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">source ${i + 1}</a>`).join("");
  return `<li class="hz-item" id="${esc(e.id)}">
  <div class="hz-meta"><time datetime="${esc(e.date)}">${esc(horizonDateLabel(e))}</time><span class="hz-cat hz-${esc(e.cat)}">${CAT_ICON[e.cat] || ""} ${esc(CATEGORY_LABEL[e.cat])}</span><span class="hz-status">${esc(e.status)}</span>${opts.showCountries !== false ? e.countries.map((c) => `<span>${esc(c)}</span>`).join("") : ""}${e.amount ? `<span>${esc(e.amount)}</span>` : ""}</div>
  <h4>${esc(e.title)}</h4>
  <p>${esc(e.summary)}</p>
  <div class="hz-src">${srcs}</div>
</li>`;
}

/** Full timeline for /funds: every entry, grouped by year. */
export function horizonTimelineHTML(): string {
  const counts = horizonCounts();
  const byYear = horizonByYear();
  const w = horizonWindow();
  return `<section class="hz" id="horizon" aria-label="Arctic horizon 2026-2036">
<style>${HORIZON_CSS}</style>
<h2>Arctic horizon ${w.from}-${w.to} · icebreakers, working routes, capital and liquidity</h2>
<p class="hz-sub">Every dated event in the register with its public source: vessel deliveries, shipping and rail routes, financing and market-access events. The four categories are counted below; each entry names the countries it concerns and carries its own source links. Machine-readable: <a href="/api/arctic-horizon.json">/api/arctic-horizon.json</a>.</p>
<div class="hz-counts">${CATEGORY_ORDER.map((c) => `<span class="hz-cat hz-${c}">${esc(CATEGORY_LABEL[c])} · ${counts[c]}</span>`).join("")}<span class="hz-cat">${horizonEntries().length} entries</span></div>
${[...byYear.entries()].map(([year, items]) => `<div class="hz-year"><b>${year}</b><span>${items.length} ${items.length === 1 ? "event" : "events"}</span></div><ul class="hz-list">${items.map((e) => entryItem(e)).join("")}</ul>`).join("")}
</section>`;
}

/** Per-fund card: entries recorded for the fund's country plus its explicit links. */
export function horizonFundHTML(f: { program_id: string; country: string; program_name: string }, max = 6): string {
  const all = horizonForFund(f.country, f.program_id);
  const shown = all.slice(0, max);
  const more = all.length - shown.length;
  return `<div class="card" id="horizon">
<style>${HORIZON_CSS}</style>
<h2>Arctic horizon 2026-2036</h2>
<p class="hz-sub">Dated events recorded for ${esc(f.country)}${all.some((e) => e.funds.includes(f.program_id)) ? " and for this fund by name" : ""}. This is Arctic context -- it is not a holding of the fund and implies no exposure or return.</p>
${shown.length ? `<ul class="hz-list">${shown.map((e) => entryItem(e, { showCountries: false })).join("")}</ul>` : `<p class="hz-empty">No dated horizon entry is recorded for ${esc(f.country)} yet.</p>`}
${more > 0 ? `<p class="hz-sub"><a href="/funds#horizon">${more} more on the full horizon →</a></p>` : `<p class="hz-sub"><a href="/funds#horizon">Full Arctic horizon →</a></p>`}
</div>`;
}

/** Aliases used by the funds pages (concurrent writer API). */
export function horizonCss(): string {
  return HORIZON_CSS;
}

export function horizonSectionAll(): string {
  return horizonTimelineHTML();
}

export function horizonSectionFund(f: { program_id: string; country: string; program_name?: string }): string {
  return horizonFundHTML({ program_id: f.program_id, country: f.country, program_name: f.program_name || f.program_id });
}
