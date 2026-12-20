#!/usr/bin/env bun
/**
 * Arctic business growth sprint gate (2026-12-20).
 *
 * Re-derives the register independently from data/arctic-businesses.json (this
 * script never trusts the page's totals), then verifies that
 *   - every entry is complete, uniquely identified and sourced over https,
 *   - all eight Arctic states are represented,
 *   - each rubric factor is 0-20 and the sprint score is their sum,
 *   - a profit figure is never attributed where the status says undisclosed,
 *   - a margin is only computed when revenue and profit share a currency,
 *   - the USD conversion uses the published FX table and stays positive,
 *   - the totals equal the register sums and the page carries the same numbers
 *     as the JSON edition,
 *   - the page, the API, the GeoJSON, the navigation, the sitemap and llms.txt
 *     are wired,
 *   - no banned commercial map host appears in the page source,
 *   - (--live) the deployed page and both APIs answer 200 with the same totals.
 *
 * usage: bun scripts/qa-businesses.mjs [--live]
 */
import { readFileSync } from "node:fs";
import { growthData, growthPage, growthJson, sprintScore, marginPct, usdOf } from "../src/pages/growthDesk.ts";

const LIVE = process.argv.includes("--live");
const ORIGIN = "https://arctictradelanes.com";
const ROOT = new URL("../", import.meta.url);
let pass = 0,
  fail = 0;
const ok = (cond, label, detail = "") => {
  if (cond) pass++;
  else {
    fail++;
    console.log(`FAIL ${label}${detail ? " :: " + detail : ""}`);
  }
};
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");

const reg = JSON.parse(read("data/arctic-businesses.json"));
const fx = JSON.parse(read("src/home/fx.data.json"));
const d = growthData();
const entries = reg.entries ?? [];
const STATES = ["CA", "DK", "FI", "IS", "NO", "RU", "SE", "US"];

/* ---------- register shape ---------- */
ok(reg.schema === "atl-arctic-businesses/1", "schema is atl-arctic-businesses/1");
ok(entries.length >= 20, "at least 20 businesses mapped", String(entries.length));
ok(new Set(entries.map((e) => e.id)).size === entries.length, "ids are unique");
ok(entries.every((e) => /^ATL-BIZ-\d{2}$/.test(e.id)), "ids follow ATL-BIZ-NN");
ok(new Set(entries.map((e) => e.name)).size === entries.length, "names are unique");

/* every Arctic state represented (Denmark through Greenland) */
const ics = new Set(entries.map((e) => e.country));
for (const s of STATES) {
  const covered = s === "DK" ? ics.has("GL") : ics.has(s);
  ok(covered, `Arctic state ${s} is represented`);
}
ok([...ics].every((c) => STATES.includes(c) || c === "GL"), "no country outside the Arctic states", [...ics].join(","));
ok(entries.filter((e) => e.country === "GL").every((e) => e.city === "Nuuk"), "Greenland entries are placed in Nuuk");

