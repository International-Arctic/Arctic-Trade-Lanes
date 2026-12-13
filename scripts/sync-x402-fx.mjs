#!/usr/bin/env node
/**
 * sync-x402-fx (2026-12-13) -- keep the no-JS local-currency fallback on the
 * x402 money pages honest.
 *
 * /x402/pay and /receipt render "<bdi data-usdc-num data-usdc-ccy>NNN</bdi>"
 * server-side and refresh it from /api/atl-fx in the browser. The static value
 * came from a pack field (local_per_usd) written once, so it drifts: the
 * Japanese page shipped 760 JPY while the live cross rate read 806, and the
 * Korean fallback said 6 KRW. Anyone without JavaScript saw the wrong figure
 * next to a 5.00 USDC charge.
 *
 * This script recomputes every fallback from the same rates the site serves
 * (EUR-based ECB reference rates, CBR for RUB/AED), using the exact format the
 * browser uses: value = 5 * rate[ccy] / rate.USD, 0 decimals at 100+, 2 below.
 * It updates public/x402/i18n/<lc>.json (local_per_usd) and the <bdi> value in
 * pages/[<lc>/]x402/pay.html.
 *
 * Usage:
 *   node scripts/sync-x402-fx.mjs                 # fetch live /api/atl-fx, write
 *   node scripts/sync-x402-fx.mjs --fx <url|file> # explicit FX source
 *   node scripts/sync-x402-fx.mjs --check         # write nothing; exit 1 on drift > 1%
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PACK_DIR = join(ROOT, "public/x402/i18n");
const DEFAULT_FX = "https://arctictradelanes.com/api/atl-fx";
const TOLERANCE = 0.01;

const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const fxArg = args.indexOf("--fx") >= 0 ? args[args.indexOf("--fx") + 1] : DEFAULT_FX;

async function loadFx(src) {
  if (/^https?:\/\//.test(src)) {
    const res = await fetch(src, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`${src} -> HTTP ${res.status}`);
    return res.json();
  }
  return JSON.parse(readFileSync(src, "utf8"));
}

function formatValue(locale, value) {
  const digits = value >= 100 ? 0 : 2;
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  } catch {
    return String(Math.round(value));
  }
}

const fx = await loadFx(fxArg);
if (!fx || !fx.rates || !fx.rates.USD) throw new Error("FX payload has no rates.USD");

let drift = 0;
let changed = 0;
for (const file of readdirSync(PACK_DIR).filter((f) => f.endsWith(".json"))) {
  const packPath = join(PACK_DIR, file);
  const pack = JSON.parse(readFileSync(packPath, "utf8"));
  const lc = pack.locale;
  const ccy = pack.local_currency;
  const rate = fx.rates[ccy];
  if (!lc || !ccy || !rate) {
    console.warn(`skip ${file}: no locale/currency/live rate`);
    continue;
  }
  const perUsd = rate / fx.rates.USD;
  const value = 5 * perUsd;
  const old = Number(pack.local_per_usd);
  const off = old > 0 ? Math.abs(perUsd - old) / old : 1;
  if (off > TOLERANCE) drift += 1;
  const status = off > TOLERANCE ? `drift ${(off * 100).toFixed(1)}%` : "ok";
  const rendered = formatValue(lc, value);
  console.log(`${lc.padEnd(3)} ${ccy.padEnd(4)} ${String(old).padStart(9)} -> ${perUsd.toFixed(4).padStart(10)}  (${rendered})  ${status}`);
  if (CHECK) continue;

  if (Math.abs(perUsd - old) > 1e-9) {
    pack.local_per_usd = Number(perUsd.toFixed(4));
    writeFileSync(packPath, `${JSON.stringify(pack, null, 2)}\n`);
    changed += 1;
  }
  const payPath = join(ROOT, "pages", lc === "en" ? "" : lc, "x402/pay.html");
  let html;
  try {
    html = readFileSync(payPath, "utf8");
  } catch {
    console.warn(`  no pay page at ${payPath}`);
    continue;
  }
  const re = new RegExp(`(<bdi data-usdc-num data-usdc-ccy="${ccy}">)[^<]*(</bdi>)`);
  if (!re.test(html)) {
    console.warn(`  ${payPath}: no <bdi data-usdc-num data-usdc-ccy="${ccy}">`);
    continue;
  }
  const next = html.replace(re, `$1${rendered}$2`);
  if (next !== html) writeFileSync(payPath, next);
}

if (CHECK) {
  console.log(drift ? `\n${drift} fallback(s) drift > ${TOLERANCE * 100}%` : "\nall fallbacks within tolerance");
  process.exit(drift ? 1 : 0);
}
console.log(`\n${changed} pack(s) updated from ${fxArg}`);
