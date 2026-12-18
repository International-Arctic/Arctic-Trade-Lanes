#!/usr/bin/env node
/**
 * OGP-QA-20261218 -- the social-card gate for every URL shared in the
 * @alexdolbun Q4 thread (https://x.com/alexdolbun/status/2133616867663110194):
 * the homepage, /funds, all 48 fund dossiers, the atlas funds layer and the CSV.
 *
 * Static checks read the shipped sources and the generated cards: every fund id
 * in the CSV must have a 1200x630 PNG card, and every template that serves one of
 * the thread URLs must publish og:title / og:description / og:image plus a
 * summary_large_image twitter card. --live fetches the deployed pages and checks
 * the same contract end to end (page 200, image 200 and image/*).
 *
 * Usage: node scripts/qa-ogp.mjs [--live] [--base https://arctictradelanes.com]
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const live = args.includes("--live");
const baseArg = args.indexOf("--base");
const BASE = (baseArg > -1 ? args[baseArg + 1] : "https://arctictradelanes.com").replace(/\/$/, "");

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => {
  if (cond) { pass++; console.log(`PASS ${name}${detail ? ` -- ${detail}` : ""}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? ` -- ${detail}` : ""}`); }
};
const rd = (p) => readFileSync(join(ROOT, p), "utf8");

function csvRows() {
  const text = rd("public/data/arctic_pension_sovereign_funds.csv").trim().split(/\r?\n/);
  const head = text[0].split(",");
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  return text.slice(1).map((row) => {
    const cells = [];
    let cur = "", q = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (q) { if (ch === '"' && row[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { cells.push(cur); cur = ""; }
      else cur += ch;
    }
    cells.push(cur);
    return Object.fromEntries(Object.entries(idx).map(([k, i]) => [k, cells[i]]));
  });
}

/** PNG IHDR width/height, or null when the file is not a PNG. */
function pngSize(path) {
  if (!existsSync(path)) return null;
  const b = readFileSync(path);
  if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}

const fundIds = csvRows().map((r) => r.program_id).filter(Boolean);
const cards = ["index", "atlas-funds", "fx-desk", "v2-default", ...fundIds];

/* --- the generated cards -------------------------------------------------- */
for (const c of cards) {
  const s = pngSize(join(ROOT, `public/og/funds/${c}.png`));
  ok(`card ${c}.png is a 1200x630 PNG`, !!s && s.w === 1200 && s.h === 630, s ? `${s.w}x${s.h}, ${s.bytes} B` : "missing");
}
ok("one card per fund id in the CSV", fundIds.length === 48 && new Set(fundIds).size === 48, `${fundIds.length} ids`);

/* --- the templates that serve the thread URLs ----------------------------- */
const surfaces = {
  "src/pages/fundsMap.ts": ["og:image", "twitter:card", "summary_large_image", "twitter:image", "og:image:width", "og:image:height"],
  "src/pages/atlasMap.ts": ["og:image", "twitter:card", "summary_large_image"],
  "src/pages/fxDesk.ts": ["og:image", "twitter:card", "summary_large_image"],
  "src/home/v2/atlV2.ts": ["og:image", "twitter:card", "summary_large_image"],
};
for (const [file, needles] of Object.entries(surfaces)) {
  const src = rd(file);
  for (const n of needles) ok(`${file} publishes ${n}`, src.includes(n));
}
const fundsSrc = rd("src/pages/fundsMap.ts");
ok("the funds index card is the generated index.png", fundsSrc.includes("/og/funds/index.png"));
ok("every fund dossier points at its own card", fundsSrc.includes("/og/funds/${esc(f.program_id)}.png"));
ok("the atlas card is the generated atlas card", rd("src/pages/atlasMap.ts").includes("/og/funds/atlas-funds.png"));

/* --- live ------------------------------------------------------------------ */
if (live) {
  const urls = [
    `${BASE}/`,
    `${BASE}/funds`,
    ...fundIds.map((id) => `${BASE}/funds/${id}`),
    `${BASE}/arctic-economic-atlas?layer=funds`,
    `${BASE}/data/arctic_pension_sovereign_funds.csv`,
  ];
  const heads = new Map();
  for (const url of urls) {
    const r = await fetch(url, { redirect: "follow", headers: { "user-agent": "atl-ogp-qa/1" } }).catch(() => null);
    const short = url.replace(BASE, "") || "/";
    ok(`live ${short} answers 200`, r?.status === 200, String(r?.status));
    if (!r || r.status !== 200) continue;
    const type = r.headers.get("content-type") || "";
    if (!type.includes("text/html")) {
      ok(`live ${short} is the CSV`, type.includes("text/csv"), type);
      continue;
    }
    const html = await r.text();
    const meta = (prop) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) || [])[1] || "";
    const title = meta("og:title"), desc = meta("og:description"), img = meta("og:image");
    ok(`live ${short} has og:title`, !!title, title.slice(0, 60));
    ok(`live ${short} has og:description`, !!desc);
    ok(`live ${short} has an absolute og:image`, /^https:\/\//.test(img), img);
    ok(`live ${short} uses a large twitter card`, meta("twitter:card") === "summary_large_image", meta("twitter:card"));
    if (!/^https:\/\//.test(img)) continue;
    if (!heads.has(img)) {
      const h = await fetch(img, { method: "HEAD" }).catch(() => null);
      heads.set(img, h ? { status: h.status, type: h.headers.get("content-type") || "" } : { status: 0, type: "" });
    }
    const h = heads.get(img);
    ok(`live ${short} card image resolves`, h.status === 200 && h.type.startsWith("image/"), `${h.status} ${h.type}`);
  }
}

console.log(`\n${pass} PASS / ${fail} FAIL${live ? " (live)" : " (static)"}`);
process.exit(fail ? 1 : 0);
