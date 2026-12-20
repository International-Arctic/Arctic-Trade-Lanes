/**
 * ArcticTradeLanes.com HOME EXTRAS (2026-10-18, owner order relayed by Chief of Staff).
 *
 * Additive, server-rendered sections appended BELOW the SPA mount (<div id="root"></div>) of the
 * homepage. The SPA (OpenLayers EPSG:3996 map, H1, JSON-LD, 6 ad slots, Yandex Autoplacement) is not
 * touched: React only owns #root, and this block lives after it with its own scoped CSS (#atl-x).
 *
 * Templates only: every visible string comes from home-extras.i18n.json (22 locales) or from the
 * neutral data file home-extras.data.json. No per-page prose. Kill switch: ATL_HOME_EXTRAS=0.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { capitalPeopleHtml, type CapCopy } from "./capitalPeople";
import { joinBand } from "../pages/join";
import { DEF_CUR } from "./currency";
import { readFieldNotes } from "./intakeRoutes";
import { ARCTIC_CATALOG_CSS, arcticCatalogCompactHtml } from "./arcticCatalog";

type Dict = Record<string, string>;
type Tri = { en: string; ru?: string; zh?: string };
interface EventRow { start: string; end?: string; kind: "deadline" | "conference"; name: string; place: string; venue?: string; href: string }
interface Person { slug: string; panel: boolean; name: Tri; role: Tri; rel: Tri; related: [string, string | null][]; coords?: [number, number]; affiliation?: Tri; public_source?: string; source_url?: string; tier?: "HNWI" | "UHNWI" | "institution" }
interface Route { title: string; desc: string; href: string }
interface Data { um_banner: { href: string; copy: string }; fact_indexes: string[]; events: EventRow[]; people: Person[]; routes?: Route[] }

const I18N: Record<string, Dict> = JSON.parse(readFileSync(new URL("./home-extras.i18n.json", import.meta.url), "utf8"));
const DATA: Data = JSON.parse(readFileSync(new URL("./home-extras.data.json", import.meta.url), "utf8"));// POPULATION-20261214: sourced Arctic demography (AHDR series) + a schematic density map
// drawn from the atlas cities. Numbers live in population.data.json, labels in population.i18n.json.
const POP = JSON.parse(readFileSync(new URL("./population.data.json", import.meta.url), "utf8"));
const POP_I18N: Record<string, Dict> = JSON.parse(readFileSync(new URL("./population.i18n.json", import.meta.url), "utf8"));

// ARCTIC-LANGS-20261218: every language of the Arctic states is served. The five appended
// codes are the Arctic-region languages that were missing: Nynorsk (NO), Northern Sami (NO/SE/FI),
// Kalaallisut (GL), Inuktitut (CA) and Faroese (FO). Their editions translate the title, lede and
// navigation; the homepage edition keeps the existing completeness gate (homePack) in
// seoMiddleware, so a partial pack stays noindex until a native review fills every key.
export const ARCTIC_LANGS = ["nn", "se", "kl", "iu", "fo"] as const;
export const HOME_LOCALES = ["en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it", "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is", "cs", ...ARCTIC_LANGS] as const;
export const LOCALE_NAMES: Dict = { en: "English", ru: "Русский", zh: "中文", ja: "日本語", ko: "한국어", el: "Ελληνικά", de: "Deutsch", nl: "Nederlands", fr: "Français", es: "Español", it: "Italiano", pt: "Português", tr: "Türkçe", ar: "العربية", hi: "हिन्दी", vi: "Tiếng Việt", id: "Bahasa Indonesia", da: "Dansk", fi: "Suomi", sv: "Svenska", nb: "Norsk bokmål", is: "Íslenska", cs: "Čeština", nn: "Norsk nynorsk", se: "Davvisámegiella", kl: "Kalaallisut", iu: "ᐃᓄᒃᑎᑐᑦ", fo: "Føroyskt" };
const ORIGIN = "https://arctictradelanes.com";
const UM_LANGS = new Set(["ru", "zh"]); // UM radar person pages verified live for these prefixes

const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const NOTE_TYPE_KEY: Record<string, string> = { business: "type_business", event: "type_event", port: "type_port", correction: "type_correction" };

/** Approved field notes (UGC) published above the contribution form. Reads the
 * moderator-approved JSON with a 60 s memo; entries keep the author's language. */
function fieldNotesBlock(s: Dict): string {
  const notes = readFieldNotes();
  const items = notes.slice(0, 6).map((n) => {
    const href = n.url ? ` href="${esc(n.url)}" rel="noopener" target="_blank"` : "";
    const where = [n.location, n.date].filter(Boolean).map((v) => esc(v as string)).join(" · ");
    return `<div class="x-card"><p class="x-small" style="margin:0 0 4px"><span class="x-tag">${esc(s[NOTE_TYPE_KEY[n.type] || ""] || n.type)}</span></p><h3><a${href}>${esc(n.name)}</a></h3><p lang="${esc(n.lang || "en")}" dir="auto">${esc(cut(n.details, 280))}</p>${n.credit ? `<p class="x-small" style="margin:2px 0 0">-- ${esc(n.credit)}</p>` : ""}${where ? `<p class="x-small">${where}</p>` : ""}</div>`;
  }).join("");
  return `<div style="margin-bottom:18px"><h3 class="x-sub">${esc(s.fn_h)}${notes.length ? ` (${notes.length})` : ""}</h3>${items ? `<div class="x-grid">${items}</div>` : `<p class="x-small">${esc(s.fn_empty)}</p>`}<p class="x-small">${esc(s.fn_mod)} <a href="/api/field-notes.json">field-notes.json</a></p></div>`;
}

/** INFRA-STRIP-20261218: the atlas infrastructure overlay as icon chips (data/arctic-infrastructure.json). */
const INFRA_GROUPS: [string, string[], string][] = [
  ["port", ["port", "shipyard"], "Ports & shipyards"],
  ["energy", ["energy", "power", "hydro"], "Energy & power"],
  ["nuclear", ["nuclear"], "Nuclear"],
  ["mine", ["mine"], "Mines"],
  ["rail", ["rail", "airport"], "Rail & air"],
  ["industry", ["industry"], "Industry"],
  ["rescue", ["rescue"], "Rescue"],
  ["digital", ["data"], "Digital edge"],
];
const INFRA_ICONS: Record<string, string> = {
  port: '<circle cx="8" cy="2.6" r="1.3"/><path d="M8 3.9V13"/><path d="M3.4 8.6a4.6 4.6 0 0 0 9.2 0"/><path d="M5.6 11.2 8 13l2.4-1.8"/>',
  energy: '<path d="M9 1.5 4.5 8.5H7.5L7 14.5l4.5-7H8.5z"/>',
  nuclear: '<circle cx="8" cy="8" r="1.1"/><ellipse cx="8" cy="8" rx="6.2" ry="2.5"/><ellipse cx="8" cy="8" rx="6.2" ry="2.5" transform="rotate(60 8 8)"/><ellipse cx="8" cy="8" rx="6.2" ry="2.5" transform="rotate(120 8 8)"/>',
  mine: '<path d="M2.5 13.5 10.5 5.5"/><path d="M6.8 2.6a6 6 0 0 1 7 7l-1.9 1.9a4 4 0 0 0-5-5z"/>',
  rail: '<path d="M5 1.8v12.4M11 1.8v12.4M3 5.5h10M3 11h10"/><path d="M5 14.2 3.6 15.5M11 14.2l1.4 1.3"/>',
  industry: '<path d="M1.8 14.2V7.4l4 2.8V7.4l4 2.8V4.6h2.6v9.6z"/><path d="M11.6 4.6V2.4h1.4"/>',
  rescue: '<path d="M8 1.6 13.2 3.2v4.6c0 3.4-2.1 5.4-5.2 6.6-3.1-1.2-5.2-3.2-5.2-6.6V3.2z"/><path d="M8 5.2v5M5.5 7.7h5"/>',
  digital: '<circle cx="8" cy="11.4" r="1"/><path d="M8 12.4v2.2"/><path d="M5.4 8.9a3.7 3.7 0 0 1 5.2 0"/><path d="M3.4 6.7a6.7 6.7 0 0 1 9.2 0"/>',
  other: '<circle cx="8" cy="8" r="6.2"/><path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.6"/><circle cx="8" cy="11.6" r=".4"/>',
};
const infraIcon = (key: string) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${INFRA_ICONS[key] || INFRA_ICONS.other}</svg>`;

/** Counts per display group; a category the register adds later lands in "other", never dropped. */
export function infraGroupCounts(counts: Record<string, number>): { key: string; count: number }[] {
  const known = new Set(INFRA_GROUPS.flatMap(([, keys]) => keys));
  const groups = INFRA_GROUPS.map(([key, keys]) => ({ key, count: keys.reduce((a, k) => a + (Number(counts[k]) || 0), 0) }));
  const rest = Object.entries(counts).reduce((a, [k, v]) => (known.has(k) ? a : a + (Number(v) || 0)), 0);
  return rest ? groups.concat({ key: "other", count: rest }) : groups;
}

let _infraStrip: string | null = null;
export function infraStripHtml(): string {
  if (_infraStrip !== null) return _infraStrip;
  try {
    const d = JSON.parse(readFileSync(new URL("../../data/arctic-infrastructure.json", import.meta.url), "utf8")) as { as_of?: string; counts?: Record<string, number> };
    const c = d.counts || {};
    const total = Object.values(c).reduce((a, v) => a + (Number(v) || 0), 0);
    const rows = infraGroupCounts(c)
      .map((g) => {
        const label = INFRA_GROUPS.find(([k]) => k === g.key)?.[2] || "Other";
        const shown = g.key === "port" && c.shipyard ? `<b>${c.port || 0}</b><i>+${c.shipyard}</i>` : `<b>${g.count}</b>`;
        return `<li>${infraIcon(g.key)}<span>${label}</span>${shown}</li>`;
      })
      .join("");
    _infraStrip = `<div class="x-infra"><p class="x-small" style="margin:0 0 6px">${total} infrastructure entries on the atlas${d.as_of ? ` · as of <bdi dir="ltr">${d.as_of}</bdi>` : ""}</p><ul class="x-infra-list">${rows}</ul><p class="x-small" style="margin:6px 0 0"><a href="/funds-3d">3D globe</a> · <a href="/arctic-economic-atlas">Atlas map</a> · <a href="/api/arctic-infrastructure.json">JSON</a></p></div>`;
  } catch {
    _infraStrip = "";
  }
  return _infraStrip;
}

/** Live atlas feature counts from atlas.manifest.json (read once, cached at module load). */
let _atlasCounts: string | null = null;
function atlasCountsLine(): string {
  if (_atlasCounts) return _atlasCounts;
  try {
    const mf = JSON.parse(readFileSync(new URL("../../atlas.manifest.json", import.meta.url), "utf8"));
    const lc = mf.layer_counts || {};
    const parts = [lc.ports, lc.lanes, lc.programs, lc.shipyards, lc.industry, lc.cities, lc.icebreakers, lc.tankers].filter(
      (n: unknown) => typeof n === "number" && Number.isFinite(n)
    );
    _atlasCounts = parts.length === 8 ? parts.join(" · ") : "155 · 27 · 713 · 69 · 109 · 103 · 55 · 51";
  } catch { _atlasCounts = "155 · 27 · 713 · 69 · 109 · 103 · 55 · 51"; }
  return _atlasCounts;
}


/**
 * Stylized polar "latitude pin" for a person card: a small circular badge with the
 * person's initials, ringed like a polar coordinate marker. Contains NO photo and
 * NO financial claim — initials + public role only.
 */
function polarPin(name: string): string {
  const parts = String(name || "").replace(/[^\p{L} ]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  const initials = (parts[0]?.[0] || "A") + (parts[parts.length - 1]?.[0] || "");
  return `<span class="x-polar-pin" aria-hidden="true">${esc(initials.toUpperCase())}</span>`;
}

const tri = (v: Tri, lang: string) => (lang === "ru" && v.ru) || (lang === "zh" && v.zh) || v.en;
export const umRadarUrl = (slug: string, lang: string) => `https://unicornsmap.com/${UM_LANGS.has(lang) ? lang + "/" : ""}radar/${slug}`;
const pre = (lang: string) => (lang === "en" ? "" : `/${lang}`);

