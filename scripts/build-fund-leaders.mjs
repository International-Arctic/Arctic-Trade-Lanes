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

function csvFundIds() {
  const lines = readFileSync(CSV, "utf8").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const col = head.indexOf("program_id");
  return new Set(lines.slice(1).map((l) => l.split(",")[col]).filter(Boolean));
}

const src = readFileSync(FROM, "utf8");
const um = parseUmFunds(src);
const known = csvFundIds();

const entries = [];
for (const f of um) {
  if (!known.has(f.id)) throw new Error(`${f.id} (${f.fund}) is not in the ATL CSV -- the registers diverged`);
  for (const l of f.leaders || []) {
    entries.push({ fund: f.id, fund_name: f.fund, country: f.country, city: f.city, lat: f.lat, lng: f.lng, name: l.name, title: l.title, note: l.note || "" });
  }
}

const out = {
  schema: "atl-fund-leaders/1",
  as_of: "2026-12-18",
  source: "unicornsmap-com/src/data/arctic-funds-2026.ts (UnicornsMap.com fund register; public figures, official titles)",
  method: "One row per named leader of a mapped fund. Titles are the official ones at the time of research; no contact data and no private information. Positions are city-level: a leader pin sits at the fund's headquarters, not at a person's address.",
  funds: new Set(entries.map((e) => e.fund)).size,
  count: entries.length,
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
