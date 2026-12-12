#!/usr/bin/env node
// Local translation route planner across every QVAC NMT engine.
//
// The coverage matrix answers "does this locale have a direct engine?".
// This planner answers "how exactly do I translate from A to B on-device?":
// it builds one graph from data/qvac-nmt-catalog.json (pair models, tag models,
// any-to-any models, LLM models), then runs BFS for the fewest hops, breaking
// ties by the catalog's engine rank (smallest model first, LLM last).
//
// Usage:
//   node scripts/language-route.mjs --from en --to el
//   node scripts/language-route.mjs --matrix          # en<-> each served locale
//   node scripts/language-route.mjs --all-pairs       # every ordered pair summary
//   node scripts/language-route.mjs --from en --to sw --json
//
// Exit codes: 0 route found / summary printed, 1 no route (with --from/--to).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const JSON_OUT = flag("--json");
const MATRIX = flag("--matrix");
const ALL_PAIRS = flag("--all-pairs");
const FROM = value("--from");
const TO = value("--to");

const seo = readFileSync(join(ROOT, "src/api/seoMiddleware.ts"), "utf8");
const m = seo.match(/export const LOCALES = \[([\s\S]*?)\] as const/);
if (!m) {
  console.error("language-route: LOCALES not found in src/api/seoMiddleware.ts");
  process.exit(2);
}
const LOCALES = [...m[1].matchAll(/"([a-z]{2})"/g)].map((x) => x[1]);

const catalog = JSON.parse(readFileSync(join(ROOT, "data/qvac-nmt-catalog.json"), "utf8"));
const engines = catalog.engines;
const rank = new Map(engines.map((e) => [e.id, e.rank ?? 99]));

// Directed graph: lang -> [{ to, engine }]
const graph = new Map();
function addEdge(from, to, engine) {
  if (from === to) return;
  if (!graph.has(from)) graph.set(from, []);
  graph.get(from).push({ to, engine });
}
for (const e of engines) {
  if (e.type === "pair") {
    for (const lc of e.languages) {
      addEdge("en", lc, e.id);
      addEdge(lc, "en", e.id);
    }
  } else if (e.type === "tag") {
    for (const lc of e.languages) {
      addEdge(e.source, lc, e.id);
      addEdge(lc, e.source, e.id);
    }
  } else if (e.type === "any" || e.type === "llm") {
    for (const a of e.languages) for (const b of e.languages) addEdge(a, b, e.id);
  }
}

// Dijkstra with a cost tuple (hops, sum of engine ranks) so a 2-hop route
// through a tiny pair model beats a 2-hop route that loads a 4B LLM.
function bestRoute(from, to) {
  if (from === to) return { hops: 0, steps: [], cost: [0, 0] };
  const better = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const queue = [{ lang: from, steps: [], cost: [0, 0] }];
  const seen = new Map([[from, [0, 0]]]);
  const done = new Set();
  while (queue.length) {
    queue.sort((x, y) => (better(x.cost, y.cost) ? -1 : 1));
    const node = queue.shift();
    if (done.has(node.lang)) continue;
    done.add(node.lang);
    if (node.lang === to) return { hops: node.cost[0], steps: node.steps, cost: node.cost };
    for (const edge of graph.get(node.lang) || []) {
      const cost = [node.cost[0] + 1, node.cost[1] + rank.get(edge.engine)];
      if (seen.has(edge.to) && !better(cost, seen.get(edge.to))) continue;
      seen.set(edge.to, cost);
      queue.push({
        lang: edge.to,
        steps: [...node.steps, { from: node.lang, to: edge.to, engine: edge.engine }],
        cost,
      });
    }
  }
  return null;
}

function fmt(route) {
  if (!route) return "no local route";
  if (route.hops === 0) return "same language";
  return route.steps.map((s, i) => `${i === 0 ? s.from : ""} →[${s.engine}]→ ${s.to}`).join(" ");
}

if (FROM && TO) {
  const route = bestRoute(FROM, TO);
  if (JSON_OUT) {
    console.log(JSON.stringify({ from: FROM, to: TO, route }, null, 2));
  } else {
    console.log(`${FROM} → ${TO}: ${fmt(route)}`);
  }
  process.exit(route ? 0 : 1);
}

if (MATRIX) {
  const rows = LOCALES.map((lc) => ({
    locale: lc,
    toEn: bestRoute(lc, "en"),
    fromEn: bestRoute("en", lc),
  }));
  if (JSON_OUT) {
    console.log(JSON.stringify(rows.map((r) => ({
      locale: r.locale,
      toEn: r.toEn ? fmt(r.toEn) : null,
      fromEn: r.fromEn ? fmt(r.fromEn) : null,
      hops: r.fromEn?.hops ?? null,
    })), null, 2));
  } else {
    const pad = (s, n) => String(s).padEnd(n);
    console.log(`${pad("locale", 8)}${pad("en → locale", 44)}locale → en`);
    for (const r of rows) {
      console.log(`${pad(r.locale, 8)}${pad(fmt(r.fromEn), 44)}${fmt(r.toEn)}`);
    }
    const none = rows.filter((r) => !r.fromEn).map((r) => r.locale);
    console.log(`\n${LOCALES.length} served locales: ${LOCALES.length - none.length} reachable from English locally`);
    if (none.length) console.log(`no local route from en: ${none.join(" ")}`);
  }
}

if (ALL_PAIRS) {
  const buckets = { direct: 0, one: 0, two: 0, three: 0, none: 0 };
  const unreachable = [];
  for (const a of LOCALES) {
    for (const b of LOCALES) {
      if (a === b) continue;
      const r = bestRoute(a, b);
      if (!r) {
        buckets.none++;
        unreachable.push(`${a}->${b}`);
      } else if (r.hops === 1) buckets.direct++;
      else if (r.hops === 2) buckets.one++;
      else if (r.hops === 3) buckets.two++;
      else buckets.three++;
    }
  }
  const total = LOCALES.length * (LOCALES.length - 1);
  if (JSON_OUT) {
    console.log(JSON.stringify({ total, buckets, unreachable: unreachable.length }, null, 2));
  } else {
    console.log(`${total} ordered locale pairs`);
    console.log(`1 hop: ${buckets.direct} | 2 hops: ${buckets.one} | 3 hops: ${buckets.two} | 4+: ${buckets.three} | no route: ${buckets.none}`);
    if (unreachable.length) console.log(`unreachable: ${unreachable.slice(0, 20).join(" ")}${unreachable.length > 20 ? ` … +${unreachable.length - 20}` : ""}`);
  }
}

if (!FROM && !TO && !MATRIX && !ALL_PAIRS) {
  console.log("usage: node scripts/language-route.mjs --from <lc> --to <lc> | --matrix | --all-pairs [--json]");
}
