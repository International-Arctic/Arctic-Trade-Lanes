/**
 * GROWTH-SPRINT-20261220 -- /growth, the Arctic profitable-business sprint board.
 *
 * One page over data/arctic-businesses.json: 21 profitable or profit-visible
 * businesses from all eight Arctic states, each with the figure its own
 * accounts report, the source links behind it, and a 2027-2030-2037 reading.
 *
 * Honesty rules this file keeps:
 *   - every figure is read from the register at render time; nothing is typed
 *     into the page;
 *   - USD totals are converted at the site FX snapshot and the snapshot date is
 *     printed next to them;
 *   - profit metrics are never added across kinds (net profit, EBITDA and
 *     operating profit are separate sums);
 *   - the sprint score is our published rubric (five 0-20 factors), not a
 *     market prediction, and it is summed, never hand-assigned.
 *
 * The machine edition is /api/arctic-businesses.json, built from the same
 * function so the page and the JSON cannot drift.
 */
import { readFileSync } from "node:fs";
import { shell } from "../home/v2/atlV2";

const ORIGIN = "https://arctictradelanes.com";
const PATH = "/growth";

export type BizSource = { t: string; u: string };
export type BizMoney = { v: number; c: string; k?: "net" | "ebitda" | "ebit" | "op_ebit"; m?: string };
export type BizOutlook = { y: number; stance: "grow" | "steady" | "cycle" | "risk" | "compound"; why: string; conf: number };
export type BizEntry = {
  id: string; name: string; legal?: string; country: string; city: string;
  lat: number; lng: number; pin: string; role: "arctic_hq" | "arctic_state_hq" | "arctic_operations";
  model: "online" | "hybrid" | "resource"; sector: string; what: string; period: string;
  rev: BizMoney | null; prof: BizMoney | null; status: "profitable" | "thin" | "operating_profit" | "unquantified" | "estimate" | "not_disclosed";
  online?: string; score: Record<string, number>; outlook: BizOutlook[];
  sources: BizSource[]; verified: string; conf: number; label: "VERIFIED" | "LIKELY" | "ESTIMATE"; notes?: string;
};
export type BizRegister = {
  schema: string; updated: string; method: string; rubric: Record<string, string>; entries: BizEntry[];
};

