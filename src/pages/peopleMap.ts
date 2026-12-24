import { joinBand } from "./join";
/**
 * /people-map (2026-11-08) — HNWI / UHNWI / family-office / LP / GP people layer
 * for ArcticTradeLanes.com.
 *
 * The ATL map has always drawn *assets* (ports, lanes, yards, tankers). This page
 * draws the *money behind them*, read from the $UM-Radar people feed, so a charter
 * or a yard conversation has a name and a rail attached. Pins are small polar-style
 * discs, tier-ringed, clickable; selecting one lights its recorded network and opens
 * the paid intents (request intel, list an offer) that settle in USDC over x402
 * BEFORE the work runs.
 *
 * Data: https://unicornsmap.com/v1/map/people.json (contract um-people-v1), memoised
 * here for five minutes so a traffic burst does not fan out on every request.
 * Basemap: OpenFreeMap (liberty/dark) through MapLibre GL JS, per the GIS mandate.
 */

import { readFileSync } from "node:fs";import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";

const UM_FEED = "https://unicornsmap.com/v1/map/people.json?limit=600";
async function fetchJson(url: string, ms: number) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { accept: "application/json", "user-agent": "ArcticTradeLanes/people-map" }, signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}
const MEMO_MS = 5 * 60 * 1000;
const ORIGIN = "https://arctictradelanes.com";

export type PeopleRow = {
  slug: string;
  name: string;
  role: string;
  org: string;
  city: string;
  lat: number;
  lng: number;
  cls: string;
  tier: string;
  color: string;
  confidence: string;
  img: string;
  dossier: string;
  offers: number;
  arctic?: boolean;
  connections: { name: string; relation: string; type: string }[];
};

type Feed = { updated: string; src: "live" | "seed"; counts: Record<string, number>; classes: { id: string; label: string; color: string; count: number }[]; people: PeopleRow[] };

/** Human date for the provenance line; the raw string is kept when it does not parse. */
function humanDate(s: string): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  try { return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(d); } catch { return s; }
}

let memo: { at: number; feed: Feed } | null = null;

// Same-origin seed is built lazily from local data files (no network).
let seedBuilt: PeopleRow[] | null = null;
function seedPeople(): PeopleRow[] {
  if (!seedBuilt) {
    // Cheap inline seed: owner faces from circle.data.json + forum people from
    // home-extras.data.json. Built once per process; the Network feed overlays
    // the same slugs when it is reachable.
    try {
      const circle = JSON.parse(
        readFileSync(new URL("../home/circle.data.json", import.meta.url), "utf8"),
      ) as { owners: { slug: string; face: string; tier: string; place: string; coords: [number, number]; name: { en: string }; role: { en: string } }[] };
      const extras = JSON.parse(
        readFileSync(new URL("../home/home-extras.data.json", import.meta.url), "utf8"),
      ) as { people: { slug: string; name: { en: string }; role: { en: string }; coords?: [number, number]; tier?: string }[] };
      const rows: PeopleRow[] = [];
      circle.owners.forEach((o) => rows.push({
        slug: o.slug, name: o.name.en, role: o.role.en, org: "", city: o.place,
        lat: o.coords[0], lng: o.coords[1],
        cls: o.tier === "UHNWI" ? "uhnwi" : "hnwi", tier: o.tier,
        color: o.tier === "UHNWI" ? "#f59e0b" : "#7dd3fc",
        confidence: "PUBLIC", img: o.face, dossier: `https://unicornsmap.com/person/${o.slug}`,
        offers: 0, connections: [],
      } satisfies PeopleRow));
      extras.people.forEach((x) => {
        if (!x.coords) return;
        rows.push({
          slug: x.slug, name: x.name.en, role: x.role.en, org: "",
          city: x.slug === "oleg-tinkov" ? "Svalbard, SJ" : "",
          lat: x.coords[0], lng: x.coords[1],
          cls: "official", tier: x.tier || "institution",
          color: "#1f4d6b", confidence: "PUBLIC",
          img: "", dossier: `https://unicornsmap.com/person/${x.slug}`,
          offers: 0, connections: [],
        } satisfies PeopleRow);
      });
      seedBuilt = rows;
    } catch {
      seedBuilt = [];
    }
  }
  return seedBuilt;
}


/** Greek maritime capital cohort (2026-12-05): the 91 organiser-listed speakers of
 *  Capital Link's 28th Invest in Greece Forum, New York, 7 December 2026 — the
 *  shipowning and shipping-finance complex that charters ice-class tonnage and
 *  finances Arctic lanes. Faces are the organiser's own headshots, served from the
 *  $UM-Radar origin so the pin, the dossier and the event page show one face.
 *  Seeded locally so the cohort survives an upstream feed truncation. */
let greeceBuilt: PeopleRow[] | null = null;
function greeceRows(): PeopleRow[] {
  if (greeceBuilt) return greeceBuilt;
  try {
    const ds = JSON.parse(
      readFileSync(new URL("../../data/capital-link-greece-2026.json", import.meta.url), "utf8"),
    ) as { people: { slug: string; name: string; role: string; org: string; city: string; lat: number; lng: number }[] };
    greeceBuilt = ds.people.map((x) => ({
      slug: x.slug,
      name: x.name,
      role: x.role,
      org: x.org,
      city: x.city,
      lat: x.lat,
      lng: x.lng,
      cls: "greek_maritime",
      tier: "Greek maritime capital",
      color: "#0d5eaf",
      confidence: "PUBLIC",
      img: `https://unicornsmap.com/images/people/capital-link-greece-2026/${x.slug}.jpg`,
      dossier: `/p/${x.slug}`,
      offers: 0,
      arctic: /shipping|marine|offshore|ice|tanker|lng|port|yard|ship/i.test(`${x.role} ${x.org}`),
      connections: [],
    } satisfies PeopleRow));
  } catch {
    greeceBuilt = [];
  }
  return greeceBuilt;
}
const GREEK_CLASS = { id: "greek_maritime", label: "Greek maritime capital", color: "#0d5eaf", count: 0 };
/* Shipping capital cohort (2026-12-11): the 28 executives and moderators documented
 * by Capital Link's December 2026 Shipping Sectors Webinar Series (LNG, LPG, crude,
 * product, dry bulk, container). Organiser roster only; no attendance is asserted.
 * No individual portraits are shipped, so the pin renders the initials fallback. */
let shippingBuilt: PeopleRow[] | null = null;
function shippingRows(): PeopleRow[] {
  if (shippingBuilt) return shippingBuilt;
  try {
    const ds = JSON.parse(
      readFileSync(new URL("../../data/capital-link-shipping-2026.json", import.meta.url), "utf8"),
    ) as { people: { slug: string; name: string; role: string; org: string; city: string; lat: number; lng: number }[] };
    shippingBuilt = ds.people.map((x) => ({
      slug: x.slug,
      name: x.name,
      role: x.role,
      org: x.org,
      city: x.city,
      lat: x.lat,
      lng: x.lng,
      cls: "shipping_capital",
      tier: "Shipping capital",
      color: "#0e7490",
      confidence: "PUBLIC",
      img: "",
      dossier: `https://unicornsmap.com/person/${x.slug}`,
      offers: 0,
      arctic: /shipping|marine|offshore|ice|tanker|lng|lpg|port|yard|ship/i.test(`${x.role} ${x.org}`),
      connections: [],
    } satisfies PeopleRow));
  } catch {
    shippingBuilt = [];
  }
  return shippingBuilt;
}
const SHIPPING_CLASS = { id: "shipping_capital", label: "Shipping capital", color: "#0e7490", count: 0 };

