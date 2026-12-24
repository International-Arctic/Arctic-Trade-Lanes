#!/usr/bin/env node
/**
 * FUNDS-ASSETS-20261218 -- builds data/fund-arctic-assets.json from the two
 * published sources (the funds CSV and the WGS84 atlas GeoJSON) plus a curated
 * override table. Nothing here invents a figure: every entry's `evidence` is a
 * verbatim substring of the CSV `arctic_assets` note, every asset `source` is a
 * URL the row already cites (or its official_url), and every `atlas_id` must
 * exist in the atlas -- qa-funds.mjs enforces all three.
 *
 * FUND-STACK-PROXIMITY-20261220: every entry also carries `hq` (the register
 * point with its published precision + source) and `nearest` (the closest
 * mapped Arctic infrastructure node, great-circle km). The register HQ points
 * are metre-close for most funds, so the distance is a real proximity read,
 * not a city-centre guess -- and each `nearest.atlas_id` must exist in the
 * atlas, which qa-funds.mjs proves.
 *
 * Usage: node scripts/build-fund-arctic-assets.mjs [--check]
 *   (no flag)  write the JSON
 *   --check    regenerate in memory and fail if the committed file differs
 */
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const CSV = new URL("dataset/arctic_pension_sovereign_funds.csv", ROOT);
const OUT = new URL("data/fund-arctic-assets.json", ROOT);
const ATLAS = new URL("public/atlas/atlas.4326.geojson", ROOT);
const ATLAS_FEATURES = JSON.parse(readFileSync(ATLAS, "utf8")).features;
const ATLAS_BY_ID = new Map(
  ATLAS_FEATURES
    .filter((f) => f?.properties?.id && f?.geometry?.type === "Point")
    .map((f) => [f.properties.id, f.geometry.coordinates]),
);

const ALLOWED_RELATIONS = ["direct-stake", "listed-exposure", "regional-anchor", "holding", "mandate", "partnership"];

/** Fixed infrastructure only: funds are capital, cities are labels, tankers and
 * icebreakers move -- so proximity measures a fund HQ against a facility. */
const INFRA_PREFIX = /^ARC-(PORT|FAC|RAIL|AIR|RSC|SHIP)-/;
const INFRA_POINTS = ATLAS_FEATURES
  .filter((f) => f?.properties?.id && INFRA_PREFIX.test(f.properties.id) && f?.geometry?.type === "Point")
  .map((f) => ({
    id: f.properties.id,
    name: f.properties.name || f.properties.id,
    kind: f.properties.layer || "infrastructure",
    country: f.properties.country || "",
    lat: f.geometry.coordinates[1],
    lng: f.geometry.coordinates[0],
  }));

/** Great-circle distance in km (haversine, mean Earth radius 6371.0088 km). */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371.0088;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** A human-sized label: the node's own name up to its first parenthetical or
 * dash clause, capped at 72 chars -- the full name stays in the atlas popup. */
