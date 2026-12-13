#!/usr/bin/env node
// Locale pack drafts: the missing-locale scaffold for the 100+ language plan.
//
// A new locale needs two complete editions of English copy before it can be
// served: the x402 money path (public/x402/i18n/<lc>.json) and the home extras
// dictionary (one entry in src/home/home-extras.i18n.json). This script writes
// English placeholders for both under drafts/locales/<lc>/ -- a directory the
// server never reads -- plus a README with the exact promotion steps and the
// local NMT engines that can produce that locale.
//
// Usage:
//   node scripts/locale-pack-draft.mjs --locale <lc> [--force]
//   node scripts/locale-pack-draft.mjs --status
//   node scripts/locale-pack-draft.mjs --check
//   node scripts/locale-pack-draft.mjs --list-engines <lc>
//
//   --force   overwrite an existing draft (a served locale is always refused)
//   --status  served locales, drafts on disk and their file state
//   --check   CI gate: every draft parses, matches the English key set exactly
//             and belongs to a locale that is not served yet
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DRAFT_DIR = join(ROOT, "drafts/locales");
const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const STATUS = args.includes("--status");
const CHECK = args.includes("--check");
const ENGINES_IDX = args.indexOf("--list-engines");
const LOCALE_IDX = args.indexOf("--locale");
const LOCALE = LOCALE_IDX >= 0 ? args[LOCALE_IDX + 1] : ENGINES_IDX >= 0 ? args[ENGINES_IDX + 1] : null;

const X402_SRC = join(ROOT, "public/x402/i18n/en.json");
const HOME_SRC = join(ROOT, "src/home/home-extras.i18n.json");
const CATALOG = join(ROOT, "data/qvac-nmt-catalog.json");
const SEO = join(ROOT, "src/api/seoMiddleware.ts");

function die(msg) {
  console.error("locale-pack-draft: " + msg);
  process.exit(2);
}

function servedLocales() {
  const seo = readFileSync(SEO, "utf8");
  const m = seo.match(/export const LOCALES = \[([\s\S]*?)\] as const/);
  if (!m) die("LOCALES not found in src/api/seoMiddleware.ts");
  return [...m[1].matchAll(/"([a-z]{2,3})"/g)].map((x) => x[1]);
}

function englishSources() {
  if (!existsSync(X402_SRC) || !existsSync(HOME_SRC)) die("English source packs missing");
  const x402 = JSON.parse(readFileSync(X402_SRC, "utf8"));
  const homeAll = JSON.parse(readFileSync(HOME_SRC, "utf8"));
  const home = homeAll.en;
  if (!home || typeof home !== "object") die("home-extras.i18n.json has no `en` dictionary");
  return { x402, home };
}

function enginesFor(lc) {
  if (!existsSync(CATALOG)) return [];
  const catalog = JSON.parse(readFileSync(CATALOG, "utf8"));
  return catalog.engines
    .filter((e) => {
      if (Array.isArray(e.languages) && e.languages.includes(lc)) return true;
      return e.type === "pair" && (Number(e.language_count) || 0) >= 100;
    })
    .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
    .map((e) => ({ id: e.id, name: e.name || e.id, type: e.type, footprint: e.footprint || "" }));
}

function draftState(lc) {
  const dir = join(DRAFT_DIR, lc);
  const x = join(dir, "x402-i18n.json");
  const h = join(dir, "home-extras.json");
  return { dir, x402: existsSync(x), home: existsSync(h) };
}

function readme(lc, engines) {
  const engineLines = engines.length
    ? engines.map((e) => `- \`${e.id}\` (${e.type}${e.footprint ? ", " + e.footprint : ""})`).join("\n")
    : "- no catalog engine lists this locale yet -- add one to `data/qvac-nmt-catalog.json` first";
  return `# ${lc} locale pack (draft, not served)

English placeholders for the two editions a new ArcticTradeLanes locale needs.
Nothing here is served: the server reads only the promoted files below.

## Local NMT engines that can produce ${lc}

${engineLines}

## Files

| draft | promote to |
| --- | --- |
| \`x402-i18n.json\` | \`public/x402/i18n/${lc}.json\` |
| \`home-extras.json\` | one \`${lc}\` entry in \`src/home/home-extras.i18n.json\` |

## Promotion checklist

- [ ] Translate every value (keep \`{placeholders}\`, product names and prices as in English)
- [ ] \`node scripts/x402-i18n-qa.mjs --strict-leak\` (no key may stay identical to English)
- [ ] \`node scripts/language-coverage.mjs --min 21\` shows \`${lc}\` direct
- [ ] Add \`"${lc}"\` to \`LOCALES\` in \`src/api/seoMiddleware.ts\`
- [ ] Add \`pages/${lc}/x402/pay.html\` + \`pages/${lc}/receipt.html\`
- [ ] \`node scripts/locale-status.mjs\` reports ${lc} complete
- [ ] Open a PR against International-Arctic/Arctic-Trade-Lanes (see CONTRIBUTING.md)

Machine QA on the promoted pack is the release gate -- a draft is never a locale.
`;
}

