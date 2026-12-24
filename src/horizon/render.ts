/**
 * Server-rendered HTML for the Arctic horizon 2026-2036.
 *
 * Three surfaces: the horizon rail inside the polar-map card on /funds (the
 * time dimension of the GIS view), the full timeline below it and a per-fund
 * card on every /funds/<PROGRAM_ID> page. All are inline HTML with real
 * <a href> links -- no client JS -- so a filter is a URL, not hidden state,
 * and the views survive crawlers, text browsers and offline reads.
 */

import {
  AUDIENCE_LABEL,
  AUDIENCE_ORDER,
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  audienceDefs,
  horizonAudienceCounts,
  horizonByYear,
  horizonCounts,
  horizonCountries,
  horizonDateLabel,
  horizonEntries,
  horizonFiltered,
  horizonForFund,
  horizonHref,
  horizonWindow,
  horizonYearCounts,
  horizonYears,
} from "./horizon";
import type { HorizonCategory, HorizonEntry, HorizonFilter } from "./horizon";

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const CAT_ICON: Record<string, string> = { icebreaker: "❄", route: "➜", financial: "¤", liquidity: "⇄" };
const CAT_COLOR: Record<HorizonCategory, string> = { icebreaker: "#9fd8ff", route: "#86efac", financial: "#fde047", liquidity: "#f0abfc" };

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
.hz-rail{margin:12px 14px 16px;padding:12px 14px;border:1px solid #18324d;border-radius:12px;background:#081626}
.hz-rail-head{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;justify-content:space-between}
.hz-rail-head b{font-size:15px;color:#e6eef7}
.hz-rail-head span{font-size:12.5px;color:#8fa6bb}
.hz-rail-scroll{overflow-x:auto;margin:10px 0 2px;padding-bottom:4px}
.hz-years{list-style:none;display:grid;grid-template-columns:repeat(11,minmax(44px,1fr));gap:6px;margin:0;padding:0;min-width:540px}
.hz-y{display:block}
.hz-y a,.hz-y span.hz-y-off{display:flex;flex-direction:column;align-items:center;gap:4px;text-decoration:none;border:1px solid transparent;border-radius:8px;padding:4px 2px;color:#8fa6bb}
.hz-y a:hover,.hz-y a:focus-visible{border-color:#2b4a66;color:#e6eef7}
.hz-y.on a{border-color:#fde047;background:#122033;color:#fde047}
.hz-y.zero span.hz-y-off{opacity:.5}
.hz-y-n{font-size:12px;font-variant-numeric:tabular-nums}
.hz-y-bar{display:flex;flex-direction:column-reverse;gap:1px;width:18px;height:48px}
.hz-y-bar i{display:block;width:100%;border-radius:2px}
.hz-y-c{font-size:11.5px;color:#8fa6bb;font-variant-numeric:tabular-nums}
.hz-cats-rail{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0}
.hz-cats-rail a.hz-cat{text-decoration:none}
.hz-cats-rail a.hz-cat.on{box-shadow:inset 0 0 0 1px currentColor;font-weight:700}
.hz-cats-rail span.hz-cat{opacity:.45}
.hz-rail .hz-rail-sum{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.hz-clear{color:#fde047}
.hz-aud{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;border:1px solid #2b4a66;border-radius:999px;padding:1px 8px;color:#a9cbe8;white-space:nowrap}
.hz-aud.hz-retail{border-color:#7c3aed;color:#ddd6fe}.hz-aud.hz-b2b{border-color:#0e7490;color:#a5f3fc}.hz-aud.hz-b2g{border-color:#b45309;color:#fde68a}
.hz-cats-rail a.hz-aud{text-decoration:none}
.hz-cats-rail a.hz-aud.on{box-shadow:inset 0 0 0 1px currentColor;font-weight:700}
.hz-cats-rail span.hz-aud{opacity:.45}
.hz-access{margin:4px 0;font-size:13px;color:#a9cbe8}
.hz-access b{color:#8fa6bb;font-weight:600;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em}
`;

function entryItem(e: HorizonEntry, opts: { showCountries?: boolean } = {}): string {
  const srcs = e.sources.slice(0, 3).map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">source ${i + 1}</a>`).join("");
  return `<li class="hz-item" id="${esc(e.id)}">
  <div class="hz-meta"><time datetime="${esc(e.date)}">${esc(horizonDateLabel(e))}</time><span class="hz-cat hz-${esc(e.cat)}">${CAT_ICON[e.cat] || ""} ${esc(CATEGORY_LABEL[e.cat])}</span><span class="hz-status">${esc(e.status)}</span>${opts.showCountries !== false ? e.countries.map((c) => `<span>${esc(c)}</span>`).join("") : ""}${e.amount ? `<span>${esc(e.amount)}</span>` : ""}${(e.audience || []).map((a) => `<span class="hz-aud hz-${esc(a)}">${esc(AUDIENCE_LABEL[a] || a)}</span>`).join("")}</div>
  <h4>${esc(e.title)}</h4>
  <p>${esc(e.summary)}</p>
  ${e.access ? `<p class="hz-access"><b>How to act</b> · ${esc(e.access)}</p>` : ""}
  <div class="hz-src">${srcs}</div>
</li>`;
}

export type HorizonRailOptions = {
  filter: HorizonFilter;
  /** clean URL of the current edition, e.g. /ru/funds */
  clearHref: string;
  /** mapped funds whose headquarters country has a matching event */
  fundsMatched: number;
  totalFunds: number;
};

/**
 * The time dimension of the polar map: an 11-year stacked rail, clickable per
 * year and per category, all server-rendered links. The rings on the map are
 * country-level context, never an event location.
 */
export function horizonRailHTML(o: HorizonRailOptions): string {
  const { filter } = o;
  const active = filter.year !== undefined || filter.cat !== undefined;
  const all = horizonEntries();
  const shown = horizonFiltered(filter);
  const countryMap = horizonCountries(shown);
  const total = all.length;

  // Bars show what a click on that year would bring under the current category,
  // so a year is only a link when it is not a dead end.
  const yearCounts = horizonYearCounts({ cat: filter.cat });
  const max = Math.max(1, ...[...yearCounts.values()].map((c) => CATEGORY_ORDER.reduce((s, k) => s + c[k], 0)));
  const yearCells = horizonYears().map((y) => {
    const counts = yearCounts.get(y)!;
    const n = CATEGORY_ORDER.reduce((s, k) => s + counts[k], 0);
    const on = filter.year === y;
    const next: HorizonFilter = { ...filter, year: on ? undefined : y };
    const bar = CATEGORY_ORDER.filter((k) => counts[k] > 0)
      .map((k) => `<i style="height:${Math.max(2, Math.round((counts[k] / max) * 46))}px;background:${CAT_COLOR[k]}" title="${esc(CATEGORY_LABEL[k])} ${counts[k]}"></i>`)
      .join("");
    const inner = `<span class="hz-y-n">${y}</span><span class="hz-y-bar" aria-hidden="true">${bar}</span><span class="hz-y-c">${n}</span>`;
    return `<li class="hz-y${on ? " on" : ""}${n === 0 ? " zero" : ""}" data-year="${y}">${n > 0 ? `<a href="${esc(horizonHref(next))}"${on ? ' aria-current="true"' : ""} aria-label="${y}: ${n} ${n === 1 ? "event" : "events"}${filter.cat ? ` in ${esc(CATEGORY_LABEL[filter.cat])}` : ""}">${inner}</a>` : `<span class="hz-y-off">${inner}</span>`}</li>`;
  }).join("");

  const catPool = horizonFiltered({ year: filter.year });
  const catCount = (c: HorizonCategory) => catPool.filter((e) => e.cat === c).length;
  const allCount = catPool.length;
  const catChips = [
    allCount > 0
      ? `<a class="hz-cat${filter.cat === undefined ? " on" : ""}" href="${esc(horizonHref({ year: filter.year }))}"${filter.cat === undefined ? ' aria-current="true"' : ""}>All · ${allCount}</a>`
      : `<span class="hz-cat">All · 0</span>`,
    ...CATEGORY_ORDER.map((c) => {
      const n = catCount(c);
      const on = filter.cat === c;
      const next: HorizonFilter = { year: filter.year, cat: on ? undefined : c };
      const label = `${CAT_ICON[c]} ${CATEGORY_LABEL[c]} · ${n}`;
      return n > 0
        ? `<a class="hz-cat hz-${c}${on ? " on" : ""}" href="${esc(horizonHref(next))}"${on ? ' aria-current="true"' : ""}>${esc(label)}</a>`
        : `<span class="hz-cat hz-${c}">${esc(label)}</span>`;
    }),
  ].join("");

  const audCounts = horizonAudienceCounts({ year: filter.year, cat: filter.cat });
  const audChips = AUDIENCE_ORDER.map((a) => {
    const n = audCounts.get(a) || 0;
    const on = filter.aud === a;
    const next: HorizonFilter = { year: filter.year, cat: filter.cat, aud: on ? undefined : a };
    const label = `${AUDIENCE_LABEL[a]} · ${n}`;
    return n > 0
      ? `<a class="hz-aud hz-${a}${on ? " on" : ""}" href="${esc(horizonHref(next))}"${on ? ' aria-current="true"' : ""} title="${esc(audienceDefs()[a].desc)}">${esc(label)}</a>`
      : `<span class="hz-aud hz-${a}">${esc(label)}</span>`;
  }).join("");

  const yearTxt = filter.year !== undefined ? ` in ${filter.year}` : "";
  const catTxt = `${filter.cat ? ` · ${CATEGORY_LABEL[filter.cat]}` : ""}${filter.aud ? ` · ${AUDIENCE_LABEL[filter.aud]}` : ""}`;
  const summary = active
    ? `<span><b>${shown.length}</b> of ${total} events${yearTxt}${catTxt} · ${countryMap.size} ${countryMap.size === 1 ? "country" : "countries"} · <b>${o.fundsMatched}</b> of ${o.totalFunds} mapped funds in ${countryMap.size === 1 ? "that country" : "those countries"}</span><a class="hz-clear" href="${esc(o.clearHref)}">Clear filter</a><a href="#horizon">Matching entries ↓</a>`
    : `<span>${total} dated events over ${horizonYears().length} years · select a year, a category or an audience to ring the matching headquarters on the map</span>`;

  return `<aside class="hz-rail" id="horizon-map" aria-label="Arctic horizon 2026-2036 filter for the polar map">
  <div class="hz-rail-head"><b>Arctic horizon on the map · ${horizonWindow().from}-${horizonWindow().to}</b><span>icebreakers · working routes · financial · liquidity</span></div>
  <div class="hz-rail-scroll"><ol class="hz-years">${yearCells}</ol></div>
  <div class="hz-cats-rail" aria-label="Filter by category">${catChips}</div>
  <div class="hz-cats-rail" aria-label="Filter by who can act">${audChips}</div>
  <p class="hz-sub hz-rail-sum">${summary}</p>
</aside>`;
}

/** Full timeline for /funds: every entry (or the filtered set), grouped by year. */
export function horizonTimelineHTML(filter: HorizonFilter = {}, clearHref = "#horizon"): string {
  const active = filter.year !== undefined || filter.cat !== undefined;
  const entries = horizonFiltered(filter);
  const counts = horizonCounts();
  const byYear = new Map<number, HorizonEntry[]>();
  for (const e of entries) {
    const y = Number(e.date.slice(0, 4));
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(e);
  }
  const w = horizonWindow();
  const filterTxt = [filter.year !== undefined ? String(filter.year) : "", filter.cat ? CATEGORY_LABEL[filter.cat] : ""].filter(Boolean).join(" · ");
  return `<section class="hz" id="horizon" aria-label="Arctic horizon 2026-2036">
<style>${HORIZON_CSS}</style>
<h2>Arctic horizon ${w.from}-${w.to} · icebreakers, working routes, capital and liquidity</h2>
<p class="hz-sub">Every dated event in the register with its public source: vessel deliveries, shipping and rail routes, financing and market-access events. The four categories are counted below; each entry names the countries it concerns and carries its own source links. Machine-readable: <a href="/api/arctic-horizon.json">/api/arctic-horizon.json</a>.</p>
<div class="hz-counts">${CATEGORY_ORDER.map((c) => `<span class="hz-cat hz-${c}">${esc(CATEGORY_LABEL[c])} · ${counts[c]}</span>`).join("")}<span class="hz-cat">${horizonEntries().length} entries</span></div>
${active ? `<p class="hz-sub">Filtered to <b>${esc(filterTxt)}</b> · ${entries.length} of ${horizonEntries().length} events · <a href="${esc(clearHref)}">clear</a> · <a href="#horizon-map">back to the map</a></p>` : ""}
${entries.length ? [...byYear.entries()].map(([year, items]) => `<div class="hz-year"><b>${year}</b><span>${items.length} ${items.length === 1 ? "event" : "events"}</span></div><ul class="hz-list">${items.map((e) => entryItem(e)).join("")}</ul>`).join("") : `<p class="hz-empty">No event matches this filter.</p>`}
</section>`;
}

/** Per-fund card: entries recorded for the fund's country plus its explicit links. */
export function horizonFundHTML(f: { program_id: string; country: string; program_name: string }, max = 6): string {
  const all = horizonForFund(f.country, f.program_id);
  const shown = all.slice(0, max);
  const more = all.length - shown.length;
  const years = [...new Set(all.map((e) => e.date.slice(0, 4)))].sort();
  return `<div class="card" id="horizon">
<style>${HORIZON_CSS}</style>
<h2>Arctic horizon 2026-2036</h2>
<p class="hz-sub">Dated events recorded for ${esc(f.country)}${all.some((e) => e.funds.includes(f.program_id)) ? " and for this fund by name" : ""}. This is Arctic context -- it is not a holding of the fund and implies no exposure or return.</p>
${years.length ? `<p class="hz-sub">Years with an entry: ${years.map((y) => `<a href="/funds?hz_year=${y}#horizon-map">${y}</a>`).join(" · ")}</p>` : ""}
${shown.length ? `<ul class="hz-list">${shown.map((e) => entryItem(e, { showCountries: false })).join("")}</ul>` : `<p class="hz-empty">No dated horizon entry is recorded for ${esc(f.country)} yet.</p>`}
${more > 0 ? `<p class="hz-sub"><a href="/funds#horizon">${more} more on the full horizon →</a></p>` : `<p class="hz-sub"><a href="/funds#horizon">Full Arctic horizon →</a></p>`}
</div>`;
}

/** Aliases used by the funds pages (concurrent writer API). */
export function horizonCss(): string {
  return HORIZON_CSS;
}

export function horizonSectionAll(filter: HorizonFilter = {}, clearHref = "#horizon"): string {
  return horizonTimelineHTML(filter, clearHref);
}

export function horizonSectionFund(f: { program_id: string; country: string; program_name?: string }): string {
  return horizonFundHTML({ program_id: f.program_id, country: f.country, program_name: f.program_name || f.program_id });
}
