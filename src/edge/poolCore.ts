/**
 * Edge hardware pool -- server core (2026-12-12).
 *
 * Visitors can lend their browser tab to the platform. The pool issues small,
 * deterministic jobs over ATL's own public data and the server re-computes
 * every answer before it is credited:
 *
 *   asset-hash  sha256 of one 64 KiB chunk of a public asset -> integrity audit
 *               of what the edge actually serves (mirror / CDN drift).
 *   i18n-leak   keys whose locale value is still English -> language QA for the
 *               100+ language plan (docs/LOCAL-NMT-LANGUAGE-SCALE-2026.md).
 *
 * Credits are recognition, not money: the ledger is append-only NDJSON under
 * _private-intake (0600) and the paid path stays on the x402 rail. No personal
 * data is stored -- a worker id is random and lives only in the visitor's
 * localStorage.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync,
  readdirSync, renameSync, statSync, writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
// @ts-ignore -- plain shared ESM, also loaded by the browser
import {
  EDGE_TASK_TTL_MS, assetTaskId, edgeTaskBucket, edgeTaskFresh, i18nLeakKeys, i18nTaskId, parseEdgeTaskId, parsePinBbox, pinBboxAnswer, pinTaskId,
} from "../../public/edge/edge-core.mjs";

const DIR = process.env.ATL_EDGE_POOL_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
const LEDGER = `${DIR}/edge-pool.ndjson`;
const SALT_FILE = `${DIR}/.edge-pool-salt`;
const PUB = new URL("../../public/", import.meta.url);

/** Tail window read from the ledger; older rows rotate to .1. */
const MAX_LEDGER = 8 * 1024 * 1024;
const CHUNK = 64 * 1024;
const WINDOW_MS = 24 * 3600 * 1000;
const HOUR_MS = 3600 * 1000;

export const CREDITS = { "asset-hash": 2, "i18n-leak": 5, "pin-bbox": 3 } as const;
export const HOURLY_CREDIT_CAP = 300;

/** Public assets small enough to hand out chunk by chunk. */
const ASSETS = [
  "/llms.txt",
  "/manifest.webmanifest",
  "/slm/manifest.json",
  "/edge/edge-core.mjs",
  "/edge/edge-contrib.js",
  "/atl-map-icons.js",
  "/sw.js",
  "/offline.html",
  "/data/field-notes.json",
  "/arctic-funding-programs-2026.csv",
];

const I18N_LOCALES: string[] = (() => {
  try {
    return readdirSync(new URL("x402/i18n/", PUB))
      .filter((f) => f.endsWith(".json") && f !== "en.json")
      .map((f) => f.replace(/\.json$/, ""))
      .sort();
  } catch {
    return [];
  }
})();

/** Integrity findings: a chunk the edge served does not match the origin file.
 *  Kept apart from the credit ledger -- a mismatch is never a credit, and a
 *  single worker's claim is only a report until a second worker agrees. */
const FINDINGS = `${DIR}/edge-pool-findings.ndjson`;
const MAX_FINDINGS = 1024 * 1024;

/** Public GeoJSON the pin-bbox jobs are computed over. */
const PIN_ASSET = "/dpworld/dpworld.geojson";
/** Grid cell for pin-bbox tasks: every cell that holds at least one pin. */
const PIN_CELL = { lon: 30, lat: 20 };

let pinCache: { key: string; features: unknown[]; boxes: number[][] } | null = null;

function pinData(): { features: unknown[]; boxes: number[][] } {
  const file = fileURLToPath(new URL("." + PIN_ASSET, PUB));
  const st = statSync(file);
  const key = `${st.size}:${st.mtimeMs}`;
  if (pinCache && pinCache.key === key) return pinCache;
  const geojson = JSON.parse(readFileSync(file, "utf8"));
  const features: unknown[] = Array.isArray(geojson.features) ? geojson.features : [];
  const seen = new Map<string, number[]>();
  for (const f of features as { geometry?: { type?: string; coordinates?: number[] } }[]) {
    const g = f?.geometry;
    if (!g || g.type !== "Point" || !Array.isArray(g.coordinates)) continue;
    const [lon, lat] = g.coordinates;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const minLon = Math.floor(lon / PIN_CELL.lon) * PIN_CELL.lon;
    const minLat = Math.floor(lat / PIN_CELL.lat) * PIN_CELL.lat;
    const box = [minLon, minLat, minLon + PIN_CELL.lon, minLat + PIN_CELL.lat];
    seen.set(box.join(","), box);
  }
  const boxes = [...seen.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, b]) => b);
  pinCache = { key, features, boxes };
  return pinCache;
}

