#!/usr/bin/env node
/**
 * LP/MM deployment plan (2026-12-13) -- turns the chain-liquidity snapshot
 * into a risk-bounded, machine-readable LP/MM mandate.
 *
 * This is a plan, not advice and not execution: it never touches keys,
 * wallets or transactions. It allocates a percentage sleeve to the chains with
 * measured depth and flow, caps single-chain exposure, states the pair-class
 * mix and the guardrails an executor (human or agent) must respect.
 *
 * Input:  data/chain-liquidity.json (scripts/build-chain-liquidity.mjs)
 * Output: data/lp-mm-plan.json
 *
 * Usage:
 *   node scripts/lp-mm-plan.mjs                  write the plan
 *   node scripts/lp-mm-plan.mjs --check          validate the written plan
 *   node scripts/lp-mm-plan.mjs --print          print the written plan
 *   node scripts/lp-mm-plan.mjs --sleeve 10000   write the plan with USD amounts
 * No dependencies, no network.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "data/chain-liquidity.json");
const OUT = join(ROOT, "data/lp-mm-plan.json");
const SCHEMA = "atl-lp-mm-plan/1";

const args = process.argv.slice(2);
const has = (n) => args.includes(n);
const opt = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

const MAX_CHAINS = 12;
const SLEEVE = Math.max(0, Number(opt("--sleeve", "0")) || 0);
const CAP = { A: 20, B: 10 };
const STABLE_MIN = 50;
const YIELD_MIN = 0.5;
const YIELD_MAX = 2;
const EPS = 0.005;
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const round2 = (n) => Math.round(n * 100) / 100;
const round3 = (n) => Math.round(n * 1000) / 1000;
const isNum = (n) => typeof n === "number" && Number.isFinite(n);

function pairMix(grade) {
  const stable = { pairClass: "stable-stable", examples: ["USDC/USDT", "USDC/DAI"], maxSlippageBps: 5, rebalanceHours: 12 };
  const blue = { pairClass: "bluechip-stable", examples: ["ETH/USDC", "SOL/USDC", "BTC/USDC"], maxSlippageBps: 15, rebalanceHours: 6 };
  const native = { pairClass: "native-stable", examples: ["chain native/USDC"], maxSlippageBps: 30, rebalanceHours: 4 };
  const tail = { pairClass: "long-tail", examples: ["launch / ecosystem pairs"], maxSlippageBps: 50, rebalanceHours: 1 };
  if (grade === "A") {
    return [
      { ...stable, pct: 50 },
      { ...blue, pct: 30 },
      { ...native, pct: 15 },
      { ...tail, pct: 5 },
    ];
  }
  return [
    { ...stable, pct: 55 },
    { ...blue, pct: 30 },
    { ...native, pct: 15 },
  ];
}

function allocate(eligible, weight = (c) => c.lpScore) {
  const all = eligible.map((c) => ({ c, cap: CAP[c.lpGrade], got: 0 }));
  let open = all.slice();
  let remaining = 100;
  while (remaining > EPS && open.length) {
    const total = open.reduce((s, o) => s + weight(o.c), 0);
    if (!total) break;
    let moved = 0;
    for (const o of open) {
      const share = remaining * (weight(o.c) / total);
      const give = Math.min(share, o.cap - o.got);
      o.got += give;
      moved += give;
    }
    remaining -= moved;
    open = open.filter((o) => o.got < o.cap - EPS);
    if (moved < EPS) break;
  }
  const rows = all.map((o) => ({ c: o.c, pct: round2(o.got) }));
  const sum = round2(rows.reduce((s, r) => s + r.pct, 0));
  if (rows.length && Math.abs(100 - sum) > EPS) {
    const head = rows[0];
    const room = CAP[head.c.lpGrade] - head.pct;
    head.pct = round2(head.pct + Math.min(room, 100 - sum));
  }
  return rows;
}

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Fee-yield tilt: turnover = 24h DEX volume / DeFi TVL, i.e. the fee income a
// dollar of depth actually sees (fees = volume x fee rate, so yield per dollar
// is proportional to turnover). It separates a busy chain from a merely deep
// one. The tilt is bounded around the eligible median -- depth stays the gate,
// yield only reorders inside the per-chain caps.
function yieldIndexOf(c, med) {
  const t = Number(c.turnover24h) || 0;
  if (!(med > 0)) return 1;
  if (t <= 0) return YIELD_MIN;
  return Math.min(YIELD_MAX, Math.max(YIELD_MIN, t / med));
}

const weightOf = (c) => c.lpScore * Math.sqrt(c.feeYieldIndex || 1);

function eligiblePool(src) {
  const eligible = src.chains
    .filter((c) => (c.lpGrade === "A" || c.lpGrade === "B") && c.tier <= 3 && (c.topVenues || []).length)
    .sort((a, b) => b.lpScore - a.lpScore || b.dexVolume24hUsd - a.dexVolume24hUsd)
    .slice(0, MAX_CHAINS);
  const med = median(eligible.map((c) => Number(c.turnover24h) || 0));
  return { pool: eligible.map((c) => ({ ...c, feeYieldIndex: yieldIndexOf(c, med) })), med };
}

function build(src, sleeve) {
  const { pool: eligible, med } = eligiblePool(src);
  const rows = allocate(eligible, weightOf);
  const scoreOnly = new Map(allocate(eligible, (c) => c.lpScore).map(({ c, pct }) => [c.slug, pct]));
  const chains = rows
    .map(({ c, pct }) => ({ c, pct }))
    .sort((a, b) => b.pct - a.pct || b.c.lpScore - a.c.lpScore)
    .map(({ c, pct }, i) => {
    const mix = pairMix(c.lpGrade);
    const base = scoreOnly.get(c.slug) || 0;
    return {
      rank: i + 1,
      name: c.name,
      slug: c.slug,
      cmcId: c.cmcId ?? null,
      lpScore: c.lpScore,
      lpGrade: c.lpGrade,
      tier: c.tier,
      tvlUsd: c.tvlUsd,
      turnover24h: c.turnover24h,
      dexVolume24hUsd: c.dexVolume24hUsd,
      feeYieldIndex: round3(c.feeYieldIndex),
      scoreWeight: round2(weightOf(c)),
      venues: (c.topVenues || []).slice(0, 3).map((v) => ({ name: v.name, volume24hUsd: v.volume24hUsd })),
      allocationPct: pct,
      allocationScoreOnlyPct: base,
      yieldTiltDeltaPct: round2(pct - base),
      allocationUsd: sleeve ? round2((pct / 100) * sleeve) : null,
      pairs: mix.map((m) => ({ ...m, pctOfChain: m.pct, pctOfSleeve: round2((pct * m.pct) / 100) })),
    };
  });

  const allocatedPct = round2(chains.reduce((s, c) => s + c.allocationPct, 0));
  const stablePct = round2(
    chains.reduce((s, c) => s + (c.pairs.find((p) => p.pairClass === "stable-stable")?.pctOfSleeve || 0), 0),
  );

  return {
    schema: SCHEMA,
    generatedAt: new Date().toISOString(),
    source: "data/chain-liquidity.json",
    snapshotUpdated: src.updated,
    sleeveUsd: sleeve || null,
    disclaimer:
      "Planning artifact only. Not investment advice, not a yield promise. It holds no keys and submits no transaction; any executor signs its own transactions and keeps its own receipts.",
    rules: {
      eligibility: "lpGrade A or B, tier <= 3, at least one measured venue",
      weighting: `lpScore x sqrt(feeYieldIndex); feeYieldIndex = clamp(turnover24h / median turnover of the eligible pool, ${YIELD_MIN}, ${YIELD_MAX}). Snapshot calibration: rho(score, 24h volume) ${src.calibration?.spearmanScoreVsVolume ?? "n/a"}, rho(score, turnover) ${src.calibration?.spearmanScoreVsTurnover ?? "n/a"} -- the score ranks depth+flow, yield tilts the split, depth stays the gate`,
      maxChains: MAX_CHAINS,
      perChainCapPct: CAP,
      stableShareMinPct: STABLE_MIN,
      maxPoolShareOfChainPct: 25,
      maxDrawdownPerChainPct: 2,
      pauseIfDexVolumeBelowPctOfSnapshot: 40,
      pauseIfPoolTvlBelowUsd: 50000,
      leverage: "none",
      keyCustody: "none -- an executor signs; the plan never holds keys",
      inventory: "delta-neutral target: stable share never below the floor",
      rebalance: "only when price leaves the band; never on a fixed timer alone",
      settlement: "USDC on Base; every other rail is declared on /onchain",
    },
    totals: {
      eligibleChains: src.chains.filter((c) => (c.lpGrade === "A" || c.lpGrade === "B") && c.tier <= 3 && (c.topVenues || []).length).length,
      plannedChains: chains.length,
      allocatedPct,
      allocatedUsd: sleeve ? round2((allocatedPct / 100) * sleeve) : null,
      medianTurnover24h: round3(med),
      stablePct,
    },
    chains,
  };
}

function check(plan, src) {
  const fail = [];
  const { pool } = eligiblePool(src);
  const poolBySlug = new Map(pool.map((c) => [c.slug, c]));
  const ok = (cond, msg) => {
    if (!cond) fail.push(msg);
  };
  ok(plan.schema === SCHEMA, `schema is ${plan.schema}`);
  ok(plan.snapshotUpdated === src.updated, `stale: plan ${plan.snapshotUpdated} vs snapshot ${src.updated} -- regenerate`);
  ok(Array.isArray(plan.chains) && plan.chains.length > 0 && plan.chains.length <= MAX_CHAINS, "chain count out of range");
  const seen = new Set();
  let sum = 0;
  let stable = 0;
  for (const row of plan.chains) {
    ok(!seen.has(row.slug), `duplicate chain ${row.slug}`);
    seen.add(row.slug);
    const live = src.chains.find((c) => c.slug === row.slug);
    ok(!!live, `${row.slug} not in snapshot`);
    if (!live) continue;
    ok((live.lpGrade === "A" || live.lpGrade === "B") && live.tier <= 3 && (live.topVenues || []).length, `${row.slug} is not eligible`);
    ok(row.allocationPct <= CAP[live.lpGrade] + EPS, `${row.slug} over cap ${CAP[live.lpGrade]}`);
    const pooled = poolBySlug.get(row.slug);
    ok(!!pooled, `${row.slug} not in the eligible pool`);
    if (pooled) {
      ok(row.feeYieldIndex >= YIELD_MIN && row.feeYieldIndex <= YIELD_MAX, `${row.slug} feeYieldIndex ${row.feeYieldIndex} outside [${YIELD_MIN}, ${YIELD_MAX}]`);
      ok(Math.abs(row.feeYieldIndex - round3(pooled.feeYieldIndex)) <= 0.001, `${row.slug} feeYieldIndex ${row.feeYieldIndex} != recomputed ${round3(pooled.feeYieldIndex)}`);
      ok(Math.abs(row.scoreWeight - round2(weightOf(pooled))) <= 0.01, `${row.slug} scoreWeight ${row.scoreWeight} != recomputed ${round2(weightOf(pooled))}`);
    }
    ok(Math.abs(row.yieldTiltDeltaPct - round2(row.allocationPct - row.allocationScoreOnlyPct)) <= 0.011, `${row.slug} yieldTiltDeltaPct inconsistent`);
    ok(isNum(row.allocationPct) && row.allocationPct > 0, `${row.slug} bad allocation`);
    sum += row.allocationPct;
    const pairSum = row.pairs.reduce((s, p) => s + p.pctOfChain, 0);
    ok(pairSum === 100, `${row.slug} pair mix sums to ${pairSum}`);
    ok(row.pairs.every((p) => p.maxSlippageBps > 0 && p.pctOfChain > 0), `${row.slug} bad pair row`);
    stable += row.pairs.find((p) => p.pairClass === "stable-stable")?.pctOfSleeve || 0;
  }
  ok(sum <= 100 + EPS && sum >= 99.5, `allocation sums to ${round2(sum)}`);
  ok(round2(stable) >= STABLE_MIN, `stable share ${round2(stable)} below ${STABLE_MIN}`);
  return fail;
}

function print(plan) {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`LP/MM plan · sleeve ${plan.sleeveUsd ? "$" + plan.sleeveUsd : "100%"} · snapshot ${plan.snapshotUpdated}`);
  console.log(`${pad("#", 3)}${pad("chain", 16)}${pad("gr", 4)}${pad("score", 6)}${pad("yld", 6)}${pad("alloc", 8)}${pad("d-base", 8)}${pad("stable", 8)}top venue`);
  for (const c of plan.chains) {
    const stable = c.pairs.find((p) => p.pairClass === "stable-stable")?.pctOfSleeve || 0;
    console.log(
      `${pad(c.rank, 3)}${pad(c.name, 16)}${pad(c.lpGrade, 4)}${pad(c.lpScore, 6)}${pad(c.feeYieldIndex, 6)}${pad(c.allocationPct + "%", 8)}${pad((c.yieldTiltDeltaPct > 0 ? "+" : "") + c.yieldTiltDeltaPct, 8)}${pad(stable + "%", 8)}${c.venues[0]?.name || "-"}`,
    );
  }
  console.log(`allocated ${plan.totals.allocatedPct}% · stable ${plan.totals.stablePct}% · ${plan.totals.plannedChains}/${plan.totals.eligibleChains} eligible chains`);
}

const src = read(SRC);

if (has("--check")) {
  const plan = read(OUT);
  const fail = check(plan, src);
  if (fail.length) {
    console.error("FAIL " + fail.join("; "));
    process.exit(1);
  }
  console.log(`OK ${SCHEMA} · ${plan.chains.length} chains · ${plan.totals.allocatedPct}% allocated · stable ${plan.totals.stablePct}%`);
} else if (has("--print")) {
  print(read(OUT));
} else {
  const plan = build(src, SLEEVE);
  const fail = check(plan, src);
  if (fail.length) {
    console.error("FAIL " + fail.join("; "));
    process.exit(1);
  }
  writeFileSync(OUT, JSON.stringify(plan, null, 2) + "\n");
  console.log(`wrote ${OUT}`);
  print(plan);
}