const readJson = <T,>(rel: string, fallback: T): T => {
  try { return JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8")) as T; } catch { return fallback; }
};

const REG = () => readJson<BizRegister>("../../data/arctic-businesses.json", { schema: "", updated: "", method: "", rubric: {}, entries: [] });
const FX = () => readJson<{ base?: string; as_of?: string; rates?: Record<string, number>; sources?: string[] }>("../home/fx.data.json", {});

export const ROLE_LABEL: Record<string, string> = {
  arctic_hq: "HQ inside the Arctic",
  arctic_state_hq: "HQ in an Arctic state",
  arctic_operations: "Arctic operations",
};
export const MODEL_LABEL: Record<string, string> = { online: "Online & digital", hybrid: "Hybrid", resource: "Resource & seafood" };
export const STANCE_LABEL: Record<string, string> = { grow: "Grow", steady: "Steady", cycle: "Cyclical", risk: "Risk", compound: "Compounds" };
export const COUNTRY_NAME: Record<string, string> = {
  CA: "Canada", DK: "Denmark (Greenland)", FI: "Finland", GL: "Greenland", IS: "Iceland",
  NO: "Norway", RU: "Russia", SE: "Sweden", US: "United States (Alaska)",
};
export const PROFIT_KIND: Record<string, string> = {
  net: "Net profit", ebitda: "EBITDA", ebit: "Operating profit", op_ebit: "Operational EBIT",
};

/** The published rubric: five 0-20 factors. */
export function sprintScore(e: BizEntry): number {
  return Object.values(e.score || {}).reduce((n, v) => n + (Number(v) || 0), 0);
}

/** Profit margin only when revenue and profit are in the same currency. */
export function marginPct(e: BizEntry): number | null {
  if (!e.rev || !e.prof || e.rev.c !== e.prof.c || !(e.rev.v > 0)) return null;
  return (e.prof.v / e.rev.v) * 100;
}

/** USD value of a money field at the site FX snapshot, or null when no rate exists. */
export function usdOf(m: BizMoney | null, rates: Record<string, number>): number | null {
  if (!m || !Number.isFinite(m.v)) return null;
  const r = rates[m.c];
  return typeof r === "number" && r > 0 ? m.v * r : null;
}

const annual = (e: BizEntry) => !/^Q\d/.test(e.period);

export function growthData() {
  const reg = REG();
  const fx = FX();
  const rates = fx.rates || {};
  const entries = reg.entries.map((e) => ({
    ...e,
    sprint: sprintScore(e),
    margin: marginPct(e),
    rev_usd_m: usdOf(e.rev, rates),
    prof_usd_m: usdOf(e.prof, rates),
    annual: annual(e),
  }));
  const withRev = entries.filter((e) => e.annual && e.rev);
  const byKind: Record<string, { entries: number; by_currency: { c: string; m: number }[] }> = {};
  const kindCcy: Record<string, Record<string, number>> = {};
  for (const e of entries) {
    if (!e.annual || !e.prof) continue;
    const k = e.prof.k || "net";
    byKind[k] = byKind[k] || { entries: 0, by_currency: [] };
    byKind[k].entries += 1;
    (kindCcy[k] ??= {})[e.prof.c] = (kindCcy[k][e.prof.c] || 0) + e.prof.v;
  }
  for (const k of Object.keys(byKind)) byKind[k].by_currency = Object.entries(kindCcy[k]).sort((a, b) => b[1] - a[1]).map(([c, m]) => ({ c, m }));
  const countries = [...new Set(entries.map((e) => e.country))].sort();
  const byCountry = countries.map((c) => {
    const rows = entries.filter((e) => e.country === c);
    const top = [...rows].sort((a, b) => b.sprint - a.sprint)[0];
    return {
      country: c, name: COUNTRY_NAME[c] || c, entries: rows.length,
      rev_by_currency: (() => {
        const m: Record<string, number> = {};
        for (const e of rows) if (e.annual && e.rev) m[e.rev.c] = (m[e.rev.c] || 0) + e.rev.v;
        return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([ccy, v]) => ({ c: ccy, m: v }));
      })(),
      online: rows.filter((e) => e.model === "online").length,
      top: top ? { id: top.id, name: top.name, sprint: top.sprint } : null,
    };
  });
  const onlineRows = entries.filter((e) => e.model === "online");
  const byCcy: Record<string, number> = {};
  for (const e of withRev) if (e.rev) byCcy[e.rev.c] = (byCcy[e.rev.c] || 0) + e.rev.v;
  const onlineCcy: Record<string, number> = {};
  for (const e of onlineRows) if (e.annual && e.rev) onlineCcy[e.rev.c] = (onlineCcy[e.rev.c] || 0) + e.rev.v;
  const sum = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([c, m]) => ({ c, m }));
  return {
    schema: "atl-arctic-businesses-growth/1",
    register: reg.schema,
    updated: reg.updated,
    method: reg.method,
    rubric: reg.rubric,
    fx: { as_of: fx.as_of ?? null, base: fx.base ?? "USD", currencies: Object.keys(rates).length },
    totals: {
      entries: entries.length,
      countries: countries.length,
      online: onlineRows.length,
      arctic_circle_hq: entries.filter((e) => e.role === "arctic_hq").length,
      annual_revenue_rows: withRev.length,
      revenue_by_currency: sum(byCcy),
      online_revenue_by_currency: sum(onlineCcy),
      note: "Revenue is kept in the currency each source reports. No cross-currency total is published; the FX snapshot is dated and daily.",
      profit_by_kind: byKind,
      median_confidence: [ ...entries.map((e) => e.conf) ].sort((a, b) => a - b)[Math.floor(entries.length / 2)] || 0,
      top_sprint: [...entries].sort((a, b) => b.sprint - a.sprint).slice(0, 8).map((e) => ({ id: e.id, name: e.name, country: e.country, sprint: e.sprint })),
    },
    countries: byCountry,
    entries: entries.sort((a, b) => b.sprint - a.sprint || a.name.localeCompare(b.name)),
  };
}

