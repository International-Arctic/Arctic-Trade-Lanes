/** build:i18n (2026-11-07) — single-source generator for ATL homepage i18n.
 *  Reads canonical packs: public/x402/i18n/*.json (22 locales).
 *  Regenerates derived files: src/home/home-extras.i18n.json, src/home/v2/v2.i18n.json
 *  Also validates: identical key set vs en.json; canonical asset strings preserved.
 *  Usage: bun run build:i18n
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SRC = join(ROOT, "public", "x402", "i18n");
const LOCALES = ["en","ru","zh","ja","ko","el","de","nl","fr","es","it","pt","tr","ar","hi","vi","id","da","fi","sv","nb","is"];
const CANONICAL = { settle_amount_value: "5.00 USDC", settle_network_value: "Base · chainId 8453", payto_label: "payTo" };
function readAll() {
  const out = {};
  for (const l of LOCALES) out[l] = JSON.parse(readFileSync(join(SRC, `${l}.json`), "utf8"));
  return out;
}
function check(packs) {
  const enKeys = Object.keys(packs.en);
  let ok = true;
  for (const l of LOCALES) {
    const keys = Object.keys(packs[l] || {});
    if (keys.join(",") !== enKeys.join(",")) { console.error(`[${l}] key set/order mismatch`); ok = false; }
    for (const [k, v] of Object.entries(CANONICAL)) if (packs[l][k] !== v) { console.error(`[${l}] canonical ${k} drifted`); ok = false; }
  }
  return ok;
}
function project(packs, subsetKeys) {
  const out = {};
  for (const l of LOCALES) {
    out[l] = {};
    for (const k of subsetKeys) if (packs[l]?.[k] !== undefined) out[l][k] = packs[l][k];
  }
  return out;
}
const packs = readAll();
if (!check(packs)) { console.error("build:i18n failed check"); process.exit(1); }
mkdirSync(join(ROOT, "src", "home"), { recursive: true });
mkdirSync(join(ROOT, "src", "home", "v2"), { recursive: true });
// Home extras + v2 previously owned separate JSONs; now they are projections of the single source.
// Extra (non-x402) keys already merged into packs by the Phase-2 migration stay in packs (en+locales).
writeFileSync(join(ROOT, "src", "home", "home-extras.i18n.json"), JSON.stringify(packs, null, 1) + "\n");
writeFileSync(join(ROOT, "src", "home", "v2", "v2.i18n.json"), JSON.stringify(packs, null, 1) + "\n");
console.log(`build:i18n OK — ${LOCALES.length} locales, ${Object.keys(packs.en).length} keys each; projected home-extras + v2.`);