/* UAE — Proof of Talk Abu Dhabi 2026 (Louvre Abu Dhabi, 3–4 Dec 2026).
 * The "Geoeconomics of the Digital World Order" panel: sovereign AI compute, Gulf
 * venture capital and geoeconomic advisory. Same three faces as the $UM-Radar
 * dossier, served from the $UM-Radar origin. Seeded locally so the cohort survives
 * an upstream feed truncation. */
let potBuilt: PeopleRow[] | null = null;
function potRows(): PeopleRow[] {
  if (potBuilt) return potBuilt;
  try {
    const ds = JSON.parse(
      readFileSync(new URL("../../data/proof-of-talk-abu-dhabi-2026.json", import.meta.url), "utf8"),
    ) as { people: { slug: string; name: string; role: string; org: string; city: string; lat: number; lng: number; face: string }[] };
    potBuilt = ds.people.map((x) => ({
      slug: x.slug,
      name: x.name,
      role: x.role,
      org: x.org,
      city: x.city,
      lat: x.lat,
      lng: x.lng,
      cls: "uae_ai_infra",
      tier: "UAE sovereign AI & Gulf capital",
      color: "#d4af37",
      confidence: "PUBLIC",
      img: x.face,
      dossier: `https://unicornsmap.com/person/${x.slug}`,
      offers: 0,
      arctic: false,
      connections: [],
    } satisfies PeopleRow));
  } catch {
    potBuilt = [];
  }
  return potBuilt;
}
const POT_CLASS = { id: "uae_ai_infra", label: "UAE sovereign AI & Gulf capital", color: "#d4af37", count: 0 };

const RE_ARCTIC = /arctic|icebreaker|ice[- ]class|yacht|superyacht|shipping|marine|offshore|murman|troms|nuuk|reykjav|anchorage|yakut|longyear|kirkenes|arkhangel|norilsk|salehard|whitehorse|iqaluit|\bnome\b|oslo|helsinki|stockholm|copenhagen|greenland|svalbard|norway|finland|iceland|alaska|canada|montreal|\bca\b|russia|denmark|sweden|nordic|baltic|arctic[-\s]?ocean|northern sea route|nsr|polar/i;
const ARCTIC_STATES = new Set(["CA", "RU", "NO", "DK", "FI", "SE", "IS", "US"]);
function isArcticState(p: PeopleRow): boolean {
  const blob = `${p.city || ""} ${p.org || ""} ${p.role || ""}`;
  // Arctic footprint = Arctic Council state tag, Arctic-role text, or a pinned
  // place at polar latitude. Dubai/Abu Dhabi (lat ~25) without such text does
  // not count — otherwise every non-Arctic owner would read as Arctic.
  const cc = countryCode(p.city);
  if (cc && ARCTIC_STATES.has(cc)) return true;
  if (/montr|quebec|canada|russia|murmansk|yakut|sakha|svalbard|greenland|nuuk|arctic/i.test(blob)) return true;
  if (typeof p.lat === "number" && p.lat >= 54 && typeof p.lng === "number" && p.lng >= 18 && p.lng <= 70) return true;
  return RE_ARCTIC.test(blob) && /arctic|canada|russia|norway|denmark|finland|sweden|iceland|alaska|greenland|svalbard|murman|yakut|rosatom|la datcha|northern sea route/i.test(blob);
}
const esc = (v: unknown): string => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const trim = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + "\u2026" : s);
const ult = (s: string) => (s || "").trim();
function countryCode(city: string): string {
  const m = city.match(/\b(CA|RU|NO|DK|FI|SE|IS|US|AE|GB|CH|SG|CY)\b/i);
  return m ? m[1].toUpperCase() : "";
}

