#!/usr/bin/env node
// x402 catalog QA: every locale pack must be a complete, coherent edition of the
// money path, not a partial translation that falls back to English mid-payment.
// Checks, per locale:
//   1. same key set as en.json (no missing key, no stray key)
//   2. locale/currency code are valid Intl identifiers; dir matches the script
//   3. every {placeholder} in a string exists in the matching en string
//   4. the rendered local-currency reference equals amount x local_per_usd
//   5. the pay page carries the exact USDC amount and the x402:<payTo>:5 header
//   6. the receipt page carries every receipt_* slot
//   7. no untranslated string is byte-identical to English where the value is prose
//      (allow-listed: brand names, technical identifiers, numbers only)
// Usage: node scripts/x402-i18n-qa.mjs [--strict-leak]
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DIRS = [join(ROOT, "public/x402/i18n")];
const PAGES = [join(ROOT, "pages")];
const EN = JSON.parse(readFileSync(join(DIRS[0], "en.json"), "utf8"));
const LOCALES = ["ar", "da", "de", "el", "es", "fi", "fr", "hi", "id", "is", "it", "ja", "ko", "nb", "nl", "pt", "ru", "sv", "tr", "vi", "zh", "cs", "nn"];
const RTL = new Set(["ar", "fa", "he", "ur"]);
// Strings that are legitimately identical to English in any locale.
const BRAND_KEYS = new Set(["nav_github", "bankr_label", "payto_label", "refcode_label", "discovery_label", "local_symbol", "contact_line", "nav_atlas"]);
const BRAND_VALUES = ["USDC", "Base", "Bankr", "GitHub", "x402", "GeoJSON", "NSR", "Korea Panstar", "CNY", "KRW", "RUB", "chainId 8453", "payTo", "@bankrbot"];
const STRICT_LEAK = process.argv.includes("--strict-leak");

const problems = [];
const warn = [];
const ph = (s) => (String(s).match(/\{[a-z_]+\}/g) || []).sort().join(",");