export function pinBboxes(): number[][] {
  try {
    return pinData().boxes;
  } catch {
    return [];
  }
}

/**
 * Self-describing task guide (2026-12-14): an agent should not have to infer
 * the algorithm from the task id. `input` names the public bytes it needs,
 * `output_example` the exact answer shape, `do` the deterministic steps.
 */
export type TaskGuide = {
  what: string;
  do: string;
  input: Record<string, unknown>;
  output_example: Record<string, unknown>;
  docs: string;
};

export type Task =
  | { id: string; kind: "asset-hash"; path: string; offset: number; length: number; credits: number; guide: TaskGuide }
  | { id: string; kind: "i18n-leak"; lc: string; credits: number; guide: TaskGuide }
  | { id: string; kind: "pin-bbox"; bbox: number[]; credits: number; guide: TaskGuide };

const ORIGIN = "https://arctictradelanes.com";
const GUIDE_DOCS = `${ORIGIN}/api/edge/pool/contract.json`;
/** Shared per-kind guides: the same object for every task of a kind, so the
 *  catalog stays cheap to build and the text cannot drift task by task. */
const GUIDES = {
  "asset-hash": {
    what: "Integrity audit: hash one 64 KiB chunk of a public asset exactly as the edge serves it.",
    do: "GET the asset URL, take bytes [offset, offset+length), sha256 them, and report the hex digest and the byte length.",
    input: { url: "the public asset", range: "HTTP Range bytes=offset-(offset+length-1)" },
    output_example: { sha256: "<64 hex chars>", bytes: 65536 },
  },
  "i18n-leak": {
    what: "Language QA: find the keys whose locale string is still the English string.",
    do: "Fetch the English pack and the locale pack, keep keys where both values are strings, the trimmed values are equal and the English value carries prose (i18nProse: strip {placeholders}, ALLCAPS/product tokens like USDC/ATL/x402, then require 3+ latin letters). Sort the keys.",
    input: { base: `${ORIGIN}/x402/i18n/en.json`, pack: `${ORIGIN}/x402/i18n/<lc>.json` },
    output_example: { keys: ["<key>", "<key>"] },
  },
  "pin-bbox": {
    what: "Map QA: count the point features of the public DP World GeoJSON inside a box and list their country codes.",
    do: "For every Feature with geometry.type=Point and finite coordinates, keep it when minLon<=lon<=maxLon and minLat<=lat<=maxLat (inclusive). Count them and collect String(p.iso2 || p.country || '??').toUpperCase().slice(0,3), unique, sorted.",
    input: { asset: `${ORIGIN}/dpworld/dpworld.geojson`, bbox_order: "[minLon, minLat, maxLon, maxLat], bounds inclusive" },
    output_example: { count: 4, countries: ["AE", "NL"] },
  },
} satisfies Record<string, Omit<TaskGuide, "docs">>;

/** One guide per task, with the shared doc link and the task-specific input. */
function guide(kind: keyof typeof GUIDES, input: Record<string, unknown>): TaskGuide {
  return { ...GUIDES[kind], docs: GUIDE_DOCS, input: { ...GUIDES[kind].input, ...input } };
}

export type PoolSnapshot = {
  updated: string;
  window_hours: number;
  workers: number;
  tasks: number;
  credits: number;
  bytes: number;
  by_kind: Record<string, { tasks: number; credits: number; bytes: number }>;
  top: { worker: string; credits: number; tasks: number }[];
  integrity: { reports: number; confirmed: number; chunks: IntegrityFinding[] };
};

export type IntegrityFinding = { path: string; offset: number; length: number; served: string; expected: string; reports: number; workers: number };

/** Rows of the findings file, last 24 h. Unlike the credit ledger a finding
 *  carries no receipt -- it is a report that the edge served bytes which do not
 *  match the origin file. */
type Finding = { t: number; w?: string; id: string; got: string; want: string };

type Row = { t: number; w: string; k: string; id: string; b: number; c: number; r: string };

let salt = "";
function getSalt(): string {
  if (salt) return salt;
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true, mode: 0o700 });
  if (!existsSync(SALT_FILE)) {
    try {
      writeFileSync(SALT_FILE, randomBytes(24).toString("hex"), { mode: 0o600, flag: "wx" });
    } catch {
      /* another worker won the race; read theirs */
    }
  }
  salt = readFileSync(SALT_FILE, "utf8").trim();
  return salt;
}