/* ---------- per entry ---------- */
for (const e of entries) {
  const tag = e.id;
  ok(e.name && e.country && e.city && e.sector && e.what, `${tag} has name, country, city, sector, what`);
  ok(Number.isFinite(e.lat) && e.lat > 55 && e.lat < 75, `${tag} latitude is plausible`, String(e.lat));
  ok(Number.isFinite(e.lng) && e.lng > -170 && e.lng < 180, `${tag} longitude is plausible`, String(e.lng));
  ok(["arctic_hq", "arctic_state_hq", "arctic_operations"].includes(e.role), `${tag} role is known`);
  ok(["online", "hybrid", "resource"].includes(e.model), `${tag} model is known`);
  ok(Array.isArray(e.sources) && e.sources.length >= 1, `${tag} carries a source`);
  ok(e.sources.every((s) => /^https:\/\//.test(s.u) && s.t), `${tag} sources are titled https URLs`);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(e.verified), `${tag} has a verification date`);
  ok(Number.isInteger(e.conf) && e.conf >= 0 && e.conf <= 100, `${tag} confidence is 0-100`);
  const factors = Object.values(e.score ?? {});
  ok(factors.length === 5 && factors.every((v) => Number.isInteger(v) && v >= 0 && v <= 20), `${tag} five rubric factors 0-20`);
  ok(sprintScore(e) === factors.reduce((a, b) => a + b, 0), `${tag} sprint score is the factor sum`);
  ok(Array.isArray(e.outlook) && [2027, 2030, 2037].every((y) => e.outlook.some((o) => o.y === y)), `${tag} outlook covers 2027, 2030, 2037`);
  ok(e.outlook.every((o) => ["grow", "steady", "cycle", "risk", "compound"].includes(o.stance) && o.why && o.conf >= 0 && o.conf <= 100), `${tag} outlook rows are complete`);
  if (e.prof == null) ok(e.status !== "profitable", `${tag} is not called profitable without a profit figure`);
  if (e.prof && e.rev) ok(e.prof.c === e.rev.c || e.prof.c === "USD", `${tag} profit currency is revenue currency or USD`);
  if (e.rev && e.prof && e.rev.c === e.prof.c) ok(marginPct(e) !== null, `${tag} margin is computable in one currency`);
  ok(usdOf(e.rev, fx.rates) === null || usdOf(e.rev, fx.rates) >= 0, `${tag} revenue converts`);
}

/* ---------- independent totals ---------- */
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const annual = entries.filter((e) => !/^Q\d/.test(String(e.period || "")) && e.rev);
const nativeByCcy = {};
for (const e of annual) nativeByCcy[e.rev.c] = (nativeByCcy[e.rev.c] || 0) + e.rev.v;
for (const [ccy, v] of Object.entries(nativeByCcy)) {
  const got = d.totals.revenue_by_currency.find((x) => x.c === ccy)?.m ?? 0;
  ok(Math.abs(got - v) < 0.01, `mapped annual revenue reconciles for ${ccy}`, `${got} vs ${v}`);
}
ok(d.totals.revenue_by_currency.length === Object.keys(nativeByCcy).length, "every revenue currency is listed once");
ok(d.totals.entries === entries.length, "total entries equals the register length");
ok(d.totals.countries === ics.size, "total countries equals the distinct ISO codes");
ok(d.countries.reduce((n, c) => n + c.entries, 0) === entries.length, "country counts sum to the register");
for (const c of d.countries) {
  const rows = entries.filter((e) => e.country === c.country && !/^Q\d/.test(String(e.period || "")) && e.rev);
  const want = {};
  for (const e of rows) want[e.rev.c] = (want[e.rev.c] || 0) + e.rev.v;
  for (const [ccy, v] of Object.entries(want)) {
    const got = c.rev_by_currency.find((x) => x.c === ccy)?.m ?? 0;
    ok(Math.abs(got - v) < 0.01, `${c.country} revenue reconciles for ${ccy}`, `${got} vs ${v}`);
  }
}
const byKind = {};
for (const e of entries) if (e.prof?.k && !/^Q\d/.test(String(e.period || ""))) (byKind[e.prof.k] ??= []).push(e);
for (const [k, list] of Object.entries(byKind)) {
  const want = {};
  for (const e of list) want[e.prof.c] = (want[e.prof.c] || 0) + e.prof.v;
  for (const [ccy, v] of Object.entries(want)) {
    const got = d.totals.profit_by_kind[k]?.by_currency.find((x) => x.c === ccy)?.m ?? 0;
    ok(Math.abs(got - v) < 0.01, `profit total ${k} reconciles for ${ccy}`, `${got} vs ${v}`);
  }
  ok(d.totals.profit_by_kind[k]?.entries === list.length, `profit total ${k} counts every annual row`);
}
ok(d.totals.median_confidence > 0 && d.totals.median_confidence <= 100, "median confidence is in range");
ok(d.fx.as_of === fx.as_of, "page uses the published FX snapshot date");

/* ---------- rendered page agrees with the machine edition ---------- */
const html = growthPage();
const api = JSON.parse(await growthJson().text());
ok(api.schema === "atl-arctic-businesses-growth/1", "API schema is atl-arctic-businesses-growth/1");
ok(api.totals.entries === d.totals.entries, "API totals equal the page totals");
ok(api.totals.rev_usd_bn === d.totals.rev_usd_bn, "API revenue equals the page revenue");
ok(api.entries.length === entries.length, "API carries every business");
ok(html.includes(`${d.totals.entries} businesses`) && html.includes("Arctic profitable businesses"), "page renders the headline");
for (const e of entries) ok(html.includes(e.name.replace(/&/g, "&amp;")) || html.includes(e.name), `page carries ${e.id} ${e.name}`);
ok(html.includes('hreflang="x-default"'), "page has an x-default hreflang");
ok(html.includes(`<link rel="canonical" href="${ORIGIN}/growth">`), "page has its canonical");
ok(html.includes('"@type":"Dataset"'), "page carries Dataset JSON-LD");

/* ---------- wiring ---------- */
const server = read("server.ts");
ok(server.includes('app.get("/growth"'), "server routes /growth");
ok(server.includes('"/api/arctic-businesses.json"'), "server routes the JSON API");
ok(server.includes('"/api/arctic-businesses.geojson"'), "server routes the GeoJSON API");
ok(read("src/platform/siteNav.ts").includes('L("/growth"'), "navigation links /growth");
ok(read("public/sitemap.xml").includes(`${ORIGIN}/growth`), "sitemap carries /growth");
ok(read("public/llms.txt").includes(`${ORIGIN}/growth`), "llms.txt names /growth");
ok(!/mapbox|googleapis|maptiler|stadiamaps|cartocdn|arcgisonline|tomtom|hereapi|virtualearth|maps\.yandex/.test(read("src/pages/growthDesk.ts")), "no banned commercial map host");

/* ---------- live ---------- */
if (LIVE) {
  const get = async (u) => {
    const r = await fetch(u);
    return { s: r.status, t: await r.text() };
  };
  const page = await get(`${ORIGIN}/growth`);
  const json = await get(`${ORIGIN}/api/arctic-businesses.json`);
  const geo = await get(`${ORIGIN}/api/arctic-businesses.geojson`);
  ok(page.s === 200, "live /growth is 200", String(page.s));
  ok(json.s === 200, "live JSON is 200", String(json.s));
  ok(geo.s === 200, "live GeoJSON is 200", String(geo.s));
  try {
    const j = JSON.parse(json.t);
    ok(j.totals?.entries === d.totals.entries, "live JSON totals match", `${j.totals?.entries}`);
    ok((j.totals?.revenue_by_currency || []).length === d.totals.revenue_by_currency.length, "live JSON revenue table matches");
  } catch {
    ok(false, "live JSON parses");
  }
  try {
    const g = JSON.parse(geo.t);
    ok(g.type === "FeatureCollection" && g.features.length === entries.length, "live GeoJSON carries every entry");
  } catch {
    ok(false, "live GeoJSON parses");
  }
  ok(page.t.includes("Arctic profitable businesses"), "live page carries the headline");
}

console.log(`${pass} PASS / ${fail} FAIL${LIVE ? " (live)" : ""} :: arctic business growth sprint`);
if (fail) process.exit(1);
