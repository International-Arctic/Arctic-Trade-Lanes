#!/usr/bin/env node
// Language coverage matrix: which ATL locale can be translated locally by which
// QVAC NMT engine, and which locales still have no pack at all.
//
// Inputs (repo files only, no network):
//   src/api/seoMiddleware.ts        LOCALES (the 22 served locales)
//   public/x402/i18n/<lc>.json     money-path edition per locale (the en.json key set)
//   data/qvac-nmt-catalog.json     engines, languages, direction model
//
// Direct  = one model hop (pair model, or tag model whose source is the locale or en)
// Indirect= two hops through a pivot (en), or a tag model reached from another source
// None    = no catalog engine can produce this locale
//
// Usage: node scripts/language-coverage.mjs [--gaps] [--json] [--min N] [--target N] [--plan]
//   --gaps      exit 1 when any served locale has no direct engine (CI gate)
//   --json      machine-readable output
//   --min N     exit 1 when direct coverage is below N locales (default: no minimum)
//   --target N  exit 1 when the catalog's declared language capacity is below N
//                (the 100+ language scale gate; capacity = a broad engine's
//                language_count or an engine's explicit language list)
//   --plan      print the engines ranked by declared language capacity
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const GAPS = args.includes("--gaps");
const JSON_OUT = args.includes("--json");
const minIdx = args.indexOf("--min");
const MIN = minIdx >= 0 ? Number(args[minIdx + 1]) : null;
const targetIdx = args.indexOf("--target");
const TARGET = targetIdx >= 0 ? Number(args[targetIdx + 1]) : null;
const PLAN = args.includes("--plan");

const seo = readFileSync(join(ROOT, "src/api/seoMiddleware.ts"), "utf8");
const m = seo.match(/export const LOCALES = \[([\s\S]*?)\] as const/);
if (!m) {
  console.error("language-coverage: LOCALES not found in src/api/seoMiddleware.ts");
  process.exit(2);
}
const LOCALES = [...m[1].matchAll(/"([a-z]{2})"/g)].map((x) => x[1]);

const catalogPath = join(ROOT, "data/qvac-nmt-catalog.json");
if (!existsSync(catalogPath)) {
  console.error("language-coverage: data/qvac-nmt-catalog.json missing");
  process.exit(2);
}
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const engines = catalog.engines;

const packDir = join(ROOT, "public/x402/i18n");
const enPack = existsSync(join(packDir, "en.json"))
  ? JSON.parse(readFileSync(join(packDir, "en.json"), "utf8"))
  : null;

function packState(lc) {
  const f = join(packDir, lc + ".json");
  if (!existsSync(f)) return "missing";
  let p;
  try {
    p = JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return "invalid-json";
  }
  if (!enPack) return "present";
  const missing = Object.keys(enPack).filter((k) => !(k in p));
  return missing.length ? `incomplete (${missing.length} keys)` : "complete";
}

// Lower rank = preferred engine (smallest first, LLM last).
const rankById = new Map(engines.map((e) => [e.id, e.rank ?? 99]));
function rankOf(id) {
  return rankById.get(id) ?? 99;
}

// Declared capacity of one engine: an explicit multilingual set counts its
// language_count (FLORES-200 style), everything else its listed languages.
function capacityOf(e) {
  return Number(e.language_count) || (Array.isArray(e.languages) ? e.languages.length : 0);
}
const declaredCapacity = Math.max(0, ...engines.map(capacityOf));
const unionLangs = new Set(engines.flatMap((e) => e.languages ?? []));