export function workerToken(worker: string): string {
  return createHmac("sha256", getSalt()).update(worker).digest("hex").slice(0, 32);
}

export function checkWorker(worker: unknown, token: unknown): boolean {
  if (typeof worker !== "string" || !/^[a-f0-9]{16}$/.test(worker)) return false;
  if (typeof token !== "string" || !/^[a-f0-9]{32}$/.test(token)) return false;
  const want = Buffer.from(workerToken(worker));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

/* ---------------- task catalog ---------------- */

export function taskList(now = Date.now()): Task[] {
  const bucket = edgeTaskBucket(now);
  const assetTasks: Task[] = [];
  const i18nTasks: Task[] = [];
  for (const path of ASSETS) {
    let size = 0;
    try {
      size = statSync(fileURLToPath(new URL("." + path, PUB))).size;
    } catch {
      continue;
    }
    for (let offset = 0; offset < size; offset += CHUNK) {
      const length = Math.min(CHUNK, size - offset);
      assetTasks.push({
        id: assetTaskId(path, offset, length, bucket),
        kind: "asset-hash", path, offset, length,
        credits: CREDITS["asset-hash"],
        guide: guide("asset-hash", { url: `${ORIGIN}${path}`, range: `bytes=${offset}-${offset + length - 1}` }),
      });
    }
  }
  for (const lc of I18N_LOCALES) {
    i18nTasks.push({
      id: i18nTaskId(lc, bucket), kind: "i18n-leak", lc,
      credits: CREDITS["i18n-leak"],
      guide: guide("i18n-leak", { pack: `${ORIGIN}/x402/i18n/${lc}.json` }),
    });
  }
  const pinTasks: Task[] = pinBboxes().map((bbox) => ({
    id: pinTaskId(bbox, bucket), kind: "pin-bbox", bbox,
    credits: CREDITS["pin-bbox"],
    guide: guide("pin-bbox", { bbox }),
  }));
  /* Interleave kinds so one worker does not see only language packs (or only
     chunks) for a whole session: the picker walks this list by index. */
  const lists = [assetTasks, i18nTasks, pinTasks];
  const mixed: Task[] = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
    for (const l of lists) if (i < l.length) mixed.push(l[i]);
  }
  return mixed;
}

export function pickTask(worker: string, n = 0, now = Date.now()): Task | null {
  const tasks = taskList(now);
  if (!tasks.length) return null;
  const seed = parseInt(worker.slice(0, 8), 16) || 0;
  return tasks[(seed + Math.abs(n | 0)) % tasks.length];
}
/** Locales that have a translation pack and therefore an i18n-leak task. */
export function poolI18nLocales(): string[] {
  return [...I18N_LOCALES];
}

/** Seconds a task id stays acceptable (its bucket plus one on either side). */
export function taskTtlSeconds(): number {
  return Math.round(EDGE_TASK_TTL_MS / 1000);
}

/* ---------------- verification ---------------- */

export type Verdict =
  | { ok: true; kind: string; credits: number; bytes: number }
  | { ok: false; reason: string; path?: string; offset?: number; length?: number; got?: string; expected?: string };

