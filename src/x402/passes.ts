/**
 * Prepaid x402 passes (2026-12-16).
 *
 * A multi-run SKU is paid once on Base and redeemed run by run. The pass is a
 * bearer token: base64url JSON carrying the SKU, the run count, an issue and
 * expiry time, and an HMAC over all of it. The server can verify a pass without
 * storing it, and a redemption ledger in the private intake dir stops a pass
 * from being spent more than the runs it was issued for.
 *
 * No buyer identity is stored: rows carry the pass id, the SKU and a time, the
 * same privacy posture as the demand log.
 */
import { createHmac, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { skuById, type LadderSku } from "./catalog";

/* Resolved per call, not at import: the test suite points ATL_X402_DEMAND_DIR
   at a throwaway dir after another test file has already loaded this module. */
function intakeDir(): string {
  return process.env.ATL_X402_DEMAND_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
}
function passLog(): string {
  return `${intakeDir()}/x402-passes.ndjson`;
}
function secretFile(): string {
  return `${intakeDir()}/.x402-pass-secret`;
}

export type Pass = { id: string; sku: string; runs: number; issuedAt: number; expiresAt: number; sig: string };
export type Redemption = { ok: true; sku: string; remaining: number } | { ok: false; reason: string };

let secretCache: string | null = null;
function secret(): string {
  if (secretCache) return secretCache;
  if (process.env.ATL_PASS_SECRET) return (secretCache = process.env.ATL_PASS_SECRET);
  try {
    const fromFile = readFileSync(secretFile(), "utf8").trim();
    if (fromFile) return (secretCache = fromFile);
  } catch {
    /* first use: mint below */
  }
  const fresh = randomBytes(32).toString("hex");
  try {
    if (!existsSync(intakeDir())) mkdirSync(intakeDir(), { recursive: true, mode: 0o700 });
    writeFileSync(secretFile(), fresh + "\n", { mode: 0o600 });
  } catch {
    /* an unwritable dir still signs for this process's lifetime */
  }
  return (secretCache = fresh);
}

function sign(id: string, sku: string, runs: number, expiresAt: number): string {
  return createHmac("sha256", secret()).update(`${id}|${sku}|${runs}|${expiresAt}`).digest("hex").slice(0, 32);
}

export function issuePass(sku: LadderSku, now = Date.now()): Pass {
  const id = randomBytes(8).toString("hex");
  const expiresAt = now + (sku.days || 365) * 864e5;
  return { id, sku: sku.id, runs: sku.runs, issuedAt: now, expiresAt, sig: sign(id, sku.id, sku.runs, expiresAt) };
}

export function encodePass(p: Pass): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}

export function decodePass(token: string, now = Date.now()): Pass | Redemption {
  let p: Pass;
  try {
    p = JSON.parse(Buffer.from(String(token || ""), "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "pass_unreadable" };
  }
  if (!p || typeof p.id !== "string" || !/^[0-9a-f]{16}$/.test(p.id)) return { ok: false, reason: "pass_unreadable" };
  if (!skuById(p.sku) || !Number.isInteger(p.runs) || p.runs < 1 || !Number.isFinite(p.expiresAt)) return { ok: false, reason: "pass_unreadable" };
  if (sign(p.id, p.sku, p.runs, p.expiresAt) !== p.sig) return { ok: false, reason: "pass_bad_signature" };
  if (p.expiresAt <= now) return { ok: false, reason: "pass_expired" };
  return p;
}

type LedgerRow = { t: number; id: string; sku: string };
const consumed = new Map<string, number>();
let ledgerKey = "";

function loadConsumed(): Map<string, number> {
  let key = "none";
  try {
    const st = statSync(passLog());
    key = `${st.size}:${st.mtimeMs}`;
  } catch {
    consumed.clear();
    ledgerKey = "none";
    return consumed;
  }
  if (key === ledgerKey) return consumed;
  consumed.clear();
  let text = "";
  try {
    text = readFileSync(passLog(), "utf8");
  } catch {
    return consumed;
  }
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line) as LedgerRow;
      if (row && typeof row.id === "string") consumed.set(row.id, (consumed.get(row.id) || 0) + 1);
    } catch {
      /* a torn line is one lost count, never a crash on the paid path */
    }
  }
  ledgerKey = key;
  return consumed;
}

function record(p: Pass, now: number): void {
  const counts = loadConsumed();
  counts.set(p.id, (counts.get(p.id) || 0) + 1);
  try {
    if (!existsSync(intakeDir())) mkdirSync(intakeDir(), { recursive: true, mode: 0o700 });
    appendFileSync(passLog(), JSON.stringify({ t: now, id: p.id, sku: p.sku }) + "\n", { mode: 0o600 });
  } catch {
    /* the in-memory count still holds for this process */
  }
}

/** Spend one run of a pass; the ledger (in memory + append-only file) enforces the count. */
export function consumePass(token: string, now = Date.now()): Redemption {
  const decoded = decodePass(token, now);
  if ("ok" in decoded) return decoded;
  const used = loadConsumed().get(decoded.id) || 0;
  const remaining = decoded.runs - used;
  if (remaining <= 0) return { ok: false, reason: "pass_exhausted" };
  record(decoded, now);
  return { ok: true, sku: decoded.sku, remaining: remaining - 1 };
}

/** Runs left on a pass without spending one (status displays). */
export function passRemaining(token: string, now = Date.now()): number | null {
  const decoded = decodePass(token, now);
  if ("ok" in decoded) return null;
  return Math.max(0, decoded.runs - (loadConsumed().get(decoded.id) || 0));
}
