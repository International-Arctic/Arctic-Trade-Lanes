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
const EPS = 0.005;

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const round2 = (n) => Math.round(n * 100) / 100;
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

function allocate(eligible) {
  const all = eligible.map((c) => ({ c, cap: CAP[c.lpGrade], got: 0 }));
  let open = all.slice();
  let remaining = 100;
  while (remaining > EPS && open.length) {
    const total = open.reduce((s, o) => s + o.c.lpScore, 0);
    if (!total) break;
    let moved = 0;
    for (const o of open) {
      const share = remaining * (o.c.lpScore / total);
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

function build(src, sleeve) {
  const eligible = src.chains
    .filter((c) => (c.lpGrade === "A" || c.lpGrade === "B") && c.tier <= 3 && (c.topVenues || []).length)
    .sort((a, b) => b.lpScore - a.lpScore || b.dexVolume24hUsd - a.dexVolume24hUsd)
    .slice(0, MAX_CHAINS);

  const rows = allocate(eligible);
  const chains = rows.map(({ c, pct }, i) => {
    const mix = pairMix(c.lpGrade);
    return {
      rank: i + 1,
      name: c.name,
      slug: c.slug,
      cmcId: c.cmcId ?? null,
      lpScore: c.lpScore,
      lpGrade: c.lpGrade,
      tier: c.tier,
      tvlUsd: c.tvlUsd,
      dexVolume24hUsd: c.dexVolume24hUsd,
      venues: (c.topVenues || []).slice(0, 3).map((v) => ({ name: v.name, volume24hUsd: v.volume24hUsd })),
      allocationPct: pct,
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
      stablePct,
    },
    chains,
  };
}

function check(plan, src) {
  const fail = [];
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
  console.log(`${pad("#", 3)}${pad("chain", 16)}${pad("gr", 4)}${pad("score", 6)}${pad("alloc", 8)}${pad("stable", 8)}top venue`);
  for (const c of plan.chains) {
    const stable = c.pairs.find((p) => p.pairClass === "stable-stable")?.pctOfSleeve || 0;
    console.log(
      `${pad(c.rank, 3)}${pad(c.name, 16)}${pad(c.lpGrade, 4)}${pad(c.lpScore, 6)}${pad(c.allocationPct + "%", 8)}${pad(stable + "%", 8)}${c.venues[0]?.name || "-"}`,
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
