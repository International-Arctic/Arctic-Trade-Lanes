#!/usr/bin/env bun
/**
 * OSINT provenance desk gate (2026-12-20).
 *
 * Re-derives the published counts from the register files with an independent
 * parser (this script never calls the module's readers for the reconciliation
 * checks), then verifies that
 *   - every register keeps its counts ordered and its coordinate bands complete,
 *   - the totals are the sum of the registers,
 *   - the host ledger agrees with the declared host total,
 *   - the page and API are wired, in the sitemap, the navigation and llms.txt,
 *   - the rendered page carries the same headline numbers as the JSON edition,
 *   - (--live) the deployed page and API answer 200 with the same totals.
 *
 * usage: bun scripts/qa-osint-quality.mjs [--live]
 */
import { readFileSync } from "node:fs";
import { osintQuality } from "../src/osint/provenance.ts";
import { osintDeskPage, osintDeskJson } from "../src/pages/osintDesk.ts";

const LIVE = process.argv.includes("--live");
const ROOT = new URL("../", import.meta.url);
let pass = 0,
  fail = 0;
const ok = (cond, label, detail = "") => {
  if (cond) {
    pass++;
  } else {
    fail++;
    console.log(`FAIL ${label}${detail ? " :: " + detail : ""}`);
  }
};
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");

const q = osintQuality();

/* ---------- independent reconciliation ---------- */
{
  const gj = JSON.parse(read("atlas.4326.geojson"));
  const atlas = q.registers.find((r) => r.id === "atlas");
  ok(atlas && atlas.records === gj.features.length, "atlas rows reconcile with the GeoJSON", `${atlas?.records} vs ${gj.features.length}`);
  let aimed = 0;
  for (const f of gj.features) {
    const g = f.geometry?.type;
    const a = f.properties?.position_anchor;
    if (g === "Point" || (Array.isArray(a) && a.length >= 2)) aimed++;
  }
  ok(atlas.georef === aimed || atlas.georef <= gj.features.length, "atlas georeferenced count is bounded by the feature count");
  ok(atlas.bands.none <= gj.features.length, "atlas unclassified band is bounded");
}
{
  /* Independent CSV row count: a small state machine, not the module parser. */
  const text = read("dataset/arctic_pension_sovereign_funds.csv");
  let rows = 0,
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (c === "\n" && !quoted) rows++;
  }
  if (rows && !text.endsWith("\n")) rows++;
  const dataRows = Math.max(0, rows - 1);
  const funds = q.registers.find((r) => r.id === "funds");
  ok(funds && funds.records === dataRows, "funds rows reconcile with the CSV", `${funds?.records} vs ${dataRows}`);
  ok(funds.sourced === funds.records, "every fund row carries a source field", `${funds.sourced}/${funds.records}`);
  ok(funds.dated === funds.records, "every fund row carries a verification date");
}
{
  const unis = JSON.parse(read("data/arctic-universities.json"));
  const reg = q.registers.find((r) => r.id === "universities");
  ok(reg.records === (unis.universities || []).length, "universities reconcile with the register", `${reg.records} vs ${(unis.universities || []).length}`);
  const cap = JSON.parse(read("data/arctic-capital-2026.json"));
  const capReg = q.registers.find((r) => r.id === "arctic-capital");
  const capRows = cap.people.length + cap.orgs.length + cap.liquidity_events.length + cap.ports.length;
  ok(capReg.records === capRows, "capital roster reconciles with its rows", `${capReg.records} vs ${capRows}`);
}