export const FACE_OK = new Set(["uhnwi", "hnwi", "family_office", "investor", "founder", "gp", "lp", "greek_maritime", "uae_ai_infra"]);
const FACE_DIR = "/img/faces/";
const LOCAL_FACES = new Set(["alexdolbun", "sarah-sajwani", "ibrahim-ajami", "ibrahim-al-malki", "max-mershiev", "michael-rashid", "olga-nayda", "jamil-shinawi", "mohannad-el-barachi", "khurram-pirov", "mashfique-chowdhury"]);
const FACE_SLUG_FILE = new Map<string, string>([...LOCAL_FACES].map((s) => [s, FACE_DIR + s + ".webp"]));
function faceFor(p: PeopleRow): string {
  if (LOCAL_FACES.has(p.slug)) return FACE_SLUG_FILE.get(p.slug) || "";
  if (!FACE_OK.has(String(p.cls || "").toLowerCase())) return "";
  const u = String(p.img || "").trim();
  if (!u) return "";
  // Accept only https URLs (no javascript:, data:, or relative paths) so a feed
  // poisoned upstream cannot inject script URLs into pin backgrounds.
  if (!/^https:\/\//i.test(u)) return "";
  if (/[\s"'<>`]/i.test(u)) return "";
  return u;
}

async function loadPeople(): Promise<Feed> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.feed;
  let feed: Feed;
  try {
    const raw = (await fetchJson(UM_FEED, 5000)) as Partial<Feed>;
    const feedPeople = (raw.people || []).map((p) => ({
      ...p,
      img: faceFor(p),
      arctic: RE_ARCTIC.test(`${p.city} ${p.org} ${p.role}`) || isArcticState(p),
    }));
    // Seed-first merge keeps the owner faces + forum people on the map even when
    // the upstream feed truncates or stalls. Feed wins per-slug.
    const bySlug = new Map<string, PeopleRow>();
    greeceRows().forEach((p) => bySlug.set(p.slug, p));
    shippingRows().forEach((p) => bySlug.set(p.slug, p));
    seedPeople().forEach((p) => bySlug.set(p.slug, p));
    feedPeople.forEach((p) => {
      const seed = bySlug.get(p.slug);
      bySlug.set(p.slug, { ...seed, ...p, img: p.img || seed?.img || "", arctic: Boolean(p.arctic ?? seed?.arctic) });
    });
    // Greek and UAE cohorts first so a downstream slice cannot drop them.
    const gr = greeceRows();
    const pot = potRows();
    const sh = shippingRows();
    const seedSet = new Set([...gr, ...pot, ...sh].map((p) => p.slug));
    const merged = [...pot, ...gr, ...sh, ...Array.from(bySlug.values()).filter((p) => !seedSet.has(p.slug))];
    const counts: Record<string, number> = {};
    merged.forEach((p) => { const k = String(p.cls || ""); counts[k] = (counts[k] || 0) + 1; });
    counts.greek_maritime = gr.length;
    counts.uae_ai_infra = pot.length;
    counts.shipping_capital = sh.length;
    const classes = [...(raw.classes || [])];
    if (gr.length && !classes.some((c) => c.id === "greek_maritime")) classes.unshift({ ...GREEK_CLASS, count: gr.length });
    if (pot.length && !classes.some((c) => c.id === "uae_ai_infra")) classes.unshift({ ...POT_CLASS, count: pot.length });
    if (sh.length && !classes.some((c) => c.id === "shipping_capital")) classes.unshift({ ...SHIPPING_CLASS, count: sh.length });
    feed = {
      updated: raw.updated || new Date().toISOString().slice(0, 10),
      src: "live",
      counts,
      classes,
      people: merged,
    };
  } catch {
    const gr = greeceRows();
    const sh = shippingRows();
    const local = [
      ...potRows(),
      ...gr,
      ...sh,
      ...seedPeople().map((p) => ({ ...p, arctic: isArcticState(p) })),
    ];
    const counts: Record<string, number> = {};
    local.forEach((p) => { const k = String(p.cls || ""); counts[k] = (counts[k] || 0) + 1; });
    feed = memo?.feed ?? {
      updated: new Date().toISOString().slice(0, 10),
      src: "seed",
      counts,
      classes: [
        ...(counts.uae_ai_infra ? [{ ...POT_CLASS, count: counts.uae_ai_infra }] : []),
        ...(counts.greek_maritime ? [{ ...GREEK_CLASS, count: counts.greek_maritime }] : []),
        ...(counts.shipping_capital ? [{ ...SHIPPING_CLASS, count: counts.shipping_capital }] : []),
      ],
      people: local,
    };
  }
  memo = { at: Date.now(), feed };
  return feed;
}

interface Gat { s: string; n: string; c: string; cc: string; a: number; g: number; mon: string; t: string; note: string }
let gatMemo: { at: number; rows: Gat[] } | null = null;

/** Gatherings layer (2026-11-08): owner-side yacht shows and Arctic convenings.
 *  Same registry the UnicornsMap map uses, so a pin means the same here. */
async function loadGatherings(): Promise<Gat[]> {
  if (gatMemo && Date.now() - gatMemo.at < 10 * 60 * 1000) return gatMemo.rows;
  try {
    const raw = (await fetchJson("https://unicornsmap.com/api/gatherings.json", 4000)) as {
      gatherings?: { slug: string; name: string; city: string; country: string; lat: number; lng: number; month: string; tier: string; note: string }[];
    };
    const rows: Gat[] = (raw.gatherings || []).map((g) => ({ s: g.slug, n: g.name, c: g.city, cc: g.country, a: g.lat, g: g.lng, mon: g.month, t: g.tier, note: g.note }));
    gatMemo = { at: Date.now(), rows };
    return rows;
  } catch {
    return gatMemo?.rows ?? [];
  }
}

export async function peopleMapJson(): Promise<Response> {
  const feed = await loadPeople();
  const body = JSON.stringify({
    contract: "atl-people-map-v1",
    source: "https://unicornsmap.com/v1/map/people.json",
    updated: feed.updated,
    counts: feed.counts,
    arctic_only: feed.people.filter((p) => p.arctic).length,
    people: feed.people,
  });
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "access-control-allow-origin": "*",
    },
  });
}

let pageMemo: { at: number; html: string } | null = null;
const PAGE_MEMO_MS = 5 * 60 * 1000;
const PAGE_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "public, max-age=300, stale-while-revalidate=3600",
  "x-atl-page": "people-map",
};

export async function peopleMapPage(): Promise<Response> {
  if (pageMemo) {
    // SWR: serve the last render instantly; refresh in the background once it
    // is older than PAGE_MEMO_MS. Four cluster workers each keep their own memo,
    // so a blocking TTL would make one in four requests pay the 3-5 s feed fetch.
    if (Date.now() - pageMemo.at >= PAGE_MEMO_MS) {
      void buildPeopleMapHtml()
        .then((html) => { pageMemo = { at: Date.now(), html }; })
        .catch(() => {});
    }
    return new Response(pageMemo.html, { headers: PAGE_HEADERS });
  }
  const html = await buildPeopleMapHtml();
  pageMemo = { at: Date.now(), html };
  return new Response(html, { headers: PAGE_HEADERS });
}

