#!/usr/bin/env bun
/**
 * QA-FUNDS -- the funds register, the Arctic asset registry and the polar map
 * are one contract; this script proves it before anything ships.
 *
 * Static (default): CSV shape and ranges, registry integrity (every asset is
 * backed by a verbatim substring of its fund row, every source is one of the
 * row's sources, every atlas id and coordinate matches the published atlas),
 * projection invariants, the SVG on every locale edition and every fund page,
 * the GitHub contribution path and the sitemap rows.
 *
 * --live URL: additionally fetches the register, every fund page and the
 * machine-readable asset registry from a running server.
 *
 * Usage: bun scripts/qa-funds.mjs [--live]
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { fundAssets, fundPage, fundsPage, fundsSitemap } from "../src/pages/fundsMap.ts";
import { ARCTIC_CIRCLE_LAT, arcticDistanceKm, iceEdgeParts, iceEdgePath, insideLand, landPath, landRings, polarPx, projectPolar } from "../src/funds/polarMap.ts";
import { HOME_LOCALES } from "../src/home/homeExtras.ts";
import { AUDIENCE_ORDER, CATEGORY_LABEL, horizonAudienceCounts, horizonEntries } from "../src/horizon/horizon.ts";
import { fundLeaders } from "../src/funds/leaders.ts";

const BASE = (process.argv.find((a) => /^https?:\/\//.test(a)) || "https://arctictradelanes.com").replace(/\/$/, "");
const LIVE = process.argv.includes("--live");
let fails = 0;
let passes = 0;
const ok = (m) => { passes++; console.log("OK", m); };
const bad = (m) => { fails++; console.error("FAIL", m); };
const check = (cond, m) => (cond ? ok(m) : bad(m));

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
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

// ---------- CSV ----------
const rows = parseCsv(readFileSync(new URL("../dataset/arctic_pension_sovereign_funds.csv", import.meta.url), "utf8"));
const required = ["program_id", "program_name", "country", "city", "latitude", "longitude", "program_type", "operator", "aum_usd_bn", "arctic_assets", "confidence", "label", "official_url", "sources", "last_verified", "hq_address", "geo_precision", "geo_source"];
check(rows.length === 48, `fund dataset has 48 rows (${rows.length})`);
const byId = new Map(rows.map((r) => [r.program_id, r]));
check(byId.size === rows.length, "program_id is unique");
check(rows.every((r) => required.every((k) => k in r)), "every required column exists");
check(rows.every((r) => /^ARC-FUND-\d{3}$/.test(r.program_id)), "every program_id matches ARC-FUND-NNN");
check(rows.every((r) => Number.isFinite(Number(r.latitude)) && Math.abs(Number(r.latitude)) <= 90), "every latitude is numeric and in range");
check(rows.every((r) => Number.isFinite(Number(r.longitude)) && Math.abs(Number(r.longitude)) <= 180), "every longitude is numeric and in range");
check(rows.every((r) => Number.isFinite(Number(r.aum_usd_bn))), "every aum_usd_bn is numeric");
check(rows.every((r) => r.official_url.startsWith("https://")), "every official_url is https");
check(rows.every((r) => r.sources.split(/\s+/).filter(Boolean).every((u) => u.startsWith("https://"))), "every source URL is https");
check(rows.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.last_verified)), "every last_verified is a date");
check(rows.every((r) => ["VERIFIED", "LIKELY", "SPECULATIVE", "UNRATED"].includes(r.label)), "every label is from the published scale");
check(rows.every((r) => Number(r.confidence) >= 0 && Number(r.confidence) <= 100), "every confidence is 0-100");
// ---------- Head-office geometry (FUND-HQ-GEO-20261220) ----------
const PRECISIONS = new Set(["building", "street", "area", "city"]);
// Rough national envelopes; they catch a swapped axis, a wrong continent or a
// sign error, not a two-street mistake (the address itself is the source).
const COUNTRY_BBOX = {
  Norway: [57.9, 71.2, 4.4, 31.2], Sweden: [55.3, 69.1, 10.9, 24.2], Finland: [59.8, 70.1, 19.5, 31.6],
  Denmark: [54.5, 57.8, 8.0, 15.2], Iceland: [63.3, 66.6, -24.6, -13.5], Greenland: [59.7, 83.7, -73.3, -11.3],
  "Faroe Islands": [61.3, 62.4, -7.8, -6.2], Russia: [41.1, 82.0, 19.6, 180], Japan: [24.0, 45.7, 122.9, 146.0],
  "South Korea": [33.0, 38.7, 124.5, 129.6], China: [18.1, 53.6, 73.5, 135.1],
  "United Arab Emirates": [22.6, 26.1, 51.5, 56.4], Qatar: [24.4, 26.2, 50.7, 51.7], Kuwait: [28.5, 30.1, 46.5, 48.4],
  "Saudi Arabia": [16.3, 32.2, 34.5, 55.7], Singapore: [1.1, 1.5, 103.6, 104.1], Netherlands: [50.7, 53.6, 3.3, 7.3],
  "United States": [18.9, 71.4, -179.2, -66.9], Canada: [41.6, 83.2, -141.0, -52.6],
};
const inBox = (lat, lng, b) => b && lat >= b[0] && lat <= b[1] && lng >= b[2] && lng <= b[3];
check(rows.every((r) => (r.hq_address || "").trim().length > 8), "every fund carries its head-office address");
check(rows.every((r) => PRECISIONS.has(r.geo_precision)), "every geo_precision is building|street|area|city");
check(rows.every((r) => /^https:\/\//.test(r.geo_source || "")), "every HQ point names an https source");
const metreClose = rows.filter((r) => r.geo_precision === "building" || r.geo_precision === "street");
check(metreClose.length >= 44, `${metreClose.length}/48 HQ points are metre-close (building or street geocode)`);
const decimals = (v) => (String(v).split(".")[1] || "").length;
check(rows.filter((r) => r.geo_precision !== "city").every((r) => decimals(r.latitude) >= 5 && decimals(r.longitude) >= 5), "every geocoded HQ point carries sub-10 m decimals");
check(new Set(rows.map((r) => `${r.latitude},${r.longitude}`)).size === rows.length, "no two funds share a HQ coordinate");
const outside = rows.filter((r) => !inBox(Number(r.latitude), Number(r.longitude), COUNTRY_BBOX[r.country]));
check(outside.length === 0, `every HQ point sits inside its country envelope${outside.length ? " (outside: " + outside.map((r) => r.program_id).join(",") + ")" : ""}`);
check(rows.every((r) => r.geo_precision === "city" || r.city), "every geocoded fund keeps its register city");

// ---------- Atlas anchors ----------
const atlas = JSON.parse(readFileSync(new URL("../public/atlas/atlas.4326.geojson", import.meta.url), "utf8"));
const atlasById = new Map(atlas.features.filter((f) => f.properties?.id).map((f) => [f.properties.id, f]));
check(atlasById.size > 1000, `atlas carries ${atlasById.size} identified features`);const atlasFundDrift = rows.filter((r) => {
  const f = atlasById.get(r.program_id);
  if (!f || f.geometry?.type !== "Point") return true;
  const [lng, lat] = f.geometry.coordinates;
  return Math.abs(lat - Number(r.latitude)) > 1e-6 || Math.abs(lng - Number(r.longitude)) > 1e-6;
});
check(atlasFundDrift.length === 0, `every atlas fund feature carries the register HQ point${atlasFundDrift.length ? " (drift: " + atlasFundDrift.map((r) => r.program_id).join(",") + ")" : ""}`);

// ---------- Asset registry ----------
const entries = fundAssets();
check(entries.length === rows.length, `asset registry has one entry per fund (${entries.length})`);
check(new Set(entries.map((e) => e.fund)).size === entries.length, "asset registry has no duplicate fund");
const KINDS = new Set(["stake", "holding", "mandate", "domestic", "revenue", "partnership", "note", "none"]);
let assets = 0, pins = 0;
for (const e of entries) {
  const row = byId.get(e.fund);
  if (!row) { bad(`registry fund ${e.fund} is not in the CSV`); continue; }
  if (!KINDS.has(e.kind)) bad(`${e.fund}: unknown kind ${e.kind}`);
  if (!row.arctic_assets.includes(e.evidence)) bad(`${e.fund}: evidence is not a verbatim substring of the row`);
  if (!e.sources.length) bad(`${e.fund}: no sources`);
  const rowSources = new Set(row.sources.split(/\s+/).filter(Boolean).concat(row.official_url));
  for (const s of e.sources) if (!rowSources.has(s)) bad(`${e.fund}: source ${s} is not one of the row's sources`);
  if (!Array.isArray(e.assets)) { bad(`${e.fund}: assets is not an array`); continue; }
  assets += e.assets.length;
  for (const a of e.assets) {
    if (!a.name) bad(`${e.fund}: asset without a name`);
    if (!a.pin) continue;
    pins++;
    if (a.pin && (!Number.isFinite(a.lat) || !Number.isFinite(a.lng))) bad(`${e.fund}: ${a.name} is pinned without numeric coordinates`);
    const f = atlasById.get(a.atlas_id);
    if (!f) { bad(`${e.fund}: atlas id ${a.atlas_id} does not exist`); continue; }
    const [lng, lat] = f.geometry.coordinates;
    if (f.geometry.type !== "Point") bad(`${e.fund}: atlas id ${a.atlas_id} is not a point`);
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng)) bad(`${e.fund}: ${a.atlas_id} is pinned without numeric lat/lng`);
    else if (Math.abs(a.lat - lat) > 1e-6 || Math.abs(a.lng - lng) > 1e-6) bad(`${e.fund}: ${a.atlas_id} coordinates drift from the atlas (${a.lat},${a.lng} vs ${lat},${lng})`);
  }
}
ok(`${assets} named assets, ${pins} polar pins validated against the atlas`);
// ---------- Stack proximity (FUND-STACK-PROXIMITY-20261220) ----------
const INFRA_ID = /^ARC-(PORT|FAC|RAIL|AIR|RSC|SHIP)-/;
const infraPts = [...atlasById.values()]
  .filter((f) => f.properties?.id && INFRA_ID.test(f.properties.id) && f.geometry?.type === "Point")
  .map((f) => ({ id: f.properties.id, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }));
check(infraPts.length >= 300, `the atlas exposes ${infraPts.length} fixed infrastructure points`);
const havKm = (la1, lo1, la2, lo2) => {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
};
let proxBad = 0;
for (const e of entries) {
  const row = byId.get(e.fund);
  if (!row) continue;
  if (!e.hq || !e.nearest) { proxBad++; bad(`${e.fund}: no hq/nearest in the registry`); continue; }
  if (Math.abs(e.hq.lat - Number(row.latitude)) > 1e-9 || Math.abs(e.hq.lng - Number(row.longitude)) > 1e-9) { proxBad++; bad(`${e.fund}: hq drifts from the CSV point`); }
  if (e.hq.precision !== row.geo_precision || e.hq.source !== row.geo_source) { proxBad++; bad(`${e.fund}: hq precision/source drift (${e.hq.precision}/${row.geo_precision})`); }
  const node = infraPts.find((p) => p.id === e.nearest.atlas_id);
  if (!node) { proxBad++; bad(`${e.fund}: nearest ${e.nearest.atlas_id} is not an atlas infrastructure point`); continue; }
  const best = Math.min(...infraPts.map((p) => havKm(Number(row.latitude), Number(row.longitude), p.lat, p.lng)));
  if (Math.abs(best - e.nearest.km) > 0.11) { proxBad++; bad(`${e.fund}: nearest ${e.nearest.atlas_id} at ${e.nearest.km} km but ${best.toFixed(2)} km is closer`); }
  if (!e.nearest.short || e.nearest.short.length > 72) { proxBad++; bad(`${e.fund}: nearest short label is empty or over 72 chars`); }
}
check(proxBad === 0, `${entries.length} funds carry a nearest atlas node recomputed from their HQ point`);

// ---------- Arctic horizon ----------
const fundCountries = new Set(rows.map((r) => r.country));
const fundIds = new Set(rows.map((r) => r.program_id));
const horizon = horizonEntries();
check(horizon.length >= 25, `horizon carries ${horizon.length} dated events (>= 25)`);
check(new Set(horizon.map((e) => e.id)).size === horizon.length, "horizon ids are unique");
for (const e of horizon) {
  if (!CATEGORY_LABEL[e.cat]) bad(`${e.id}: unknown category ${e.cat}`);
  const y = Number(e.date.slice(0, 4));
  if (!(y >= 2026 && y <= 2036)) bad(`${e.id}: ${e.date} is outside the 2026-2036 window`);
  if (!e.countries.length) bad(`${e.id}: no countries`);
  for (const c of e.countries) if (!fundCountries.has(c)) bad(`${e.id}: country ${c} hosts no mapped fund`);
  for (const f of e.funds) if (!fundIds.has(f)) bad(`${e.id}: fund ${f} is not in the CSV`);
  if (!e.sources.length) bad(`${e.id}: no sources`);
  for (const s of e.sources) if (!s.startsWith("https://")) bad(`${e.id}: source ${s} is not https`);
}
for (const cat of Object.keys(CATEGORY_LABEL)) check(horizon.some((e) => e.cat === cat), `horizon category ${cat} is populated`);
check(horizon.every((e, i) => i === 0 || horizon[i - 1].date <= e.date), "horizon is sorted by date");
for (const e of horizon) {
  if (!Array.isArray(e.audience) || !e.audience.length) bad(`${e.id}: no audience`);
  else for (const a of e.audience) if (!AUDIENCE_ORDER.includes(a)) bad(`${e.id}: unknown audience ${a}`);
  if (!e.access) bad(`${e.id}: no access line`);
}
for (const a of AUDIENCE_ORDER) check((horizonAudienceCounts().get(a) || 0) > 0, `audience ${a} has at least one event`);
const audPage = fundsPage("en", { aud: "retail" });
const retailSet = new Set(horizon.filter((e) => (e.audience || []).includes("retail")));
check(horizon.every((e) => audPage.includes(`id="${e.id}"`) === retailSet.has(e)), "the audience filter renders exactly the retail entries");
check(audPage.includes('name="robots" content="noindex, follow"'), "a filtered view is noindex, follow");
const explicit = horizon.filter((e) => e.funds.length);
check(explicit.some((e) => e.funds.includes("ARC-FUND-005")) && explicit.some((e) => e.funds.includes("ARC-FUND-048")), "explicit fund links cover the Alaska Permanent Fund and Japan Arctic LNG");

// ---------- Fund leadership (UnicornsMap.com register) ----------
const leaders = fundLeaders();
check(leaders.length >= 60, `fund-leaders carries ${leaders.length} named leaders`);
check(new Set(leaders.map((l) => l.fund)).size === 48, "every one of the 48 funds has a named leader");
for (const l of leaders) {
  if (!fundIds.has(l.fund)) bad(`${l.fund}: leader ${l.name} sits on an unknown fund`);
  if (!l.name || !l.title) bad(`${l.fund}: a leader without name or title`);
  if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng)) bad(`${l.fund}: ${l.name} has no numeric HQ coordinates`);
  for (const k of Object.keys(l)) if (/mail|phone|contact|address|passport|birth/i.test(k)) bad(`${l.fund}: private field ${k}`);
}// A portrait is only shipped when a public Wikipedia/Wikimedia image resolved; it must be a local WebP with its credit.
const portraitRoot = new URL("../public/", import.meta.url);
for (const l of leaders.filter((x) => x.portrait)) {
  if (!/^\/img\/faces\/funds\/[a-z0-9-]+\.webp$/.test(l.portrait)) bad(`${l.fund}: odd portrait path ${l.portrait}`);
  const file = new URL("." + l.portrait, portraitRoot);
  if (!existsSync(file)) { bad(`${l.fund}: ${l.name} portrait file is missing (${l.portrait})`); continue; }
  const size = statSync(file).size;
  if (size > 90 * 1024) bad(`${l.fund}: ${l.name} portrait is ${size} bytes (cap 90 KB)`);
  const head = readFileSync(file).subarray(0, 12).toString("latin1");
  if (!(head.startsWith("RIFF") && head.endsWith("WEBP"))) bad(`${l.fund}: ${l.name} portrait is not a WebP`);
  if (!/^https:\/\/(commons\.wikimedia\.org|\w+\.wikipedia\.org)\//.test(l.portrait_credit || l.portrait_page || l.portrait_wiki || "")) bad(`${l.fund}: ${l.name} portrait has no Wikimedia credit`);
}
const leadersMeta = JSON.parse(readFileSync(new URL("../data/fund-leaders.json", import.meta.url), "utf8"));
check(Number.isInteger(leadersMeta.portraits) && leadersMeta.portraits === leaders.filter((l) => l.portrait).length, `the portraits count ${leadersMeta.portraits} matches the shipped portraits`);
check(leaders.filter((l) => l.portrait).length >= 1 && leaders.filter((l) => !l.portrait).every((l) => !l.portrait_credit), "only leaders with a resolved portrait carry a credit");
// ---------- Projection invariants ----------
const pole = projectPolar(90, 0);
const circle = polarPx(ARCTIC_CIRCLE_LAT, 0);
const edge = polarPx(45, 0);
check(Math.abs(pole.r) < 1e-12 && Math.abs(pole.x) < 1e-12 && Math.abs(pole.y) < 1e-12, "the pole projects to the origin");
check(Math.abs(Math.hypot(circle.x - 320, circle.y - 320) - 300 * (projectPolar(ARCTIC_CIRCLE_LAT, 0).r / projectPolar(45, 0).r)) < 0.2, "the Arctic Circle radius follows the stereographic formula");
check(Math.abs(Math.hypot(edge.x - 320, edge.y - 320) - 300) < 0.2, "latitude 45 sits on the map edge");
let monotonic = true;
for (let lat = 50; lat < 89; lat += 5) if (projectPolar(lat, 0).r <= projectPolar(lat + 5, 0).r) monotonic = false;
check(monotonic, "radius decreases monotonically towards the pole");
check(arcticDistanceKm(70) === Math.round((70 - ARCTIC_CIRCLE_LAT) * 111.32 * 10) / 10 && arcticDistanceKm(66.5622) === 0, "distance to the Arctic Circle is consistent");

// ---------- Pages ----------
const svgOf = (html) => html.match(/<svg class="pm-svg"[\s\S]*?<\/svg>/)?.[0] || "";
const en = fundsPage("en");
check(new Set([...svgOf(en).matchAll(/<a href="\/funds\/(ARC-FUND-\d+)"/g)].map((m) => m[1])).size === 48, "the register map links all 48 funds");
check((svgOf(en).match(/class="pm-pin pm-asset"/g) || []).length === pins, "the register map draws every registry pin");
const personPins = (svg) => (svg.match(/class="pm-pin[^"]*\bpm-person\b/g) || []).length;
check(personPins(svgOf(en)) === leaders.length, "the register map draws one pin per named leader");
check(/pm-pin[^"]*pm-person[^"]*pm-rim[^"]*"[^>]*>/.test(svgOf(en)) && svgOf(en).includes("shown at the rim: outside the 45N map edge"), "leader pins outside the 45N edge sit on the rim and say so in the tooltip");
check(!svgOf(fundsPage("en", {}, false)).includes("pm-person"), "?people=0 removes the people pins from the map");
check(fundPage("ARC-FUND-001").includes('id="people"'), "the fund page carries the key-people card");check(en.includes('id="fund-stack"') && (en.match(/<section class="assets" id="fund-stack"/) || []).length === 1, "the register carries the stack table once");
const stackTbl = en.match(/<table class="asset-tbl stack-tbl">([\s\S]*?)<\/table>/)?.[1] || "";
check(new Set([...stackTbl.matchAll(/href="\/funds\/(ARC-FUND-\d+)"/g)].map((m) => m[1])).size === 48, "the stack table links all 48 institutions");
check(stackTbl.includes(`$${(rows.reduce((s, r) => s + (Number(r.aum_usd_bn) || 0), 0) / 1000).toFixed(1)}T`), "the stack table restates the disclosed AUM total");
check(fundPage("ARC-FUND-005").includes("Nearest atlas infrastructure") && fundPage("ARC-FUND-005").includes("HQ point precision"), "the fund page carries its nearest atlas node and HQ point precision");
// ---------- Live map (FUNDS-LIVE-MAP-20261218) ----------
const liveOf = (html) => {
  const m = html.match(/<script type="application\/json" id="fm-data">([\s\S]*?)<\/script>/);
  return m ? JSON.parse(m[1].replace(/\\u003c/g, "<")) : null;
};
const live = liveOf(en);
check(live && live.funds.length === rows.length, "the live map carries one fund pin per register row");
check(live && live.people.length === leaders.length, `the live map carries one pin per named leader (${live ? live.people.length : 0})`);
check(live && live.assets.length === pins, "the live map carries every registry asset pin");
check(live && live.people.every((p) => live.funds.some((f) => f.id === p.f) && p.c > 0 && p.i < p.c), "every leader pin belongs to a mapped fund with its ring index in range");
check(live && live.funds.every((f) => Number.isFinite(f.la) && Number.isFinite(f.lo) && f.h === `/funds/${f.id}`), "every live fund pin has coordinates and links its fund page");
check(liveOf(fundsPage("en", {}, false)).peopleOn === false && fundsPage("en", {}, false).includes("People · off"), "?people=0 starts the live leader layer off");
const liveFund = liveOf(fundPage("ARC-FUND-001"));
check(liveFund && liveFund.mode === "fund" && liveFund.focus === "ARC-FUND-001", "a fund page focuses the live map on that fund");
check(en.includes("/vendor/maplibre/maplibre-gl.js") && (en.match(/id="fm-map"/g) || []).length === 1, "the register loads MapLibre once for one live map");
check(en.includes("id:'fm-p-bg'"), "leader pins carry a class-coloured bubble under their initials");
check(en.includes('id="fm-map"') && en.includes('class="pm-svg"') && en.includes('<details class="pm-details">'), "the live map keeps the polar SVG as the no-JS fallback");
check(en.includes('id="fund-assets"') && en.includes('id="contribute"'), "the register carries the asset ledger and the GitHub block");
check(en.includes('id="horizon"'), "the register carries the 2026-2036 horizon section");check(en.includes("function coFeatures") && en.includes("map.addSource('fm-countries'"), "the live map aggregates headquarters into country bubbles");
check(en.includes("className:'fm-hover'") && en.includes("map.on('mousemove',id"), "hovering a pin shows a readout without opening the record");
check(en.includes("syncUrl") && en.includes("history.replaceState"), "map filters stay in the URL so a view is shareable");
check(en.includes("id:'fm-assets'") && en.includes("'icon-image':['get','ik']"), "mapped assets draw their category badge icons");
check(en.includes("id:'fm-assets-3d'") && en.includes("fill-extrusion"), "mapped assets rise as 3D columns on the tilted globe");check(en.includes('data-spot="prev"') && en.includes('data-spot="next"'), "the asset spotlight steps to the previous and next asset");
check((en.match(/querySelectorAll\('\.fm-gal-go'\)/g) || []).length === 1, "the showcase wires its cards once (no double fly / stacked popups)");
check(en.includes("e.key==='ArrowRight'") && en.includes("e.key==='Escape'"), "arrow keys and Escape drive the asset spotlight");
check(en.includes("US.get('asset')") && en.includes("u.set('asset'"), "the spotlight asset round-trips through the URL");check(en.includes("clusterMaxZoom:maxzoom()") && en.includes("function maxzoom()"), "the boot script defines maxzoom before the clustered people source uses it");
check(en.includes("data-ak=") && en.includes("S.hide[k]=!S.hide[k]") && en.includes("u.set('hide'"), "asset legend chips filter the map and persist in the URL");
check(live && live.assets.every((a) => a.k && a.col && a.ik === `fm-i-a:${a.k}`), "every live asset carries its visual kind, colour and icon key");
check(live && live.assetKinds.length > 0 && live.assetKinds.every((a) => a.count > 0 && a.label && a.color), "the payload carries a legend entry per asset kind");
check(en.includes("pm-asset-badge"), "the polar map draws the same asset badges without JavaScript");check(en.includes('id="fm-spot-status"') && en.includes('role="status"'), "the asset showcase announces its spotlight step in a status region");
check((en.match(/querySelectorAll\('\.fm-gal-go'\)/g) || []).length === 1, "the asset showcase wires its cards once (a second listener would fly twice and stack popups)");
check(en.includes('data-spot="prev"') && en.includes('data-spot="next"') && en.includes("e.key==='ArrowRight'") && en.includes("e.key==='Escape'"), "the asset spotlight steps with prev/next buttons and the arrow keys");
check(en.includes("US.get('asset')") && en.includes("u.set('asset'"), "a spotlight asset is deep-linkable through ?asset=");
check(en.includes("fm-p-bg"), "leader pins carry a class-coloured bubble behind their initials");
check(en.includes("infraUrl") && en.includes("/api/arctic-infrastructure.json"), "the live map loads the Arctic infrastructure register");
check(en.includes("id:'fm-p-face'") && en.includes("fm-face-"), "leader pins render a public portrait when one resolved");
check(live && live.people.some((p) => typeof p.p === "string" && p.p.startsWith("/img/faces/funds/")), "the payload carries at least one local leader portrait");
check(en.includes("id:'fm-towers'") && en.includes("fill-extrusion"), "fund headquarters draw 3D AUM towers on the globe");check(en.includes("function maxzoom") && en.includes("clusterMaxZoom:maxzoom()"), "the cluster max zoom helper is defined (a missing one aborts the map build)");
check(live && live.assets.some((a) => typeof a.b === "string" && a.b.startsWith("/assets/brands/")), "an asset with a licensed brand logo carries it into the map popup");
check(en.includes("id:'fm-rings'") && en.includes("function ringData"), "each fund's leader ring is drawn as a connection ring");
check(en.includes('data-fm="tilt"') && en.includes("data-fm')==='tilt'"), "the map carries a working 3D tilt control");
check(en.includes("id:'fm-ice'") && en.includes("id:'fm-lanes'"), "sea lanes and the NSIDC ice edge draw under the pins");
const infra = JSON.parse(readFileSync("data/arctic-infrastructure.json", "utf8"));
check(infra.entries.length >= 300, `the infrastructure register carries ${infra.entries.length} Arctic nodes`);
check(new Set(infra.entries.map((e) => e.id)).size === infra.entries.length, "every infrastructure node has a unique atlas id");
check(infra.entries.every((e) => Number.isFinite(e.la) && Number.isFinite(e.lo) && Math.abs(e.la) <= 90 && Math.abs(e.lo) <= 180), "every infrastructure node has finite coordinates");
check(infra.entries.filter((e) => e.la >= 60).length >= 250, "the infrastructure register centres on the Arctic (250+ nodes north of 60N)");
check(infra.entries.every((e) => e.href.startsWith("/arctic-economic-atlas?layers=")), "every infrastructure node deep-links into the atlas");
check(infra.lanes.length >= 20 && infra.ice.parts.length >= 5, "the document carries the sea lanes and the NSIDC ice edge");const infraCats = {};
for (const e of infra.entries) infraCats[e.cat] = (infraCats[e.cat] || 0) + 1;
check(Object.keys(infra.counts).sort().join(",") === Object.keys(infraCats).sort().join(",") && Object.entries(infra.counts).every(([k, v]) => infraCats[k] === v), "the infrastructure counts agree with the entries");
const INFRA_ICON_CATS = ["port", "mine", "nuclear", "hydro", "power", "energy", "industry", "shipyard", "rail", "airport", "rescue", "data"];
check(Object.keys(infraCats).every((c) => INFRA_ICON_CATS.includes(c)), "every infrastructure category has an icon glyph");
check(infra.ice.parts.every((p) => p.every(([lo, la]) => la > 66 && la < 90 && Math.abs(lo) <= 180)), "the ice edge stays inside the Arctic");check(Array.isArray(infra.fleet) && infra.fleet.length >= 100 && infra.fleet.every((v) => (v.k === "icebreaker" || v.k === "tanker") && Number.isFinite(v.la) && Number.isFinite(v.lo) && v.n && String(v.href).startsWith("/arctic-economic-atlas?")), `the document carries the atlas fleet (${(infra.fleet || []).length})`);
check(Array.isArray(infra.cities) && infra.cities.length >= 90 && infra.cities.every((v) => Number.isFinite(v.la) && Number.isFinite(v.lo) && v.n), `the document carries the atlas cities (${(infra.cities || []).length})`);
check(infra.atlas_counts && infra.atlas_counts.icebreakers > 0 && infra.atlas_counts.tankers > 0 && infra.atlas_counts.cities > 0, "the atlas counts agree with the ported layers");
check(en.includes("INFRA.fleet") && en.includes("INFRA.cities") && en.includes("fm-fleet") && en.includes("fm-cities"), "the live map draws the fleet and city layers from the atlas document");
check(en.includes('data-layer="fleet"') && en.includes('data-layer="cities"'), "the map bar carries fleet and city toggles");
check(en.includes("fm-trillion") && en.includes("$1T+"), "funds above $1 trillion draw a capital ring and a legend count");
check(en.includes("disclosed") && en.includes("aum"), "the live count carries the disclosed AUM of the funds in view");check(infra.fleet.length >= 100 && infra.fleet.every((v) => Number.isFinite(v.la) && Number.isFinite(v.lo) && ["tanker", "icebreaker"].includes(v.k) && String(v.href || "").startsWith("/arctic-economic-atlas?layers=")), `the document carries ${infra.fleet.length} fleet assets (tankers + icebreakers) with atlas links`);
check(infra.cities.length >= 100 && infra.cities.every((v) => Number.isFinite(v.la) && Number.isFinite(v.lo) && v.n), `the document carries ${infra.cities.length} city anchors`);
check(en.includes("INFRA.fleet") && en.includes("id:'fm-fleet'") && en.includes('data-layer="fleet"'), "the live map draws the fleet layer with its toggle");
check(en.includes("INFRA.cities") && en.includes("id:'fm-cities'") && en.includes('data-layer="cities"'), "the live map draws the city anchors with its toggle");
const trillionN = rows.filter((r) => Number(r.aum_usd_bn) >= 1000).length;
check(trillionN >= 5 && en.includes("id:'fm-trillion'") && en.includes(`$1T+ ${trillionN}`), `the $1T club (${trillionN} funds) is ringed and counted`);
const totalAumBn = rows.reduce((s, r) => s + Number(r.aum_usd_bn), 0);
const aumText = totalAumBn >= 1000 ? `$${(totalAumBn / 1000).toFixed(2)}T` : `$${totalAumBn.toFixed(1)}B`;
check(en.includes(`id="fm-count"`) && en.includes(`funds \u00b7 ${aumText}`), `the map bar carries the disclosed AUM of the register (${aumText})`);
check(horizon.every((e) => en.includes(`id="${e.id}"`)), "every horizon entry is rendered on the register");
// ---------- Horizon x GIS ----------
const railOf = (html) => html.match(/<aside class="hz-rail"[\s\S]*?<\/aside>/)?.[0] || "";
const yearCells = (html) => [...railOf(html).matchAll(/data-year="(\d{4})"/g)].map((m) => Number(m[1]));
const halos = (html) => (svgOf(html).match(/class="pm-halo"/g) || []).length;
const dimmedPins = (html) => (svgOf(html).match(/pm-pin pm-dim/g) || []).length;
const countriesOf = (entries) => new Set(entries.flatMap((e) => e.countries));
const fundsIn = (set) => rows.filter((r) => set.has(r.country)).length;

check(yearCells(en).join(",") === "2026,2027,2028,2029,2030,2031,2032,2033,2034,2035,2036", "the map rail carries one cell per year of the window");
check(en.indexOf('id="horizon-map"') > en.indexOf('id="polar-map"') && en.indexOf('id="horizon-map"') < en.indexOf('id="horizon"'), "the rail sits inside the GIS card, above the timeline");
check(!en.includes('name="robots"'), "the unfiltered register stays indexable");

const y2029 = fundsPage("en", { year: "2029" });
const y2029Set = new Set(horizon.filter((e) => e.date.startsWith("2029")));
check(y2029Set.size === 3, `2029 carries ${y2029Set.size} events in the register`);
check(horizon.every((e) => y2029.includes(`id="${e.id}"`) === y2029Set.has(e)), "the year filter renders exactly the 2029 entries");
check(halos(y2029) === fundsIn(countriesOf([...y2029Set])), `the map rings ${halos(y2029)} headquarters in the countries of 2029`);
check(dimmedPins(y2029) > 0, "a filter dims the funds outside its countries instead of dropping them");
check(y2029.includes('<meta name="robots" content="noindex, follow">'), "a filtered view is noindex, follow");
check(y2029.includes('<link rel="canonical" href="https://arctictradelanes.com/funds">'), "a filtered view canonicalises to the clean register");

const icePage = fundsPage("en", { cat: "icebreaker" });
const iceSet = new Set(horizon.filter((e) => e.cat === "icebreaker"));
check(horizon.every((e) => icePage.includes(`id="${e.id}"`) === iceSet.has(e)), "the category filter renders exactly the icebreaker entries");
check(halos(icePage) === fundsIn(countriesOf([...iceSet])), `the map rings ${halos(icePage)} headquarters for the icebreaker entries`);

const both = fundsPage("en", { year: "2029", cat: "route" });
const bothSet = new Set(horizon.filter((e) => e.date.startsWith("2029") && e.cat === "route"));
check(bothSet.size >= 1 && horizon.every((e) => both.includes(`id="${e.id}"`) === bothSet.has(e)), "year and category combine in one URL");

const bogus = fundsPage("en", { year: "1999", cat: "bogus" });
check(!bogus.includes('name="robots"') && horizon.every((e) => bogus.includes(`id="${e.id}"`)), "an unknown filter falls back to the unfiltered register");

const ruFiltered = fundsPage("ru", { year: "2029" });
const railLinks = [...railOf(ruFiltered).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
check(railLinks.filter((h) => h.startsWith("?")).length >= 10 && !railLinks.some((h) => h.startsWith("/funds")), "rail links are query-only, so a filter never leaves the locale edition");
check(railLinks.includes("/ru/funds#horizon-map"), "the clear link returns to the locale edition");
check(ruFiltered.includes('<link rel="canonical" href="https://arctictradelanes.com/ru/funds">'), "a filtered locale view keeps its locale canonical");
for (const l of HOME_LOCALES) {
  const html = fundsPage(l);
  if (!svgOf(html)) bad(`/${l}/funds has no polar map`);
  if (!html.includes('hreflang="x-default"')) bad(`/${l}/funds has no x-default alternate`);
}
ok(`polar map present on all ${HOME_LOCALES.length} locale editions`);
check(en.includes(`href="https://github.com/International-Arctic/Arctic-Trade-Lanes"`), "the GitHub block links the real repository");
check(readFileSync(new URL("../server.ts", import.meta.url), "utf8").includes('"/api/fund-arctic-assets.json"'), "server.ts exposes /api/fund-arctic-assets.json");
const serverSrc = readFileSync(new URL("../server.ts", import.meta.url), "utf8");
check(serverSrc.includes('"/api/arctic-horizon.json"'), "server.ts exposes /api/arctic-horizon.json");
// ---------- Land silhouette ----------
const rings = landRings();
const landPoints = rings.reduce((s, r) => s + r.length, 0);
check(rings.length >= 200 && landPoints >= 4000, `land silhouette carries Arctic detail (${rings.length} rings, ${landPoints} points)`);
check(landPath().length <= 40_000, `the inlined land path stays within 40 KB (${landPath().length} B)`);
// A silhouette is only Arctic if the Arctic is actually in it: one probe per sea,
// island group and mainland coast, plus three open-water probes that must miss.
const landProbes = [
  ["Svalbard", 78.7, 16], ["Novaya Zemlya", 74, 56], ["Severnaya Zemlya", 79.5, 97],
  ["Franz Josef Land", 80.8, 50], ["New Siberian Islands", 75, 140], ["Wrangel Island", 71.2, 179.5],
  ["Banks Island", 73, -121], ["Victoria Island", 70, -110], ["Baffin Island", 69, -71],
  ["Ellesmere Island", 80, -75], ["Greenland", 72, -40], ["Iceland", 65, -18],
  ["Yamal", 69.5, 69], ["Chukotka", 66, 175],
];
for (const [name, lat, lon] of landProbes) check(insideLand(lat, lon), `land silhouette contains ${name}`);
for (const [name, lat, lon] of [["Arctic Ocean", 85, 0], ["Barents Sea", 75, 40], ["Beaufort Sea", 72, -145]]) check(!insideLand(lat, lon), `land silhouette leaves ${name} open`);// ---------- Sea-ice reference edge ----------
const ice = iceEdgeParts();
const iceLats = ice.flat().map((p) => p[1]);
check(ice.length >= 5 && iceLats.length >= 250, `September ice edge carries ${ice.length} polylines, ${iceLats.length} points`);
check(Math.min(...iceLats) > ARCTIC_CIRCLE_LAT && Math.max(...iceLats) < 86, `September ice edge stays inside the Arctic (${Math.min(...iceLats).toFixed(1)}-${Math.max(...iceLats).toFixed(1)} N)`);
check(iceEdgePath().startsWith("M") && new Set([...iceEdgePath().matchAll(/M/g)]).size === ice.length, "every ice-edge polyline is a separate subpath");
check(en.includes("NSIDC Sea Ice Index v4.0"), "the register caption credits the ice-edge source");
let fundPages = 0;
for (const r of rows) {
  const html = fundPage(r.program_id);
  if (!html) { bad(`${r.program_id}: fund page missing`); continue; }
  fundPages++;
  if (!svgOf(html)) bad(`${r.program_id}: no polar map`);
  if (!html.includes('id="contribute"')) bad(`${r.program_id}: no GitHub block`);
  if (!html.includes(`<link rel="canonical" href="https://arctictradelanes.com/funds/${r.program_id}">`)) bad(`${r.program_id}: canonical wrong`);
  if (!html.includes("Polar position")) bad(`${r.program_id}: no polar position`);
  if (!html.includes('id="horizon"')) bad(`${r.program_id}: no horizon card`);
}
ok(`${fundPages} fund pages carry the polar map, the polar position, the 2026-2036 horizon and the GitHub block`);
const xml = fundsSitemap();
check((xml.match(/<loc>https:\/\/arctictradelanes\.com\/funds\/ARC-FUND-/g) || []).length === 48, "the sitemap lists all 48 fund pages");
check((xml.match(/<loc>https:\/\/arctictradelanes\.com\/[a-z]{2}\/funds<\/loc>/g) || []).length === 27, "the sitemap lists the 27 non-English editions");

// ---------- Device-class UX layer (EDGE-UX-20261218) ----------
// The register is read on phones, foldables, tablets, handhelds, laptops, TV
// walls, e-ink and offline. Nothing here needs more JavaScript: media queries
// plus the site-wide installable identity and offline worker boot.
const oneFund = fundPage("ARC-FUND-001") || "";
const DEVICE_RULES = [
  [/@media \(max-width:600px\)/, "a phone breakpoint"],
  [/@media \(pointer:coarse\)/, "a coarse-pointer (touch) block"],
  [/@media \(min-width:1600px\)/, "a TV-wall breakpoint"],
  [/@media \(max-height:640px\) and \(orientation:landscape\)/, "a handheld landscape cap"],
  [/@media \(prefers-reduced-motion:reduce\)/, "a reduced-motion block"],
  [/@media \(prefers-contrast:more\)/, "a high-contrast block"],
  [/@media print/, "a print sheet"],
  [/:focus-visible\{outline:3px/, "a visible focus ring for remotes and keyboards"],
  [/min-height:44px/, "44px touch targets"],
];
for (const [re, what] of DEVICE_RULES) check(re.test(en) && re.test(oneFund), `both funds surfaces carry ${what}`);
check(en.includes("content-visibility:auto"), "the 48-card list defers off-screen layout (low-power devices)");
check(en.includes('class="tbl-wrap"'), "the asset table sits in its own scroll container (phones)");
const countOf = (s, re) => (s.match(re) || []).length;
check(countOf(en, /rel="manifest"/g) === 1 && countOf(oneFund, /rel="manifest"/g) === 1, "both funds surfaces link the web-app manifest exactly once");
check(countOf(en, /atl-edge\.js/g) === 1 && countOf(oneFund, /atl-edge\.js/g) === 1, "both funds surfaces boot the offline worker exactly once");check(countOf(en, /class="atl-bar"/g) === 1 && countOf(oneFund, /class="atl-bar"/g) === 1, "both funds surfaces carry the site bar exactly once");
check(en.includes('class="atl-jump"') && ["#polar-map", "#countries", "#horizon", "#list", "#contribute"].every((h) => en.includes(`href="${h}"`)), "the register carries the in-page jump rail");
check(countOf(en, /class="atl-facts"/g) === 1 && en.includes("named leaders"), "the register hero carries the fact rail");
check(oneFund.includes('class="atl-kpis"') && (oneFund.includes("north of the Arctic Circle") || oneFund.includes("south of the Arctic Circle")), "the fund page carries its KPI line with the polar distance");

// ---------- Homepage-grade chrome ----------
check(en.includes('class="atl-bar"') && oneFund.includes('class="atl-bar"'), "both funds surfaces carry the site bar");
check(en.includes('aria-current="page"') && oneFund.includes('aria-current="page"'), "the bar marks the current section");
check((en.match(/<h1>/g) || []).length === 1 && (oneFund.match(/<h1>/g) || []).length === 1, "each surface carries exactly one h1");
check(en.includes('class="atl-hero"') && oneFund.includes('class="atl-hero atl-hero-fund"'), "the register has a hero and the fund page a class-coloured dossier hero");
check(en.includes('id="shown"') && en.includes(`${rows.length} of ${rows.length} funds`), "the toolbar carries a live result count");
check(en.includes('class="controls atl-toolbar"'), "the filter toolbar is sticky above the list");
check((en.match(/class="aul"/g) || []).length === rows.length, "every card carries its AUM meter");
check(en.includes('class="atl-facts"') && oneFund.includes('class="atl-kpis"'), "fact rail on the register, KPI row on fund pages");
check((en.match(/class="atl-h2"/g) || []).length >= 2, "section headings use the homepage idiom");
check(en.includes('id="none"') && en.includes("No fund matches this filter"), "an empty filter result has an explicit state");

// ---------- Homepage-grade chrome (FUNDS-CHROME-20261218) ----------
const countIn = (s, re) => (s.match(re) || []).length;
check(countIn(en, /class="atl-bar"/g) === 1 && countIn(oneFund, /class="atl-bar"/g) === 1, "both funds surfaces carry the site bar exactly once");
check(en.includes('aria-current="page"') && oneFund.includes('aria-current="page"'), "the bar marks the current section");
check(countIn(en, /class="atl-eyebrow"/g) === 1 && oneFund.includes('class="atl-eyebrow"'), "both surfaces carry one eyebrow trail");
check(en.includes('class="atl-facts"') && en.includes("named leaders") && en.includes("horizon events"), "the register hero carries the fact rail");
check(countIn(en, /<h1>/g) === 1 && countIn(oneFund, /<h1>/g) === 1, "each surface has exactly one h1");
check(en.includes('class="controls atl-toolbar"') && en.includes('id="shown"'), "the register carries the sticky toolbar with a live count");
check(en.includes('class="atl-maphead"') && oneFund.includes('class="atl-maphead"'), "both map cards carry a header strip with an atlas link");
check(countIn(en, /data-cls="(sovereign|pension|insurance)"/g) >= 48, "every fund card carries its map class");
check(oneFund.includes('class="atl-kpis"') && oneFund.includes("horizon events"), "the fund page hero carries its KPI line");
check(oneFund.includes("north of the Arctic Circle") || oneFund.includes("south of the Arctic Circle"), "the fund KPI line carries the polar distance");

// ---------- iPhone / in-app browser contract ----------
// X and Instagram open shared links in their own WKWebViews on iPhone; these are
// the invariants that keep those surfaces usable (blank iframe, sticky tooltip,
// dead WebGL map, zoom-on-focus, a frozen FX observer).
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const serverCode = src("../server.ts");
check(!/c\.header\(\s*"X-Frame-Options"/.test(serverCode), "no X-Frame-Options header (it blanked the X/Instagram webview embeds)");
check(/frame-ancestors[^"]*https:\/\/x\.com/.test(serverCode) && /frame-ancestors[^"]*instagram\.com/.test(serverCode), "CSP frame-ancestors names X and Instagram");
const devUx = src("../src/components/deviceUx.ts");
check(countIn(devUx, /:where\(input,select,textarea\):where\(:not\(\[type=range\]\)[^{]*\{font-size:16px!important\}/g) === 1, "exactly one 16px field rule (the iOS zoom floor), no duplicated blocks");
check(countIn(devUx, /@supports \(-webkit-touch-callout:none\)/g) === 1, "exactly one iOS WebKit block in the device layer");check(devUx.includes("@media (hover:none)") && devUx.includes("@media (display-mode:standalone)") && devUx.includes("@media (forced-colors:active)"), "the device layer keeps the native-surface blocks (tap selection, installed app, forced colours)");
check(devUx.includes("@media (prefers-reduced-transparency:reduce)") && devUx.includes("overscroll-behavior-x:contain"), "the device layer honours reduced transparency and contains sideways table swipes");
const homeSrc = src("../src/home/v2/atlV2.ts");
check(/@media\(pointer:coarse\)\{\.ol-zoom,\.ol-zoom-extent[^{]*\{display:none\}/.test(homeSrc), "the home map hides its zoom buttons on touch (pinch stays)");
check(homeSrc.includes("#atl-x input,#atl-x select,#atl-x textarea{font-size:16px!important}"), "the home fields keep the 16px iOS zoom floor");
const liveMap = src("../src/funds/fundsLiveMap.ts");
check(/catch\(e\)\{[\s\S]{0,600}WebGL is unavailable/.test(liveMap), "the live map falls back to the polar projection when WebGL is unavailable");
check(/function bindHoverOne\(id,fn\)\{[\s\S]{0,300}?if\(COARSE\|\|!map\.getLayer\(id\)\)return;/.test(liveMap), "hover readouts are not bound on touch (no sticky tooltip on iPhone)");
const fxEngine = src("../public/atl-fx.js");
check(fxEngine.includes("function txt(s) { var t = D.createTextNode(s); t.__atlFx = 1; return t; }"), "the FX engine flags its own text nodes (no mutation-observer loop)");

// ---------- Render budget ----------
for (let i = 0; i < 5; i++) fundsPage("ru");
const t0 = performance.now();
const N = 20;
for (let i = 0; i < N; i++) fundsPage("ru");
const ms = (performance.now() - t0) / N;
check(ms < 50, `one locale edition renders in ${ms.toFixed(1)} ms (budget 50 ms)`);

// ---------- Live ----------
if (LIVE) {
  const get = async (path) => {
    const res = await fetch(BASE + path, { headers: { "user-agent": "ATL-QA-Funds/1.0" } });
    return { status: res.status, body: await res.text() };
  };
  const home = await get("/funds");
  check(home.status === 200 && svgOf(home.body).includes("pm-svg"), "/funds is live with the polar map");
  check(home.body.includes('class="atl-bar"') && home.body.includes('atl-toolbar') && home.body.includes('id="shown"'), "/funds is live with the site bar and the sticky toolbar");
  check(countOf(home.body, /rel="manifest"/g) === 1 && home.body.includes("atl-edge.js") && home.body.includes("@media (min-width:1600px)"), "/funds is live with the installable edge head and the device-class CSS");
  for (const p of ["/ru/funds", "/nn/funds", "/kl/funds", "/ja/funds"]) {
    const r = await get(p);
    check(r.status === 200 && svgOf(r.body), `${p} is live with the polar map`);
  }
  const reg = await get("/api/fund-arctic-assets.json");
  check(reg.status === 200 && JSON.parse(reg.body).entries?.length === 48, "/api/fund-arctic-assets.json serves 48 entries");
  const hz = await get("/api/arctic-horizon.json");
  check(hz.status === 200 && JSON.parse(hz.body).count === horizon.length, `/api/arctic-horizon.json serves ${horizon.length} entries`);
  const hzFunds = await get("/funds");
  check(hzFunds.status === 200 && hzFunds.body.includes('id="horizon"'), "/funds is live with the horizon section");
  const hz2029 = await get("/funds?hz_year=2029");
  check(hz2029.status === 200 && hz2029.body.includes('data-year="2029"') && hz2029.body.includes('name="robots"'), "/funds?hz_year=2029 is live and filtered");
  const hzRu = await get("/ru/funds?hz_cat=icebreaker");
  check(hzRu.status === 200 && hzRu.body.includes('id="horizon-map"') && hzRu.body.includes('data-year="2027"'), "/ru/funds?hz_cat=icebreaker is live with the rail");
  const hzAud = await get("/funds?hz_aud=retail");
  check(hzAud.status === 200 && hzAud.body.includes('name="robots"') && [...retailSet].every((e) => hzAud.body.includes(`id="${e.id}"`)), "/funds?hz_aud=retail is live and filtered");
  const lead = await get("/api/fund-leaders.json");
  check(lead.status === 200 && JSON.parse(lead.body).count === leaders.length, `/api/fund-leaders.json serves ${leaders.length} leaders`);
  const noPeople = await get("/funds?people=0");
  check(noPeople.status === 200 && !(noPeople.body.match(/class="pm-pin pm-person"/g) || []).length && noPeople.body.includes("People · off"), "/funds?people=0 is live without the key-people pins");
  const peopleFund = await get("/funds/ARC-FUND-001");
  check(peopleFund.status === 200 && peopleFund.body.includes('id="people"'), "a fund page is live with its key-people card");
  let live = 0;
  for (const r of rows) {
    const p = await get(`/funds/${r.program_id}`);
    if (p.status === 200 && svgOf(p.body)) live++;
    else bad(`/funds/${r.program_id} live status ${p.status}`);
  }
  ok(`${live}/48 fund pages are live`);
}

console.log(`\n${passes} PASS / ${fails} FAIL`);
process.exit(fails ? 1 : 0);