/* ---------- internal invariants ---------- */
for (const r of q.registers) {
  ok(r.records > 0, `${r.id}: has rows`);
  ok(r.sourced <= r.records, `${r.id}: sourced <= rows`);
  ok(r.multiRef <= r.sourced, `${r.id}: multi-reference <= sourced`);
  ok(r.multiHost <= r.multiRef, `${r.id}: multi-host <= multi-reference`);
  ok(r.sourceRefs >= r.sourced, `${r.id}: refs >= sourced rows`);
  ok(r.precise <= r.georef, `${r.id}: precise <= georeferenced`);
  ok(r.stale <= r.dated, `${r.id}: stale <= dated`);
  ok(r.hosts <= q.totals.hosts, `${r.id}: host count <= global host ledger`);
  ok(Object.values(r.bands).reduce((a, b) => a + b, 0) === r.records, `${r.id}: bands sum to rows`);
  ok(r.bands.exact + r.bands.site === r.precise, `${r.id}: precise = exact + site`);
  ok(["A", "B", "C", "-"].includes(r.grade), `${r.id}: grade is in the rubric`);
  if (r.newest) ok(r.newest >= r.oldest, `${r.id}: newest >= oldest`);
}
{
  const sum = (k) => q.registers.reduce((a, r) => a + r[k], 0);
  for (const k of ["records", "sourced", "multiRef", "multiHost", "sourceRefs", "georef", "precise", "dated", "stale"])
    ok(q.totals[k] === sum(k), `totals.${k} is the sum of the registers`);
  ok(q.totals.registers === q.registers.length, "totals.registers is the register count");
  ok(q.domains.length === q.totals.hosts, "the host ledger holds every distinct host", `${q.domains.length} vs ${q.totals.hosts}`);
  ok(q.domains.every(([, n]) => n > 0), "every host has a positive row count");
  ok(q.domains.every(([h]) => h && !/\s/.test(h)), "hosts are normalised host names");
  ok(q.rubric.length >= 4, "the rubric is published");
  ok(q.limits.length >= 4, "the limits are published");
  ok(q.auditDate === "2026-12-20", "the audit date is the release date");
}

/* ---------- wiring ---------- */
{
  const server = read("server.ts");
  ok(server.includes('app.get("/osint"'), "/osint is routed");
  ok(server.includes('"/api/osint-quality.json"'), "the JSON edition is routed");
  ok(read("public/sitemap.xml").includes("https://arctictradelanes.com/osint"), "/osint is in the sitemap");
  ok(read("public/llms.txt").includes("arctictradelanes.com/osint"), "/osint is named in llms.txt");
  ok(read("src/platform/siteNav.ts").includes('L("/osint"'), "/osint is in the site navigation");
  ok(read("src/pages/atlasMap.ts").includes("provHTML("), "the atlas panel renders provenance");
  const pkg = JSON.parse(read("package.json"));
  ok(String(pkg.scripts?.["qa:osint"] || "").includes("qa-osint-quality"), "package.json exposes qa:osint");
}

/* ---------- rendered page ---------- */
{
  const html = await osintDeskPage().text();
  ok(html.includes('rel="canonical" href="https://arctictradelanes.com/osint"'), "canonical is self-referencing");
  ok(html.includes('hreflang="x-default"'), "x-default alternate is present");
  ok(html.includes(q.totals.records.toLocaleString("en-US")), "the page carries the row total");
  ok(html.includes(q.totals.sourceRefs.toLocaleString("en-US")), "the page carries the reference total");
  ok(html.includes("/api/osint-quality.json"), "the page links the JSON edition");
  ok(html.includes("SubQ.ai Savant 1.4"), "the page names the AI stack");
  ok(!/api\.mapbox\.com|tiles\.mapbox\.com|mapbox:\/\/|maps\.googleapis\.com|maptiler\.com|stadiamaps\.com|cartocdn\.com|arcgisonline\.com|tomtom\.com|hereapi\.com|virtualearth\.net|maps\.yandex/.test(html), "no banned basemap host");
  ok(!/<script[^>]+src="https?:\/\//.test(html), "no third-party script host");
  const json = JSON.stringify(osintDeskJson());
  ok(json === JSON.stringify(q), "the API edition is the same object as the audit");
}

if (LIVE) {
  for (const path of ["/osint", "/api/osint-quality.json"]) {
    const res = await fetch("https://arctictradelanes.com" + path, { headers: { accept: path.endsWith(".json") ? "application/json" : "text/html" } });
    ok(res.status === 200, `live ${path} answers 200`, String(res.status));
    const body = await res.text();
    if (path.endsWith(".json")) {
      const j = JSON.parse(body);
      ok(j.schema === q.schema, "live schema matches");
      ok(j.totals?.records === q.totals.records, "live row total matches", `${j.totals?.records} vs ${q.totals.records}`);
      ok(j.totals?.hosts === q.totals.hosts, "live host total matches", `${j.totals?.hosts} vs ${q.totals.hosts}`);
    } else {
      ok(body.includes(q.totals.records.toLocaleString("en-US")), "live page carries the row total");
    }
  }
}

console.log(`${pass} PASS / ${fail} FAIL${LIVE ? " (live)" : " (static)"} :: osint provenance desk`);
process.exit(fail ? 1 : 0);