function writeDraft(lc) {
  if (!/^[a-z]{2,3}$/.test(lc)) die(`invalid locale code "${lc}" (expected 2-3 lowercase letters)`);
  const served = servedLocales();
  if (lc === "en" || served.includes(lc)) die(`"${lc}" is already served -- drafts are only for new locales`);
  const { x402, home } = englishSources();
  const state = draftState(lc);
  if (existsSync(state.dir) && !FORCE) die(`drafts/locales/${lc} already exists (use --force to overwrite)`);
  mkdirSync(state.dir, { recursive: true });
  writeFileSync(join(state.dir, "x402-i18n.json"), JSON.stringify(x402, null, 2) + "\n");
  writeFileSync(join(state.dir, "home-extras.json"), JSON.stringify(home, null, 2) + "\n");
  writeFileSync(join(state.dir, "README.md"), readme(lc, enginesFor(lc)));
  console.log(`draft written: drafts/locales/${lc} (${Object.keys(x402).length} x402 keys, ${Object.keys(home).length} home keys)`);
}

function status() {
  const served = servedLocales();
  const drafts = existsSync(DRAFT_DIR)
    ? readdirSync(DRAFT_DIR)
        .filter((d) => /^[a-z]{2,3}$/.test(d))
        .sort()
    : [];
  console.log(`served locales: ${served.length} (${served.join(" ")})`);
  console.log(`drafts on disk: ${drafts.length}${drafts.length ? " (" + drafts.join(" ") + ")" : ""}`);
  for (const lc of drafts) {
    const s = draftState(lc);
    console.log(`  ${lc}: x402 ${s.x402 ? "ok" : "MISSING"} · home ${s.home ? "ok" : "MISSING"}`);
  }
}

function check() {
  if (!existsSync(DRAFT_DIR)) {
    console.log("locale-pack-draft: no drafts on disk -- OK");
    return;
  }
  const served = new Set(servedLocales());
  const { x402, home } = englishSources();
  const wantX = Object.keys(x402).sort();
  const wantH = Object.keys(home).sort();
  let bad = 0;
  for (const lc of readdirSync(DRAFT_DIR).filter((d) => /^[a-z]{2,3}$/.test(d)).sort()) {
    const s = draftState(lc);
    if (served.has(lc)) {
      console.error(`FAIL ${lc}: draft exists for a served locale`);
      bad++;
    }
    for (const [label, file, want] of [
      ["x402", join(s.dir, "x402-i18n.json"), wantX],
      ["home", join(s.dir, "home-extras.json"), wantH],
    ]) {
      if (!existsSync(file)) {
        console.error(`FAIL ${lc}: ${label} draft missing`);
        bad++;
        continue;
      }
      let got;
      try {
        got = Object.keys(JSON.parse(readFileSync(file, "utf8"))).sort();
      } catch {
        console.error(`FAIL ${lc}: ${label} draft is not valid JSON`);
        bad++;
        continue;
      }
      const missing = want.filter((k) => !got.includes(k));
      const extra = got.filter((k) => !want.includes(k));
      if (missing.length || extra.length) {
        console.error(`FAIL ${lc}: ${label} keys differ (missing ${missing.length}, extra ${extra.length})`);
        bad++;
      }
    }
  }
  if (bad) {
    console.error(`locale-pack-draft: ${bad} problem(s)`);
    process.exit(1);
  }
  console.log("locale-pack-draft: all drafts match the English key set -- OK");
}

if (ENGINES_IDX >= 0) {
  for (const e of enginesFor(LOCALE)) console.log(`${e.id}\t${e.type}\t${e.footprint}`);
} else if (STATUS) status();
else if (CHECK) check();
else if (LOCALE) writeDraft(LOCALE);
else die("nothing to do -- pass --locale <lc>, --status, --check or --list-engines <lc>");
