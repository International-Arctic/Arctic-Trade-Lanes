#!/usr/bin/env node
/**
 * Chain liquidity map (2026-12-13) -- classify chains by liquidity depth and
 * DEX flow so LP/MM work targets the deepest venues first.
 *
 * Sources (public, no key):
 *   https://api.llama.fi/v2/chains            DeFi TVL per chain (+ CoinMarketCap chain id when known)
 *   https://api.llama.fi/overview/dexs        per-protocol 24h DEX volume, broken down by chain
 *
 * Output: data/chain-liquidity.json -- one snapshot, every row carrying its
 * source figures. Tiers are a ranking of measured depth/flow, not a promise:
 *   1 = core (deep book, worth routing LP/MM and launches)
 *   2 = active (real flow, smaller depth)
 *   3 = watch (thin but alive)
 *   4 = long tail
 *
 * Usage:
 *   node scripts/build-chain-liquidity.mjs            fetch and write the snapshot
 *   node scripts/build-chain-liquidity.mjs --check    validate the existing snapshot
 *   node scripts/build-chain-liquidity.mjs --print    print the current tiers
 *   node scripts/build-chain-liquidity.mjs --calibrate  how well the LP score ranks volume and turnover
 * No dependencies.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data/chain-liquidity.json");
const TVL_URL = "https://api.llama.fi/v2/chains";
const DEX_URL = "https://api.llama.fi/overview/dexs";
const MAX_AGE_DAYS = 45;

const args = process.argv.slice(2);
const has = (n) => args.includes(n);

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// DefiLlama TVL chain names vs. the DEX breakdown keys.
const ALIAS = {
  avalanche: "avax",
  opmainnet: "optimism",
  hyperliquidl1: "hyperliquid",
  robinhoodchain: "robinhood",
  bnbchain: "bsc",
  pulsechain: "pulse",
  anubis: "anubi",
};

function flowTierOf(vol) {
  if (vol >= 1e8) return 1;
  if (vol >= 3e7) return 2;
  if (vol >= 5e6) return 3;
  return 4;
}

function tierOf(tvl, vol) {
  if (tvl >= 2e9 || (tvl >= 1e9 && vol >= 1e8)) return 1;
  if (tvl >= 5e8 || vol >= 3e7) return 2;
  if (tvl >= 5e7 || vol >= 5e6) return 3;
  return 4;
}

// LP deployment score: a stated heuristic that ranks where an LP/MM position
// has depth to sit in, flow to earn from, and more than one venue to route to.
// It is our ranking, not a measurement and not advice: 45% depth, 35% flow,
// 20% venue breadth, each normalised on a log scale.
function lpScoreOf(tvl, vol, venueCount) {
  const depth = Math.min(1, Math.log10(1 + tvl / 1e6) / 4);
  const flow = Math.min(1, Math.log10(1 + vol / 1e5) / 4);
  const breadth = Math.min(1, venueCount / 3);
  return Math.round(100 * (0.45 * depth + 0.35 * flow + 0.2 * breadth));
}

function lpGradeOf(score) {
  if (score >= 75) return "A";
  if (score >= 60) return "B";
  if (score >= 45) return "C";
  return "D";
}

function round(n, d = 2) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

// Tied ranks, 1-based, average rank inside a tie group.
function ranks(vals) {
  const order = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array(vals.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k][1]] = r;
    i = j + 1;
  }
  return out;
}

function spearman(xs, ys) {
  const n = xs.length;
  if (n < 3) return 0;
  const rx = ranks(xs);
  const ry = ranks(ys);
  const mx = rx.reduce((s, v) => s + v, 0) / n;
  const my = ry.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = rx[i] - mx;
    const b = ry[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
}

// How well the heuristic actually ranks: it is built to predict volume, so a
// low correlation with volume would mean the weights no longer describe the
// data. Turnover (24h volume / TVL) is the fee income per dollar of depth; the
// score is NOT built for it, and the recorded overlap shows how far off it is.
function calibrationOf(rows) {
  const r3 = (n) => round(n, 3);
  const top = (key) => new Set([...rows].sort((a, b) => b[key] - a[key]).slice(0, 10).map((r) => r.slug));
  const overlap = (a, b) => [...a].filter((x) => b.has(x)).length;
  const byScore = top("lpScore");
  return {
    n: rows.length,
    spearmanScoreVsVolume: r3(spearman(rows.map((r) => r.lpScore), rows.map((r) => r.dexVolume24hUsd))),
    spearmanScoreVsTurnover: r3(spearman(rows.map((r) => r.lpScore), rows.map((r) => r.turnover24h))),
    spearmanTvlVsTurnover: r3(spearman(rows.map((r) => r.tvlUsd), rows.map((r) => r.turnover24h))),
    top10OverlapVolume: overlap(byScore, top("dexVolume24hUsd")),
    top10OverlapTurnover: overlap(byScore, top("turnover24h")),
    reading:
      "Spearman rho of the LP score against realized 24h DEX volume (what it is built to rank) and against turnover = volume/TVL (fee income per dollar). Depth does not imply turnover: lp-mm-plan tilts its allocation by turnover inside its caps.",
  };
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function build() {
  const [chainsRaw, dex] = await Promise.all([fetchJson(TVL_URL), fetchJson(DEX_URL)]);

  const volume = new Map();
  const venues = new Map();
  for (const p of dex.protocols || []) {
    for (const [chain, protocols] of Object.entries(p.breakdown24h || {})) {
      if (chain === "off_chain") continue;
      const vmap = venues.get(chain) || new Map();
      for (const [name, v] of Object.entries(protocols || {})) {
        const n = Number(v) || 0;
        volume.set(chain, (volume.get(chain) || 0) + n);
        vmap.set(name, (vmap.get(name) || 0) + n);
      }
      venues.set(chain, vmap);
    }
  }

  const rows = [];
  for (const c of chainsRaw) {
    const tvl = Number(c.tvl) || 0;
    if (tvl <= 0) continue;
    const key = ALIAS[norm(c.name)] || norm(c.name);
    const vol = volume.get(key) || 0;
    const liveVenues = [...(venues.get(key) || new Map()).entries()].filter(([, v]) => v > 0);
    const top = liveVenues
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, v]) => ({ name, volume24hUsd: round(v) }));
    const lpScore = lpScoreOf(tvl, vol, liveVenues.length);
    rows.push({
      name: c.name,
      slug: key,
      cmcId: c.cmcId ?? null,
      tvlUsd: round(tvl),
      dexVolume24hUsd: round(vol),
      turnover24h: tvl > 0 ? round(vol / tvl, 3) : 0,
      tier: tierOf(tvl, vol),
      flowTier: flowTierOf(vol),
      lpScore,
      lpGrade: lpGradeOf(lpScore),
      topVenues: top,
    });
  }
  rows.sort((a, b) => b.tvlUsd - a.tvlUsd || b.dexVolume24hUsd - a.dexVolume24hUsd);
  rows.forEach((r, i) => (r.rank = i + 1));

  const now = new Date();
  return {
    schema: "atl-chain-liquidity/1",
    updated: now.toISOString().slice(0, 10),
    fetchedAt: now.toISOString(),
    sources: [
      { name: "DefiLlama chains (DeFi TVL)", url: TVL_URL },
      { name: "DefiLlama DEX overview (24h volume by chain and venue)", url: DEX_URL },
    ],
    join: "cmcId is the CoinMarketCap chain id DefiLlama publishes; null means CMC has no id for that chain (e.g. Base), not that the chain is unlisted.",
    tiers: {
      "1": "core: TVL >= $2B, or >= $1B with >= $100M 24h DEX volume",
      "2": "active: TVL >= $500M or >= $30M 24h volume",
      "3": "watch: TVL >= $50M or >= $5M 24h volume",
      "4": "long tail",
    },
    lp: {
      score: "0-100 heuristic: 45% log TVL depth, 35% log 24h DEX flow, 20% venue breadth. Our ranking, not a measurement and not advice.",
      grades: { A: ">= 75", B: "60-74", C: "45-59", D: "< 45" },
    },
    calibration: calibrationOf(rows),
    totals: {
      chains: rows.length,
      tier1: rows.filter((r) => r.tier === 1).length,
      tier2: rows.filter((r) => r.tier === 2).length,
      tier3: rows.filter((r) => r.tier === 3).length,
      tier4: rows.filter((r) => r.tier === 4).length,
      gradeA: rows.filter((r) => r.lpGrade === "A").length,
      gradeB: rows.filter((r) => r.lpGrade === "B").length,
      tvlUsd: round(rows.reduce((s, r) => s + r.tvlUsd, 0)),
      dexVolume24hUsd: round(rows.reduce((s, r) => s + r.dexVolume24hUsd, 0)),
    },
    chains: rows,
  };
}

function check() {
  const fail = (m) => {
    console.error(`FAIL ${m}`);
    process.exitCode = 1;
  };
  let j;
  try {
    j = JSON.parse(readFileSync(OUT, "utf8"));
  } catch (e) {
    return fail(`cannot read ${OUT}: ${e.message}`);
  }
  if (j.schema !== "atl-chain-liquidity/1") fail(`schema ${j.schema}`);
  const age = (Date.now() - Date.parse(j.fetchedAt)) / 86400000;
  if (!Number.isFinite(age)) fail("fetchedAt invalid");
  else if (age > MAX_AGE_DAYS) fail(`snapshot is ${age.toFixed(1)} days old (max ${MAX_AGE_DAYS}); rerun the builder`);
  if (!Array.isArray(j.chains) || j.chains.length < 100) fail("fewer than 100 chains");
  let prev = Infinity;
  for (const [i, r] of (j.chains || []).entries()) {
    if (!(r.tvlUsd >= 0) || !(r.dexVolume24hUsd >= 0)) fail(`row ${i} has a bad number`);
    if (r.tvlUsd > prev) fail(`row ${i} breaks the TVL sort`);
    prev = r.tvlUsd;
    if (![1, 2, 3, 4].includes(r.tier)) fail(`row ${i} tier ${r.tier}`);
    if (![1, 2, 3, 4].includes(r.flowTier)) fail(`row ${i} flowTier ${r.flowTier}`);
    if (!Number.isInteger(r.lpScore) || r.lpScore < 0 || r.lpScore > 100) fail(`row ${i} lpScore ${r.lpScore}`);
    if (!["A", "B", "C", "D"].includes(r.lpGrade)) fail(`row ${i} lpGrade ${r.lpGrade}`);
    if (!Array.isArray(r.topVenues)) fail(`row ${i} topVenues`);
  }
  const t = j.totals || {};
  const count = (n) => (j.chains || []).filter((r) => r.tier === n).length;
  for (const n of [1, 2, 3, 4]) if (t[`tier${n}`] !== count(n)) fail(`totals.tier${n} != counted ${count(n)}`);
  if (t.gradeA !== (j.chains || []).filter((r) => r.lpGrade === "A").length) fail("totals.gradeA mismatch");
  if (t.gradeB !== (j.chains || []).filter((r) => r.lpGrade === "B").length) fail("totals.gradeB mismatch");
  const cal = calibrationOf(j.chains || []);
  for (const k of Object.keys(cal)) {
    if (k === "reading") continue;
    if (j.calibration?.[k] !== cal[k]) fail(`calibration.${k} is ${j.calibration?.[k]} but recomputes to ${cal[k]} -- rerun the builder`);
  }
  if (!(cal.spearmanScoreVsVolume >= 0.8)) fail(`lp score no longer predicts volume (rho ${cal.spearmanScoreVsVolume} < 0.8) -- revisit the weights`);
  if (!process.exitCode)
    console.log(
      `OK ${j.chains.length} chains · tiers ${t.tier1}/${t.tier2}/${t.tier3}/${t.tier4} · rho(score,vol) ${cal.spearmanScoreVsVolume} · rho(score,turnover) ${cal.spearmanScoreVsTurnover} · updated ${j.updated}`,
    );
}

function print() {
  const j = JSON.parse(readFileSync(OUT, "utf8"));
  console.log(`chain liquidity ${j.updated} · ${j.chains.length} chains`);
  for (const r of j.chains.slice(0, 30)) {
    console.log(`#${String(r.rank).padStart(2)} T${r.tier} LP${String(r.lpScore).padStart(3)}${r.lpGrade} ${r.name.padEnd(20)} TVL $${(r.tvlUsd / 1e6).toFixed(1)}M  24h $${(r.dexVolume24hUsd / 1e6).toFixed(1)}M  ${r.topVenues.map((v) => v.name).join(", ")}`);
  }
}

function calibrate() {
  const j = JSON.parse(readFileSync(OUT, "utf8"));
  const c = calibrationOf(j.chains);
  console.log(`calibration · ${c.n} chains · snapshot ${j.updated}`);
  console.log(`rho score vs volume    ${c.spearmanScoreVsVolume}   (the score is built for this)`);
  console.log(`rho score vs turnover  ${c.spearmanScoreVsTurnover}   (fee yield per dollar)`);
  console.log(`rho TVL   vs turnover  ${c.spearmanTvlVsTurnover}   (depth vs yield)`);
  console.log(`top-10 overlap: volume ${c.top10OverlapVolume}/10 · turnover ${c.top10OverlapTurnover}/10`);
  console.log("\n  # chain              LP  turnover  24h $M");
  for (const r of [...j.chains].sort((a, b) => b.turnover24h - a.turnover24h).slice(0, 15)) {
    console.log(`${String(r.rank).padStart(3)} ${r.name.padEnd(18)} ${String(r.lpScore).padStart(3)} ${String(r.turnover24h).padStart(8)} ${(r.dexVolume24hUsd / 1e6).toFixed(1).padStart(9)}`);
  }
}

if (has("--check")) check();
else if (has("--calibrate")) calibrate();
else if (has("--print")) print();
else {
  const snapshot = await build();
  writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + "\n");
  console.log(`wrote ${OUT} · ${snapshot.chains.length} chains · tiers ${snapshot.totals.tier1}/${snapshot.totals.tier2}/${snapshot.totals.tier3}/${snapshot.totals.tier4}`);
}