// ATLAS_COUNTS_CACHE: layer counts are read once from the live atlas manifest and memoized.
let _atlasCountsCache: Record<string, number> | null = null;
function atlasCounts(): Record<string, number> {
  if (_atlasCountsCache) return _atlasCountsCache;
  try {
    const mf = JSON.parse(readFileSync(new URL("../../atlas.manifest.json", import.meta.url), "utf8"));
    const lc = mf.layer_counts || {};
    _atlasCountsCache = { ports: lc.ports, lanes: lc.lanes, programs: lc.programs, shipyards: lc.shipyards, industry: lc.industry, cities: lc.cities, icebreakers: lc.icebreakers, tankers: lc.tankers };
  } catch { _atlasCountsCache = { ports: 155, lanes: 27, programs: 713, shipyards: 69, industry: 109, cities: 103, icebreakers: 55, tankers: 51 }; }
  return _atlasCountsCache;
}
function rankRows(lang: string): [string, string][] {
  const d = t(lang);
  return [
    [d.rank_ports, "ports"], [d.rank_lanes, "lanes"], [d.rank_progs, "programs"],
    [d.rank_ships, "shipyards"], [d.rank_ind, "industry"], [d.rank_cities, "cities"],
    [d.rank_ice, "icebreakers"], [d.rank_tank, "tankers"], [d.rank_air, "airports"],
    [d.rank_rail, "rail"], [d.rank_rescue, "rescue"],
  ];
}
function rankTable(lang: string): string {
  const c = atlasCounts();
  return `<div class="x-grid x-rank">` + rankRows(lang).map(([label, key]) =>
    `<div class="x-card x-rank-card"><h3>${typeof c[key as keyof typeof c] === "number" ? c[key as keyof typeof c] : "—"}</h3><p>${esc(label)}</p></div>`).join("") + `</div>`;
}
function fmtDate(iso: string, lang: string): string {
  try {
    return new Intl.DateTimeFormat(lang === "nb" ? "nb-NO" : lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  } catch { return iso; }
}

/**
 * The money surface link.
 *
 * /x402/pay had no inbound link anywhere on the site, so the pay sheet was
 * reachable only if you already knew the URL. The band below is generated from
 * the same 22-locale pack the pay sheet renders from (public/x402/i18n/<lang>.json),
 * so it is localized by construction — no new copy, no English on a Japanese page.
 */
const PAY_PACKS = new Map<string, Dict | null>();
function payPack(lang: string): Dict | null {
  if (PAY_PACKS.has(lang)) return PAY_PACKS.get(lang) ?? null;
  let pack: Dict | null = null;
  try {
    const raw = readFileSync(new URL(`../../public/x402/i18n/${lang}.json`, import.meta.url), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") pack = parsed as Dict;
  } catch { pack = null; }
  PAY_PACKS.set(lang, pack);
  return pack;
}

function payBand(lang: string): string {
  const pack = payPack(lang) ?? payPack("en");
  if (!pack) return "";
  const label = String(pack.h1 || "Pay 5.00 USDC via x402");
  const amount = String(pack.settle_amount_value || "5.00 USDC");
  const net = String(pack.settle_network_value || "Base · chainId 8453");
  return `<div class="x-pay"><div class="x-wrap">
<a class="x-pay-cta" href="${pre(lang)}/x402/pay" data-atlx-pay><strong>${esc(label)}</strong></a>
<span class="x-pay-meta"><span class="x-pay-amt"><bdi dir="ltr">${esc(amount)}</bdi></span><span class="x-pay-net">${esc(net)}</span></span>
<a class="x-pay-alt" href="https://bankr.bot?ref=um-radar" rel="noopener" target="_blank">Bankr →</a>
</div></div>`;
}

const CSS = `#atl-x{--x-bg:#0b1220;--x-card:#111a2b;--x-line:#1f2d44;--x-ink:#e5edf7;--x-mute:#9fb0c6;--x-acc:#22d3ee;--x-acc2:#f59e0b;background:var(--x-bg);color:var(--x-ink);font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;padding:0 0 88px;position:relative;overflow-x:hidden;border-top:1px solid var(--x-line)}
#atl-x[lang="zh"]{font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Source Han Sans SC",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.75}
#atl-x[lang="zh"] h1,#atl-x[lang="zh"] h2,#atl-x[lang="zh"] h3{line-height:1.45;letter-spacing:0}
#atl-x[lang="zh"] .x-lede{line-height:1.85}
#atl-x[lang="zh"] .x-sub{text-transform:none;letter-spacing:.02em}
#atl-x *{box-sizing:border-box}#atl-x a{color:var(--x-acc);text-decoration:none}#atl-x a:hover{text-decoration:underline}
#atl-x .x-wrap{max-width:1180px;margin:0 auto;padding:0 16px}
#atl-x .x-pay{background:linear-gradient(90deg,#0e2233,#0b1220 70%);border-bottom:1px solid var(--x-line)}
#atl-x .x-pay .x-wrap{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px}
#atl-x .x-pay-cta{display:inline-flex;gap:8px;align-items:center;background:linear-gradient(90deg,#22d3ee,#0ea5b7);color:#04121b!important;text-decoration:none!important;border-radius:10px;padding:10px 16px;font-size:1rem;font-weight:700;box-shadow:0 6px 18px rgba(34,211,238,.18)}
#atl-x .x-pay-meta{display:inline-flex;flex-wrap:wrap;gap:10px;align-items:center;color:var(--x-mute);font-size:.85rem}
#atl-x .x-pay-amt{background:#0f2236;border:1px solid var(--x-line);border-radius:999px;padding:3px 10px;font-weight:600;color:var(--x-acc)}
#atl-x .x-pay-net{opacity:.85}
#atl-x .x-pay-alt{border:1px solid var(--x-line);border-radius:8px;padding:8px 14px;font-size:.88rem;font-weight:600}
#atl-x .x-nav{position:sticky;top:0;z-index:20;background:rgba(11,18,32,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--x-line)}
#atl-x .x-nav ul{list-style:none;margin:0 auto;padding:10px 16px;display:flex;gap:8px;overflow-x:auto;max-width:1180px;scrollbar-width:none}
#atl-x .x-nav li{flex:0 0 auto}#atl-x .x-nav a{display:inline-block;padding:6px 12px;border:1px solid var(--x-line);border-radius:999px;color:var(--x-ink);font-size:13px;white-space:nowrap}
#atl-x .x-nav a:hover{border-color:var(--x-acc);text-decoration:none}
#atl-x section{padding:44px 0 8px;scroll-margin-top:64px}
#atl-x .x-kick{display:inline-block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--x-acc);margin:0 0 6px}
#atl-x h2{font-size:clamp(22px,3.2vw,32px);line-height:1.2;margin:0 0 10px;color:#fff}
#atl-x h3{font-size:17px;margin:0 0 6px;color:#fff}
#atl-x .x-lede{color:var(--x-mute);max-width:820px;margin:0 0 20px}
#atl-x .x-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
#atl-x .x-infra{margin-top:12px}#atl-x .x-infra-list{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0}#atl-x .x-infra-list li{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--x-line);border-radius:999px;padding:4px 10px;font-size:12px;background:var(--x-card)}#atl-x .x-infra-list svg{color:#7dd3fc}#atl-x .x-infra-list b{color:#fde047;font-weight:700;font-variant-numeric:tabular-nums}#atl-x .x-infra-list i{font-style:normal;color:var(--x-mute);font-size:11px;margin-inline-start:2px}
#atl-x .x-card{background:var(--x-card);border:1px solid var(--x-line);border-radius:14px;padding:16px;min-width:0;overflow-wrap:anywhere}
#atl-x .x-card p{margin:0;color:var(--x-mute);font-size:14px}
#atl-x .x-offers .x-offer{background:linear-gradient(180deg,#122039,#111a2b);border-color:#24405f;display:flex;flex-direction:column;gap:4px}#atl-x .x-price{font-size:26px;font-weight:800;color:#fff;margin:0;letter-spacing:-.01em;line-height:1.1}#atl-x .x-price span{font-size:13px;font-weight:600;color:var(--x-mute);letter-spacing:0}#atl-x .x-offer h3{margin:4px 0 0}#atl-x .x-offer .x-small{margin-top:auto;padding-top:6px}#atl-x .x-trust{margin:14px 0 0;letter-spacing:.02em}
#atl-x .x-road{list-style:none;padding:0;margin:18px 0 0;display:grid;gap:8px}
#atl-x .x-road li{padding:10px 14px;border-inline-start:3px solid var(--x-acc);background:var(--x-card);border-radius:8px;color:var(--x-ink)}
#atl-x .x-chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}
#atl-x .x-chips a{padding:6px 12px;border-radius:999px;background:#0f2236;border:1px solid var(--x-line);font-size:13px}
#atl-x .x-badge{display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:#3b2a07;color:#fcd34d;border:1px solid #6b4e0f;margin:0 0 8px}
#atl-x form{display:grid;gap:10px;margin:0}
#atl-x label{display:grid;gap:4px;font-size:13px;color:var(--x-mute)}
#atl-x input,#atl-x select,#atl-x textarea{width:100%;max-width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--x-line);background:#0a1626;color:var(--x-ink);font:inherit}
#atl-x textarea{min-height:96px;resize:vertical}
#atl-x .x-row{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
#atl-x .x-check{display:flex;gap:8px;align-items:flex-start;grid-template-columns:none}#atl-x .x-check input{width:auto;margin-top:4px}
#atl-x .x-or{align-self:center;justify-self:center;color:var(--x-mute);font-size:13px}
#atl-x button{justify-self:start;padding:10px 18px;border-radius:10px;border:0;background:var(--x-acc);color:#04202a;font-weight:700;font:inherit;font-weight:700;cursor:pointer}
#atl-x .x-hp{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
#atl-x .x-msg{min-height:1.4em;font-size:14px;color:#86efac}
#atl-x .x-disc{margin-top:14px;padding:14px;border-radius:12px;background:#1a1408;border:1px solid #4a3a12;color:#f5deb3;font-size:13px}
#atl-x .x-disc strong{display:block;color:#fcd34d;margin-bottom:4px}
#atl-x .x-um{display:block;margin:36px 0 0;padding:18px 20px;border-radius:14px;background:linear-gradient(135deg,#1e1b4b,#0b2a3a);border:1px solid #3730a3;color:#e0e7ff;font-weight:600}
#atl-x .x-um:hover{text-decoration:none;border-color:#818cf8}
#atl-x .x-ev{list-style:none;margin:0;padding:0;display:grid;gap:10px}
#atl-x .x-ev li{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr);gap:12px;align-items:start;background:var(--x-card);border:1px solid var(--x-line);border-radius:12px;padding:12px 14px}
#atl-x .x-ev time{color:var(--x-acc2);font-weight:700;font-size:14px}
#atl-x .x-ev .x-place{color:var(--x-mute);font-size:13px}
#atl-x .x-tag{display:inline-block;font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--x-line);color:var(--x-mute);margin-inline-start:6px}
#atl-x .x-sub{margin:22px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:.05em;color:var(--x-mute)}
#atl-x .x-ppl .x-card h3{margin-bottom:2px}#atl-x .x-ppl .x-role{color:var(--x-ink);font-size:14px;margin:0 0 6px}
#atl-x .x-cta{display:flex;flex-wrap:wrap;gap:10px}
#atl-x .x-cta a{padding:11px 18px;border-radius:10px;background:#0f2236;border:1px solid var(--x-acc);color:#e0f7fb;font-weight:600}
#atl-x .x-langs{display:flex;flex-wrap:wrap;gap:6px;font-size:12px}#atl-x .x-langs a{padding:3px 8px;border:1px solid var(--x-line);border-radius:6px;color:var(--x-mute)}
#atl-x .x-adwrap{margin:30px 0 0}
#atl-x .atlx-ad:not([data-atl-rendered]),#atl-x .atlx-net:empty{height:0;min-height:0;margin:0;padding:0;border:0;overflow:hidden}
#atl-x .atlx-ad:not([data-atl-rendered]) .atl-ad-label{display:none}
#atl-x .x-small{font-size:12px;color:var(--x-mute);margin:8px 0 0}
@media (max-width:640px){#atl-x section{padding-top:34px}#atl-x .x-ev li{grid-template-columns:1fr;gap:4px}}#atl-x a:focus-visible,#atl-x button:focus-visible{outline:2px solid var(--x-acc);outline-offset:2px}#atl-x .x-cta a,#atl-x .x-nav a{min-height:44px;display:inline-flex;align-items:center}#atl-x .x-nav{scroll-margin-top:0}@media print{#atl-x .x-nav,#atl-x .x-pay,.x-adwrap{display:none!important}#atl-x{padding-bottom:0}}#atl-x .x-pc-head{display:flex;gap:10px;align-items:flex-start;margin-bottom:4px}#atl-x .x-polar-pin{flex:0 0 auto;width:36px;height:36px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#164e63,#0b1220 70%);border:2px solid var(--x-acc);color:#e0f7fb;font-weight:800;font-size:13px;letter-spacing:.02em}#atl-x .x-pc-head h3{margin:0}#atl-x .x-tier{margin:6px 0 0}#atl-x .x-pin-hnwi{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#3b2a07;color:#fcd34d;border:1px solid #6b4e0f}#atl-x .x-pin-inst{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#0f2236;color:#7dd3fc;border:1px solid #1f4d6b}#atl-x .x-coords a{font-size:11px;letter-spacing:.04em}#atl-x .x-polar-pin{cursor:pointer;transition:transform .15s ease}#atl-x .x-polar-pin:hover{transform:scale(1.12)}#atl-x .x-card{transition:border-color .15s ease}#atl-x .x-card:hover{border-color:#2a4a6b}#atl-x .x-rank-card h3{font-size:26px}#atl-x .x-pay-cta{min-height:44px}#atl-x .x-cta a{min-height:44px}#atl-x .x-coords{margin:4px 0 0}#atl-x .x-coord{font-size:11px;color:var(--x-mute);letter-spacing:.04em}#atl-x .x-aff{font-size:13px;color:var(--x-ink);margin:4px 0 0}#atl-x .x-offers .x-offer{display:flex;flex-direction:column;gap:4px;background:linear-gradient(180deg,#12203a,#111a2b);border-color:#24405f}#atl-x .x-price{font-size:26px;font-weight:800;color:#fff;margin:0;letter-spacing:-.01em}#atl-x .x-price span{font-size:13px;font-weight:600;color:var(--x-mute);letter-spacing:0}#atl-x .x-offer h3{margin:2px 0 0}#atl-x .x-offer .x-small{margin-top:auto;padding-top:6px}#atl-x .x-trust{margin-top:12px}@media(max-width:640px){#root div:has(>.atl-home-brandrow){flex-wrap:wrap;height:auto;row-gap:4px;padding-top:4px;padding-bottom:4px}#root .atl-home-brandrow{flex-basis:100%}#root .atl-home-brandrow h1{flex-shrink:1!important;min-width:0;overflow:hidden}#root .atl-home-brandrow h1 span:first-child{overflow:hidden;text-overflow:ellipsis}}
${ARCTIC_CATALOG_CSS}`;

function t(lang: string): Dict { return { ...I18N.en, ...POP_I18N.en, ...(I18N[lang] || {}), ...(POP_I18N[lang] || {}) }; }

/** Yandex RTB slot, same markup pattern as the SPA slots (atl-ads.js scans [data-yandex-rtb-slot]). */
function adSlot(id: string, label = "Advertisement"): string {
  return `<div class="x-adwrap"><aside id="${id}" data-yandex-rtb-slot="${id}" data-atl-ad="${id.replace(/^atl-ad-/, "")}" aria-label="${esc(label)}" class="atl-ad atlx-ad"><span class="atl-ad-label" aria-hidden="true">${esc(label)}</span><div id="yandex_rtb_${id}" class="atl-ad-body"></div></aside></div>`;
}
/** Generic ad-network unit container: stays collapsed (:empty) until a network script fills it. */
const netUnit = (id: string, label = "Advertisement") => `<div class="atlx-net" id="${id}" data-atl-net-unit="${id}" aria-label="${esc(label)}"></div>`;

function eventsLd(lang: string, now: number): object[] {
  return DATA.events
    .filter((e) => e.kind === "conference" && Date.parse(`${e.end || e.start}T23:59:59Z`) >= now)
    .map((e) => ({
      "@type": "Event",
      name: e.name,
      startDate: e.start,
      endDate: e.end || e.start,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: e.venue || e.place, address: e.place },
      url: e.href.startsWith("http") ? e.href : `${ORIGIN}${pre(lang)}${e.href}`,
    }));
}

/** Build the whole extras block for one locale. Pure function of (lang, now). */
/** ARCTIC-CAPITAL-20261211: internal link band to /arctic-capital (EN/RU/ZH/KO/JA). */
const ARCTIC_CAPITAL_BAND: Record<string, { t: string; p: string; cta: string }> = {
  en: { t: "Arctic shipping capital 2026", p: "Container lines, Russian energy and icebreakers, the banks behind them and the Korean state lenders - 34 sourced entities with confidence labels.", cta: "Open the capital map" },
  ru: { t: "Капитал арктического судоходства 2026", p: "Контейнерные линии, российская энергетика и ледоколы, финансирующие банки и корейские государственные кредиторы - 34 сущности с метками достоверности.", cta: "Открыть карту капитала" },
  zh: { t: "2026 北极航运资本", p: "集装箱航线、俄罗斯能源与破冰船、其背后的银行以及韩国国有金融机构 - 34 个有来源与可信度标签的实体。", cta: "打开资本地图" },
  ko: { t: "2026 북극 해운 자본", p: "컨테이너 선사, 러시아 에너지와 쇄빙선, 이를 뒷받침하는 은행과 한국 국책 금융기관 - 신뢰도 라벨이 붙은 34개 주체.", cta: "자본 지도 열기" },
  ja: { t: "2026年 北極海運の資本", p: "コンテナ船社、ロシアのエネルギーと砕氷船、それを支える銀行、韓国の国策金融機関 - 信頼度ラベル付きの34主体。", cta: "資本マップを開く" },
};
function arcticCapitalBand(lang: string): string {
  const b = ARCTIC_CAPITAL_BAND[lang] || ARCTIC_CAPITAL_BAND.en;
  return `<section id="atlx-arctic-capital" aria-labelledby="atlx-ac-h"><h2 id="atlx-ac-h">${esc(b.t)}</h2><p class="x-lede">${esc(b.p)}</p><p><a href="/arctic-capital">${esc(b.cta)}</a></p></section>`;
}
/** OFFERS-20261212: commercial ladder rendered directly under the x402 strip, so the
 *  price list is reachable before the long-form sections instead of 10,000 px down.
 *  Product names and prices are the live SKUs already sold on /pricing and /x402/pay. */
interface OfferText { h: string; l: string; a_h: string; a_p: string; b_h: string; b_p: string; c_h: string; c_p: string; cta: string; nav: string }
const OFFERS: Record<string, OfferText> = {
  en: { h: "Arctic intelligence, priced in the open", l: "Pay per run in USDC over x402, sponsor a corridor, or subscribe to the feed. Every product resolves to a sourced page.", a_h: "Route intel run", a_p: "One route, port or program answered from the atlas and settled per request.", b_h: "Corridor sponsorship", b_p: "Your brand on one Arctic corridor layer for 30 days.", c_h: "Enterprise feed", c_p: "Atlas JSON and alerts by machine, billed monthly.", cta: "Details", nav: "Offers" },
  ru: { h: "Арктическая аналитика с открытыми ценами", l: "Платите за запрос в USDC через x402, спонсируйте коридор или оформите подписку на ленту. Каждый продукт ведёт на страницу с источниками.", a_h: "Справка по маршруту", a_p: "Ответ по маршруту, порту или программе из атласа, оплата за запрос.", b_h: "Спонсорство коридора", b_p: "Ваш бренд на одном арктическом коридоре 30 дней.", c_h: "Корпоративная лента", c_p: "JSON атласа и уведомления для машин, помесячно.", cta: "Подробнее", nav: "Тарифы" },
  zh: { h: "北极情报，价格公开", l: "按次用 x402 支付 USDC、赞助一条走廊，或订阅数据源。每个产品都对应一个有来源的页面。", a_h: "航线情报单次", a_p: "从地图集回答一条航线、港口或项目问题，按次结算。", b_h: "走廊赞助", b_p: "您的品牌在一层北极走廊上展示 30 天。", c_h: "企业数据源", c_p: "机器可读的地图集 JSON 与提醒，按月计费。", cta: "详情", nav: "产品" },
  ja: { h: "北極インテリジェンスを、公開価格で", l: "x402 で USDC を都度支払う、回廊をスポンサーする、フィードを購読する。どの製品も出典付きページに結び付きます。", a_h: "航路インテルの都度実行", a_p: "航路・港・プログラムの質問にアトラスから回答し、リクエストごとに決済。", b_h: "回廊スポンサー", b_p: "北極の回廊レイヤー1つに30日間ブランドを掲載。", c_h: "エンタープライズ・フィード", c_p: "アトラス JSON とアラートを機械向けに、月額課金。", cta: "詳細", nav: "製品" },
  ko: { h: "북극 인텔리전스, 공개 가격으로", l: "x402로 USDC를 건별 결제하거나, 회랑을 후원하거나, 피드를 구독하세요. 모든 상품은 출처가 있는 페이지로 이어집니다.", a_h: "항로 인텔 단건 실행", a_p: "항로·항만·프로그램 질문에 아틀라스가 답하고 건별로 정산합니다.", b_h: "회랑 스폰서십", b_p: "북극 회랑 레이어 하나에 30일간 브랜드를 노출합니다.", c_h: "엔터프라이즈 피드", c_p: "아틀라스 JSON과 알림을 기계용으로 월 구독.", cta: "자세히", nav: "상품" },
  el: { h: "Αρκτική πληροφόρηση με ανοιχτή τιμολόγηση", l: "Πληρωμή ανά εκτέλεση σε USDC μέσω x402, χορηγία διαδρόμου ή συνδρομή στη ροή. Κάθε προϊόν οδηγεί σε σελίδα με πηγές.", a_h: "Εκτέλεση πληροφοριών διαδρομής", a_p: "Μία απάντηση για διαδρομή, λιμάνι ή πρόγραμμα από τον άτλαντα, με χρέωση ανά αίτημα.", b_h: "Χορηγία διαδρόμου", b_p: "Το σήμα σας σε ένα επίπεδο αρκτικού διαδρόμου για 30 ημέρες.", c_h: "Εταιρική ροή", c_p: "JSON του άτλαντα και ειδοποιήσεις για μηχανές, μηνιαία χρέωση.", cta: "Λεπτομέρειες", nav: "Προσφορές" },
  de: { h: "Arktische Intelligenz zu offenen Preisen", l: "Pro Abruf in USDC über x402 zahlen, einen Korridor sponsern oder das Feed abonnieren. Jedes Produkt führt zu einer belegten Seite.", a_h: "Routen-Intel-Abruf", a_p: "Eine Antwort zu Route, Hafen oder Programm aus dem Atlas, pro Anfrage abgerechnet.", b_h: "Korridor-Sponsoring", b_p: "Ihre Marke 30 Tage auf einer arktischen Korridorebene.", c_h: "Enterprise-Feed", c_p: "Atlas-JSON und Alerts maschinenlesbar, monatlich abgerechnet.", cta: "Details", nav: "Angebote" },
  nl: { h: "Arctische intelligentie met open prijzen", l: "Betaal per aanvraag in USDC via x402, sponser een corridor of neem een abonnement op de feed. Elk product leidt naar een pagina met bronnen.", a_h: "Route-intel-aanvraag", a_p: "Eén antwoord over route, haven of programma uit de atlas, per aanvraag afgerekend.", b_h: "Corridor-sponsoring", b_p: "Uw merk 30 dagen op één Arctische corridorlaag.", c_h: "Enterprise-feed", c_p: "Atlas-JSON en meldingen machinaal, maandelijks gefactureerd.", cta: "Details", nav: "Aanbod" },
  fr: { h: "L'intelligence arctique à prix ouvert", l: "Payez à la requête en USDC via x402, sponsorisez un corridor ou abonnez-vous au flux. Chaque produit mène à une page sourcée.", a_h: "Requête d'intel de route", a_p: "Une réponse sur une route, un port ou un programme depuis l'atlas, réglée à la requête.", b_h: "Sponsoring de corridor", b_p: "Votre marque sur une couche de corridor arctique pendant 30 jours.", c_h: "Flux entreprise", c_p: "JSON de l'atlas et alertes pour machines, facturés au mois.", cta: "Détails", nav: "Offres" },
  es: { h: "Inteligencia ártica con precios abiertos", l: "Paga por consulta en USDC vía x402, patrocina un corredor o suscríbete al feed. Cada producto lleva a una página con fuentes.", a_h: "Consulta de inteligencia de ruta", a_p: "Una respuesta sobre ruta, puerto o programa desde el atlas, liquidada por consulta.", b_h: "Patrocinio de corredor", b_p: "Tu marca en una capa de corredor ártico durante 30 días.", c_h: "Feed empresarial", c_p: "JSON del atlas y alertas para máquinas, facturado mensualmente.", cta: "Detalles", nav: "Ofertas" },
  it: { h: "Intelligenza artica a prezzi aperti", l: "Paghi per richiesta in USDC via x402, sponsorizzi un corridoio o ti abboni al feed. Ogni prodotto porta a una pagina con fonti.", a_h: "Richiesta di intel di rotta", a_p: "Una risposta su rotta, porto o programma dall'atlante, regolata per richiesta.", b_h: "Sponsorizzazione di corridoio", b_p: "Il tuo marchio su uno strato di corridoio artico per 30 giorni.", c_h: "Feed enterprise", c_p: "JSON dell'atlante e avvisi per macchine, fatturati al mese.", cta: "Dettagli", nav: "Offerte" },
  pt: { h: "Inteligência ártica com preços abertos", l: "Pague por consulta em USDC via x402, patrocine um corredor ou assine o feed. Cada produto leva a uma página com fontes.", a_h: "Consulta de inteligência de rota", a_p: "Uma resposta sobre rota, porto ou programa a partir do atlas, liquidada por pedido.", b_h: "Patrocínio de corredor", b_p: "A sua marca numa camada de corredor ártico durante 30 dias.", c_h: "Feed empresarial", c_p: "JSON do atlas e alertas para máquinas, faturados mensalmente.", cta: "Detalhes", nav: "Ofertas" },
  tr: { h: "Açık fiyatlı Arktik istihbaratı", l: "x402 ile USDC ödeyerek istek başına alın, bir koridora sponsor olun veya akışa abone olun. Her ürün kaynaklı bir sayfaya bağlanır.", a_h: "Rota istihbarat isteği", a_p: "Atlastan rota, liman veya program için tek yanıt, istek başına ödenir.", b_h: "Koridor sponsorluğu", b_p: "Markanız 30 gün boyunca bir Arktik koridor katmanında.", c_h: "Kurumsal akış", c_p: "Atlas JSON'u ve uyarılar makineler için, aylık faturalanır.", cta: "Ayrıntılar", nav: "Teklifler" },
  ar: { h: "استخبارات القطب الشمالي بأسعار معلنة", l: "ادفع لكل طلب بعملة USDC عبر x402، أو ارعَ ممرًا، أو اشترك في التغذية. كل منتج يقود إلى صفحة موثقة المصادر.", a_h: "طلب استخبارات مسار", a_p: "إجابة واحدة عن مسار أو ميناء أو برنامج من الأطلس، تُسوَّى لكل طلب.", b_h: "رعاية ممر", b_p: "علامتك على طبقة ممر قطبي واحد لمدة 30 يومًا.", c_h: "تغذية المؤسسات", c_p: "JSON الأطلس والتنبيهات للآلات، بفاتورة شهرية.", cta: "التفاصيل", nav: "العروض" },
  hi: { h: "आर्कटिक इंटेलिजेंस, खुली कीमतों पर", l: "x402 से USDC में प्रति-अनुरोध भुगतान करें, किसी कॉरिडोर को प्रायोजित करें या फ़ीड की सदस्यता लें। हर उत्पाद स्रोत-सहित पेज पर जाता है।", a_h: "रूट इंटेल अनुरोध", a_p: "एटलस से मार्ग, बंदरगाह या कार्यक्रम पर एक उत्तर, प्रति अनुरोध निपटान।", b_h: "कॉरिडोर प्रायोजन", b_p: "30 दिनों के लिए एक आर्कटिक कॉरिडोर लेयर पर आपका ब्रांड।", c_h: "एंटरप्राइज़ फ़ीड", c_p: "मशीनों के लिए एटलस JSON और अलर्ट, मासिक बिलिंग।", cta: "विवरण", nav: "ऑफ़र" },
  vi: { h: "Tình báo Bắc Cực với giá công khai", l: "Trả theo lượt bằng USDC qua x402, tài trợ một hành lang hoặc đăng ký nguồn tin. Mọi sản phẩm đều dẫn tới trang có nguồn.", a_h: "Lượt tình báo tuyến", a_p: "Một câu trả lời về tuyến, cảng hoặc chương trình từ atlas, thanh toán theo lượt.", b_h: "Tài trợ hành lang", b_p: "Thương hiệu của bạn trên một lớp hành lang Bắc Cực trong 30 ngày.", c_h: "Nguồn tin doanh nghiệp", c_p: "JSON atlas và cảnh báo cho máy, tính phí theo tháng.", cta: "Chi tiết", nav: "Ưu đãi" },
  id: { h: "Intelijen Arktik dengan harga terbuka", l: "Bayar per permintaan dalam USDC via x402, sponsori koridor, atau berlangganan feed. Setiap produk mengarah ke halaman bersumber.", a_h: "Permintaan intel rute", a_p: "Satu jawaban tentang rute, pelabuhan, atau program dari atlas, diselesaikan per permintaan.", b_h: "Sponsor koridor", b_p: "Merek Anda pada satu lapisan koridor Arktik selama 30 hari.", c_h: "Feed perusahaan", c_p: "JSON atlas dan peringatan untuk mesin, ditagih bulanan.", cta: "Detail", nav: "Penawaran" },
  da: { h: "Arktisk intelligens til åbne priser", l: "Betal pr. kørsel i USDC via x402, sponsorér en korridor eller abonnér på feedet. Hvert produkt fører til en side med kilder.", a_h: "Rute-intel-kørsel", a_p: "Ét svar om rute, havn eller program fra atlasset, afregnet pr. forespørgsel.", b_h: "Korridorsponsorat", b_p: "Dit brand på ét arktisk korridorlag i 30 dage.", c_h: "Enterprise-feed", c_p: "Atlas-JSON og advarsler maskinelt, faktureret månedligt.", cta: "Detaljer", nav: "Tilbud" },
  fi: { h: "Arktista tiedustelua avoimin hinnoin", l: "Maksa pyynnöittäin USDC:nä x402:n kautta, sponsoroi käytävä tai tilaa syöte. Jokainen tuote johtaa lähteistettyyn sivuun.", a_h: "Reitti-intel-pyyntö", a_p: "Yksi vastaus reitistä, satamasta tai ohjelmasta atlaksesta, selvitetään pyynnöittäin.", b_h: "Käytäväsponsorointi", b_p: "Brändisi yhdellä arktisella käytäväkerroksella 30 päivää.", c_h: "Yrityssyöte", c_p: "Atlas-JSON ja hälytykset koneille, kuukausilaskutus.", cta: "Lisätiedot", nav: "Tarjoukset" },
  sv: { h: "Arktisk intelligens till öppna priser", l: "Betala per körning i USDC via x402, sponsra en korridor eller prenumerera på flödet. Varje produkt leder till en sida med källor.", a_h: "Rutt-intel-körning", a_p: "Ett svar om rutt, hamn eller program från atlasen, avräknas per förfrågan.", b_h: "Korridorssponsring", b_p: "Ditt varumärke på ett arktiskt korridorlager i 30 dagar.", c_h: "Enterprise-flöde", c_p: "Atlas-JSON och larm maskinellt, faktureras månadsvis.", cta: "Detaljer", nav: "Erbjudanden" },
  nb: { h: "Arktisk etterretning til åpne priser", l: "Betal per kjøring i USDC via x402, spons en korridor eller abonnér på feeden. Hvert produkt fører til en side med kilder.", a_h: "Rute-intel-kjøring", a_p: "Ett svar om rute, havn eller program fra atlaset, gjort opp per forespørsel.", b_h: "Korridorsponsing", b_p: "Merkevaren din på ett arktisk korridorslag i 30 dager.", c_h: "Enterprise-feed", c_p: "Atlas-JSON og varsler maskinelt, faktureres månedlig.", cta: "Detaljer", nav: "Tilbud" },
  is: { h: "Norðurslóðaupplýsingar á opnum verðum", l: "Greiddu fyrir hverja beiðni í USDC í gegnum x402, styrktu gang eða gerðu áskrift að straumnum. Hver vara leiðir á síðu með heimildum.", a_h: "Leiðaupplýsingabeiðni", a_p: "Eitt svar um leið, höfn eða áætlun úr atlasinu, gert upp fyrir hverja beiðni.", b_h: "Styrking gangs", b_p: "Vörumerkið þitt á einu norðurslóðagangs lagi í 30 daga.", c_h: "Fyrirtækjastraumur", c_p: "Atlas-JSON og viðvaranir fyrir vélar, mánaðarleg innheimta.", cta: "Nánar", nav: "Tilboð" },
  cs: { h: "Arktická inteligence s otevřenými cenami", l: "Plaťte za běh v USDC přes x402, sponzorujte koridor nebo si předplaťte feed. Každý produkt vede na stránku se zdroji.", a_h: "Běh trasové inteligence", a_p: "Jedna trasa, přístav nebo program zodpovězený z atlasu, účtováno za požadavek.", b_h: "Sponzorství koridoru", b_p: "Vaše značka na jedné vrstvě arktického koridoru po 30 dní.", c_h: "Podnikový feed", c_p: "Atlas JSON a upozornění pro stroje, měsíční fakturace.", cta: "Podrobnosti", nav: "Nabídky" },
};
const TRUST: Record<string, string> = {
  en: "155 ports · 27 lanes · 714 programs · 22 languages · x402 · USDC · Base",
  ru: "155 портов · 27 маршрутов · 714 программ · 22 языка · x402 · USDC · Base",
  zh: "155 个港口 · 27 条航线 · 714 个项目 · 22 种语言 · x402 · USDC · Base",
  ja: "155 港 · 27 航路 · 714 プログラム · 22 言語 · x402 · USDC · Base",
  ko: "155개 항만 · 27개 항로 · 714개 프로그램 · 22개 언어 · x402 · USDC · Base",
  el: "155 λιμάνια · 27 διαδρομές · 714 προγράμματα · 22 γλώσσες · x402 · USDC · Base",
  de: "155 Häfen · 27 Routen · 714 Programme · 22 Sprachen · x402 · USDC · Base",
  nl: "155 havens · 27 routes · 714 programma's · 22 talen · x402 · USDC · Base",
  fr: "155 ports · 27 routes · 714 programmes · 22 langues · x402 · USDC · Base",
  es: "155 puertos · 27 rutas · 714 programas · 22 idiomas · x402 · USDC · Base",
  it: "155 porti · 27 rotte · 714 programmi · 22 lingue · x402 · USDC · Base",
  pt: "155 portos · 27 rotas · 714 programas · 22 idiomas · x402 · USDC · Base",
  tr: "155 liman · 27 rota · 714 program · 22 dil · x402 · USDC · Base",
  ar: "155 ميناءً · 27 مسارًا · 714 برنامجًا · 22 لغة · x402 · USDC · Base",
  hi: "155 बंदरगाह · 27 मार्ग · 714 कार्यक्रम · 22 भाषाएँ · x402 · USDC · Base",
  vi: "155 cảng · 27 tuyến · 714 chương trình · 22 ngôn ngữ · x402 · USDC · Base",
  id: "155 pelabuhan · 27 rute · 714 program · 22 bahasa · x402 · USDC · Base",
  da: "155 havne · 27 ruter · 714 programmer · 22 sprog · x402 · USDC · Base",
  fi: "155 satamaa · 27 reittiä · 714 ohjelmaa · 22 kieltä · x402 · USDC · Base",
  sv: "155 hamnar · 27 rutter · 714 program · 22 språk · x402 · USDC · Base",
  nb: "155 havner · 27 ruter · 714 programmer · 22 språk · x402 · USDC · Base",
  is: "155 hafnir · 27 leiðir · 714 áætlanir · 22 tungumál · x402 · USDC · Base",
  cs: "155 přístavů · 27 tras · 714 programů · 22 jazyků · x402 · USDC · Base",
};const LANG_COUNT = (() => {
  try {
    return readdirSync(new URL("../../public/x402/i18n/", import.meta.url)).filter((f) => f.endsWith(".json")).length;
  } catch { return 0; }
})();
function trustLine(lang: string): string {
  const line = TRUST[lang] || TRUST.en;
  return LANG_COUNT > 0 ? line.replace(/\b22\b/, String(LANG_COUNT)) : line;
}
function offersBand(lang: string): string {
  const o = OFFERS[lang] || OFFERS.en;
  const p = pre(lang);
  return `<section id="atlx-offers" aria-labelledby="atlx-offers-h"><div class="x-wrap">
<h2 id="atlx-offers-h">${esc(o.h)}</h2><p class="x-lede">${esc(o.l)}</p>
<div class="x-grid x-offers">
<div class="x-card x-offer"><p class="x-price" dir="ltr">5 <span>USDC</span><span class="x-loc" data-usd="5" style="font-size:12px;font-weight:600;color:var(--x-mute);margin-inline-start:6px"></span></p><h3>${esc(o.a_h)}</h3><p>${esc(o.a_p)}</p><p class="x-small"><a href="${p}/x402/pay">${esc(o.cta)} →</a></p></div>
<div class="x-card x-offer"><p class="x-price" dir="ltr">149 <span>USDC / 30d</span><span class="x-loc" data-usd="149" style="font-size:12px;font-weight:600;color:var(--x-mute);margin-inline-start:6px"></span></p><h3>${esc(o.b_h)}</h3><p>${esc(o.b_p)}</p><p class="x-small"><a href="${p}/pricing">${esc(o.cta)} →</a></p></div>
<div class="x-card x-offer"><p class="x-price" dir="ltr">49 <span>USD / mo</span><span class="x-loc" data-usd="49" style="font-size:12px;font-weight:600;color:var(--x-mute);margin-inline-start:6px"></span></p><h3>${esc(o.c_h)}</h3><p>${esc(o.c_p)}</p><p class="x-small"><a href="${p}/pricing">${esc(o.cta)} →</a></p></div>
</div>
<p class="x-small x-trust" dir="auto">${esc(trustLine(lang))}</p>
</div></section>`;
}
// ---- POPULATION-20261214: formatters, polar projection, schematic density map ----
const numFmt = (n: number, lang: string, max = 0) => {
  try { return new Intl.NumberFormat(lang === "nb" ? "nb-NO" : lang, { maximumFractionDigits: max }).format(n); } catch { return String(n); }
};
const compactFmt = (n: number, lang: string) => {
  try { return new Intl.NumberFormat(lang === "nb" ? "nb-NO" : lang, { notation: "compact", maximumFractionDigits: 2 }).format(n); } catch { return String(n); }
};
const regionName = (iso2: string, lang: string) => {
  try { return new Intl.DisplayNames([lang === "nb" ? "nb-NO" : lang], { type: "region" }).of(iso2) || iso2; } catch { return iso2; }
};const currencyName = (ccy: string, lang: string) => {
  try { return new Intl.DisplayNames([lang === "nb" ? "nb-NO" : lang], { type: "currency" }).of(ccy) || ccy; } catch { return ccy; }
};
const pctFmt = (v: number, lang: string, max = 1) => {
  try { return new Intl.NumberFormat(lang === "nb" ? "nb-NO" : lang, { style: "percent", maximumFractionDigits: max }).format(v); } catch { return `${Math.round(v * 100)}%`; }
};

/** Polar azimuthal equidistant around the North Pole: r = 90 - lat degrees, lon as the angle. */
const POLAR_SCALE = 3.2; // svg units per degree of colatitude (Arctic Circle ring at ~75)
const project = (lon: number, lat: number): [number, number] => {
  const r = Math.max(0, 90 - lat) * POLAR_SCALE, a = (lon * Math.PI) / 180;
  return [180 + r * Math.sin(a), 180 - r * Math.cos(a)];
};

let _cities: { lon: number; lat: number; pop: number; name: string; iso2: string }[] | null = null;
function atlasCities() {
  if (_cities) return _cities;
  try {
    const g = JSON.parse(readFileSync(new URL("../../atlas.4326.geojson", import.meta.url), "utf8"));
    _cities = (g.features || [])
      .filter((f: any) => f?.properties?.layer === "cities" && Array.isArray(f?.geometry?.coordinates))
      .map((f: any) => {
        const m = String(f.properties.population ?? "").match(/[0-9][0-9.,]*/);
        const pop = m ? parseInt(m[0].replace(/[^0-9]/g, ""), 10) : 0;
        return { lon: Number(f.geometry.coordinates[0]), lat: Number(f.geometry.coordinates[1]), pop: Number.isFinite(pop) ? pop : 0, name: String(f.properties.name || ""), iso2: String(f.properties.iso2 || "") };
      })
      .filter((c: { lon: number; lat: number }) => Number.isFinite(c.lon) && Number.isFinite(c.lat));
  } catch { _cities = []; }
  return _cities!;
}

const CELL = 5; // degrees per density cell
let _density: { cells: { x: number; y: number; v: number }[]; max: number } | null = null;
function densityGrid() {
  if (_density) return _density;
  // Only cities at 55N+ carry the Arctic density: the atlas also holds sub-Arctic outliers
  // (Vladivostok 43N, Kaliningrad 54.7N) whose weight would dominate the disc.
  const pts = atlasCities().filter((c) => c.lat >= 55).map((c) => ({ xy: project(c.lon, c.lat), pop: c.pop }));
  const sigma = 4.5 * POLAR_SCALE, twoS2 = 2 * sigma * sigma;
  const cells: { x: number; y: number; v: number }[] = [];
  let max = 0;
  for (let x = 0; x < 360; x += CELL) for (let y = 0; y < 360; y += CELL) {
    const cx = x + CELL / 2, cy = y + CELL / 2;
    if (Math.hypot(cx - 180, cy - 180) > 172) continue;
    let v = 0;
    for (const p of pts) {
      const d2 = (p.xy[0] - cx) ** 2 + (p.xy[1] - cy) ** 2;
      if (d2 < 4 * twoS2) v += p.pop * Math.exp(-d2 / twoS2);
    }
    if (v > 0) { cells.push({ x, y, v }); if (v > max) max = v; }
  }
  _density = { cells, max };
  return _density;
}

const hexRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: string, b: string, t: number) => {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};
const densityRamp = (t: number) => (t < 0.5 ? mix("#0e7490", "#f59e0b", t * 2) : mix("#f59e0b", "#fde68a", (t - 0.5) * 2));