export function shortLabel(name) {
  const head = String(name || "").split(/\s+[-(\u2013]\s+|\s*\(/)[0].trim() || String(name || "");
  return head.length > 72 ? head.slice(0, 69).trimEnd() + "..." : head;
}

/** The closest fixed infrastructure node to a point, or null without coordinates. */
export function nearestInfra(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best = null;
  for (const p of INFRA_POINTS) {
    const km = haversineKm(lat, lng, p.lat, p.lng);
    if (!best || km < best.km) best = { ...p, km };
  }
  if (!best) return null;
  const { lat: _la, lng: _lo, ...rest } = best;
  return { atlas_id: rest.id, name: rest.name, short: shortLabel(rest.name), kind: rest.kind, country: rest.country, km: Math.round(rest.km * 10) / 10 };
}

/** Curated asset rows per fund. `source` must already be cited by the fund row. */
const OVERRIDES = {
  "ARC-FUND-001": [
    {
      name: "Equinor", stake: "listed equity holding", atlas_id: "ARC-PORT-016", relation: "listed-exposure",
      basis: "The row lists Equinor in the fund's global equity book; ARC-PORT-016 Hammerfest LNG Terminal carries Equinor in its operator field.",
      source: "https://www.nbim.no",
    },
    {
      name: "Aker BP, Var Energi, TGS", stake: "listed equity holdings", relation: "holding",
      basis: "Named as Arctic-listed holdings in the row; the atlas has no facility record for these companies, so they stay unpinned.",
      source: "https://www.nbim.no",
    },
  ],
  "ARC-FUND-002": [
    {
      name: "Northern Norwegian companies", stake: "portfolio holdings", atlas_id: "ARC-CITY-015", relation: "regional-anchor",
      basis: "The row names northern Norwegian holdings; ARC-CITY-015 Tromso is the atlas' city record for Northern Norway. A regional anchor, not a facility location.",
      source: "https://www.folketrygdfondet.no",
    },
    {
      name: "Mowi", stake: "8.66%", relation: "holding",
      basis: "Top-owner stake named in the row; no atlas facility record for the company, so it stays unpinned.",
      source: "https://mowi.com/wp-content/uploads/2026/05/Mowi_Q3_2026_Report.pdf",
    },
    {
      name: "Leroy Seafood", stake: "4.3%", relation: "holding",
      basis: "Top-owner stake named in the row; no atlas facility record for the company, so it stays unpinned.",
      source: "https://www.leroyseafood.com/globalassets/02--documents/rapporter/kvartalsrapporter/2026-rapport/lsg-q3-2026-report.pdf",
    },
  ],
  "ARC-FUND-003": [
    {
      name: "Lofotkraft", stake: "NOK 700m added (Oct 2026)", relation: "holding",
      basis: "Direct northern-Norway power investment named in the row; the atlas carries no Lofotkraft record (HQ Leknes), so it stays unpinned rather than be misplaced on another Lofoten node.",
      source: "https://www.finn.no/465059437",
    },
  ],
  "ARC-FUND-004": [
    {
      name: "Mowi", stake: "0.82% via Storebrand Indeks", relation: "holding",
      basis: "Index weight named in the row; no atlas facility record for the company, so it stays unpinned.",
      source: "https://mowi.com/wp-content/uploads/2026/05/Mowi_Q3_2026_Report.pdf",
    },
  ],
  "ARC-FUND-005": [
    {
      name: "Alaska oil and mineral royalties", stake: "constitutional revenue source", atlas_id: "ARC-CITY-029", relation: "regional-anchor",
      basis: "The row names oil and mineral royalties; ARC-CITY-029 Prudhoe Bay is the atlas' North Slope oil-province city record. A regional anchor for the revenue base, not a fund-owned facility.",
      source: "https://apfc.org/wp-content/uploads/2026/09/2026-APFC-Annual-Report.pdf",
    },
  ],
  "ARC-FUND-018": [
    {
      name: "Finnish Arctic (Lapland) public-sector pensions", stake: "mandate", atlas_id: "ARC-CITY-035", relation: "regional-anchor",
      basis: "The row names Lapland; ARC-CITY-035 Rovaniemi is the atlas' Lapland city record (region field). A regional anchor, not a facility location.",
      source: "https://www.keva.fi/en/news/kevas-interim-report-1-january30-september-2026-strong-equity-market-performance-boosted-kevas-investment-returns",
    },
  ],
  "ARC-FUND-024": [
    {
      name: "Polar Seafood Greenland", stake: "5% (plans +5%)", relation: "holding",
      basis: "Named domestic stake; the atlas has no Polar Seafood record and Royal Greenland is a different company, so it stays unpinned.",
      source: "https://weareaquaculture.com/news/finance/greenlands-largest-pension-fund-to-co-own-polar-seafood",
    },
  ],
  "ARC-FUND-038": [
    {
      name: "RDIF partnership / Russian asset exposure", stake: ">= USD 3bn exposure", relation: "partnership",
      basis: "Partnership named in the row (Bloomberg-reported, 2022). RDIF's Moscow HQ is outside the Arctic, so it stays unpinned on the Arctic map.",
      source: "https://www.arabnews.com/business/abu-dhabis-mubadala-and-qatar-investment-authority-holding-on-to-russian-assets-for-now-bloomberg-2033906",
    },
  ],
  "ARC-FUND-039": [
    {
      name: "Rosneft", stake: "18.93%", atlas_id: "ARC-PORT-118", relation: "direct-stake",
      basis: "The row says Rosneft operates Arctic oil fields and Vostok Oil; ARC-PORT-118 Bukhta Sever Oil Terminal is operated by OOO Vostok Oil (Rosneft group).",
      source: "https://dohanews.co/qatar-investment-authority-holding-onto-its-russian-assets-for-now",
    },
  ],
  "ARC-FUND-047": [
    {
      name: "Yamal LNG", stake: "9.9%", atlas_id: "ARC-PORT-004", relation: "direct-stake",
      basis: "The row names a 9.9% Yamal LNG stake; ARC-PORT-004 Sabetta LNG Terminal has AO Yamal LNG in its operator field (export route: ARC-LANE-012).",
      source: "https://www.offshore-energy.biz/novatek-sells-yamal-lng-stake-to-chinas-silk-road-fund",
    },
  ],
  "ARC-FUND-048": [
    {
      name: "Arctic LNG 2", stake: "10%", atlas_id: "ARC-PORT-137", relation: "direct-stake",
      basis: "The row names a 10% Arctic LNG 2 stake; ARC-PORT-137 is the Utrenniy LNG Export Terminal (Arctic LNG 2, Gydan Peninsula).",
      source: "https://www.jogmec.go.jp/english/news/release/release_00278.html",
    },
  ],
};

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.length)) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export function classifyNote(note) {
  const n = String(note || "").toLowerCase();
  if (/^no verified|^no dedicated|not public|^no separate|^no other/.test(n)) return "none";
  if (/\d+(\.\d+)?%\s*(of|\()/i.test(note) || /stake/.test(n)) return "stake";
  if (/partner/.test(n)) return "partnership";
  if (/royalt/.test(n)) return "revenue";
  if (/holds?|top owner|owns?\b/.test(n)) return "holding";
  if (/mandate|portfolio|covers\b|constitutional savings/.test(n)) return "mandate";
  return "note";
}

export function buildRegistry() {
  const rows = parseCsv(readFileSync(CSV, "utf8"));
  const entries = rows.map((r) => {
    const sources = String(r.sources || "").split(/\s+/).filter((u) => /^https?:\/\//.test(u));
    const lat = Number(r.latitude);
    const lng = Number(r.longitude);
    return {
      fund: r.program_id,
      name: r.program_name,
      country: r.country,
      kind: classifyNote(r.arctic_assets),
      evidence: r.arctic_assets,
      sources,
      official_url: r.official_url,
      hq: { lat, lng, precision: r.geo_precision, source: r.geo_source },
      nearest: nearestInfra(lat, lng),
      assets: (OVERRIDES[r.program_id] || []).map((a) => {
        const pin = Boolean(a.atlas_id);
        const f = pin ? ATLAS_BY_ID.get(a.atlas_id) : null;
        return { ...a, pin, ...(f ? { lat: f[1], lng: f[0] } : {}) };
      }),
    };
  });
  return {
    schema: "atl-fund-arctic-assets/2",
    as_of: "2026-12-20",
    generated_from: [
      "dataset/arctic_pension_sovereign_funds.csv (arctic_assets, sources, official_url, latitude, longitude, geo_precision, geo_source)",
      "public/atlas/atlas.4326.geojson (atlas_id coordinates)",
    ],
    relations: ALLOWED_RELATIONS,
    proximity: {
      from: "the register HQ point, at its published precision",
      to: `the ${INFRA_POINTS.length} fixed infrastructure nodes in the atlas (ARC-PORT, ARC-FAC, ARC-RAIL, ARC-AIR, ARC-RSC, ARC-SHIP) -- not cities, funds, tankers or icebreakers`,
      method: "great-circle (haversine, mean Earth radius 6371.0088 km), rounded to 0.1 km; a proximity read, never a holding claim",
    },
    entries,
  };
}

const isMain = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("build-fund-arctic-assets.mjs");
if (isMain) {
  const json = JSON.stringify(buildRegistry(), null, 2) + "\n";
  if (process.argv.includes("--check")) {
    const cur = readFileSync(OUT, "utf8");
    if (cur !== json) { console.error("FAIL fund-arctic-assets.json is stale -- run: node scripts/build-fund-arctic-assets.mjs"); process.exit(1); }
    console.log("OK fund-arctic-assets.json in sync");
  } else {
    writeFileSync(OUT, json);
    console.log("wrote", OUT.pathname, json.length, "bytes");
  }
}
