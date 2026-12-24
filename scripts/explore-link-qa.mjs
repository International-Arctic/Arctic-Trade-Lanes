#!/usr/bin/env node
/**
 * EXPLORE-20261217: link-integrity QA for the /explore hub in every home locale.
 *
 * Checks per locale edition: HTTP 200, self-canonical, the full hreflang cluster
 * (one per V2 locale + x-default), parseable JSON-LD, and then every internal
 * href found in <main> resolves below 400. One shared URL check across all locales
 * keeps the run short.
 *
 * Usage: node scripts/explore-link-qa.mjs [--base http://localhost:51927]
 * Exit code 1 on any FAIL.
 */
const LOCALES = ["en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it", "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is", "nn", "se", "kl", "iu", "fo"];
const argBase = process.argv.indexOf("--base");
const BASE = (argBase > -1 ? process.argv[argBase + 1] : process.env.ATL_BASE || "http://localhost:51927").replace(/\/$/, "");
const ORIGIN = "https://arctictradelanes.com";
const pathOf = (lc) => (lc === "en" ? "/explore" : `/${lc}/explore`);

const hrefs = new Map(); // url -> Set(locale)
const fails = [];
let pass = 0;
const warn = [];

async function checkPage(lc) {
  const url = BASE + pathOf(lc);
  const res = await fetch(url, { redirect: "manual" });
  const html = await res.text();
  if (res.status !== 200) { fails.push(`${lc}: ${url} -> ${res.status}`); return; }
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  const want = ORIGIN + pathOf(lc);
  if (canonical !== want) fails.push(`${lc}: canonical ${canonical} != ${want}`);
  const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  const langs = new Set(alts.map((m) => m[1]));
  for (const l of LOCALES) if (!langs.has(l)) fails.push(`${lc}: missing hreflang ${l}`);
  if (!langs.has("x-default")) fails.push(`${lc}: missing hreflang x-default`);
  if (alts.length !== LOCALES.length + 1) fails.push(`${lc}: ${alts.length} hreflang links, expected ${LOCALES.length + 1}`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { fails.push(`${lc}: JSON-LD does not parse`); }
  }
  const main = /<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] || "";
  for (const m of main.matchAll(/<a [^>]*href="([^"]+)"/g)) {
    const h = m[1];
    if (!h.startsWith("/")) continue;
    if (!hrefs.has(h)) hrefs.set(h, new Set());
    hrefs.get(h).add(lc);
  }
  pass++;
}

for (const lc of LOCALES) await checkPage(lc);

let okLinks = 0;
for (const [h] of hrefs) {
  const res = await fetch(BASE + h, { redirect: "manual" });
  if (res.status >= 400) fails.push(`link ${h} (from ${[...hrefs.get(h)].join(",")}) -> ${res.status}`);
  else okLinks++;
}

console.log(`explore QA @ ${BASE}`);
console.log(`pages  PASS ${pass} / FAIL ${fails.filter((f) => !f.startsWith("link ")).length}`);
console.log(`links  OK ${okLinks} / FAIL ${fails.filter((f) => f.startsWith("link ")).length} (unique ${hrefs.size})`);
for (const f of fails) console.log(`FAIL  ${f}`);
process.exit(fails.length ? 1 : 0);