/** Schematic population-density disc: Gaussian kernel over the mapped cities, polar projection. */
function densitySvg(lang: string, label: string, circleLabel: string): string {
  const { cells, max } = densityGrid();
  const CX = 180, CY = 180, DISC = 35 * POLAR_SCALE;
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    return `<line x1="${CX}" y1="${CY}" x2="${(CX + DISC * Math.sin(a)).toFixed(1)}" y2="${(CY - DISC * Math.cos(a)).toFixed(1)}" stroke="#22384d" stroke-width="0.4"/>`;
  }).join("");
  // Cells are bucketed into 12 opacity/colour levels and emitted as one path per level:
  // the same shading as ~1,500 rectangles, ~40x smaller HTML on every locale home.
  const buckets = new Map<number, string[]>();
  for (const c of cells) {
    const t = Math.log10(1 + 99 * (c.v / max)) / 2;
    if (t < 0.08) continue;
    const k = Math.min(11, Math.floor(t * 12));
    const seg = buckets.get(k) || [];
    seg.push(`M${c.x} ${c.y}h${CELL}v${CELL}h-${CELL}z`);
    buckets.set(k, seg);
  }
  const rects = [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([k, seg]) => {
    const t = (k + 0.5) / 12;
    return `<path d="${seg.join("")}" fill="${densityRamp(t)}" opacity="${(0.16 + 0.84 * t).toFixed(2)}"/>`;
  }).join("");
  const rings = ([[80, "80°N"], [70, "70°N"], [66.56, ""], [60, "60°N"]] as [number, string][]).map(([lat, txt]) => {
    const r = (90 - lat) * POLAR_SCALE;
    const circle = `<circle cx="${CX}" cy="${CY}" r="${r.toFixed(1)}" fill="none" stroke="#38536b" stroke-width="0.5"${txt ? "" : ' stroke-dasharray="2 2"'}/>`;
    const tick = txt ? `<text x="${(CX - r - 2).toFixed(1)}" y="${CY + 2.6}" text-anchor="end" font-size="6.5" fill="#6f8ba1" stroke="#050b14" stroke-width="1.4" paint-order="stroke">${txt}</text>` : "";
    return circle + tick;
  }).join("");
  const acA = (130 * Math.PI) / 180, acR = 23.44 * POLAR_SCALE;
  const circleTag = `<text x="${(CX + acR * Math.sin(acA) + 3).toFixed(1)}" y="${(CY - acR * Math.cos(acA) + 2.4).toFixed(1)}" text-anchor="start" font-size="6.5" fill="#8aa4b8" stroke="#050b14" stroke-width="1.4" paint-order="stroke">${esc(circleLabel)} · 66.5°N</text>`;
  const cities = atlasCities().filter((c) => c.pop > 0 && c.lat >= 55).sort((a, b) => b.pop - a.pop);
  const dots = cities.slice(0, 14).map((c) => {
    const [x, y] = project(c.lon, c.lat);
    const txt = `${c.name} · ${numFmt(c.pop, lang)}`;
    return `<g class="x-pop-city" tabindex="0" role="img" aria-label="${esc(txt)}"><title>${esc(txt)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.9 + Math.min(1.9, Math.sqrt(c.pop) / 280)).toFixed(2)}" fill="#e0f7fb" stroke="#04121b" stroke-width="0.4"/></g>`;
  }).join("");
  // Name labels for the largest cities, placed radially outward; a label is dropped
  // when its estimated box would collide with one already placed.
  const placed: { x0: number; x1: number; y: number }[] = [];
  const labels: string[] = [];
  for (const c of cities) {
    if (labels.length >= 5) break;
    const [x, y] = project(c.lon, c.lat);
    const a = (c.lon * Math.PI) / 180, sn = Math.sin(a);
    const lx = x + 4.5 * sn, ly = y - 4.5 * Math.cos(a) + 2.4;
    const anchor = sn > 0.25 ? "start" : sn < -0.25 ? "end" : "middle";
    const w = c.name.length * 3.7;
    const x0 = anchor === "start" ? lx : anchor === "end" ? lx - w : lx - w / 2;
    const box = { x0: x0 - 1, x1: x0 + w + 1, y: ly };
    if (placed.some((p) => !(box.x1 < p.x0 || box.x0 > p.x1 || Math.abs(box.y - p.y) > 10))) continue;
    placed.push(box);
    labels.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="7" fill="#cfe9f3" stroke="#050b14" stroke-width="1.6" paint-order="stroke" pointer-events="none">${esc(c.name)}</text>`);
  }
  return `<svg viewBox="0 0 360 360" role="img" aria-label="${esc(label)}" style="width:100%;max-width:520px;height:auto;display:block;margin:0 auto;background:radial-gradient(circle at 50% 42%,#0b2236,#050b14 72%);border-radius:14px">${spokes}${rects}${rings}<circle cx="${CX}" cy="${CY}" r="${DISC.toFixed(1)}" fill="none" stroke="#1e3a52" stroke-width="0.6"/>${circleTag}${dots}${labels.join("")}<circle cx="${CX}" cy="${CY}" r="1.6" fill="#22d3ee"/></svg>`;
}
/** 2003 -> 2036 projection chart: solid = reported, dashed = published projection, dotted = ATL model. */
function projectionSvg(lang: string): string {
  const W = 520, H = 250, pad = { l: 44, r: 14, t: 24, b: 26 };
  const series: { year: number; people: number; kind: string }[] = POP.series;
  const ys = series.map((s) => s.people);
  const y0 = Math.floor((Math.min(...ys) - 40000) / 50000) * 50000;
  const y1 = Math.ceil((Math.max(...ys) + 40000) / 50000) * 50000;
  const X = (yr: number) => pad.l + ((yr - 2000) / 40) * (W - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - (v - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const ticks: number[] = [];
  for (let v = y0; v <= y1 + 1; v += 50000) ticks.push(v);
  const grid = ticks.map((v) => `<line x1="${pad.l}" y1="${Y(v).toFixed(1)}" x2="${W - pad.r}" y2="${Y(v).toFixed(1)}" stroke="#1c2f45" stroke-width="0.6"/><text x="${pad.l - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#7f97a8">${esc(compactFmt(v, lang))}</text>`).join("");
  const years = series.map((s) => `<line x1="${X(s.year).toFixed(1)}" y1="${pad.t}" x2="${X(s.year).toFixed(1)}" y2="${H - pad.b}" stroke="#1c2f45" stroke-width="0.6"/>`).join("");
  const seg = (a: any, b: any, dash: string) => `<line x1="${X(a.year).toFixed(1)}" y1="${Y(a.people).toFixed(1)}" x2="${X(b.year).toFixed(1)}" y2="${Y(b.people).toFixed(1)}" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
  const path = series.map((s, i) => (i ? seg(series[i - 1], s, s.kind === "reported" ? "" : s.kind === "projected" ? "6 4" : "2 3") : "")).join("");
  const area = `<path d="M${X(series[0].year).toFixed(1)},${H - pad.b} ${series.map((s) => `L${X(s.year).toFixed(1)},${Y(s.people).toFixed(1)}`).join(" ")} L${X(series[series.length - 1].year).toFixed(1)},${H - pad.b} Z" fill="#22d3ee" opacity="0.08"/>`;
  const dots = series.map((s) => `<circle cx="${X(s.year).toFixed(1)}" cy="${Y(s.people).toFixed(1)}" r="${s.kind === "reported" ? 4 : 3.2}" fill="${s.kind === "reported" ? "#22d3ee" : "#0b1220"}" stroke="#22d3ee" stroke-width="1.6"><title>${s.year} · ${esc(numFmt(s.people, lang))}</title></circle>`).join("");
  const labels = series.map((s) => `<text x="${X(s.year).toFixed(1)}" y="${(Y(s.people) - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#cfe9f3" stroke="#0a1422" stroke-width="2.4" paint-order="stroke">${esc(compactFmt(s.people, lang))}</text><text x="${X(s.year).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#7f97a8">${s.year}</text>`).join("");
  const end = series[series.length - 1];
  const endRing = `<circle cx="${X(end.year).toFixed(1)}" cy="${Y(end.people).toFixed(1)}" r="7.5" fill="none" stroke="#f59e0b" stroke-width="1" opacity="0.7"/>`;
  const aria = `${compactFmt(series[0].people, lang)} - ${compactFmt(end.people, lang)}`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}" style="width:100%;height:auto;display:block;background:linear-gradient(180deg,#0d1b2d,#0a1422);border-radius:14px;border:1px solid #1e3a52">${grid}${years}${area}${path}${dots}${labels}${endRing}</svg>`;
}
export function homeExtrasHtml(lang: string, now = Date.now()): string {
  const L = (HOME_LOCALES as readonly string[]).includes(lang) ? lang : "en";
  const s = t(L);
  const p = pre(L);
  const O = OFFERS[L] || OFFERS.en;
  const rtl = L === "ar";
  const msgAttrs = `data-ok="${esc(s.msg_ok)}" data-err="${esc(s.msg_err)}" data-rate="${esc(s.msg_rate)}"`;

  const nav = [["atlx-offers", O.nav], ["atlx-star", s.nav_star], ["atlx-routes", s.nav_routes], ["atlx-corridor", s.nav_corridor], ["atlx-audiences", s.nav_audiences], ["atlx-vessels", s.nav_vessels], ["atlx-atlas", s.nav_atlas], ["atlx-funding", s.nav_funding], ["atlx-token", s.nav_token], ["atlx-events", s.nav_events], ["atlx-people", s.nav_people],["atlx-capital", s.nav_capital || "Capital people"], ["atlx-contribute", s.nav_contrib], ["atlx-support", s.nav_support], ["atlx-diligence", s.nav_diligence || "Diligence"], ["atlx-population", s.nav_population || "Population"]]
    .map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join("");

  const facts = DATA.fact_indexes.map((k) => `<a href="${p}/${k}">${esc(s[`fx_${k}`] || k)}</a>`).join("");

  const star = `<section id="atlx-star" aria-labelledby="atlx-star-h"><div class="x-wrap">
<p class="x-kick">${esc(s.star_kicker)}</p><h2 id="atlx-star-h">${esc(s.star_h)}</h2><p class="x-lede">${esc(s.star_lede)}</p>
<div class="x-grid">${[1, 2, 3, 4].map((i) => `<div class="x-card"><h3>${esc(s[`star_c${i}_h`])}</h3><p>${esc(s[`star_c${i}_p`])}</p></div>`).join("")}</div>
<h3 class="x-sub">${esc(s.road_h)}</h3><ol class="x-road">${[1, 2, 3, 4].map((i) => `<li>${esc(s[`road_${i}`])}</li>`).join("")}</ol>
<h3 class="x-sub">${esc(s.explore_h)}</h3><nav class="x-chips" aria-label="${esc(s.explore_h)}">${facts}</nav>
</div></section>`;

  const token = `<section id="atlx-token" aria-labelledby="atlx-token-h"><div class="x-wrap">
<span class="x-badge">${esc(s.tok_badge)}</span><h2 id="atlx-token-h">${esc(s.tok_h)}</h2><p class="x-lede">${esc(s.tok_lede)}</p>
<div class="x-grid">${[1, 2, 3, 4].map((i) => `<div class="x-card"><h3>${esc(s[`tok_c${i}_h`])}</h3><p>${esc(s[`tok_c${i}_p`])}</p></div>`).join("")}</div>
<div class="x-card" style="margin-top:14px"><h3>${esc(s.tok_form_h)}</h3>
<form method="post" action="/api/atl-interest" data-atlx="interest" ${msgAttrs} novalidate>
<input type="hidden" name="lang" value="${L}">
<div class="x-row"><label>${esc(s.f_email)}<input type="email" name="email" maxlength="254" autocomplete="email"></label>
<label>${esc(s.f_wallet)}<input type="text" name="wallet" maxlength="128" autocomplete="off" spellcheck="false" dir="ltr"></label></div>
<label>${esc(s.f_role)}<select name="role"><option value="supporter">${esc(s.role_sup)}</option><option value="builder">${esc(s.role_build)}</option><option value="media">${esc(s.role_media)}</option><option value="business">${esc(s.role_biz)}</option></select></label>
<label class="x-hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<label class="x-check"><input type="checkbox" name="consent" value="1" required><span>${esc(s.f_consent_tok)}</span></label>
<button type="submit">${esc(s.f_submit_tok)}</button><p class="x-msg" role="status" aria-live="polite"></p>
<p class="x-small">${esc(s.privacy)}</p></form></div>
<div class="x-disc" role="note"><strong>${esc(s.disc_h)}</strong>${esc(s.disc_p)}</div>
<a class="x-um" href="${esc(DATA.um_banner.href)}" rel="noopener" target="_blank" data-atl-crossbanner="unicornsmap">${esc(s.um_banner || DATA.um_banner.copy)} →</a>
</div></section>`;


  // Corridor intelligence (sourced NSR 2026 estimates + layer counts)
  const corridor = `<section id="atlx-corridor" aria-labelledby="atlx-corridor-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_corridor)}</p><h2 id="atlx-corridor-h">${esc(s.cor_h)}</h2><p class="x-lede">${esc(s.cor_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>104</h3><p>${esc(s.cor_voyages)} · 30 Sep 2026 (CHNL)</p></div>
<div class="x-card"><h3>3.7 Mt</h3><p>${esc(s.cor_cargo)}</p></div>
<div class="x-card"><h3>7.8M DWT</h3><p>${esc(s.cor_dwt)}</p></div>
<div class="x-card"><h3>~150</h3><p>${esc(s.cor_proj)}</p></div>
</div>
<div class="x-cta" style="margin-top:14px"><a href="${p}/opportunity">${esc(s.cor_cta1)} →</a><a href="${p}/arctic-economic-atlas">${esc(s.cor_cta2)} →</a><a href="${p}/china-polar-silk-road">${esc(s.cor_cta3)} →</a></div>
<p class="x-small">${esc(s.cor_note)} ${esc(s.cor_src)}</p>
</div></section>`;

  const audiences = `<section id="atlx-audiences" aria-labelledby="atlx-audiences-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_audiences)}</p><h2 id="atlx-audiences-h">${esc(s.aud_h)}</h2><p class="x-lede">${esc(s.aud_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.aud_b_h)}</h3><p>${esc(s.aud_b_p)}</p><p class="x-small"><a href="${p}/companies">${esc(s.aud_cta_companies)} →</a></p></div>
<div class="x-card"><h3>${esc(s.aud_e_h)}</h3><p>${esc(s.aud_e_p)}</p><p class="x-small"><a href="${p}/pricing">${esc(s.aud_cta_funding)} →</a></p></div>
<div class="x-card"><h3>${esc(s.aud_g_h)}</h3><p>${esc(s.aud_g_p)}</p><p class="x-small"><a href="${p}/funding">${esc(s.aud_cta_funding)} →</a></p></div>
<div class="x-card"><h3>${esc(s.aud_hnwi_h)}</h3><p>${esc(s.aud_hnwi_p)}</p><p class="x-small"><a href="${p}/people">${esc(s.aud_cta_people)} →</a> · <a href="${p}/collaborate">${esc(s.aud_cta_collab)} →</a></p></div>
</div></div></section>`;

  const routes = `<section id="atlx-routes" aria-labelledby="atlx-routes-h"><div class="x-wrap">
<h2 id="atlx-routes-h">${esc(s.routes_h)}</h2><p class="x-lede">${esc(s.routes_lede)}</p>
<div class="x-grid">${[1,2,3,4,5,6].map((i) => `<div class="x-card"><h3>${esc(s[`route${i}_h`])}</h3><p>${esc(s[`route${i}_p`])}</p></div>`).join("")}</div>
<div class="x-cta" style="margin-top:12px"><a href="${p}/arctic-economic-atlas">${esc(s.routes_cta_atlas || s.routes_cta)} →</a><a href="${p}/companies">${esc(s.routes_cta_companies || s.routes_cta)} →</a><a href="${p}/programs">${esc(s.routes_cta_programs || s.routes_cta)} →</a></div>
<p class="x-small">${esc(s.routes_total)}</p>
</div></section>`;

  const rank = `<section id="atlx-rank" aria-labelledby="atlx-rank-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_atlas)}</p><h2 id="atlx-rank-h">${esc(s.rank_h)}</h2><p class="x-lede">${esc(s.rank_lede)}</p>
${rankTable(L)}
<div class="x-cta" style="margin-top:12px"><a href="/atlas/atlas.geojson">${esc(s.rank_cta)} →</a><a href="/atlas/atlas.manifest.json">${esc(s.rank_cta2)} →</a></div>
<p class="x-small">${esc(s.rank_note)}</p>
</div></section>`;

  const yacht = `<section id="atlx-yacht" aria-labelledby="atlx-yacht-h"><div class="x-wrap">
<p class="x-kick">${esc(s.yacht_kick || "Polar yacht dossier")}</p><h2 id="atlx-yacht-h">${esc(s.yacht_h)}</h2><p class="x-lede">${esc(s.yacht_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.yacht_y1_h)}</h3><p>${esc(s.yacht_y1_p)}</p></div>
<div class="x-card"><h3>${esc(s.yacht_y2_h)}</h3><p>${esc(s.yacht_y2_p)}</p></div>
<div class="x-card"><h3>${esc(s.yacht_y3_h)}</h3><p>${esc(s.yacht_y3_p)}</p></div>
</div>
<p class="x-small">${esc(s.yacht_src)}</p>
<div class="x-disc" role="note">${esc(s.yacht_disclaimer)}</div>
</div></section>`;

  const vessels = `<section id="atlx-vessels" aria-labelledby="atlx-vessels-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_vessels)}</p><h2 id="atlx-vessels-h">${esc(s.ves_h)}</h2><p class="x-lede">${esc(s.ves_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.ves_c1_h)}</h3><p>${esc(s.ves_c1_p)}</p></div>
<div class="x-card"><h3>${esc(s.ves_c2_h)}</h3><p>${esc(s.ves_c2_p)}</p></div>
<div class="x-card"><h3>${esc(s.ves_c3_h)}</h3><p>${esc(s.ves_c3_p)}</p></div>
</div>
<div class="x-cta" style="margin-top:14px"><a href="${p}/icebreakers">${esc(s.ves_cta_ice)} →</a><a href="${p}/tankers">${esc(s.ves_cta_tank)} →</a></div>
<p class="x-small">${esc(s.ves_src)}</p>
</div></section>`;

  const atlasCounts = atlasCountsLine();
  const infraStrip = infraStripHtml();
  const atlasSec = `<section id="atlx-atlas" aria-labelledby="atlx-atlas-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_atlas)}</p><h2 id="atlx-atlas-h">${esc(s.atl_h)}</h2><p class="x-lede">${esc(s.atl_lede)}</p>
<div class="x-card"><h3>${esc(s.atl_counts)}</h3><p dir="ltr"><strong>${esc(atlasCounts)}</strong> ${esc(s.atl_total)}</p>
<p class="x-small">${esc(s.atl_ports)} · ${esc(s.atl_lanes)} · ${esc(s.atl_progs)} · ${esc(s.atl_ships)} · ${esc(s.atl_ind)} · ${esc(s.atl_cities)} · ${esc(s.atl_ice)} · ${esc(s.atl_tank)}</p>
<div class="x-cta" style="margin-top:10px"><a href="/atlas/atlas.geojson">${esc(s.atl_cta_geo)} →</a><a href="/atlas/atlas.manifest.json">${esc(s.atl_cta_manifest)} →</a><a href="https://github.com/International-Arctic/ArcticTradeLanes-Dataset" rel="noopener" target="_blank">${esc(s.atl_cta_gh)} →</a></div></div>
<p class="x-small">${esc(s.atl_src)}</p>
${infraStrip}
</div></section>`;

  const fundingSec = `<section id="atlx-funding" aria-labelledby="atlx-funding-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_funding)}</p><h2 id="atlx-funding-h">${esc(s.fund_h)}</h2><p class="x-lede">${esc(s.fund_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.fund_c1_h)}</h3><p>${esc(s.fund_c1_p)}</p></div>
<div class="x-card"><h3>${esc(s.fund_c2_h)}</h3><p>${esc(s.fund_c2_p)}</p></div>
<div class="x-card"><h3>${esc(s.fund_c3_h)}</h3><p>${esc(s.fund_c3_p)}</p></div>
</div>
<div class="x-cta" style="margin-top:14px"><a href="${p}/pricing">${esc(s.fund_cta_pricing)} →</a><a href="https://github.com/International-Arctic/Arctic-Trade-Lanes" rel="noopener" target="_blank">${esc(s.fund_cta_github)} →</a><a href="${p}/#atlx-token">${esc(s.fund_cta_token)} →</a></div>
</div></section>`;



  const diligence = `<section id="atlx-diligence" aria-labelledby="atlx-diligence-h"><div class="x-wrap">
<p class="x-kick">${esc(s.nav_diligence || "Diligence")}</p><h2 id="atlx-diligence-h">${esc(s.dil_h)}</h2><p class="x-lede">${esc(s.dil_lede)}</p>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.dil_c1_h)}</h3><p>${esc(s.dil_c1_p)}</p></div>
<div class="x-card"><h3>${esc(s.dil_c2_h)}</h3><p>${esc(s.dil_c2_p)}</p></div>
<div class="x-card"><h3>${esc(s.dil_c3_h)}</h3><p>${esc(s.dil_c3_p)}</p></div>
<div class="x-card"><h3>${esc(s.dil_c4_h)}</h3><p>${esc(s.dil_c4_p)}</p></div>
</div>
<div class="x-cta" style="margin-top:14px"><a href="${p}/arctic-economic-atlas">${esc(s.dil_cta1)} →</a><a href="${p}/pricing">${esc(s.dil_cta2)} →</a><a href="${p}/collaborate">${esc(s.dil_cta3)} →</a></div>
<p class="x-small">${esc(s.dil_src)}</p>
</div></section>`;

  // POPULATION-20261214: sourced demography, density map, projection + year slider,
  // region table with each region's local currency, an Arctic-currency strip and the CTA row.
  // Every label is localized in the 23 home locales (population.i18n.json).
  const popRegions: { iso2: string; flag?: string; currency: string; pop: number; area_km2: number }[] = POP.regions;
  const popTotal = popRegions.reduce((a, r) => a + r.pop, 0);
  const popArea = popRegions.reduce((a, r) => a + r.area_km2, 0);
  const popMax = Math.max(...popRegions.map((r) => r.pop));
  const sym = (ccy: string) => (POP.currency_symbols || {})[ccy] || "";
  // QA: the 55N cut matches the density map -- the atlas also holds sub-Arctic outliers
  // (Vladivostok 43N, Kaliningrad 54.7N) that must not inflate a "mapped Arctic" figure.
  const mappedCities = atlasCities().filter((c) => c.pop > 0 && c.lat >= 55);
  const mappedPop = mappedCities.reduce((a, c) => a + c.pop, 0);
  const mappedByIso = new Map<string, number>();
  for (const c of mappedCities) mappedByIso.set(c.iso2, (mappedByIso.get(c.iso2) || 0) + c.pop);
  const ruShare = (popRegions.find((r) => r.iso2 === "RU")?.pop || 0) / popTotal;
  const popAt = (yr: number) => {
    for (let i = 1; i < POP.series.length; i++) {
      const a = POP.series[i - 1], b = POP.series[i];
      if (yr <= b.year) return a.people + ((b.people - a.people) * (yr - a.year)) / (b.year - a.year);
    }
    return POP.series[POP.series.length - 1].people;
  };
  const popRows = popRegions.slice().sort((a, b) => b.pop - a.pop).map((r) => {
    const mapped = mappedByIso.get(r.iso2) || 0;
    const cc = sym(r.currency) ? `${sym(r.currency)} ${r.currency}` : r.currency;
    return `<tr><td>${r.flag ? `${r.flag} ` : ""}${esc(regionName(r.iso2, L))}</td><td><span class="x-bar" style="width:${Math.max(2, Math.round(120 * r.pop / popMax))}px"></span>${esc(numFmt(r.pop, L))} <span class="x-pop-pct">${esc(pctFmt(r.pop / popTotal, L))}</span></td><td class="x-col-opt">${esc(numFmt(r.area_km2, L))}</td><td class="x-col-opt">${esc(numFmt(r.pop / r.area_km2, L, 2))}</td><td>${mapped ? esc(numFmt(mapped, L)) : "—"}</td><td dir="ltr" title="${esc(currencyName(r.currency, L))}">${esc(cc)}</td></tr>`;
  }).join("");
  const popTotalRow = `<tr><td>${esc(s.pop2_tbl_total)}</td><td>${esc(numFmt(popTotal, L))}</td><td class="x-col-opt">${esc(numFmt(popArea, L))}</td><td class="x-col-opt">${esc(numFmt(popTotal / popArea, L, 2))}</td><td>${esc(numFmt(mappedPop, L))}</td><td>—</td></tr>`;
  const ccyOrder = [...new Set(popRegions.slice().sort((a, b) => b.pop - a.pop).map((r) => r.currency))];
  const currencyStrip = ccyOrder.map((ccy) => {
    const regs = popRegions.filter((r) => r.currency === ccy);
    const flags = [...new Set(regs.map((r) => r.flag).filter(Boolean))].join("");
    return `<span class="x-pop-cur" title="${esc(currencyName(ccy, L))}"><b>${esc(flags ? `${flags} ${ccy}` : ccy)}</b><span class="x-loc" data-usd="5" data-usd-ccy="${esc(ccy)}"></span></span>`;
  }).join("");
  const topCityChips = mappedCities.slice().sort((a, b) => b.pop - a.pop).slice(0, 8).map((c) => `<span class="x-pop-chip"><b>${esc(c.name)}</b> ${esc(compactFmt(c.pop, L))}</span>`).join("");
  const legItem = (dash: string, label: string) => `<span class="x-pop-leg"><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="#22d3ee" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ""}/></svg>${esc(label)}</span>`;
  const popStyle = `<style>#atl-x .x-pop-tbl{width:100%;border-collapse:collapse;font-size:13px;margin-top:14px}#atl-x .x-pop-tbl th,#atl-x .x-pop-tbl td{padding:7px 10px;border-bottom:1px solid var(--x-line);text-align:end;white-space:nowrap}#atl-x .x-pop-tbl th:first-child,#atl-x .x-pop-tbl td:first-child{text-align:start}#atl-x .x-pop-tbl thead th{color:var(--x-mute);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.05em}#atl-x .x-pop-tbl tbody tr:hover{background:#0f2236}#atl-x .x-pop-tbl tfoot td{font-weight:700;color:#e0f7fb;border-top:2px solid #24405f;border-bottom:0}#atl-x .x-pop-tbl .x-bar{display:inline-block;height:6px;border-radius:3px;background:linear-gradient(90deg,#22d3ee,#f59e0b);vertical-align:middle;margin-inline-end:8px}#atl-x .x-pop-pct{color:var(--x-mute);font-size:11px}#atl-x .x-pop-two{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));align-items:start}#atl-x .x-pop-legend{display:flex;align-items:center;gap:8px;max-width:520px;margin:8px auto 0;font-size:11px;color:var(--x-mute)}#atl-x .x-pop-legend i{flex:1;height:8px;border-radius:4px;background:linear-gradient(90deg,#0e7490,#f59e0b,#fde68a)}#atl-x .x-pop-legs{justify-content:flex-start;gap:14px;max-width:none}#atl-x .x-pop-leg{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}#atl-x .x-pop-city{cursor:pointer;outline:none}#atl-x .x-pop-city circle{transition:stroke .15s ease}#atl-x .x-pop-city:hover circle,#atl-x .x-pop-city:focus-visible circle{stroke:#fde68a;stroke-width:1.4}#atl-x .x-pop-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#atl-x .x-pop-chip{font-size:11.5px;border:1px solid var(--x-line);border-radius:999px;padding:2px 8px;color:var(--x-mute)}#atl-x .x-pop-chip b{color:var(--x-ink);font-weight:600}#atl-x .x-pop-cur-wrap{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#atl-x .x-pop-cur{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--x-line);border-radius:999px;padding:4px 10px;font-size:12px;background:var(--x-card)}#atl-x .x-pop-cur b{font-weight:600;white-space:nowrap}#atl-x .x-pop-cur .x-loc{color:var(--x-mute)}#atl-x .x-pop-range{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;font-size:12px;color:var(--x-mute)}#atl-x .x-pop-range input{flex:1;min-width:160px;accent-color:#22d3ee}#atl-x .x-pop-range output{font-variant-numeric:tabular-nums;color:var(--x-ink);font-weight:600}@media(max-width:640px){#atl-x .x-pop-tbl .x-col-opt{display:none}}</style>`;
  const population = `<section id="atlx-population" aria-labelledby="atlx-population-h"><div class="x-wrap">${popStyle}
<p class="x-kick">${esc(s.nav_population)}</p><h2 id="atlx-population-h">${esc(s.pop_h)}</h2><p class="x-lede">${esc(s.pop_lede)}</p>
<div class="x-grid x-rank">
<div class="x-card x-rank-card"><h3>${esc(compactFmt(popTotal, L))}</h3><p>${esc(s.pop2_total)}</p></div>
<div class="x-card x-rank-card"><h3>${esc(numFmt(popTotal / popArea, L, 2))}/km²</h3><p>${esc(s.pop2_density)}</p></div>
<div class="x-card x-rank-card"><h3>${esc(compactFmt(popArea, L))} km²</h3><p>${esc(s.pop2_area)}</p></div>
<div class="x-card x-rank-card"><h3>${esc(compactFmt(mappedPop, L))}</h3><p>${esc(s.pop2_mapped)} · ${mappedCities.length}</p></div>
<div class="x-card x-rank-card"><h3>${esc(pctFmt(ruShare, L, 1))}</h3><p>${esc(s.pop2_share)}</p></div>
<div class="x-card x-rank-card"><h3>${esc(compactFmt(POP.russia_today, L))}</h3><p>${esc(s.pop2_russia_now)}</p></div>
</div>
<div class="x-pop-two" style="margin-top:14px">
<div><h3 class="x-sub">${esc(s.pop2_map_h)}</h3>${densitySvg(L, s.pop2_map_h, s.pop2_map_circle)}<div class="x-pop-legend" aria-hidden="true"><span>${esc(s.pop2_legend_low)}</span><i></i><span>${esc(s.pop2_legend_high)}</span></div><p class="x-small">${esc(s.pop2_map_cap)}</p>
<h3 class="x-sub" style="margin-top:10px">${esc(s.pop2_top_h)}</h3><div class="x-pop-chips">${topCityChips}</div></div>
<div><h3 class="x-sub">${esc(s.pop2_proj_h)}</h3>${projectionSvg(L)}<div class="x-pop-legend x-pop-legs">${legItem("", "AHDR 2003–2020")}${legItem("6 4", "AHDR-II → 2030")}${legItem("2 3", "ATL → 2036")}</div>
<label class="x-pop-range"><span>${esc(s.pop2_slider_h)}</span><input type="range" min="2026" max="2036" step="1" value="2026" data-pop-range aria-label="${esc(s.pop2_slider_h)}"><output data-pop-out aria-live="polite">2026 · ${esc(compactFmt(popAt(2026), L))}</output></label>
<p class="x-small">${esc(s.pop2_proj_cap)}</p></div>
</div>
<div style="overflow-x:auto"><table class="x-pop-tbl"><thead><tr><th scope="col">${esc(s.pop2_col_region)}</th><th scope="col">${esc(s.pop2_col_people)}</th><th scope="col" class="x-col-opt">km²</th><th scope="col" class="x-col-opt">/km²</th><th scope="col">${esc(s.pop2_col_mapped)}</th><th scope="col">${esc(s.pop2_col_currency)}</th></tr></thead><tbody>${popRows}</tbody><tfoot>${popTotalRow}</tfoot></table></div>
<h3 class="x-sub" style="margin-top:14px">${esc(s.pop2_cur_h)}</h3><div class="x-pop-cur-wrap">${currencyStrip}</div><p class="x-small">${esc(s.pop2_cur_cap)}</p>
<div class="x-cta" style="margin-top:14px"><a href="${p}/people-map">${esc(s.ppl_cta_map)}</a><a href="${p}/contribute">${esc(s.nav_contrib)} →</a><a href="${p}/arctic-capital">${esc(s.ppl_cta_cap)}</a><a href="#atlx-langs">${esc(s.lang_h)} →</a></div>
<div class="x-grid" style="margin-top:14px">
<div class="x-card"><h3>${esc(s.pop_c1_h)}</h3><p>${esc(s.pop_c1_p)}</p></div>
<div class="x-card"><h3>${esc(s.pop_c2_h)}</h3><p>${esc(s.pop_c2_p)}</p></div>
<div class="x-card"><h3>${esc(s.pop_c3_h)}</h3><p>${esc(s.pop_c3_p)}</p></div>
<div class="x-card"><h3>${esc(s.pop_c4_h)}</h3><p>${esc(s.pop_c4_p)}</p></div>
</div>
<p class="x-small">${esc(s.pop2_src)} ${esc(s.pop_src)}</p>
</div></section>`;

  const evRow = (e: EventRow) => {
    const d = `<time datetime="${e.start}">${esc(fmtDate(e.start, L))}${e.end ? ` – ${esc(fmtDate(e.end, L))}` : ""}</time>`;
    const href = e.href.startsWith("http") ? e.href : `${p}${e.href}`;
    const ext = e.href.startsWith("http") ? ` rel="noopener" target="_blank"` : "";
    const tag = e.kind === "deadline" ? `<span class="x-tag">${esc(s.ev_deadline)}</span>` : "";
    return `<li>${d}<div><a href="${esc(href)}"${ext}>${esc(e.name)}</a>${tag}<div class="x-place">${esc(e.venue ? `${e.venue}, ${e.place}` : e.place)}</div></div></li>`;
  };
  const isUp = (e: EventRow) => Date.parse(`${e.end || e.start}T23:59:59Z`) >= now;
  const up = DATA.events.filter(isUp).sort((a, b) => a.start.localeCompare(b.start));
  const past = DATA.events.filter((e) => !isUp(e)).sort((a, b) => b.start.localeCompare(a.start));
  const events = `<section id="atlx-events" aria-labelledby="atlx-events-h"><div class="x-wrap">
<h2 id="atlx-events-h">${esc(s.ev_h)}</h2><p class="x-lede">${esc(s.ev_lede)}</p>
<h3 class="x-sub">${esc(s.ev_up)}</h3><ul class="x-ev">${up.map(evRow).join("")}</ul>
${past.length ? `<h3 class="x-sub">${esc(s.ev_past)}</h3><ul class="x-ev">${past.map(evRow).join("")}</ul>` : ""}
<p class="x-small"><a href="${p}/funding">${esc(s.ev_more)} →</a></p>
</div></section>`;

  // Neutral people section: name, public role, Arctic relevance, radar + ATL profile links. No CTA/ads/token here.
  const people = `<section id="atlx-people" class="x-ppl" aria-labelledby="atlx-people-h"><div class="x-wrap">
<h2 id="atlx-people-h">${esc(s.ppl_h)}</h2><p class="x-lede">${esc(s.ppl_lede)}</p><p class="x-small">${esc(s.ppl_pin_note)}</p>
<div class="x-grid">${DATA.people.map((x) => { const badge = x.tier === "UHNWI" ? `<span class="x-pin-hnwi">${esc(s.pin_uh || s.ppl_pin_hnwi)}</span>` : x.tier === "HNWI" ? `<span class="x-pin-hnwi">${esc(s.pin_hnwi || s.ppl_pin_uh)}</span>` : x.tier === "institution" ? `<span class="x-pin-inst">${esc(s.pin_inst)}</span>` : ""; const coord = x.coords ? `<span class="x-coord">${x.coords[0].toFixed(4)}° / ${x.coords[1].toFixed(4)}°</span>` : ""; const aff = x.affiliation ? `<p class="x-aff">${esc(tri(x.affiliation, L))}</p>` : ""; const src = x.source_url ? `<a href="${esc(x.source_url)}" rel="noopener" target="_blank">${esc(s.ppl_src)}</a>` : ""; const mapHref = x.coords ? `href="/#atlx-people" data-atlx-pin="${esc(x.slug)}"` : ""; const personHref = existsSync(`./pages/${L}/people/${x.slug}.html`) ? `${p}/people/${x.slug}` : existsSync(`./pages/people/${x.slug}.html`) ? `/people/${x.slug}` : ""; return `<div class="x-card"><div class="x-pc-head">${polarPin(tri(x.name, L))}<div><h3>${personHref ? `<a href="${personHref}">${esc(tri(x.name, L))}</a>` : esc(tri(x.name, L))}</h3><p class="x-role">${esc(tri(x.role, L))}</p></div></div>${badge ? `<p class="x-tier">${badge}</p>` : ""}${coord ? `<p class="x-coords"><a ${mapHref} title="${esc(s.pin_open || "Open on the polar map")}">◎ ${coord}</a></p>` : ""}${aff}<p>${esc(tri(x.rel, L))}</p><p class="x-small">${src ? `${esc(s.pin_verify || "Verified source")}: ${src} · ` : ""}<a href="${umRadarUrl(x.slug, L)}" rel="noopener" target="_blank">${esc(s.ppl_radar)} ↗</a></p></div>`; }).join("")}</div>
<div class="x-cta" style="margin-top:14px"><a href="/people-map">${esc(s.ppl_cta_map)}</a><a href="/people-map?gat=1">${esc(s.ppl_cta_gat)}</a><a href="/dp-world">${esc(s.ppl_cta_dpw)}</a><a href="https://unicornsmap.com/capital" rel="noopener" target="_blank">${esc(s.ppl_cta_cap)}</a><a href="https://unicornsmap.com/gatherings" rel="noopener" target="_blank">${esc(s.ppl_cta_gcal)}</a><a href="https://unicornsmap.com/v1/map/people.json" rel="noopener" target="_blank">${esc(s.ppl_cta_feed)}</a></div>
<p class="x-small"><a href="${p}/people">${esc(s.pp_back)} →</a></p>
</div></section>`;
  const contribute = `<section id="atlx-contribute" aria-labelledby="atlx-contribute-h"><div class="x-wrap">
<h2 id="atlx-contribute-h">${esc(s.con_h)}</h2><p class="x-lede">${esc(s.con_lede)}</p>${fieldNotesBlock(s)}
<p><a href="${p}/contribute">${esc(s.nav_contrib)} →</a></p><p style="margin-top:-6px"><a href="${p}/edge">Edge compute: search offline, run a local model, lend this tab's spare cycles →</a></p>
<div class="x-card"><form method="post" action="/api/contributions" data-atlx="contribution" ${msgAttrs} novalidate>
<input type="hidden" name="lang" value="${L}">
<div class="x-row"><label>${esc(s.f_type)}<select name="type"><option value="business">${esc(s.type_business)}</option><option value="event">${esc(s.type_event)}</option><option value="port">${esc(s.type_port)}</option><option value="correction">${esc(s.type_correction)}</option></select></label>
<label>${esc(s.f_name)}<input type="text" name="name" maxlength="160" required></label></div>
<div class="x-row"><label>${esc(s.f_url)}<input type="url" name="url" maxlength="500" dir="ltr" placeholder="https://"></label>
<label>${esc(s.f_loc)}<input type="text" name="location" maxlength="160"></label>
<label>${esc(s.f_date)}<input type="date" name="date"></label></div>
<label>${esc(s.f_details)}<textarea name="details" maxlength="2000" required></textarea></label>
<label>${esc(s.f_contact)}<input type="email" name="contact" maxlength="254" autocomplete="email"></label>
<label class="x-hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<label class="x-check"><input type="checkbox" name="consent" value="1" required><span>${esc(s.f_consent_con)}</span></label>
<button type="submit">${esc(s.f_submit_con)}</button><p class="x-msg" role="status" aria-live="polite"></p>
<p class="x-small">${esc(s.privacy)}</p></form></div>
</div></section>`;

  const support = `<section id="atlx-support" aria-labelledby="atlx-support-h"><div class="x-wrap">
<h2 id="atlx-support-h">${esc(s.sup_h)}</h2><p class="x-lede">${esc(s.sup_lede)}</p>
<div class="x-cta"><a href="${p}/funding">${esc(s.sup_fund)}</a><a href="${p}/advertise">${esc(s.sup_adv)}</a><a href="#atlx-token">${esc(s.sup_tok)}</a></div>
</div></section>`;

  const langs = `<section id="atlx-langs" aria-labelledby="atlx-langs-h"><div class="x-wrap"><h2 id="atlx-langs-h" style="font-size:16px">${esc(s.lang_h)}</h2>
<nav class="x-langs" aria-label="${esc(s.lang_h)}">${HOME_LOCALES.map((l) => `<a href="${l === "en" ? "/" : `/${l}`}" hreflang="${l}" lang="${l}">${esc(LOCALE_NAMES[l])}</a>`).join("")}</nav>
${arcticCatalogCompactHtml(L, p)}</div></section>`;

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "ItemList", "@id": `${ORIGIN}${p || ""}/#atlx-events`, name: s.ev_h, itemListElement: eventsLd(L, now).map((item, i) => ({ "@type": "ListItem", position: i + 1, item })) },
      { "@type": "FAQPage", "@id": `${ORIGIN}${p || ""}/#atlx-token`, inLanguage: L, mainEntity: [{ "@type": "Question", name: s.faq_q, acceptedAnswer: { "@type": "Answer", text: s.disc_p } }] },      { "@type": "OfferCatalog", "@id": `${ORIGIN}${p || ""}/#atlx-offers`, name: O.h, itemListElement: [[O.a_h, "5"], [O.b_h, "149"], [O.c_h, "49"]].map(([name, price]) => ({ "@type": "Offer", name, price, priceCurrency: "USD", availability: "https://schema.org/InStock", url: `${ORIGIN}${p || ""}/pricing` })) },
    ],
  };

  const js = `(function(){
  var r=document.getElementById('atl-x');
  if(!r)return;
  r.querySelectorAll('form[data-atlx]').forEach(function(F){
    F.addEventListener('submit',function(e){
      e.preventDefault();
      var o={};new FormData(F).forEach(function(v,k){o[k]=v});
      var m=F.querySelector('.x-msg'),b=F.querySelector('button');
      m.textContent='…';b.disabled=true;
      fetch(F.action,{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify(o)})
        .then(function(x){m.textContent=x.status===200?F.getAttribute('data-ok'):(x.status===429?F.getAttribute('data-rate'):F.getAttribute('data-err'));if(x.status===200)F.reset();})
        .catch(function(){m.textContent=F.getAttribute('data-err')})
        .then(function(){b.disabled=false});
    });
  });
  var L=r.getAttribute('lang')||'en';
  var S=r.querySelectorAll('[data-usd]');
  var HINT=${JSON.stringify(DEF_CUR)};
  var CUR='USD';
  try{CUR=(localStorage.getItem('atlx-cur')||HINT[L]||'USD').toUpperCase()}catch(e){CUR=(HINT[L]||'USD').toUpperCase()}
  var NEED=false;
  for(var i=0;i<S.length;i++){if((S[i].getAttribute('data-usd-ccy')||CUR).toUpperCase()!=='USD'){NEED=true;break}}
  if(NEED&&window.Intl&&window.fetch){
    fetch('/api/atl-fx',{headers:{accept:'application/json'}})
      .then(function(x){return x.ok?x.json():null})
      .then(function(fx){
        if(fx&&fx.rates&&fx.rates.USD){try{localStorage.setItem('atlx-fx',JSON.stringify(fx))}catch(e){}}
        else{try{fx=JSON.parse(localStorage.getItem('atlx-fx')||'null')}catch(e){fx=null}}
        if(!fx||!fx.rates||!fx.rates.USD)return;
        for(var i=0;i<S.length;i++){
          var el=S[i],usd=+el.getAttribute('data-usd');
          var ccy=(el.getAttribute('data-usd-ccy')||CUR).toUpperCase();
          var rate=fx.rates[ccy];
          if(!usd||!rate)continue;
          var v=usd*rate/fx.rates.USD,out;
          try{out=new Intl.NumberFormat(L,{style:'currency',currency:ccy,maximumFractionDigits:v<10?2:0}).format(v)}
          catch(e){out=Math.round(v)+' '+ccy}
          el.textContent='≈ '+out;
        }
      })
      .catch(function(){});
  }
  var R=r.querySelectorAll('[data-pop-range]');
  if(R.length&&window.Intl){
    var SER=${JSON.stringify(POP.series)};
    var NF=null;
    try{NF=new Intl.NumberFormat(L,{notation:'compact',maximumFractionDigits:2})}catch(e){NF=null}
    var fmt=function(v){try{return NF?NF.format(v):String(Math.round(v))}catch(e){return String(Math.round(v))}};
    var val=function(yr){
      for(var i=1;i<SER.length;i++){if(yr<=SER[i].year){var a=SER[i-1],b=SER[i];return a.people+(b.people-a.people)*(yr-a.year)/(b.year-a.year)}}
      return SER[SER.length-1].people;
    };
    for(var j=0;j<R.length;j++){
      (function(inp){
        var out=inp.parentNode.querySelector('[data-pop-out]');
        var upd=function(){var yr=+inp.value,txt=yr+' · '+fmt(val(yr));inp.setAttribute('aria-valuetext',txt);if(out)out.textContent=txt};
        inp.addEventListener('input',upd);upd();
      })(R[j]);
    }
  }
})();`;

  // CAPITAL-PEOPLE-20261218: fund leaders joined to their fund rows, filterable on the client.
  const capitalPeople = capitalPeopleHtml(L, s as CapCopy, (l) => (l === "en" ? "" : `/${l}`));

  return `<!-- ATL-HOME-EXTRAS 2026-10-18 -->
<style id="atlx-css">${CSS}</style>
<style>.atl-skip{position:absolute;left:-9999px;top:0;z-index:99}.atl-skip:focus{left:8px;top:8px;background:#fff;color:#0b1220;padding:8px 12px;border-radius:6px}</style><a class="atl-skip" href="#atl-x">Skip to content</a><div id="atl-x" role="main" lang="${L}" dir="${rtl ? "rtl" : "ltr"}" data-atlx-locale="${L}">
<nav class="x-nav" aria-label="${esc(s.nav_label)}"><ul>${nav}</ul></nav>
${payBand(L)}
${offersBand(L)}
${star}
${routes}
${corridor}
${audiences}
${rank}
${yacht}
${vessels}
${atlasSec}
${fundingSec}
${diligence}
${population}
<div class="x-wrap">${adSlot("atl-ad-home-inc-3", s.ad_label)}</div>
${token}
${events}
${people}
${capitalPeople}
${contribute}
<div class="x-wrap">${adSlot("atl-ad-home-inc-4", s.ad_label)}${netUnit("atl-net-home-1", s.ad_label)}</div>
${support}
<div class="x-wrap">${adSlot("atl-ad-home-inc-5", s.ad_label)}${netUnit("atl-net-home-2", s.ad_label)}</div>
<div class="x-wrap">${arcticCapitalBand(L)}</div><div class="x-wrap">${joinBand(L)}</div>
${langs}
<script type="application/ld+json" id="atlx-ld">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<script>${js}</script>
</div>
<!-- /ATL-HOME-EXTRAS -->`;
}

/** Insert the extras right after the SPA mount; falls back to before </body>. Never throws. */
export function injectHomeExtras(html: string, lang: string): string {
  if (html.includes("ATL-HOME-EXTRAS")) return html;
  const block = homeExtrasHtml(lang);
  const mount = '<div id="root"></div>';
  if (html.includes(mount)) return html.replace(mount, `${mount}\n${block}`);
  return html.includes("</body>") ? html.replace("</body>", `${block}\n</body>`) : html + block;
}