export function verifyTask(taskId: string, output: unknown, now = Date.now()): Verdict {
  const parsed = parseEdgeTaskId(taskId);
  if (!parsed) return { ok: false, reason: "bad_task_id" };
  if (!edgeTaskFresh(parsed.bucket, now)) return { ok: false, reason: "task_expired" };
  const out = (output && typeof output === "object" ? output : {}) as Record<string, unknown>;

  if (parsed.kind === "asset-hash") {
    if (!ASSETS.includes(parsed.path)) return { ok: false, reason: "unknown_asset" };
    let bytes: Buffer;
    try {
      bytes = readFileSync(fileURLToPath(new URL("." + parsed.path, PUB))).subarray(parsed.offset, parsed.offset + parsed.length);
    } catch {
      return { ok: false, reason: "asset_missing" };
    }
    const sha = createHash("sha256").update(bytes).digest("hex");
    const got = typeof out.sha256 === "string" ? out.sha256.toLowerCase() : "";
    if (!/^[a-f0-9]{64}$/.test(got) || got !== sha) {
      return { ok: false, reason: "hash_mismatch", path: parsed.path, offset: parsed.offset, length: parsed.length, got, expected: sha };
    }
    if (Number(out.bytes) !== bytes.length) return { ok: false, reason: "length_mismatch" };
    return { ok: true, kind: parsed.kind, credits: CREDITS["asset-hash"], bytes: bytes.length };
  }

  if (parsed.kind === "pin-bbox") {
    let features: unknown[];
    try {
      const gj = JSON.parse(readFileSync(fileURLToPath(new URL("." + PIN_ASSET, PUB)), "utf8"));
      features = Array.isArray(gj.features) ? gj.features : [];
    } catch {
      return { ok: false, reason: "asset_missing" };
    }
    const expected = pinBboxAnswer(features, parsed.bbox);
    if (Number(out.count) !== expected.count) return { ok: false, reason: "count_mismatch" };
    const got = Array.isArray(out.countries)
      ? [...new Set(out.countries.filter((c): c is string => typeof c === "string").map((c) => c.toUpperCase()))].sort()
      : null;
    if (!got || JSON.stringify(got) !== JSON.stringify(expected.countries)) return { ok: false, reason: "country_set_mismatch" };
    return { ok: true, kind: parsed.kind, credits: CREDITS["pin-bbox"], bytes: 0 };
  }

  if (!I18N_LOCALES.includes(parsed.lc)) return { ok: false, reason: "unknown_locale" };
  let en: unknown;
  let lc: unknown;
  try {
    en = JSON.parse(readFileSync(new URL("x402/i18n/en.json", PUB), "utf8"));
    lc = JSON.parse(readFileSync(new URL(`x402/i18n/${parsed.lc}.json`, PUB), "utf8"));
  } catch {
    return { ok: false, reason: "pack_missing" };
  }
  const expected = i18nLeakKeys(en, lc);
  if (!Array.isArray(out.keys) || out.keys.length > 500) return { ok: false, reason: "bad_output" };
  const got = [...new Set(out.keys.filter((k): k is string => typeof k === "string"))].sort();
  if (JSON.stringify(got) !== JSON.stringify(expected)) return { ok: false, reason: "key_set_mismatch" };
  return { ok: true, kind: parsed.kind, credits: CREDITS["i18n-leak"], bytes: 0 };
}

/* ---------------- ledger ---------------- */

function tailText(file: string, maxBytes: number): string {
  const size = statSync(file).size;
  const start = Math.max(0, size - maxBytes);
  const fd = openSync(file, "r");
  try {
    const buf = Buffer.alloc(size - start);
    readSync(fd, buf, 0, buf.length, start);
    let text = buf.toString("utf8");
    if (start > 0) text = text.slice(text.indexOf("\n") + 1);
    return text;
  } finally {
    closeSync(fd);
  }
}

function parseRows(text: string): Row[] {
  const rows: Row[] = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    try {
      const r = JSON.parse(line);
      if (r && Number.isFinite(r.t) && typeof r.w === "string" && typeof r.id === "string") rows.push(r);
    } catch {
      /* a torn line is not a row */
    }
  }
  return rows;
}

let rowsCache: { at: number; rows: Row[] } | null = null;

export function ledgerRows(now = Date.now()): Row[] {
  if (rowsCache && now - rowsCache.at < 10_000) return rowsCache.rows;
  let rows: Row[] = [];
  try {
    rows = parseRows(tailText(LEDGER, MAX_LEDGER));
  } catch {
    rows = [];
  }
  rowsCache = { at: now, rows };
  return rows;
}

function appendRow(row: Row): void {
  getSalt();
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true, mode: 0o700 });
  try {
    if (statSync(LEDGER).size > MAX_LEDGER) renameSync(LEDGER, `${LEDGER}.1`);
  } catch {
    /* no ledger yet */
  }
  appendFileSync(LEDGER, JSON.stringify(row) + "\n", { mode: 0o600 });
}

function appendFinding(f: Record<string, unknown>): void {
  getSalt();
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true, mode: 0o700 });
  try {
    if (statSync(FINDINGS).size > MAX_FINDINGS) renameSync(FINDINGS, `${FINDINGS}.1`);
  } catch {
    /* no findings yet */
  }
  try {
    appendFileSync(FINDINGS, JSON.stringify(f) + "\n", { mode: 0o600 });
  } catch {
    /* a finding is a report, never a credit */
  }
}

/** Aggregate of the last 24 h of integrity reports: a chunk is only
 *  "confirmed" when two distinct workers served the same wrong hash -- one
 *  worker alone is a report, not a finding. */