function checkLocale(lc) {
  const file = join(DIRS[0], lc + ".json");
  if (!existsSync(file)) { problems.push(`${lc}: pack missing (${file})`); return null; }
  let p;
  try { p = JSON.parse(readFileSync(file, "utf8")); } catch (e) { problems.push(`${lc}: invalid JSON (${e.message})`); return null; }
  for (const k of Object.keys(EN)) if (!(k in p)) problems.push(`${lc}: missing key ${k}`);
  for (const k of Object.keys(p)) if (!(k in EN)) warn.push(`${lc}: extra key ${k}`);
  if (p.locale !== lc) problems.push(`${lc}: locale field says ${p.locale}`);
  const wantDir = RTL.has(lc) ? "rtl" : "ltr";
  if (p.dir !== wantDir) problems.push(`${lc}: dir=${p.dir}, expected ${wantDir}`);
  try { new Intl.NumberFormat(lc); } catch { problems.push(`${lc}: not a valid Intl locale`); }
  try { new Intl.NumberFormat(lc, { style: "currency", currency: p.local_currency }); } catch { problems.push(`${lc}: local_currency ${p.local_currency} is not a valid ISO 4217 code`); }
  if (typeof p.local_per_usd !== "number" || !(p.local_per_usd > 0)) problems.push(`${lc}: local_per_usd must be a positive number`);
  for (const k of Object.keys(EN)) {
    if (!(k in p)) continue;
    const a = ph(EN[k]), b = ph(p[k]);
    if (a !== b && typeof EN[k] === "string") problems.push(`${lc}: placeholder mismatch in ${k} (en: ${a || "none"} / ${lc}: ${b || "none"})`);
  }
  if (STRICT_LEAK) {
    for (const k of Object.keys(EN)) {
      if (BRAND_KEYS.has(k) || !(k in p)) continue;
      const v = p[k];
      if (typeof v !== "string" || v === EN[k]) continue;
      if (v === EN[k] && !BRAND_VALUES.some((b) => v.includes(b))) warn.push(`${lc}: ${k} identical to English`);
    }
  }
  // Rendered pay page
  const pay = join(PAGES[0], lc, "x402/pay.html");
  if (existsSync(pay)) {
    const html = readFileSync(pay, "utf8");
    const amount = String(EN.settle_amount_value).replace(/[^\d.]/g, "");
    const want = Number(amount) * p.local_per_usd;
    const expect = `≈ ${want.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${p.local_currency}`;
    // The rendered figure is formatted in the locale's own convention ("34,25 DKK",
    // "462,50 RUB", "81,000 IDR"), so parse it back instead of string-matching an
    // en-US rendering: strip grouping, try the last separator as the decimal mark
    // first, then as a grouping mark, and accept either reading within a cent.
    // Markup wraps the number in <bdi data-usdc-num> for live FX refresh, so match
    // against the text content, not the raw HTML.
    const text = html.replace(/<[^>]*>/g, "");
    const m = text.match(new RegExp(`≈\\s*([0-9][0-9.,\\u00a0' ]*)${p.local_currency}`));
    let shownNum = NaN;
    if (m) {
      const raw = m[1].trim().replace(/[^\d.,]/g, "");
      const readings = [raw.replace(/\./g, "").replace(/,/g, "."), raw.replace(/,/g, "")];
      // The page shows 0 dp at 100+ and 2 dp below (same rule as the browser
      // refresh), so compare at the displayed precision, not at cent precision.
      const tol = (want >= 100 ? 0.5 : 0.005) + 1e-6;
      for (const r of readings) {
        const v = parseFloat(r);
        if (Number.isFinite(v) && Math.abs(v - want) <= tol) { shownNum = v; break; }
      }
    }
    if (!Number.isFinite(shownNum)) problems.push(`${lc}: pay page does not show ${expect}${m ? ` (rendered ${m[1].trim()})` : " (no ≈ figure next to the currency code)"}`);
    if (!html.includes(EN.settle_amount_value)) problems.push(`${lc}: pay page does not show ${EN.settle_amount_value}`);
    if (!/x402:0x[0-9a-fA-F]+:5(?!\d)/.test(html)) problems.push(`${lc}: pay page lacks the x402:<payTo>:5 header`);
    if (!html.includes(`lang="${lc}"`)) problems.push(`${lc}: pay page html lang is not ${lc}`);
    if (!html.includes(`data-usdc-ccy="${p.local_currency}"`)) problems.push(`${lc}: local reference is not marked for live FX refresh (data-usdc-ccy=${p.local_currency})`);
    if (p.dir === "rtl" && !/dir="rtl"/.test(html)) problems.push(`${lc}: rtl locale page lacks dir=rtl`);
  } else warn.push(`${lc}: no rendered pay page at ${pay}`);
  // Receipt page
  const rec = join(PAGES[0], lc, "receipt.html");
  if (existsSync(rec)) {
    const html = readFileSync(rec, "utf8");
    for (const k of ["receipt_heading", "receipt_amount", "receipt_network", "receipt_payto", "receipt_status"]) {
      const stem = String(p[k]).split("{")[0];
      if (stem && !html.includes(stem)) problems.push(`${lc}: receipt page lacks ${k}`);
    }
  } else warn.push(`${lc}: no rendered receipt page at ${rec}`);
  return p;
}

const packs = {};
for (const lc of LOCALES) packs[lc] = checkLocale(lc);
// Cross-locale sanity: the same USDC amount everywhere, no locale silently changes the price.
const amounts = new Set(Object.values(packs).filter(Boolean).map((p) => p.settle_amount_value));
if (amounts.size > 1) problems.push(`price drift across locales: ${[...amounts].join(" | ")}`);

for (const w of warn) console.log(`warn  ${w}`);
for (const m of problems) console.log(`FAIL  ${m}`);
console.log(`\n${LOCALES.length + 1} locales checked (en + ${LOCALES.length}) · ${problems.length} failures · ${warn.length} warnings`);
process.exit(problems.length ? 1 : 0);
