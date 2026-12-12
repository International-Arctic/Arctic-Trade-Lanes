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
import { assetTaskId, edgeTaskBucket, edgeTaskFresh, i18nLeakKeys, i18nTaskId, parseEdgeTaskId } from "../../public/edge/edge-core.mjs";

const DIR = process.env.ATL_EDGE_POOL_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
const LEDGER = `${DIR}/edge-pool.ndjson`;
const SALT_FILE = `${DIR}/.edge-pool-salt`;
const PUB = new URL("../../public/", import.meta.url);

/** Tail window read from the ledger; older rows rotate to .1. */
const MAX_LEDGER = 8 * 1024 * 1024;
const CHUNK = 64 * 1024;
const WINDOW_MS = 24 * 3600 * 1000;
const HOUR_MS = 3600 * 1000;

export const CREDITS = { "asset-hash": 2, "i18n-leak": 5 } as const;
export const HOURLY_CREDIT_CAP = 300;

/** Public assets small enough to hand out chunk by chunk. */
const ASSETS = [
  "/llms.txt",
  "/manifest.webmanifest",
  "/slm/manifest.json",
  "/edge/edge-core.mjs",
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

export type Task =
  | { id: string; kind: "asset-hash"; path: string; offset: number; length: number; credits: number }
  | { id: string; kind: "i18n-leak"; lc: string; credits: number };

export type PoolSnapshot = {
  updated: string;
  window_hours: number;
  workers: number;
  tasks: number;
  credits: number;
  bytes: number;
  by_kind: Record<string, { tasks: number; credits: number; bytes: number }>;
  top: { worker: string; credits: number; tasks: number }[];
};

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
      assetTasks.push({ id: assetTaskId(path, offset, length, bucket), kind: "asset-hash", path, offset, length, credits: CREDITS["asset-hash"] });
    }
  }
  for (const lc of I18N_LOCALES) {
    i18nTasks.push({ id: i18nTaskId(lc, bucket), kind: "i18n-leak", lc, credits: CREDITS["i18n-leak"] });
  }
  /* Interleave kinds so one worker does not see only language packs (or only
     chunks) for a whole session: the picker walks this list by index. */
  const assets = assetTasks;
  const packs = i18nTasks;
  const mixed: Task[] = [];
  for (let i = 0; i < Math.max(assets.length, packs.length); i++) {
    if (i < assets.length) mixed.push(assets[i]);
    if (i < packs.length) mixed.push(packs[i]);
  }
  return mixed;
}

export function pickTask(worker: string, n = 0, now = Date.now()): Task | null {
  const tasks = taskList(now);
  if (!tasks.length) return null;
  const seed = parseInt(worker.slice(0, 8), 16) || 0;
  return tasks[(seed + Math.abs(n | 0)) % tasks.length];
}

/* ---------------- verification ---------------- */

export type Verdict =
  | { ok: true; kind: string; credits: number; bytes: number }
  | { ok: false; reason: string };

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
    if (!/^[a-f0-9]{64}$/.test(got) || got !== sha) return { ok: false, reason: "hash_mismatch" };
    if (Number(out.bytes) !== bytes.length) return { ok: false, reason: "length_mismatch" };
    return { ok: true, kind: parsed.kind, credits: CREDITS["asset-hash"], bytes: bytes.length };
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
  return { updated: new Date(now).toISOString(), window_hours: 24, workers: workers.size, tasks: rows.length, credits, bytes, by_kind: by, top };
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
  if (!verdict.ok) return verdict;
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
