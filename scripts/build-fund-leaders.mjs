#!/usr/bin/env node
/**
 * build:fund-leaders -- data/fund-leaders.json from UnicornsMap.com's fund register.
 *
 * The people behind the mapped funds are maintained once, in
 * unicornsmap-com/src/data/arctic-funds-2026.ts (public figures, official
 * titles only). This script copies the leaders here, keyed by the same
 * ARC-FUND id as the ATL CSV, so ArcticTradeLanes can draw them without a
 * second hand-edited list.
 *
 * Usage:
 *   node scripts/build-fund-leaders.mjs            # write
 *   node scripts/build-fund-leaders.mjs --check    # fail if stale
 *   node scripts/build-fund-leaders.mjs --from <file>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_FROM = join(ROOT, "..", "..", "unicornsmap-com", "src", "data", "arctic-funds-2026.ts");
const OUT = join(ROOT, "data", "fund-leaders.json");
const CSV = join(ROOT, "dataset", "arctic_pension_sovereign_funds.csv");

const args = process.argv.slice(2);
const check = args.includes("--check");
const fromIdx = args.indexOf("--from");
const FROM = fromIdx > -1 ? args[fromIdx + 1] : DEFAULT_FROM;

function parseUmFunds(src) {
  const decl = src.indexOf("ARCTIC_FUNDS_2026");
  const start = src.indexOf("= [", decl) + 2;
  const end = src.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error(`${FROM}: no ARCTIC_FUNDS_2026 array found`);
  const body = src.slice(start, end + 1).replace(/,(\s*[\]}])/g, "$1");
  return JSON.parse(body);
}

/** The CSV is the source of truth for a fund's HQ point: the UnicornsMap
 * register still carries city centroids, so lat/lng are read from here. */
function csvHq() {
  const rows = parseCsv(readFileSync(CSV, "utf8"));
  const head = rows.shift();
  const i = head.indexOf("program_id");
  const la = head.indexOf("latitude");
  const lo = head.indexOf("longitude");
  const map = new Map();
  for (const c of rows) if (c[i]) map.set(c[i], { lat: Number(c[la]), lng: Number(c[lo]) });
  return map;
}

/** Quoted-aware CSV reader: a comma inside "..." is data, not a column break. */
function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.length)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some((x) => x.length)) rows.push(row); }
  return rows;
}

const src = readFileSync(FROM, "utf8");
const um = parseUmFunds(src);
const known = csvHq();

const entries = [];
for (const f of um) {
  if (!known.has(f.id)) throw new Error(`${f.id} (${f.fund}) is not in the ATL CSV -- the registers diverged`);
  for (const l of f.leaders || []) {
    const hq = known.get(f.id);
    entries.push({ fund: f.id, fund_name: f.fund, country: f.country, city: f.city, lat: hq.lat, lng: hq.lng, name: l.name, title: l.title, note: l.note || "" });
  }
}

// Portraits are resolved separately (public Wikimedia images, stored locally as
// WebP with their credit) and are not part of the UnicornsMap source, so a
// rebuild carries the shipped enrichment over instead of dropping it.
const carried = new Map();
try {
  for (const e of JSON.parse(readFileSync(OUT, "utf8")).entries || []) {
    if (e.portrait) carried.set(`${e.fund}|${e.name}`, { portrait: e.portrait, portrait_credit: e.portrait_credit, portrait_wiki: e.portrait_wiki });
  }
} catch { /* first build: nothing to carry */ }
for (const e of entries) Object.assign(e, carried.get(`${e.fund}|${e.name}`) || {});

const out = {
  schema: "atl-fund-leaders/1",
  as_of: "2026-12-18",
  source: "unicornsmap-com/src/data/arctic-funds-2026.ts (UnicornsMap.com fund register; public figures, official titles)",
  method: "One row per named leader of a mapped fund. Titles are the official ones at the time of research; no contact data and no private information. Positions are city-level: a leader pin sits at the fund's headquarters, not at a person's address.",
  funds: new Set(entries.map((e) => e.fund)).size,
  count: entries.length,
  portraits: entries.filter((e) => e.portrait).length,
  entries,
};

const text = JSON.stringify(out, null, 2) + "\n";
if (check) {
  const cur = readFileSync(OUT, "utf8");
  if (cur !== text) {
    console.error("fund-leaders.json is stale -- run node scripts/build-fund-leaders.mjs");
    process.exit(1);
  }
  console.log(`fund-leaders.json OK (${out.count} leaders, ${out.funds} funds)`);
} else {
  writeFileSync(OUT, text);
  console.log(`wrote ${OUT} (${out.count} leaders, ${out.funds} funds)`);
}
