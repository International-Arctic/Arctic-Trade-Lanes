#!/usr/bin/env node
/**
 * OGP-FUNDS-20261218 -- deterministic 1200x630 Open Graph cards for every URL
 * shared in the Q4 funds thread: /funds, each /funds/ARC-FUND-NNN and the
 * funds layer of /arctic-economic-atlas.
 *
 * The cards are vector-authored here and rasterised with rsvg-convert, so they
 * are reproducible, carry the site palette, and never depend on a generative
 * image model. The fund figures come from the same CSV the pages render, so a
 * card cannot drift from its page silently -- run with --check in CI to compare
 * bytes and fail on drift.
 *
 * Usage: node scripts/build-og-funds.mjs [--check] [--out public/og/funds]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const check = args.includes("--check");
const outArg = args.indexOf("--out");
const OUT = join(ROOT, outArg > -1 ? args[outArg + 1] : "public/og/funds");

const BG0 = "#06101b", BG1 = "#0b2238", LINE = "#18324d", MUT = "#8fa6bb", FG = "#e6eef7", GOLD = "#fde047", CYAN = "#7cc8ff";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Rough advance width per character, in em, for Noto Sans mixed case. */
function charEm(ch) {
  if (" .,:;'’|!·".includes(ch)) return 0.28;
  if ("iljftr()[]-".includes(ch)) return 0.34;
  if ("MW@%".includes(ch)) return 0.92;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch >= "0" && ch <= "9") return 0.58;
  if (ch.charCodeAt(0) > 0x2e80) return 1;
  return 0.55;
}
function widthEm(s) { let w = 0; for (const ch of String(s)) w += charEm(ch); return w; }
function wrap(s, maxEm) {
  const words = String(s).split(/\s+/), lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (line && widthEm(next) > maxEm) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
/** Fit text: largest size <= max that keeps every line within maxEm, wrapped at that size. */
function fit(s, maxEm, maxPx, minPx, maxLines) {
  for (let size = maxPx; size >= minPx; size -= 2) {
    const lines = wrap(s, maxEm / size);
    if (lines.length <= maxLines && lines.every((l) => widthEm(l) * size <= maxEm)) return { size, lines };
  }
  const lines = wrap(s, maxEm / minPx).slice(0, maxLines);
  return { size: minPx, lines };
}

const usd = (bn) => {
  const v = Number(bn);
  if (!isFinite(v) || v <= 0) return "n/d";
  if (v >= 1000) return `$${(v / 1000).toFixed(v >= 100000 ? 0 : v >= 10000 ? 1 : 2).replace(/\.?0+$/, "")}T`;
  if (v >= 1) return `$${v.toFixed(v >= 100 ? 0 : 1).replace(/\.0$/, "")}B`;
  return `$${Math.round(v * 1e3)}M`;
};

function frame() {
  return `
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BG0}"/><stop offset="1" stop-color="${BG1}"/></linearGradient>
<radialGradient id="glow" cx="0.86" cy="0.06" r="0.75"><stop offset="0" stop-color="${GOLD}" stop-opacity="0.14"/><stop offset="0.55" stop-color="${GOLD}" stop-opacity="0"/></radialGradient>
<radialGradient id="glow2" cx="0.05" cy="0.95" r="0.6"><stop offset="0" stop-color="${CYAN}" stop-opacity="0.10"/><stop offset="1" stop-color="${CYAN}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<rect width="1200" height="630" fill="url(#glow)"/>
<rect width="1200" height="630" fill="url(#glow2)"/>
<g fill="none" stroke="${LINE}" stroke-opacity="0.55">
  <circle cx="1035" cy="80" r="150"/><circle cx="1035" cy="80" r="230"/><circle cx="1035" cy="80" r="310"/>
  <circle cx="1035" cy="80" r="390" stroke-dasharray="3 9"/>
</g>
<g stroke="${LINE}" stroke-opacity="0.35">
  ${Array.from({ length: 12 }, (_, i) => `<line x1="${1035 + 420 * Math.cos((i * Math.PI) / 6)}" y1="${80 + 420 * Math.sin((i * Math.PI) / 6)}" x2="${1035 + 150 * Math.cos((i * Math.PI) / 6)}" y2="${80 + 150 * Math.sin((i * Math.PI) / 6)}"/>`).join("")}
</g>`;
}

function header(right) {
  return `<g font-family="Noto Sans,DejaVu Sans,sans-serif">
<path d="M64 54 l7 7 -7 7 -7 -7 z" fill="${GOLD}"/>
<text x="86" y="66" font-size="15" font-weight="700" letter-spacing="3.4" fill="${FG}">ARCTIC TRADE LANES</text>
<text x="1136" y="66" text-anchor="end" font-size="13" letter-spacing="2.2" fill="${MUT}">${esc(right)}</text>
<line x1="64" y1="88" x2="1136" y2="88" stroke="${LINE}"/>
</g>`;
}

function footer(pathLine, right) {
  return `<g font-family="Noto Sans,DejaVu Sans,sans-serif">
<line x1="64" y1="556" x2="1136" y2="556" stroke="${LINE}"/>
<line x1="64" y1="556" x2="180" y2="556" stroke="${GOLD}" stroke-width="2"/>
<text x="64" y="588" font-size="19" fill="${CYAN}">${esc(pathLine)}</text>
<text x="1136" y="588" text-anchor="end" font-size="17" fill="${MUT}">${esc(right)}</text>
</g>`;
}

function card({ eyebrow, title, big, sub, chips, pathLine, right }) {
  const t = fit(title, 1000, 62, 30, 3);
  const titleY = 210;
  const lines = t.lines.map((l, i) => `<text x="64" y="${titleY + i * (t.size * 1.18)}" font-size="${t.size}" font-weight="700" fill="${FG}">${esc(l)}</text>`).join("");
  const afterTitle = titleY + (t.lines.length - 1) * t.size * 1.18;
  const bigY = Math.max(afterTitle + 112, 404);
  const chipY = bigY + 62;
  const chipTexts = chips.filter(Boolean);
  let cx = 64;
  const chipEls = chipTexts.map((c) => {
    const w = widthEm(c) * 16 + 30;
    const el = `<rect x="${cx}" y="${chipY}" width="${w.toFixed(1)}" height="34" rx="17" fill="#0d2539" stroke="${LINE}"/><text x="${(cx + w / 2).toFixed(1)}" y="${chipY + 23}" text-anchor="middle" font-size="16" fill="#c9d8e6">${esc(c)}</text>`;
    cx += w + 10;
    return el;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
${frame()}
${header(right)}
<g font-family="Noto Sans,DejaVu Sans,sans-serif">
<text x="64" y="142" font-size="15" font-weight="700" letter-spacing="3" fill="${GOLD}">${esc(eyebrow)}</text>
${lines}
<text x="64" y="${bigY}" font-size="74" font-weight="700" fill="${GOLD}">${esc(big)}</text>
<text x="${64 + Math.max(widthEm(big) * 74, 10) + 22}" y="${bigY}" font-size="24" fill="#c9d8e6">${esc(sub)}</text>
${chipEls}
</g>
${footer(pathLine, right)}
</svg>`;
}

function readFunds() {
  const csv = readFileSync(join(ROOT, "public/data/arctic_pension_sovereign_funds.csv"), "utf8").trim().split(/\r?\n/);
  const head = csv[0].split(",");
  const idx = Object.fromEntries(head.map((h, i) => [h, i]));
  return csv.slice(1).map((row) => {
    // The CSV has quoted fields with commas; reuse the pages' own parser shape.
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

const funds = readFunds();
const totalBn = funds.reduce((s, f) => s + (Number(f.aum_usd_bn) || 0), 0);
const countries = new Set(funds.map((f) => f.country)).size;
const totalsLine = `${funds.length} funds · ${usd(totalBn)} disclosed · ${countries} countries`;

const cards = new Map();
cards.set("index", card({
  eyebrow: "ARCTIC CAPITAL · LIVE REGISTER",
  title: "Arctic pension & sovereign wealth capital",
  big: usd(totalBn),
  sub: "disclosed AUM across the register",
  chips: [`${funds.length} funds`, `${countries} countries`, "Arctic holdings verified", "every pin sourced"],
  pathLine: "arctictradelanes.com/funds",
  right: "47 currencies · 28 languages · x402",
}));
cards.set("fx-desk", card({
  eyebrow: "MULTICURRENCY DESK · A/B + FEEDBACK",
  title: "Every figure in your own currency",
  big: "47",
  sub: "currencies · 28 languages · ECB + CBR",
  chips: ["live reference rates", "x402 settles in USDC", "offline snapshot", "no invented 1:1"],
  pathLine: "arctictradelanes.com/fx",
  right: "A/B tested · aggregate feedback only",
}));
cards.set("v2-default", card({
  eyebrow: "ARCTIC TRADE LANES · GIS OSINT ATLAS",
  title: "Arctic capital, trade lanes and the people behind them",
  big: "1,365",
  sub: "mapped Arctic assets · 48 funds · 27 trade lanes",
  chips: ["28 languages", "47 currencies", "OpenFreeMap / OSM", "x402"],
  pathLine: "arctictradelanes.com",
  right: "every record sourced · figures never estimated",
}));
cards.set("atlas-funds", card({
  eyebrow: "ARCTIC ECONOMIC ATLAS · FUNDS LAYER",
  title: "Every Arctic asset, and the capital behind it",
  big: "1,365",
  sub: "mapped assets · 12 icon layers · 27 trade lanes",
  chips: ["ports", "shipyards", "icebreakers", "tankers", "industry", "rail", "funds"],
  pathLine: "arctictradelanes.com/arctic-economic-atlas",
  right: "EPSG:3996 · OpenFreeMap · GeoJSON",
}));

for (const f of funds) {
  const aum = usd(f.aum_usd_bn);
  cards.set(f.program_id, card({
    eyebrow: `FUND DOSSIER · ${f.program_id} · ${String(f.country || "").toUpperCase()}`,
    title: f.program_name,
    big: aum,
    sub: f.aum_local ? `${f.aum_local} · disclosed` : "disclosed AUM",
    chips: [f.program_type, `${f.city}, ${f.country}`, f.aum_as_of ? `as of ${f.aum_as_of}` : "", `confidence ${f.confidence}/100`],
    pathLine: `arctictradelanes.com/funds/${f.program_id}`,
    right: totalsLine,
  }));
}

mkdirSync(OUT, { recursive: true });
let written = 0, drift = [];
for (const [name, svg] of cards) {
  const svgPath = join(OUT, `${name}.svg`);
  const pngPath = join(OUT, `${name}.png`);
  if (check) {
    if (!existsSync(svgPath) || !existsSync(pngPath) || readFileSync(svgPath, "utf8") !== svg) drift.push(name);
    continue;
  }
  writeFileSync(svgPath, svg);
  execFileSync("rsvg-convert", ["-w", "1200", "-h", "630", "-o", pngPath, svgPath], { stdio: "pipe" });
  written++;
}
if (check) {
  if (drift.length) { console.error(`OGP drift: ${drift.length} card(s) need a rebuild -- ${drift.slice(0, 8).join(", ")}${drift.length > 8 ? " …" : ""}`); process.exit(1); }
  console.log(`OGP cards up to date: ${cards.size} cards in ${OUT}`);
} else {
  console.log(`Wrote ${written} OGP cards to ${OUT}`);
}
