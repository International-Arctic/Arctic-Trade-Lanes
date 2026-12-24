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
const LOCALES = ["en","ru","zh","ja","ko","el","de","nl","fr","es","it","pt","tr","ar","hi","vi","id","da","fi","sv","nb","is","nn","se","kl","iu","fo"];
// Locales without a complete x402 money pack yet: their edition is drafted but
// never served on the money path (RECEIPT_LOCALES only lists complete packs).
const PARTIAL = new Set(["se", "kl", "iu", "fo"]);
const CANONICAL = { settle_amount_value: "5.00 USDC", settle_network_value: "Base · chainId 8453", payto_label: "payTo" };
function readAll() {
  const out = {};
  for (const l of LOCALES) {
    try { out[l] = JSON.parse(readFileSync(join(SRC, `${l}.json`), "utf8")); }
    catch { out[l] = null; }
  }
  return out;
}
function check(packs) {
  const enKeys = Object.keys(packs.en);
  let ok = true;
  for (const l of LOCALES) {
    if (!packs[l]) {
      if (!PARTIAL.has(l)) { console.error(`[${l}] no pack`); ok = false; }
      continue;
    }
    const keys = Object.keys(packs[l]);
    if (PARTIAL.has(l)) {
      const extra = keys.filter((k) => !enKeys.includes(k));
      if (extra.length) { console.error(`[${l}] keys not in en.json: ${extra.join(",")}`); ok = false; }
      continue;
    }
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
// MERGE, never clobber: each target keeps its own extra keys (v2 pages and home extras
// carry strings the x402 money pack does not), while the pack's keys win on overlap.
function mergeInto(rel) {
  const file = join(ROOT, rel);
  let current = {};
  try { current = JSON.parse(readFileSync(file, "utf8")); } catch { current = {}; }
  const merged = {};
  for (const l of Object.keys(current)) merged[l] = { ...current[l] };
  for (const l of LOCALES) {
    if (!packs[l]) continue;
    merged[l] = { ...(merged[l] || {}), ...packs[l] };
  }
  writeFileSync(file, JSON.stringify(merged, null, 1) + "\n");
  return Object.keys(merged[l] || {}).length;
}
const homeKeys = mergeInto("src/home/home-extras.i18n.json");
const v2Keys = mergeInto("src/home/v2/v2.i18n.json");
console.log(`build:i18n OK — ${LOCALES.length} locales, ${Object.keys(packs.en).length} money keys each; merged into home-extras (${homeKeys} en keys) + v2 (${v2Keys} en keys).`);