async function buildPeopleMapHtml(): Promise<string> {
  const feed = await loadPeople();
  const gats = (await loadGatherings()).filter((g) => Number.isFinite(g.a) && Number.isFinite(g.g));
  const gatRows = gats.slice(0, 24);
  const rows = feed.people
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .slice(0, 520)
    .map((p) => ({
      s: p.slug,
      n: p.name,
      r: trim(p.role || "", 120),
      o: trim(p.org || "", 60),
      c: p.city || "",
      a: p.lat,
      g: p.lng,
      k: p.cls,
      t: p.tier,
      col: p.color,
      cf: p.confidence,
      i: p.img || "",
      d: p.dossier + (p.dossier.includes("?") ? "&" : "?") + "utm_source=atl-people-map&utm_medium=map&utm_campaign=people",
      of: p.offers || 0,
      ar: p.arctic ? 1 : 0,
      x: (p.connections || []).slice(0, 8).map((c) => ({ n: c.name, r: trim(c.relation || "", 90) })),
    }));

  const counts = feed.counts || {};
  const total = rows.length;
  const arcticCount = rows.filter((p) => p.ar).length;
  const CLASS_FALLBACK: Record<string, { label: string; color: string }> = {
    uhnwi: { label: "UHNWI", color: "#f59e0b" },
    hnwi: { label: "HNWI", color: "#7dd3fc" },
    family_office: { label: "Family office", color: "#a78bfa" },
    investor: { label: "Investor", color: "#34d399" },
    founder: { label: "Founder / operator", color: "#f97316" },
    gp: { label: "GP / fund", color: "#22d3ee" },
    lp: { label: "LP", color: "#e879f9" },
    official: { label: "Official", color: "#4f8fb5" },
    greek_maritime: { label: "Greek maritime capital", color: "#0d5eaf" },
    shipping_capital: { label: "Shipping capital", color: "#0e7490" },
    uae_ai_infra: { label: "UAE sovereign AI & Gulf capital", color: "#d4af37" },
  };
  const classList = (feed.classes && feed.classes.length
    ? feed.classes
    : Object.keys(counts).map((id) => ({ id, ...(CLASS_FALLBACK[id] || { label: id, color: "#90a4ae" }), count: counts[id] }))
  ).filter((c) => (counts[c.id] || c.count || 0) > 0);
  const classChips = classList
    .map(
      (c) =>
        `<button type="button" class="chip" data-cls="${esc(c.id)}" aria-pressed="false"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.label)} <span class="n">${counts[c.id] || 0}</span></button>`,
    )
    .join("");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Arctic-relevant HNWI, UHNWI, family-office, LP and GP people on a polar map",
    numberOfItems: total,
    itemListElement: rows.slice(0, 80).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "Person", name: p.n, jobTitle: p.r, url: p.d },
    })),
  };

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>People map — Arctic capital, family offices and icebreaker owners | Arctic Trade Lanes</title>
<meta name="description" content="${total} class-labelled HNWI, UHNWI, family-office, LP, GP, founder and government people pinned on a polar map. Request intel on anyone, or list an offer and settle in USDC before the work runs.">
<link rel="canonical" href="${ORIGIN}/people-map">
<meta property="og:title" content="People map — Arctic capital and icebreaker owners">
<meta property="og:description" content="${total} people, class-labelled, network-linked, x402-priced. ${arcticCount} with a direct Arctic footprint.">
<meta property="og:image" content="${ORIGIN}/favicon.svg">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root{--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff;--panel:rgba(8,22,34,.92)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061019;color:var(--ink);height:100vh;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 16px;border-bottom:1px solid var(--line);background:#08161f;flex-wrap:wrap}
header a.brand{font-weight:700;font-size:14px;color:var(--ice);text-decoration:none;letter-spacing:.01em}
header nav a{color:var(--mut);font-size:12px;text-decoration:none;margin-left:12px}@media(max-width:640px){header nav a{min-height:44px;display:inline-flex;align-items:center}}
@media(max-width:640px){header nav a{padding:10px 0;display:inline-flex;align-items:center;min-height:44px;font-size:12.5px}.bar .meta{display:none}}
header nav a:hover{color:#fff}
.bar{display:flex;align-items:center;gap:8px;padding:8px 16px;border-bottom:1px solid var(--line);overflow-x:auto;background:#07141d}
.chip{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 11px;border-radius:999px;border:1px solid #23445c;background:#0c2231;color:#cfe3ee;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap}
.chip .dot{width:7px;height:7px;border-radius:50%}
.chip .n{color:#6f8b9c;font-variant-numeric:tabular-nums}
.chip[aria-pressed="true"]{border-color:var(--ice);background:#12394f;color:#fff;box-shadow:0 0 0 1px var(--ice) inset}
.chip.sep{border-style:dashed}
.bar .sp{flex:1}
.bar .meta{font-size:10.5px;color:#5d7b8d;white-space:nowrap}
.bar .meta .fs{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px}
.bar .meta .fs.live{background:#25d0a2;box-shadow:0 0 6px rgba(37,208,162,.8)}
.bar .meta .fs.seed{background:#facc15}
.bar .meta time{color:#7fa4b8}
.bar .srch{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 10px;border-radius:999px;border:1px solid #23445c;background:#0c2231;color:#6f8b9c}
.bar .srch input{background:transparent;border:0;outline:0;color:#cfe3ee;font:inherit;font-size:11px;width:170px}
.bar .srch input::placeholder{color:#5d7b8d}
.bar .srch:focus-within{border-color:var(--ice);box-shadow:0 0 0 1px var(--ice) inset}
@media(max-width:640px){.bar .srch{min-height:40px}.bar .srch input{width:132px}}
#empty{position:absolute;z-index:22;left:50%;top:46%;transform:translate(-50%,-50%);display:flex;gap:10px;align-items:center;padding:12px 16px;border:1px solid #2c5670;border-radius:12px;background:rgba(6,18,26,.96);font-size:12px;color:#cfe3ee;max-width:88vw}
#empty[hidden]{display:none}
#empty button{border:1px solid #23445c;background:#12394f;color:#fff;border-radius:8px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap}
main{position:relative;flex:1;display:flex;min-height:0}
#map{flex:1;min-height:0}
.pin.face{width:34px;height:34px;}
.pin{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;color:#04121c;background:#cfe3ee;border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.55);cursor:pointer;transition:transform .15s ease,box-shadow .15s ease;background-size:cover;background-position:center}
.pin.gat{width:auto;min-width:30px;height:15px;padding:0 3px;border-radius:3px;background:#2a2107;border:1.5px solid #facc15;color:#facc15;font-size:7px;font-weight:900;letter-spacing:.04em;transform:none}
.pin.gat:hover{z-index:12;box-shadow:0 0 0 3px #04121c,0 0 14px rgba(250,204,21,.8)}
.pin.gat.on2{background:#facc15;color:#2a2107}
.pin:hover{transform:scale(1.4);z-index:8}
.pin:focus-visible{outline:2px solid var(--ice);outline-offset:2px;z-index:9}
.pin.um-on{box-shadow:0 0 0 3px var(--ice),0 0 16px rgba(159,232,255,.75);transform:scale(1.3)}
.pin.um-dim{opacity:.28;filter:saturate(.5)}
#peek{position:absolute;z-index:20;pointer-events:none;max-width:248px;padding:8px 10px;border-radius:10px;border:1px solid #2c5670;background:rgba(6,18,26,.96);font-size:11.5px;line-height:1.35;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
#peek.on{opacity:1;transform:translateY(0)}
#peek b{display:block;color:#fff;font-size:12.5px}
#peek em{display:block;font-style:normal;color:#9fb6c4;font-size:10.5px;margin-top:1px}
#panel{width:340px;max-width:44vw;border-left:1px solid var(--line);background:var(--panel);overflow-y:auto;padding:14px 16px;display:none}
#panel.on{display:block}
#panel h2{font-size:15px;margin-bottom:2px}
#panel .sub{font-size:11px;color:#9fb6c4;margin-bottom:8px}
#panel .row{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
#panel .kv{font-size:11px;color:#88a2b2;margin:3px 0}
#panel .kv b{color:#dbe9f2;font-weight:600}
#panel .act{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
#panel button,#panel a.act{flex:1;min-width:120px;text-align:center;padding:8px 10px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid #23445c;background:#0c2231;color:#cfe3ee;text-decoration:none}
#panel button.pri{background:#0f3a2b;border-color:#25d0a2;color:#7cf0c6}
#panel button.gold{background:#3a2c0b;border-color:#c9922a;color:#ffd27a}
#panel .net{margin-top:12px;border-top:1px solid var(--line);padding-top:8px}
#panel .net b{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6f8b9c;display:block;margin-bottom:4px}
#panel .net a{display:block;font-size:11px;color:#a9d8ef;text-decoration:none;padding:3px 0;border-bottom:1px dotted #1d3648}
#panel .net a:hover{color:#fff}
#panel .net span{color:#6f8b9c;font-size:10px}
#panel .close{display:block;background:transparent;border:0;color:#9fb6c4;font-size:16px;cursor:pointer;padding:2px 6px;line-height:1}
#panel .panel-head{display:flex;justify-content:space-between;align-items:flex-start}
#msg{font-size:11px;color:#7cf0c6;margin-top:8px;min-height:14px}
#empty{position:absolute;z-index:22;left:50%;top:50%;transform:translate(-50%,-50%);background:var(--panel);border:1px solid #2c5670;border-radius:12px;padding:14px 18px;font-size:12.5px;display:flex;gap:12px;align-items:center;max-width:88vw}
#empty[hidden]{display:none}
#empty button{padding:8px 12px;border-radius:8px;border:1px solid #23445c;background:#0c2231;color:#cfe3ee;font:inherit;cursor:pointer}
.grcta{display:flex;gap:9px;align-items:flex-start;padding:8px 16px;background:linear-gradient(90deg,rgba(13,94,175,.24),rgba(7,20,29,0));border-bottom:1px solid var(--line);font-size:11.5px;color:#cfe3ee;line-height:1.45}
.grcta b{color:#fff}
.grcta a{color:var(--ice);text-decoration:none;font-weight:700}
.grcta .flag{font-size:14px;line-height:1.2}
@media(max-width:640px){.grcta{padding:7px 12px;font-size:11px;line-height:1.4}.grcta .el{display:none}.grcta .flag{font-size:12px}}
.maplibregl-ctrl-attrib{font-size:10px;line-height:1.3;max-width:min(72vw,420px)}.maplibregl-ctrl-attrib a{font-size:10px}
@media(pointer:coarse){#panel .close{min-width:44px;min-height:44px;font-size:22px}}
footer{padding:6px 16px;border-top:1px solid var(--line);font-size:10px;color:#5d7b8d;display:flex;gap:12px;flex-wrap:wrap}
footer a{color:#7fa4b8;text-decoration:none}
@media(max-width:820px){#panel{position:absolute;right:0;top:0;bottom:0;width:min(86vw,380px);max-width:none;z-index:25;box-shadow:-8px 0 30px rgba(0,0,0,.6)}}
@media(max-width:640px){#panel{left:0;right:0;top:auto;bottom:0;width:auto;max-height:46vh;max-height:46dvh;border-left:0;border-top:1px solid var(--line);border-radius:14px 14px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.6);padding-bottom:calc(14px + env(safe-area-inset-bottom))}#panel.on{display:block}}
</style>
${EDGE_HEAD}</head>
<body>
<header>
  <a class="brand" href="/">Arctic Trade Lanes</a>
  <nav><a href="/">Map</a><a href="/arctic-economic-atlas">Asset map</a><a href="/people">People</a><a href="/funding">Funding</a><a href="/companies">Registry</a><a href="https://unicornsmap.com/capital" rel="noopener" target="_blank">Capital registry</a><a href="https://unicornsmap.com/v1/map/people.json" rel="noopener" target="_blank">JSON feed</a></nav>
</header>
<div class="bar" role="toolbar" aria-label="Filters">
  <button type="button" class="chip" id="allBtn" aria-pressed="true">All <span class="n">${total}</span></button>
  <button type="button" class="chip sep" id="arcticBtn" aria-pressed="false">Arctic footprint <span class="n">${arcticCount}</span></button>
  <button type="button" class="chip gat" id="gatBtn" aria-pressed="false">Owner gatherings <span class="n">${gats.length}</span></button>
  <label class="srch" for="q"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="Search people, org, city" autocomplete="off" spellcheck="false"></label>
  <span class="sp"></span>
  <span class="meta"><span class="fs ${feed.src}" title="${feed.src === "live" ? "Live $UM-Radar network feed" : "Network feed unavailable — showing the local seed built from workspace data"}"></span>${feed.src === "live" ? "Live network feed" : "Local seed"} &middot; as of <time datetime="${esc(feed.updated)}">${esc(humanDate(feed.updated))}</time> &middot; ${total} pinned &middot; tap a face for the network</span>
</div>
<div class="bar" role="group" aria-label="Filter by who they are">${classChips}
  <button type="button" class="chip sep" id="resetBtn">Reset</button>
</div>
<div class="grcta"><span class="flag">🇬🇷</span><span><b>Greek maritime capital — 91 faces on this map.</b> Capital Link’s 28th Invest in Greece Forum, The Metropolitan Club, New York, 7 Dec 2026: shipowners, ship-finance banks, yards and the ministries that set tonnage policy — the owners and charterers behind the lanes ATL tracks. <a href="/radar/capital-link-invest-in-greece-forum-2026">Open the Greek shipping dossier →</a> <span lang="el" class="el" style="display:block;color:#9fe8ff;margin-top:2px">Στηρίξτε την Ελλάδα 🇬🇷 — 91 πρόσωπα της ελληνικής ναυτιλίας και των επενδύσεων σε έναν χάρτη.</span></span></div>
<main>
  <div id="map" role="region" tabindex="0" aria-label="Polar people map"></div>
  <div id="peek" aria-hidden="true"></div>
  <aside id="panel" aria-live="polite"></aside>
  <div id="empty" hidden role="status"><span>No people match this filter.</span><button type="button" id="emptyReset">Reset filters</button></div>
</main>
${joinBand("en")}
<footer>
  <span>People: <a href="https://unicornsmap.com/people" rel="noopener" target="_blank">$UM-Radar</a> &middot; basemap OpenFreeMap / OpenStreetMap &middot; pins are public-record placements, confidence-labelled</span>
  <span>Payments: x402 &middot; USDC on Base &middot; $ATL holders get priority</span><span>Capital registry: <a href="https://unicornsmap.com/capital" rel="noopener" target="_blank">funds, companies, public bodies</a></span>
</footer>
<script>window.__PPL__=${JSON.stringify(rows)};window.__GAT__=${JSON.stringify(gatRows)};</script>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var PEOPLE = window.__PPL__ || [];
  var map = new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/dark',center:[10,62],zoom:1.9,antialias:false,fadeDuration:120,attributionControl:{compact:false},maxTileCacheSize:(window.matchMedia&&matchMedia('(pointer:coarse)').matches)?50:120});
  var peek=document.getElementById('peek'), panel=document.getElementById('panel');
  var GAT = window.__GAT__ || [];
  var offCls={}, arcticOnly=false, sel=null, markers=[], gmarks=[], showGat=false, byGat={}, qtext='';
  GAT.forEach(function(g){byGat[g.s]=g;});
  var byName={}; PEOPLE.forEach(function(p){byName[p.n.toLowerCase()]=p;});
  var bySlug={}; PEOPLE.forEach(function(p){bySlug[p.s]=p;});
  var RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  function panelPad(){
    var pad={top:0,right:0,bottom:0,left:0};
    if(!panel.classList.contains('on')) return pad;
    var w=window.innerWidth,r=panel.getBoundingClientRect();
    if(r.width>=w-1) pad.bottom=Math.round(r.height); else pad.right=Math.round(r.width);
    return pad;
  }
  function flyTo(o){ var opts={center:o.center,zoom:o.zoom,padding:panelPad(),duration:o.duration||600}; if(RM){map.jumpTo({center:opts.center,zoom:opts.zoom,padding:opts.padding});}else{map.easeTo(opts);} }
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}  function hidePeek(){peek.classList.remove('on');}
  function showPeek(p,el){
    peek.innerHTML='<b>'+esc(p.n)+'</b><em>'+esc(p.r)+(p.o?' &middot; '+esc(p.o):'')+'</em>';
    var b=el.getBoundingClientRect(), mb=document.querySelector('main').getBoundingClientRect();
    peek.style.left=Math.min(window.innerWidth-260,Math.max(8,b.left+13-124))+'px';
    peek.style.top=(b.top-mb.top-58)+'px';
    peek.classList.add('on');
  }

    PEOPLE.forEach(function(p){
      var el=document.createElement('div');
      el.className='pin'; el.dataset.k=p.k; el.dataset.ar=p.ar; el.dataset.s=p.s;
      el.style.borderColor=p.col||'#fff';
      if(p.i){el.style.backgroundImage='url('+p.i+')';el.classList.add('face');el.textContent='';}
      else{el.textContent=(p.n||'?').split(' ').filter(Boolean).map(function(w){return w[0]||'';}).join('').slice(0,2).toUpperCase();}
      el.setAttribute('role','button'); el.setAttribute('tabindex','0'); el.setAttribute('aria-label',p.n+', '+(p.t||''));
      el.addEventListener('mouseenter',function(){showPeek(p,el);});
      el.addEventListener('mouseleave',hidePeek);
      el.addEventListener('focus',function(){showPeek(p,el);});
      el.addEventListener('blur',hidePeek);
      el.addEventListener('click',function(){select(p);});
      el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();select(p);}});
      var m=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([p.g,p.a]);
      m._p=p; markers.push({m:m,p:p,el:el}); if(vis(p)){m.addTo(map);m._added=true;}
    });
    GAT.forEach(function(g){
      var el=document.createElement('div');
      el.className='pin gat'; el.dataset.g=g.s; el.textContent=(g.cc==='SJ'||g.cc==='NO'?'ARC':'YAC');
      el.setAttribute('role','button'); el.setAttribute('tabindex','0'); el.setAttribute('aria-label',g.n+', '+g.c+', '+g.mon);
      el.addEventListener('click',function(){selectGat(g);});
      el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();selectGat(g);}});
      var m=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([g.g,g.a]);
      gmarks.push({m:m,g:g,el:el});
    });
  apply();
  map.on('moveend', apply);
  map.on('load', function(){
    // Reference parallel: the Arctic Circle (66°33'44"N). A thin dashed line at
    // world zoom tells the money map where "Arctic" starts instead of making the
    // visitor infer it from the pins.
    var ac=[];for(var lo=-180;lo<=180;lo+=2)ac.push([lo,66.5622]);
    map.addSource('arccircle',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:ac},properties:{}}});
    map.addLayer({id:'arccircle',type:'line',source:'arccircle',paint:{'line-color':'#9fe8ff','line-width':1,'line-opacity':0.22,'line-dasharray':[2,4]}});
    map.addLayer({id:'arccircle-lbl',type:'symbol',source:'arccircle',layout:{'symbol-placement':'line','text-field':'ARCTIC CIRCLE · 66°33′N','text-size':9,'text-font':['Noto Sans Bold'],'symbol-spacing':600,'text-keep-upright':true},paint:{'text-color':'#9fe8ff','text-opacity':0.45,'text-halo-color':'#04121c','text-halo-width':1}});
    map.addSource('ppl',{type:'geojson',data:{type:'FeatureCollection',features:[]},cluster:true,clusterRadius:34,clusterMaxZoom:3});
    map.addLayer({id:'ppl-cl',type:'circle',source:'ppl',filter:['has','point_count'],paint:{'circle-color':'#0c2231','circle-stroke-color':'#9fe8ff','circle-stroke-width':1.5,'circle-radius':['step',['get','point_count'],14,10,18,50,22,200,26],'circle-opacity':0.92}});
    map.addLayer({id:'ppl-cl-n',type:'symbol',source:'ppl',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-font':['Noto Sans Bold'],'text-size':11,'text-allow-overlap':true},paint:{'text-color':'#eaf7ff'}});
    map.addLayer({id:'ppl-dot',type:'circle',source:'ppl',filter:['!',['has','point_count']],paint:{'circle-color':['coalesce',['get','col'],'#7dd3fc'],'circle-radius':4.5,'circle-stroke-color':'#04121c','circle-stroke-width':1.2,'circle-opacity':0.75}});
    map.addSource('net',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'net-line',type:'line',source:'net',paint:{'line-color':'#9fe8ff','line-width':1.4,'line-opacity':0.55,'line-dasharray':[3,3]}});
    refreshSource(); apply();
    map.on('click','ppl-cl',function(e){
      var f=e.features&&e.features[0]; if(!f) return;
      flyTo({center:f.geometry.coordinates,zoom:Math.min(map.getZoom()+1.6,5)});
    });
    map.on('click','ppl-dot',function(e){
      var f=e.features&&e.features[0]; if(!f) return;
      var t=bySlug[f.properties.s]; if(!t) return;
      flyTo({center:[t.g,t.a],zoom:Math.max(map.getZoom(),4)}); select(t);
    });
    ['ppl-cl','ppl-dot'].forEach(function(l){
      map.on('mouseenter',l,function(){map.getCanvas().style.cursor='pointer';});
      map.on('mouseleave',l,function(){map.getCanvas().style.cursor='';});
    });
  });

  function matchQ(p){ return !qtext || (p.n+' '+(p.r||'')+' '+(p.o||'')+' '+(p.c||'')).toLowerCase().indexOf(qtext)>=0; }
  function vis(p){ return !offCls[p.k] && (!arcticOnly || p.ar===1) && matchQ(p); }
  function refreshSource(){
    var s=map.getSource('ppl'); if(!s) return;
    s.setData({type:'FeatureCollection',features:PEOPLE.filter(vis).map(function(p){return {type:'Feature',geometry:{type:'Point',coordinates:[p.g,p.a]},properties:{s:p.s,k:p.k,ar:p.ar,col:p.col||'#7dd3fc'}};})});
  }
  // Face pins appear from zoom 4; below that the clustered circle layer carries
  // the density (counts per region) instead of a sparse scatter of overlapping faces.
  var FACE_Z=4;
  // Screen-space declutter at mid zoom: bucket candidates into 24px cells and keep
  // the highest class rank per cell. Above zoom 5 every pin is shown again.
  var RANK={uhnwi:0,hnwi:1,family_office:2,gp:3,lp:4,investor:5,founder:6,official:7};
  function apply(){
    var z=map.getZoom(), cells={}, keep={}, showFaces=z>=FACE_Z;
    if(showFaces){
      if(z>=5){ markers.forEach(function(r){ if(vis(r.p)) keep[r.p.s]=1; }); }
      else {
        markers.slice().sort(function(a,b){ return (RANK[a.p.k]||9)-(RANK[b.p.k]||9); }).forEach(function(r){
          if(!vis(r.p)) return;
          var pt=map.project([r.p.g,r.p.a]);
          var key=Math.floor(pt.x/24)+':'+Math.floor(pt.y/24);
          if(cells[key]) return;
          cells[key]=1; keep[r.p.s]=1;
        });
      }
    }
    // A selected person is never culled by the declutter: the panel and the pin
    // must agree, including when the pin was reached from ?p= or a network link.
    if(sel) keep[sel.s]=1;
    markers.forEach(function(r){
      if(showFaces && keep[r.p.s]){ if(!r.m._added){r.m.addTo(map);r.m._added=true;} }
      else { if(r.m._added){r.m.remove();r.m._added=false;} }
    });
    var gv = showGat || map.getZoom() >= 2.7;
    gmarks.forEach(function(r){
      if(gv){ if(!r.m._added){r.m.addTo(map);r.m._added=true; if(!showGat) r.el.classList.add('um-dim');} }
      else { if(r.m._added){r.m.remove();r.m._added=false;} }
    });
    if(showGat) gmarks.forEach(function(r){r.el.classList.remove('um-dim');});
    document.getElementById('allBtn').setAttribute('aria-pressed', String(!arcticOnly && Object.keys(offCls).length < document.querySelectorAll('.chip[data-cls]').length));
    document.getElementById('empty').hidden = PEOPLE.some(vis);
  }

  // Latitude in degrees-minutes-seconds plus the great-circle-ish offset from the
  // Arctic Circle (66°33′N). 1° of latitude is ~111.32 km; the label says which
  // side of the circle a pin sits on so a Nuuk pin never reads like a Tromsø one.
  function dms(a){var v=Math.abs(a),d=Math.floor(v),m=(v-d)*60,mi=Math.floor(m),sec=Math.round((m-mi)*60);if(sec===60){sec=0;mi+=1}if(mi===60){mi=0;d+=1}return d+"°"+String(mi).padStart(2,"0")+"′"+String(sec).padStart(2,"0")+"″"+(a<0?"S":"N")}
  function polarLine(a){var d=a-66.5622,km=Math.round(Math.abs(d)*111.32);return dms(a)+" · "+(km<1?"at":km.toLocaleString("en-US")+" km "+(d>=0?"north of":"south of"))+" the Arctic Circle"}
  function select(p){
    sel=p; var pts=[];
    var netSet={}; (p.x||[]).forEach(function(c){netSet[(c.n||'').toLowerCase()]=1;});
    markers.forEach(function(r){
      r.el.classList.toggle('um-on', r.p.s===p.s);
      r.el.classList.toggle('um-dim', r.p.s!==p.s && !netSet[r.p.n.toLowerCase()]);
    });
    apply();
    p.x.forEach(function(c){
      var t=byName[(c.n||'').toLowerCase()];
      if(t) pts.push({type:'Feature',geometry:{type:'LineString',coordinates:[[p.g,p.a],[t.g,t.a]]},properties:{}});
    });
    if(map.getSource('net')) map.getSource('net').setData({type:'FeatureCollection',features:pts});
    var links=p.x.length?p.x.map(function(c){var t=byName[(c.n||'').toLowerCase()];return '<a href="#" data-to="'+esc(t?t.s:'')+'">'+esc(c.n)+' <span>'+esc(c.r||'')+'</span></a>';}).join(''):'<span style="font-size:11px;color:#6f8b9c">No recorded edges in the graph yet.</span>';
    panel.innerHTML='<div class="panel-head"><div><h2>'+esc(p.n)+'</h2><div class="sub">'+esc(p.t||'')+' &middot; '+esc(p.cf||'')+' confidence</div></div><button type="button" class="close" aria-label="Close panel">×</button></div>'
      +'<div class="kv"><b>Role</b><br>'+esc(p.r||'&mdash;')+'</div>'
      +'<div class="kv"><b>Organisation</b><br>'+esc(p.o||'&mdash;')+'</div>'
      +'<div class="kv"><b>Place</b><br>'+esc(p.c||'&mdash;')+(p.ar?' &middot; Arctic footprint':'')+'</div>'
      +'<div class="kv"><b>Polar position</b><br>'+polarLine(p.a)+'</div>'
      +'<div class="kv"><b>Offers live</b><br>'+esc(p.of)+'</div>'
      +'<div class="act"><button class="pri" data-intel>+ Request intel &middot; 2 USDC</button>'
      +'<button class="gold" data-offer>List an offer &middot; 5 USDC</button></div>'
      +'<div class="kv" style="font-size:11px;color:#6f8b9c">Charged in USDC on Base (a US-dollar stablecoin) &mdash; not in your local currency.'+(/^ja/i.test(navigator.language||'')?' USDC（米ドル建て）でのお支払いです。日本円での請求はありません。':'')+'</div>'
      +'<div class="act"><a class="act" href="'+esc(p.d)+'" target="_blank" rel="noopener">Open dossier on UnicornsMap &rarr;</a>'
      +'<a class="act" href="https://unicornsmap.com/x402/pay?sku=people-intel&slug='+encodeURIComponent(p.s)+'" target="_blank" rel="noopener">x402 rail &rarr;</a></div>'
      +'<div class="net"><b>Network ('+p.x.length+')</b>'+links+'</div><div id="msg"></div>';
    panel.classList.add('on');
    try{history.replaceState(null,'','#'+p.s);}catch(e){}
    var cb=panel.querySelector('.close'); if(cb) cb.addEventListener('click',function(){panel.classList.remove('on');sel=null;if(map.getSource('net'))map.getSource('net').setData({type:'FeatureCollection',features:[]});markers.forEach(function(r){r.el.classList.remove('um-on','um-dim');});dropP();});
    flyTo({center:[p.g,p.a],zoom:Math.max(map.getZoom(),3.6),duration:600});
    panel.querySelectorAll('[data-to]').forEach(function(a){
      a.addEventListener('click',function(e){e.preventDefault();var t=byName[(a.textContent||'').split(' ')[0].toLowerCase()];if(t)select(t);});
    });
    panel.querySelector('[data-intel]').addEventListener('click',function(){post('/api/intel/request',{slug:p.s,want:'filings, cap table, yacht and charter footprint'},this,2);});
    panel.querySelector('[data-offer]').addEventListener('click',function(){
      var t=prompt('Offer text (30-400 chars) — what do you sell, to whom?'); if(!t) return;
      var price=Number(prompt('Price in USDC (min 5, 0 not allowed)','250'))||250;
      post('/api/offer',{slug:p.s,text:t,price_usdc:price,title:t.slice(0,90)},this,5);
    });
  }

  function selectGat(g){
    sel=null; showGat=true;
    document.getElementById('gatBtn').setAttribute('aria-pressed','true');
    markers.forEach(function(r){r.el.classList.add('um-dim');r.el.classList.remove('um-on');});
    gmarks.forEach(function(r){r.el.classList.toggle('um-on',r.g.s===g.s);r.el.classList.remove('um-dim');if(!r.m._added){r.m.addTo(map);r.m._added=true;}});
    if(map.getSource('net')) map.getSource('net').setData({type:'FeatureCollection',features:[]});
    var near=PEOPLE.filter(function(p){return String(p.c||'').toLowerCase()===String(g.c||'').toLowerCase()||(g.cc&&String(p.c||'').toUpperCase().indexOf(String(g.cc).toUpperCase())>-1);}).slice(0,6);
    if(!near.length) near=PEOPLE.slice().sort(function(x,y){return (Math.pow(x.a-g.a,2)+Math.pow(x.g-g.g,2))-(Math.pow(y.a-g.a,2)+Math.pow(y.g-g.g,2));}).slice(0,6);
    panel.innerHTML='<div class="panel-head"><div><h2>'+esc(g.n)+'</h2><div class="sub">'+esc(g.mon)+' &middot; '+esc(g.c)+' &middot; tier '+esc(g.t)+'</div></div><button type="button" class="close" aria-label="Close panel">×</button></div>'
      +'<div class="kv"><b>Why it pays</b><br>'+esc(g.note)+'</div>'
      +'<div class="kv"><b>Polar position</b><br>'+polarLine(g.a)+'</div>'
      +'<div class="act"><a class="act" href="https://unicornsmap.com/x402/pay?sku=featured-30d" target="_blank" rel="noopener">Sponsor this gathering &middot; 149 USDC/30d &rarr;</a></div>'
      +'<div class="act"><a class="act" href="/collaborate">Sell into this audience &rarr;</a></div>'
      +'<div class="net"><b>People in this city ('+near.length+')</b>'+near.map(function(p){return '<a href="#" data-to="'+esc(p.s)+'">'+esc(p.n)+' <span>'+esc(p.r||'')+'</span></a>';}).join('')+'</div>';
    panel.classList.add('on');
    flyTo({center:[g.g,g.a],zoom:Math.max(map.getZoom(),4),duration:600});
    panel.querySelectorAll('[data-to]').forEach(function(a){
      a.addEventListener('click',function(e){e.preventDefault();var t=PEOPLE.filter(function(p){return p.s===a.dataset.to;})[0];if(t)select(t);});
    });
  }

  function post(url,body,btn,price){
    var msg=document.getElementById('msg'); var prev=btn.textContent; btn.disabled=true; btn.textContent='sending...';
    fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){return r.json();})
      .then(function(j){
        if(j&&j.ok){btn.textContent='queued';if(msg)msg.textContent='Accepted — queue depth '+(j.depth||1)+'. It lands on the dossier.';}
        else if(j&&j.payment_required){btn.textContent='pay '+price+' USDC';if(msg)msg.innerHTML='402 — pay '+price+' USDC first: <a style="color:#ffd27a" href="'+esc(j.buy||'/x402/pay')+'" target="_blank" rel="noopener">open x402 rail</a>';}
        else{btn.textContent='retry';if(msg)msg.textContent=(j&&j.error)||'failed';}
      })
      .catch(function(){btn.textContent='retry';if(msg)msg.textContent='network error';})
      .then(function(){setTimeout(function(){btn.disabled=false;if(btn.textContent!=='queued')btn.textContent=prev;},2200);});
  }

  function dropP(){ try{ var u=new URLSearchParams(location.search); u.delete('p'); var s=u.toString(); history.replaceState(null,'',location.pathname+(s?'?'+s:'')); }catch(e){} }
  function syncUrl(){
    var chips=document.querySelectorAll('.chip[data-cls]'), on=[];
    chips.forEach(function(c){ if(!offCls[c.dataset.cls]) on.push(c.dataset.cls); });
    var q=new URLSearchParams(location.search);
    if(on.length===chips.length) q.delete('cls'); else q.set('cls',on.length?on.join(','):'none');
    if(showGat) q.set('gat','1'); else q.delete('gat');
    if(arcticOnly) q.set('arctic','1'); else q.delete('arctic');
    var s=q.toString();
    try{ history.replaceState(null,'',location.pathname+(s?'?'+s:'')+location.hash); }catch(e){}
  }
  function afterFilter(){ apply(); refreshSource(); syncUrl(); }

  document.querySelectorAll('.chip[data-cls]').forEach(function(c){
    c.addEventListener('click',function(){
      var k=c.dataset.cls; if(offCls[k]){delete offCls[k];c.setAttribute('aria-pressed','false');}
      else{offCls[k]=1;c.setAttribute('aria-pressed','true');}
      afterFilter();
    });
  });
  document.getElementById('gatBtn').addEventListener('click',function(){
    showGat=!showGat; this.setAttribute('aria-pressed',String(showGat)); gmarks.forEach(function(r){r.el.classList.remove('um-dim');}); afterFilter();
  });
  var qEl=document.getElementById('q');
  qEl.addEventListener('input',function(){ qtext=(this.value||'').trim().toLowerCase(); apply(); refreshSource(); });
  qEl.addEventListener('keydown',function(e){ if(e.key==='Escape'){ this.value=''; qtext=''; apply(); refreshSource(); } });
  document.getElementById('emptyReset').addEventListener('click',function(){ document.getElementById('resetBtn').click(); });
  document.getElementById('arcticBtn').addEventListener('click',function(){
    arcticOnly=!arcticOnly; this.setAttribute('aria-pressed',String(arcticOnly)); afterFilter();
  });
  (function initFromUrl(){
    var q=new URLSearchParams(location.search);
    if(q.get('gat')==='1'){showGat=true;document.getElementById('gatBtn').setAttribute('aria-pressed','true');}
    if(q.get('arctic')==='1'){arcticOnly=true;document.getElementById('arcticBtn').setAttribute('aria-pressed','true');}
    var cl=(q.get('cls')||'').toLowerCase().split(',').filter(Boolean);
    var chips=document.querySelectorAll('.chip[data-cls]');
    // Unknown class ids are ignored (a stale shared link must not blank the map); 'none' is honoured.
    var usable=cl.indexOf('none')>=0||Array.prototype.some.call(chips,function(c){return cl.indexOf(c.dataset.cls)>=0;});
    if(usable) chips.forEach(function(c){ if(cl.indexOf(c.dataset.cls)<0){ offCls[c.dataset.cls]=1; c.setAttribute('aria-pressed','true'); } });
    apply();
  })();
  function openKey(k){ if(!k)return; var t=bySlug[k]; if(t){map.jumpTo({center:[t.g,t.a],zoom:Math.max(map.getZoom(),4)});select(t);} }
  var qp=new URLSearchParams(location.search).get('p'); if(qp) openKey(qp);
  if(location.hash) openKey(location.hash.replace('#',''));
  window.addEventListener('hashchange',function(){openKey(location.hash.replace('#',''));});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel.classList.contains('on')){panel.classList.remove('on');sel=null;if(map.getSource('net'))map.getSource('net').setData({type:'FeatureCollection',features:[]});markers.forEach(function(r){r.el.classList.remove('um-on','um-dim');});try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}});
  document.getElementById('allBtn').addEventListener('click',function(){dropP();offCls={};arcticOnly=false;qtext='';document.getElementById('q').value='';document.querySelectorAll('.chip[data-cls]').forEach(function(c){c.setAttribute('aria-pressed','false');});document.getElementById('arcticBtn').setAttribute('aria-pressed','false');afterFilter();});
  document.getElementById('resetBtn').addEventListener('click',function(){
    dropP();
    offCls={};arcticOnly=false;showGat=false;sel=null;qtext='';document.getElementById('q').value='';panel.classList.remove('on');
    document.querySelectorAll('.chip[data-cls]').forEach(function(c){c.setAttribute('aria-pressed','false');});
    document.getElementById('arcticBtn').setAttribute('aria-pressed','false');
    document.getElementById('gatBtn').setAttribute('aria-pressed','false');
    markers.forEach(function(r){r.el.classList.remove('um-on','um-dim');});
    if(map.getSource('net'))map.getSource('net').setData({type:'FeatureCollection',features:[]});
    flyTo({center:[28,66],zoom:2.2,duration:500}); afterFilter();
  });
})();
</script>
${EDGE_BOOT}</body>
</html>`;

  return html;
}