// en is the pivot language for pair models.
function reach(lc) {
  if (lc === "en") return { kind: "source", engines: [], hops: 0 };
  const direct = [];
  const indirect = [];
  for (const e of engines) {
    if (e.type === "pair") {
      if (e.languages.includes(lc)) direct.push({ engine: e.id, via: "en" });
      else if (capacityOf(e) >= 100) direct.push({ engine: e.id, via: "en", broad: true });
      else indirect.push({ engine: e.id, via: "en", why: "no pair model" });
    } else if (e.type === "tag") {
      if (e.languages.includes(lc)) {
        if (e.source === lc) direct.push({ engine: e.id, via: lc });
        else direct.push({ engine: e.id, via: e.source });
      } else {
        indirect.push({ engine: e.id, via: e.source, why: "not a tag language" });
      }
    } else if (e.type === "any") {
      if (e.languages.includes(lc)) direct.push({ engine: e.id, via: "any" });
      else indirect.push({ engine: e.id, via: "any", why: "not in language list" });
    } else if (e.type === "llm") {
      if (e.languages.includes(lc)) direct.push({ engine: e.id, via: "any" });
      else indirect.push({ engine: e.id, via: "any", why: "not in language list" });
    }
  }
  if (direct.length) {
    direct.sort((a, b) => rankOf(a.engine) - rankOf(b.engine));
    return { kind: "direct", engines: direct, hops: 1 };
  }
  if (indirect.length && catalog.pivot && catalog.pivot.supported)
    return { kind: "indirect", engines: indirect, hops: 2 };
  return { kind: "none", engines: [], hops: null };
}

const rows = LOCALES.map((lc) => {
  const r = reach(lc);
  const ids = r.engines.map((e) => e.engine);
  return { locale: lc, pack: packState(lc), coverage: r.kind, engines: ids, best: ids[0] ?? null, hops: r.hops };
});

const direct = rows.filter((r) => r.coverage === "direct").length;
const indirect = rows.filter((r) => r.coverage === "indirect").length;
const none = rows.filter((r) => r.coverage === "none").length;
const gaps = rows.filter((r) => r.coverage !== "direct" && r.coverage !== "source").map((r) => r.locale);

if (JSON_OUT) {
  console.log(
    JSON.stringify(
      {
        locales: LOCALES.length,
        direct,
        indirect,
        none,
        declaredCapacity,
        catalogLanguages: unionLangs.size,
        engines: engines.map((e) => ({ id: e.id, type: e.type, rank: e.rank ?? 99, capacity: capacityOf(e) })),
        rows,
      },
      null,
      2,
    ),
  );
} else if (PLAN) {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad("engine", 16)}${pad("type", 6)}${pad("capacity", 10)}languages`);
  for (const e of [...engines].sort((a, b) => capacityOf(b) - capacityOf(a))) {
    const langs = e.language_count ? `FLORES-200 set (${e.language_count})` : (e.languages ?? []).join(" ");
    console.log(`${pad(e.id, 16)}${pad(e.type, 6)}${pad(capacityOf(e), 10)}${langs}`);
  }
  console.log(`\ndeclared capacity ${declaredCapacity} languages (target ${TARGET ?? "100+"})`);
} else {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad("locale", 8)}${pad("x402 pack", 26)}${pad("local NMT", 10)}best engine      alternatives`);
  for (const r of rows) {
    const alternatives = r.coverage === "direct" ? r.engines.slice(1).join(", ") || "-" : "pivot via en";
    console.log(`${pad(r.locale, 8)}${pad(r.pack, 26)}${pad(r.coverage, 10)}${pad(r.coverage === "direct" ? r.best ?? "-" : "-", 17)}${alternatives}`);
  }
  console.log(`\n${LOCALES.length} served locales: ${direct} direct, ${indirect} indirect (pivot), ${none} unsupported`);
  if (gaps.length) console.log(`no direct engine: ${gaps.join(" ")}`);
  console.log(`catalog capacity: ${declaredCapacity} languages declared (${unionLangs.size} listed by ISO code)`);
}

if (GAPS && gaps.length) process.exit(1);
if (MIN !== null && direct < MIN) {
  console.error(`language-coverage: direct coverage ${direct} < --min ${MIN}`);
  process.exit(1);
}
if (TARGET !== null && declaredCapacity < TARGET) {
  console.error(`language-coverage: declared capacity ${declaredCapacity} < --target ${TARGET}`);
  process.exit(1);
}