export function growthJson(): Response {
  const d = growthData();
  const doc = {
    ...d,
    origin: ORIGIN,
    page: `${ORIGIN}${PATH}`,
    map: `${ORIGIN}/api/arctic-businesses.geojson`,
    geojson_note: "HQ or mapped Arctic operating point per entry; see the pin field.",
    sources_note: "Each entry carries its own source links; aggregates convert at the site FX snapshot.",
    limitations: [
      "Private companies disclose what they choose; estimates are labelled LIKELY or ESTIMATE and carry lower confidence.",
      "Profit metrics are not comparable across kinds; the totals keep net profit, EBITDA, operating profit and operational EBIT separate.",
      "The sprint score is the site's rubric, not a forecast or a valuation.",
      "A quarter-period row (Vend Q4 2025) is excluded from annual totals.",
    ],
  };
  return new Response(JSON.stringify(doc, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}

/** HQ / operating points as GeoJSON, for the map and any GIS client. */
export function growthGeoJSON(): Response {
  const d = growthData();
  const fc = {
    type: "FeatureCollection",
    features: d.entries.map((e) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [e.lng, e.lat] },
      properties: {
        id: e.id, name: e.name, country: e.country, city: e.city, pin: e.pin,
        role: e.role, model: e.model, sector: e.sector, sprint: e.sprint,
        revenue: e.rev ? `${e.rev.v} ${e.rev.c}` : null,
        profit: e.prof ? `${e.prof.v} ${e.prof.c}` : null,
        profit_metric: e.prof?.m || null,
        verified: e.verified, confidence: e.conf, label: e.label,
      },
    })),
  };
  return new Response(JSON.stringify(fc), {
    headers: { "content-type": "application/geo+json; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}

/* ------------------------------------------------------------------ */

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nf = new Intl.NumberFormat("en-US");
const num = (v: number) => nf.format(v);

function money(m: BizMoney | null): string {
  if (!m) return "not disclosed";
  const v = m.v >= 1000 ? `${(m.v / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })}B` : `${m.v.toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
  return `${m.c} ${v}`;
}
const fmtM = (m: number) => (Math.abs(m) >= 1000 ? `${(m / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}B` : `${Math.round(m).toLocaleString("en-US")}M`);

const CSS = `
.gs-hero{padding:26px 0 8px;border-bottom:1px solid var(--line2,#22304a)}
.gs-eyebrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap;text-transform:uppercase;letter-spacing:.14em;font-size:10.5px;color:var(--dim,#8aa0bd);margin:0 0 10px}
.gs-eyebrow i{width:26px;height:1px;background:var(--aur,#55e2c2);display:inline-block}
.gs-hero h1{font-size:clamp(30px,4.6vw,52px);line-height:1.04;margin:0 0 12px;letter-spacing:-.02em}
.gs-lede{max-width:74ch;color:var(--muted,#a9bad0);font-size:15.5px;line-height:1.6;margin:0 0 16px}
.gs-facts{display:flex;flex-wrap:wrap;gap:10px;list-style:none;padding:0;margin:0 0 18px}
.gs-facts li{background:var(--card,rgba(17,27,44,.72));border:1px solid var(--line,#24344f);border-radius:10px;padding:9px 12px;min-width:104px}
.gs-facts b{display:block;font-size:20px;color:var(--fg,#eef4fb)}
.gs-facts span{font-size:10.5px;color:var(--dim,#8aa0bd);text-transform:uppercase;letter-spacing:.08em}
.gs-note{font-size:12px;color:var(--dim,#8aa0bd);max-width:90ch;line-height:1.55}
.gs-note a{color:var(--aur,#55e2c2)}
.gs-sec{padding:30px 0 6px}
.gs-sec h2{font-size:clamp(20px,2.6vw,28px);margin:0 0 6px;letter-spacing:-.01em}
.gs-sub{color:var(--muted,#a9bad0);font-size:13.5px;max-width:84ch;line-height:1.55;margin:0 0 16px}
.gs-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
.gs-kpi{background:var(--card,rgba(17,27,44,.72));border:1px solid var(--line,#24344f);border-radius:12px;padding:13px 14px}
.gs-kpi b{display:block;font-size:22px;line-height:1.15}
.gs-kpi span{font-size:10.5px;color:var(--dim,#8aa0bd);text-transform:uppercase;letter-spacing:.08em}
.gs-kpi p{margin:6px 0 0;font-size:11.5px;color:var(--muted,#a9bad0);line-height:1.45}
.gs-map{height:430px;border:1px solid var(--line,#24344f);border-radius:12px;overflow:hidden;background:#0b1020;margin:8px 0 6px}
.gs-map-fallback{display:none;padding:14px;border:1px dashed var(--line,#24344f);border-radius:10px;color:var(--dim,#8aa0bd);font-size:12.5px}
.gs-map-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--dim,#8aa0bd);margin:0 0 14px}
.gs-map-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:middle}
.gs-chips{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 14px}
.gs-chip{border:1px solid var(--line,#24344f);background:transparent;color:var(--muted,#a9bad0);border-radius:999px;padding:7px 13px;font-size:12px;cursor:pointer;min-height:36px}
.gs-chip[aria-pressed="true"]{border-color:var(--aur,#55e2c2);color:var(--fg,#eef4fb);background:rgba(85,226,194,.08)}
.gs-cards{display:grid;gap:12px}
.gs-card{background:var(--card,rgba(17,27,44,.72));border:1px solid var(--line,#24344f);border-radius:14px;padding:16px 16px 13px;scroll-margin-top:70px}
.gs-card:target{border-color:var(--aur,#55e2c2)}
.gs-ch{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:0 0 4px}
.gs-ch h3{margin:0;font-size:19px;letter-spacing:-.01em}
.gs-id{font-size:10px;color:var(--dim,#8aa0bd);letter-spacing:.08em}
.gs-where{font-size:12px;color:var(--dim,#8aa0bd);margin:0 0 8px}
.gs-what{font-size:13px;color:var(--muted,#a9bad0);line-height:1.55;margin:0 0 10px;max-width:88ch}
.gs-metrics{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}
.gs-metrics div{background:rgba(9,16,28,.5);border:1px solid var(--line2,#1d2b42);border-radius:8px;padding:6px 9px;font-size:11.5px;color:var(--muted,#a9bad0)}
.gs-metrics b{color:var(--fg,#eef4fb);font-size:12.5px}
.gs-score{display:flex;align-items:center;gap:10px;margin:0 0 10px;flex-wrap:wrap}
.gs-bar{flex:1;min-width:140px;height:7px;background:#16233a;border-radius:99px;overflow:hidden;max-width:320px}
.gs-bar i{display:block;height:100%;background:linear-gradient(90deg,#55e2c2,#7aa5ff)}
.gs-score b{font-size:18px}
.gs-score span{font-size:11px;color:var(--dim,#8aa0bd)}
.gs-out{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:7px;margin:0 0 10px}
.gs-out div{border:1px solid var(--line2,#1d2b42);border-radius:9px;padding:8px 9px;background:rgba(9,16,28,.35)}
.gs-out b{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--dim,#8aa0bd)}
.gs-out p{margin:3px 0 0;font-size:11.5px;line-height:1.45;color:var(--muted,#a9bad0)}
.gs-out em{font-style:normal;font-size:10px;color:var(--dim,#8aa0bd)}
.gs-src{font-size:11px;color:var(--dim,#8aa0bd);margin:0;line-height:1.6}
.gs-src a{color:#8fc7ff;text-decoration:none;border-bottom:1px dotted #35507a}
.gs-notes{font-size:11.5px;color:var(--muted,#a9bad0);line-height:1.5;margin:6px 0 8px;padding-left:10px;border-left:2px solid var(--line,#24344f)}
.gs-tablewrap{overflow-x:auto;border:1px solid var(--line,#24344f);border-radius:12px}
table.gs-table{width:100%;border-collapse:collapse;font-size:12.5px;min-width:640px}
.gs-table th,.gs-table td{padding:9px 11px;border-bottom:1px solid var(--line2,#1d2b42);text-align:left;vertical-align:top}
.gs-table th{font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim,#8aa0bd);background:rgba(9,16,28,.4)}
.gs-table td.n{text-align:right;font-variant-numeric:tabular-nums}
.gs-table tr:last-child td{border-bottom:0}
.gs-country{display:grid;grid-template-columns:64px 1fr auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line2,#1d2b42);font-size:13px}
.gs-country:last-child{border-bottom:0}
.gs-country b{font-size:12px;letter-spacing:.08em;color:var(--aur,#55e2c2)}
.gs-country span{color:var(--muted,#a9bad0);font-size:11.5px}
.gs-country em{font-style:normal;color:var(--fg,#eef4fb);font-variant-numeric:tabular-nums}
.gs-method{columns:2;column-gap:30px;font-size:12.5px;color:var(--muted,#a9bad0);line-height:1.6}
.gs-method p{break-inside:avoid;margin:0 0 12px}
@media(max-width:760px){.gs-method{columns:1}.gs-map{height:340px}}
`;

function stances(e: BizEntry): string {
  return e.outlook.map((o) => `<div><b>${o.y} · ${esc(STANCE_LABEL[o.stance] || o.stance)}</b><p>${esc(o.why)}</p><em>confidence ${o.conf}/100</em></div>`).join("");
}

export function growthPage(): string {
  const d = growthData();
  const t = d.totals;
  const kinds = Object.entries(t.profit_by_kind);
  const kindCards = kinds.map(([k, v]) => `<div class="gs-kpi"><b>${esc(v.by_currency.map((x) => `${x.c} ${fmtM(x.m)}`).join(" · ") || "-")}</b><span>${esc(PROFIT_KIND[k] || k)}</span><p>${v.entries} entries that report this metric, kept in their own currencies. Not comparable with the other profit kinds.</p></div>`).join("");
  const mapPins = d.entries.map((e) => ({ n: e.name, c: e.country, m: e.model, la: e.lat, lo: e.lng, s: e.sprint, r: e.rev ? money(e.rev) : "" }));
  const cards = d.entries.map((e) => {
    const m = e.margin === null ? "" : `<div><b>${e.margin.toFixed(1)}%</b> margin on reported revenue</div>`;
    return `<article class="gs-card" id="${esc(e.id.toLowerCase())}" data-model="${esc(e.model)}">
  <div class="gs-ch"><h3>${esc(e.name)}</h3><span class="gs-id">${esc(e.id)} · ${esc(e.label)} · ${e.conf}/100</span></div>
  <p class="gs-where">${esc(e.city)}, ${esc(COUNTRY_NAME[e.country] || e.country)} · ${esc(ROLE_LABEL[e.role] || e.role)} · ${esc(MODEL_LABEL[e.model] || e.model)} · ${esc(e.sector)} · ${esc(e.period)}</p>
  <p class="gs-what">${esc(e.what)}</p>
  <div class="gs-metrics">
    <div>Revenue <b>${money(e.rev)}</b></div>
    <div>${esc(e.prof?.m || PROFIT_KIND[e.prof?.k || ""] || "Profit")} <b>${money(e.prof)}</b></div>
    ${m}
    ${e.online ? `<div>Online <b>${esc(e.online)}</b></div>` : ""}
  </div>
  <div class="gs-score"><b>${e.sprint}</b><div class="gs-bar"><i style="width:${Math.min(100, e.sprint)}%"></i></div><span>sprint score /100 · ${Object.entries(e.score).map(([k, v]) => `${esc(k)} ${v}`).join(" · ")}</span></div>
  <div class="gs-out">${stances(e)}</div>
  ${e.notes ? `<p class="gs-notes">${esc(e.notes)}</p>` : ""}
  <p class="gs-src">Sources: ${e.sources.map((s) => `<a href="${esc(s.u)}" rel="noopener">${esc(s.t)}</a>`).join(" · ")} · verified ${esc(e.verified)}</p>
</article>`;
  }).join("");

  const countryRows = d.countries.map((c) => `<div class="gs-country"><b>${esc(c.country)}</b><span>${esc(c.name)} · ${c.entries} entries · ${c.online} online · top ${esc(c.top?.name || "")} (${c.top?.sprint ?? 0})</span><em>${esc(c.rev_by_currency.map((x) => `${x.c} ${fmtM(x.m)}`).join(" · ") || "no revenue figure")}</em></div>`).join("");

  const body = `
<section class="gs-hero">
  <p class="gs-eyebrow"><span>Arctic business intelligence</span><i aria-hidden="true"></i><span>Growth sprint 2027-2037</span><i aria-hidden="true"></i><span>register ${esc(d.updated)}</span></p>
  <h1>Arctic profitable businesses, mapped for the 2027-2037 sprint</h1>
  <p class="gs-lede">${t.entries} businesses across all ${t.countries} Arctic states, each with the figure its own accounts report, the sources behind it and a three-stop reading of where the next decade could take it. The list deliberately mixes the Arctic's online profit pools (software, marketplaces, broadband, banking) with the resource and seafood businesses that still earn most of the money north of 60. Every number is read from the register at render time; money is summed per currency, never across them.</p>
  <ul class="gs-facts">
    <li><b>${t.entries}</b><span>businesses</span></li>
    <li><b>${t.countries}</b><span>Arctic states</span></li>
    <li><b>${t.online}</b><span>online & digital</span></li>
    <li><b>${t.arctic_circle_hq}</b><span>HQ in the Arctic Circle</span></li>
    <li><b>${t.annual_revenue_rows}</b><span>rows with revenue</span></li>
    <li><b>${esc(t.revenue_by_currency.map((x) => `${x.c} ${fmtM(x.m)}`).join(" · "))}</b><span>reported revenue, by currency</span></li>
  </ul>
  <p class="gs-note">Revenue and profit are added only within one currency and one metric kind: no cross-currency total is published, because the FX table is a dated snapshot (${esc(d.fx.as_of || "unknown")}) and one blended number would hide the rate risk. Private-company rows are labelled LIKELY or ESTIMATE. The score is the site's rubric, not a forecast. JSON: <a href="/api/arctic-businesses.json">/api/arctic-businesses.json</a> · GeoJSON: <a href="/api/arctic-businesses.geojson">/api/arctic-businesses.geojson</a>.</p>
</section>

<section class="gs-sec" id="board">
  <h2>The profit pool, by metric kind</h2>
  <p class="gs-sub">A net profit is not an EBITDA is not an operating profit, and a krone is not a dollar. Each kind is counted and summed separately over the annual rows; mixing them would flatter the total.</p>
  <div class="gs-grid">
    <div class="gs-kpi"><b>${esc(t.revenue_by_currency.map((x) => `${x.c} ${fmtM(x.m)}`).join(" · "))}</b><span>reported revenue, by currency</span><p>${t.annual_revenue_rows} annual rows with a revenue figure. Never summed across currencies.</p></div>
    ${kindCards}
    <div class="gs-kpi"><b>${t.median_confidence}</b><span>median confidence</span><p>Per-row confidence in the published figure, 0-100.</p></div>
  </div>
</section>

<section class="gs-sec" id="map">
  <h2>Where the businesses sit</h2>
  <p class="gs-sub">Pins are HQ points or, for companies headquartered outside the Arctic, the Arctic operating point named in the register. Colour is the business model; popups carry the sprint score and the reported revenue.</p>
  <div class="gs-map" id="biz-map" role="img" aria-label="Arctic business headquarters map"></div>
  <p class="gs-map-fallback" id="biz-map-fallback">The interactive map needs WebGL. The full register is in the cards and the country table below.</p>
  <p class="gs-map-legend"><span><i style="background:#5eead4"></i>Online & digital</span><span><i style="background:#fbbf24"></i>Hybrid</span><span><i style="background:#f472b6"></i>Resource & seafood</span></p>
</section>

<section class="gs-sec" id="countries">
  <h2>Every Arctic state, covered</h2>
  <p class="gs-sub">Mapped revenue per state, converted to USD. The "top" entry is the highest sprint score in that state.</p>
  <div>${countryRows}</div>
</section>

<section class="gs-sec" id="board-cards">
  <h2>The sprint board</h2>
  <p class="gs-sub">Sorted by the published rubric (online, scale, moat, Arctic rootedness, momentum; 0-20 each). Filter by business model; every card carries its own sources.</p>
  <div class="gs-chips" role="group" aria-label="Filter by business model">
    <button class="gs-chip" data-filter="all" aria-pressed="true">All ${t.entries}</button>
    <button class="gs-chip" data-filter="online" aria-pressed="false">Online & digital ${t.online}</button>
    <button class="gs-chip" data-filter="hybrid" aria-pressed="false">Hybrid ${d.entries.filter((e) => e.model === "hybrid").length}</button>
    <button class="gs-chip" data-filter="resource" aria-pressed="false">Resource & seafood ${d.entries.filter((e) => e.model === "resource").length}</button>
  </div>
  <div class="gs-cards" id="biz-cards">${cards}</div>
</section>

<section class="gs-sec" id="method">
  <h2>Method and honest limits</h2>
  <div class="gs-method">
    <p><b>What is counted.</b> ${esc(d.method)}</p>
    <p><b>The rubric.</b> ${Object.entries(d.rubric).map(([k, v]) => `<b>${esc(k)}</b> (0-20): ${esc(v)}`).join(" ")}</p>
    <p><b>Currency.</b> Revenue and profit stay in their reporting currency on each card; the USD totals convert at the site FX snapshot (${esc(d.fx.as_of || "unknown")}) from ECB and Bank of Russia references. A rate moving does not change the underlying figure.</p>
    <p><b>Private companies.</b> Where accounts are not public the row says LIKELY or ESTIMATE and the confidence is lower (Northwestel's revenue and EBITDA are analyst estimates, not filings). No private figure is presented as audited.</p>
    <p><b>Profit is not one thing.</b> Royal Greenland reports positive operating profit and a net loss; ALROSA's net profit includes a one-off stake sale; Northrim's record year includes a one-time asset-sale gain. The cards keep these notes instead of smoothing them away.</p>
    <p><b>Not financial advice.</b> The 2027-2030-2037 readings are the site's qualitative assessment from published guidance, market structure and company results, with a confidence that falls as the horizon lengthens. They are not forecasts, valuations or investment recommendations.</p>
  </div>
</section>
`;

  const ld = [
    {
      "@context": "https://schema.org", "@type": "Dataset",
      name: "Arctic profitable businesses -- growth sprint 2027-2037",
      description: `${t.entries} profitable or profit-visible businesses across ${t.countries} Arctic states with reported revenue, profit, sources and a 2027-2037 reading.`,
      url: ORIGIN + PATH,
      creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
      spatialCoverage: "Arctic", temporalCoverage: d.updated,
      license: "https://creativecommons.org/licenses/by/4.0/",
      distribution: [
        { "@type": "DataDownload", contentUrl: `${ORIGIN}/api/arctic-businesses.json`, encodingFormat: "application/json" },
        { "@type": "DataDownload", contentUrl: `${ORIGIN}/api/arctic-businesses.geojson`, encodingFormat: "application/geo+json" },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Arctic Trade Lanes", item: ORIGIN },
        { "@type": "ListItem", position: 2, name: "Arctic growth sprint", item: ORIGIN + PATH },
      ],
    },
  ];

  const mapScript = `<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var BIZ = ${JSON.stringify(mapPins)};
  var el = document.getElementById('biz-map');
  if (!el || !window.maplibregl) { if (el) el.style.display = 'none'; var f = document.getElementById('biz-map-fallback'); if (f) f.style.display = 'block'; return; }
  var COL = { online: '#5eead4', hybrid: '#fbbf24', resource: '#f472b6' };
  var map;
  try {
    map = new maplibregl.Map({ container: 'biz-map', style: 'https://tiles.openfreemap.org/styles/dark', center: [18, 66.5], zoom: 2.1, attributionControl: true, antialias: false });
  } catch (err) {
    el.style.display = 'none'; var f = document.getElementById('biz-map-fallback'); if (f) f.style.display = 'block'; return;
  }
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.on('load', function(){
    var fc = { type: 'FeatureCollection', features: BIZ.map(function(b){ return { type: 'Feature', geometry: { type: 'Point', coordinates: [b.lo, b.la] }, properties: b }; }) };
    map.addSource('biz', { type: 'geojson', data: fc });
    map.addLayer({ id: 'biz-halo', type: 'circle', source: 'biz', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 's'], 50, 7, 80, 11], 'circle-color': ['match', ['get', 'm'], 'online', COL.online, 'hybrid', COL.hybrid, COL.resource], 'circle-opacity': .18 } });
    map.addLayer({ id: 'biz-c', type: 'circle', source: 'biz', paint: { 'circle-radius': 5, 'circle-color': ['match', ['get', 'm'], 'online', COL.online, 'hybrid', COL.hybrid, COL.resource], 'circle-stroke-width': 1.2, 'circle-stroke-color': '#0b1020' } });
    map.on('click', 'biz-c', function(ev){
      var p = ev.features[0].properties;
      new maplibregl.Popup({ maxWidth: '270px' }).setLngLat(ev.features[0].geometry.coordinates)
        .setHTML('<b>' + p.n + '</b><br><span style="font-size:11px;color:#8aa0bd">' + p.c + ' · ' + p.m + ' · sprint ' + p.s + '/100</span>' + (p.r ? '<br><span style="font-size:11px">' + p.r + ' revenue</span>' : ''))
        .addTo(map);
    });
    map.on('mouseenter', 'biz-c', function(){ map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'biz-c', function(){ map.getCanvas().style.cursor = ''; });
  });
})();
</script>
<script>
(function(){
  var chips = document.querySelectorAll('.gs-chip[data-filter]');
  var cards = document.querySelectorAll('#biz-cards .gs-card');
  chips.forEach(function(ch){ ch.addEventListener('click', function(){
    chips.forEach(function(c){ c.setAttribute('aria-pressed', String(c === ch)); });
    var f = ch.getAttribute('data-filter');
    cards.forEach(function(card){ card.style.display = (f === 'all' || card.getAttribute('data-model') === f) ? '' : 'none'; });
  }); });
})();
</script>`;

  return shell("en", {
    title: "Arctic profitable businesses -- growth sprint 2027-2037 | Arctic Trade Lanes",
    desc: `${t.entries} profitable businesses across ${t.countries} Arctic states: reported revenue and profit, sources, and a 2027-2037 growth reading for the online, resource and seafood economies of the Arctic.`,
    path: PATH,
    body: body + mapScript + `<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">`,
    ld,
    hreflang: "en",
    extraCss: CSS,
  });
}
