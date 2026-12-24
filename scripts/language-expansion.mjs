#!/usr/bin/env node
// Language expansion planner: which locale ATL can add next, and with which
// local NMT engine, derived only from repo files (no network, no weights).
//
// Inputs:
//   src/api/seoMiddleware.ts     LOCALES (the served locales)
//   data/qvac-nmt-catalog.json   engines + languages + optional language_count
//
// A locale is a candidate when an engine declares it and it is not served yet.
// Depth = how many catalog engines can translate it, so depth 2+ means the
// locale keeps working when one engine is dropped.
//
// Usage: node scripts/language-expansion.mjs [--json] [--markdown] [--min-depth N] [--require N]
//   --json        machine-readable rows
//   --markdown    ready-to-file GitHub issue drafts, one per locale
//   --min-depth N only locales covered by at least N engines (default 1)
//   --require N   exit 1 when fewer than N candidates remain (CI floor)
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const JSON_OUT = args.includes("--json");
const MARKDOWN = args.includes("--markdown");
const depthIdx = args.indexOf("--min-depth");
const MIN_DEPTH = depthIdx >= 0 ? Number(args[depthIdx + 1]) : 1;
const reqIdx = args.indexOf("--require");
const REQUIRE = reqIdx >= 0 ? Number(args[reqIdx + 1]) : null;

const seo = readFileSync(join(ROOT, "src/api/seoMiddleware.ts"), "utf8");
const m = seo.match(/export const LOCALES = \[([\s\S]*?)\] as const/);
if (!m) {
  console.error("language-expansion: LOCALES not found in src/api/seoMiddleware.ts");
  process.exit(2);
}
const SERVED = new Set([...m[1].matchAll(/"([a-z]{2})"/g)].map((x) => x[1]));

const catalog = JSON.parse(readFileSync(join(ROOT, "data/qvac-nmt-catalog.json"), "utf8"));
const engines = [...catalog.engines].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));

function capacityOf(e) {
  return Number(e.language_count) || (Array.isArray(e.languages) ? e.languages.length : 0);
}
function covers(e, lc) {
  if (Array.isArray(e.languages) && e.languages.includes(lc)) return true;
  // A broad multilingual NMT set (FLORES-200 style) reaches any ISO 639-1 code.
  return e.type === "pair" && capacityOf(e) >= 100;
}

const declared = new Set(engines.flatMap((e) => e.languages ?? []));
const rows = [...declared]
  .filter((lc) => lc !== "en" && !SERVED.has(lc))
  .map((lc) => {
    const ids = engines.filter((e) => covers(e, lc)).map((e) => e.id);
    return { locale: lc, engines: ids, depth: ids.length };
  })
  .filter((r) => r.depth >= MIN_DEPTH)
  .sort((a, b) => b.depth - a.depth || a.locale.localeCompare(b.locale));

if (JSON_OUT) {
  console.log(JSON.stringify({ served: SERVED.size, candidates: rows.length, minDepth: MIN_DEPTH, rows }, null, 2));
} else if (MARKDOWN) {
  console.log(`# Add a language to ArcticTradeLanes (${rows.length} candidates)\n`);
  console.log(
    "Every locale below already has at least one local NMT engine in " +
      "`data/qvac-nmt-catalog.json`, so the work is a pack, not a new pipeline.\n",
  );
  for (const r of rows) {
    console.log(`## \`${r.locale}\` locale pack\n`);
    console.log(`Engines: ${r.engines.join(", ")} (depth ${r.depth})\n`);
    console.log(`- [ ] \`node scripts/locale-pack-draft.mjs --locale ${r.locale}\` scaffolds both packs`);
    console.log(`- [ ] \`public/x402/i18n/${r.locale}.json\` - complete edition of \`en.json\``);
    console.log(`- [ ] \`pages/${r.locale}/x402/pay.html\` + \`pages/${r.locale}/receipt.html\``);
    console.log(`- [ ] \`${r.locale}\` in \`LOCALES\` (\`src/api/seoMiddleware.ts\`)`);
    console.log(`- [ ] home-extras copy for \`${r.locale}\``);
    console.log(`- [ ] \`node scripts/language-coverage.mjs\` shows \`${r.locale}\` direct\n`);
  }
} else {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad("locale", 8)}${pad("depth", 6)}engines`);
  for (const r of rows) console.log(`${pad(r.locale, 8)}${pad(r.depth, 6)}${r.engines.join(", ")}`);
  console.log(`\n${SERVED.size} served locales; ${rows.length} candidates with depth >= ${MIN_DEPTH}`);
}

if (REQUIRE !== null && rows.length < REQUIRE) {
  console.error(`language-expansion: ${rows.length} candidates < --require ${REQUIRE}`);
  process.exit(1);
}