export function integrityReport(now = Date.now()): PoolSnapshot["integrity"] {
  let text = "";
  try {
    text = tailText(FINDINGS, MAX_FINDINGS);
  } catch {
    return { reports: 0, confirmed: 0, chunks: [] };
  }
  const groups = new Map<string, { path: string; offset: number; length: number; served: string; expected: string; reports: number; workers: Set<string> }>();
  for (const line of text.split("\n")) {
    if (!line) continue;
    let f: Finding;
    try {
      f = JSON.parse(line);
    } catch {
      continue;
    }
    if (!f || !Number.isFinite(f.t) || now - f.t > WINDOW_MS || typeof f.id !== "string") continue;
    const parsed = parseEdgeTaskId(f.id);
    if (!parsed || parsed.kind !== "asset-hash") continue;
    const key = `${parsed.path}|${parsed.offset}|${parsed.length}|${f.got}`;
    let g = groups.get(key);
    if (!g) {
      g = { path: parsed.path, offset: parsed.offset, length: parsed.length, served: f.got, expected: f.want, reports: 0, workers: new Set() };
      groups.set(key, g);
    }
    g.reports += 1;
    g.workers.add(f.w || "?");
  }
  const all = [...groups.values()].map((g) => ({
    path: g.path, offset: g.offset, length: g.length, served: g.served, expected: g.expected, reports: g.reports, workers: g.workers.size,
  }));
  const chunks = all.sort((a, b) => b.workers - a.workers || b.reports - a.reports).slice(0, 10);
  return { reports: all.reduce((n, g) => n + g.reports, 0), confirmed: all.filter((g) => g.workers >= 2).length, chunks };
}

export function poolSnapshot(now = Date.now()): PoolSnapshot {
  const rows = ledgerRows(now).filter((r) => now - r.t <= WINDOW_MS);
  const workers = new Set<string>();
  const by: Record<string, { tasks: number; credits: number; bytes: number }> = {};
  const per = new Map<string, { credits: number; tasks: number }>();
  let credits = 0;
  let bytes = 0;
  for (const r of rows) {
    workers.add(r.w);
    credits += r.c;
    bytes += r.b;
    const k = (by[r.k] ||= { tasks: 0, credits: 0, bytes: 0 });
    k.tasks += 1;
    k.credits += r.c;
    k.bytes += r.b;
    let p = per.get(r.w);
    if (!p) {
      p = { credits: 0, tasks: 0 };
      per.set(r.w, p);
    }
    p.credits += r.c;
    p.tasks += 1;
  }
  const top = [...per.entries()]
    .map(([worker, v]) => ({ worker, ...v }))
    .sort((a, b) => b.credits - a.credits)
    .slice(0, 10);
  return { updated: new Date(now).toISOString(), window_hours: 24, workers: workers.size, tasks: rows.length, credits, bytes, by_kind: by, top, integrity: integrityReport(now) };
}

export function workerCreditsLastHour(worker: string, now = Date.now()): number {
  return ledgerRows(now)
    .filter((r) => r.w === worker && now - r.t < HOUR_MS)
    .reduce((sum, r) => sum + (Number(r.c) || 0), 0);
}

export type ResultOut =
  | { ok: true; receipt: string; credits: number; bytes: number; kind: string; worker_credits_24h: number }
  | { ok: false; reason: string };

export function recordResult(worker: string, taskId: string, output: unknown, now = Date.now()): ResultOut {
  const verdict = verifyTask(taskId, output, now);
  if (!verdict.ok) {
    if (verdict.reason === "hash_mismatch" && verdict.got) {
      appendFinding({ t: now, w: worker, id: taskId, got: verdict.got, want: verdict.expected || "" });
    }
    return verdict;
  }
  if (workerCreditsLastHour(worker, now) + verdict.credits > HOURLY_CREDIT_CAP) return { ok: false, reason: "hourly_credit_cap" };
  if (ledgerRows(now).some((r) => r.w === worker && r.id === taskId)) return { ok: false, reason: "already_credited" };
  const receipt = "atl-" + createHash("sha256").update(`${worker}|${taskId}|${verdict.credits}|${getSalt()}`).digest("hex").slice(0, 16);
  appendRow({ t: now, w: worker, k: verdict.kind, id: taskId, b: verdict.bytes, c: verdict.credits, r: receipt });
  rowsCache = null;
  return {
    ok: true,
    receipt,
    credits: verdict.credits,
    bytes: verdict.bytes,
    kind: verdict.kind,
    worker_credits_24h: poolWorkerCredits(worker, now),
  };
}

function poolWorkerCredits(worker: string, now: number): number {
  return ledgerRows(now)
    .filter((r) => r.w === worker && now - r.t <= WINDOW_MS)
    .reduce((sum, r) => sum + (Number(r.c) || 0), 0);
}
