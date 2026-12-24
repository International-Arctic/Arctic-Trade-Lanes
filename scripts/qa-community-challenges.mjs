#!/usr/bin/env node
// QA for the Arctic community challenges register and its solutions.
//   node scripts/qa-community-challenges.mjs [--live]
// Checks the register against the universities register it names, the
// solutions it claims, and the index the page ranks.
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const R = (p) => readFileSync(new URL(p, ROOT), "utf8");
const uni = JSON.parse(R("data/arctic-universities.json"));
const ch = JSON.parse(R("data/arctic-community-challenges.json"));
const sol = JSON.parse(R("data/arctic-challenge-solutions.json"));
const geo = JSON.parse(R("data/arctic-community-challenges.geojson"));

const uniIds = new Set(uni.universities.map((u) => u.id));
const themes = new Set(Object.keys(uni.method.themes));
let pass = 0;
const fails = [];
const ok = (cond, label) => (cond ? pass++ : fails.push(label));

ok(ch.schema === "atl-arctic-community-challenges/1", "C01 schema id");
ok(sol.schema === "atl-arctic-challenge-solutions/1", "C02 solutions schema id");
ok(ch.challenges.length === ch.counts.challenges, "C03 counts.challenges matches rows");
ok(ch.challenges.length >= 18, "C04 at least 18 challenges");
ok(new Set(ch.challenges.map((c) => c.id)).size === ch.challenges.length, "C05 challenge ids unique");
ok(ch.challenges.every((c) => uniIds.has(c.university)), "C06 every challenge names a university in the register");
ok(ch.challenges.every((c) => themes.has(c.theme)), "C07 every theme is in the universities taxonomy");
ok(ch.challenges.every((c) => c.difficulty >= 1 && c.difficulty <= 5), "C08 difficulty is 1..5");
ok(ch.challenges.every((c) => c.acceptance && c.acceptance.length > 20), "C09 every challenge carries an acceptance test");
ok(ch.challenges.every((c) => c.statement && c.statement.length > 40 && c.why_hard && c.why_hard.length > 20), "C10 statement and why_hard are real text");
const solved = ch.challenges.filter((c) => c.status === "solved");
const open = ch.challenges.filter((c) => c.status === "open");
ok(ch.counts.solved === solved.length && ch.counts.open === open.length, "C11 status counts match rows");
ok(solved.length >= 5, "C12 at least five rows solved by a probe");
ok(solved.every((c) => c.solution && c.solution.answer && c.solution.metrics && Object.keys(c.solution.metrics).length > 0), "C13 every solved row carries an answer and the numbers");
ok(solved.every((c) => c.solution.reproducible === "node scripts/solve-arctic-challenges.mjs"), "C14 every solved row names the probe command");
ok(open.every((c) => c.submission && c.submission.startsWith("https://github.com/")), "C15 every open row has an issue link");
const rows = ch.index.rows;
ok(Array.isArray(rows) && rows.length === uni.universities.length, "C16 index covers every university");
ok(rows.every((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon) && r.lat >= 50), "C17 every index row has northern coordinates (>=50N)");
ok(new Set(rows.map((r) => r.rank)).size === rows.length, "C18 ranks are unique");
ok(rows.every((r, i, a) => i === 0 || a[i - 1].score >= r.score), "C19 index sorted by score");

const dist = (a, b) => {
  const RAD = Math.PI / 180;
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(s)));
};
const funds = R("dataset/arctic_pension_sovereign_funds.csv").trim().split(/\r?\n/);
const head = funds[0].split(",");
const fundRows = funds.slice(1).map((line) => {
  const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) || [];
  return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""]));
});
const profById = Object.fromEntries(sol.profiles.map((x) => [x.id, x]));
for (const r of rows.slice(0, 5)) {
  const p = profById[r.id];
  const near = fundRows.map((f) => ({ id: f.program_id, km: dist(r, { lat: +f.latitude, lon: +f.longitude }) })).sort((a, b) => a.km - b.km)[0];
  ok(p.nearest_fund.id === near.id, `C20 ${r.id} nearest fund recomputes (${near.id})`);
}
ok(geo.features.length === ch.challenges.length, "C21 geojson has one feature per challenge");
ok(geo.features.every((f) => f.geometry.type === "Point" && f.geometry.coordinates[1] >= 50), "C22 geojson features are northern points (>=50N)");

const live = process.argv.includes("--live");
if (live) {
  for (const p of ["/arctic-challenges", "/api/arctic-community-challenges.json", "/api/arctic-community-challenges.geojson", "/api/arctic-challenge-solutions.json"]) {
    const res = await fetch("https://arctictradelanes.com" + p, { redirect: "manual" });
    ok(res.status === 200, `L ${p} -> ${res.status}`);
  }
}

console.log(`${pass} PASS / ${fails.length} FAIL${live ? " (live)" : ""}`);
for (const f of fails) console.log("FAIL", f);
process.exit(fails.length ? 1 : 0);
