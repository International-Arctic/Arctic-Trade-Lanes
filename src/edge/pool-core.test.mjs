import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assetTaskId, edgeTaskBucket, i18nLeakKeys, i18nTaskId, pinBboxAnswer, pinTaskId,
} from "../../public/edge/edge-core.mjs";

process.env.ATL_EDGE_POOL_DIR = mkdtempSync(join(tmpdir(), "atl-pool-"));
const pool = await import("./poolCore");

const PUB = new URL("../../public/", import.meta.url);
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

describe("task catalog", () => {
  test("lists unique asset and i18n tasks, alternating kinds", () => {
    const tasks = pool.taskList();
    expect(tasks.length).toBeGreaterThan(10);
    expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
    expect(tasks.some((t) => t.kind === "asset-hash")).toBe(true);
    expect(tasks.some((t) => t.kind === "i18n-leak")).toBe(true);
    expect(tasks.some((t) => t.kind === "pin-bbox")).toBe(true);
    expect(tasks[0].kind).not.toBe(tasks[1].kind);
  });

  test("picks deterministically per worker and step", () => {
    const a = pool.pickTask("0123456789abcdef", 3);
    const b = pool.pickTask("0123456789abcdef", 3);
    expect(a.id).toBe(b.id);
    expect(pool.pickTask("0123456789abcdef", 4).id).not.toBe(a.id);
  });
});

describe("verification", () => {
  test("accepts the exact asset chunk hash and rejects tampering", () => {
    const path = "/llms.txt";
    const bytes = readFileSync(new URL("." + path, PUB));
    const length = Math.min(4096, bytes.length);
    const id = assetTaskId(path, 0, length, edgeTaskBucket());
    const good = { sha256: sha(bytes.subarray(0, length)), bytes: length };
    expect(pool.verifyTask(id, good)).toEqual({ ok: true, kind: "asset-hash", credits: 2, bytes: length });
    expect(pool.verifyTask(id, { ...good, sha256: "0".repeat(64) })).toMatchObject({ ok: false, reason: "hash_mismatch", path, offset: 0, length });
    expect(pool.verifyTask(id, { ...good, bytes: length - 1 })).toEqual({ ok: false, reason: "length_mismatch" });
  });

  test("rejects unknown assets, traversal and expired buckets", () => {
    const bucket = edgeTaskBucket();
    expect(pool.verifyTask(assetTaskId("/etc/passwd", 0, 8, bucket), {}).ok).toBe(false);
    expect(pool.verifyTask(assetTaskId("/../server.ts", 0, 8, bucket), {}).ok).toBe(false);
    expect(pool.verifyTask(assetTaskId("/llms.txt", 0, 8, bucket - 5), {}).reason).toBe("task_expired");
    expect(pool.verifyTask("i18n-leak|zz|" + bucket, { keys: [] }).reason).toBe("unknown_locale");
  });

  test("accepts exactly the pin count and country set of a bbox", () => {
    const bbox = pool.pinBboxes()[0];
    const features = JSON.parse(readFileSync(new URL("dpworld/dpworld.geojson", PUB), "utf8")).features;
    const expected = pinBboxAnswer(features, bbox);
    const id = pinTaskId(bbox, edgeTaskBucket());
    expect(pool.verifyTask(id, expected)).toEqual({ ok: true, kind: "pin-bbox", credits: 3, bytes: 0 });
    expect(pool.verifyTask(id, { ...expected, count: expected.count + 1 }).reason).toBe("count_mismatch");
    expect(pool.verifyTask(id, { ...expected, countries: [...expected.countries, "ZZZ"] }).reason).toBe("country_set_mismatch");
    expect(pool.verifyTask(pinTaskId(bbox, edgeTaskBucket() - 5), expected).reason).toBe("task_expired");
  });

  test("records a finding, never a credit, when a chunk hash does not match", () => {
    const path = "/llms.txt";
    const bytes = readFileSync(new URL("." + path, PUB));
    const length = Math.min(64, bytes.length);
    const id = assetTaskId(path, 0, length, edgeTaskBucket());
    const worker = "0011223344556677";
    const wrong = "0".repeat(64);
    const res = pool.recordResult(worker, id, { sha256: wrong, bytes: length });
    expect(res).toMatchObject({ ok: false, reason: "hash_mismatch" });
    const rep = pool.integrityReport();
    const chunk = rep.chunks.find((c) => c.path === path && c.served === wrong);
    expect(chunk).toMatchObject({ offset: 0, length, reports: 1, workers: 1 });
    expect(rep.confirmed).toBe(0);
    pool.recordResult("8899aabbccddeeff", id, { sha256: wrong, bytes: length });
    expect(pool.integrityReport().chunks.find((c) => c.served === wrong).workers).toBe(2);
    expect(pool.integrityReport().confirmed).toBe(1);
  });

  test("accepts exactly the leaked key set of a language pack", () => {
    const en = JSON.parse(readFileSync(new URL("x402/i18n/en.json", PUB), "utf8"));
    const lc = JSON.parse(readFileSync(new URL("x402/i18n/ru.json", PUB), "utf8"));
    const id = i18nTaskId("ru", edgeTaskBucket());
    const expected = i18nLeakKeys(en, lc);
    expect(pool.verifyTask(id, { keys: expected }).ok).toBe(true);
    expect(pool.verifyTask(id, { keys: [...expected, "not_a_key"] }).reason).toBe("key_set_mismatch");
    expect(pool.verifyTask(id, { keys: expected.slice(1) }).ok).toBe(expected.length === 0);
  });
});

describe("ledger", () => {
  test("issues a token, credits once and publishes the snapshot", () => {
    const worker = "fedcba9876543210";
    const token = pool.workerToken(worker);
    expect(pool.checkWorker(worker, token)).toBe(true);
    expect(pool.checkWorker(worker, token.replace(/^./, (ch) => (ch === "a" ? "b" : "a")))).toBe(false);

    const task = pool.taskList().find((t) => t.kind === "i18n-leak");
    const en = JSON.parse(readFileSync(new URL("x402/i18n/en.json", PUB), "utf8"));
    const lc = JSON.parse(readFileSync(new URL(`x402/i18n/${task.lc}.json`, PUB), "utf8"));
    const out = { keys: i18nLeakKeys(en, lc) };

    const first = pool.recordResult(worker, task.id, out);
    expect(first.ok).toBe(true);
    expect(first.receipt).toMatch(/^atl-[a-f0-9]{16}$/);
    expect(first.credits).toBe(5);
    expect(pool.recordResult(worker, task.id, out)).toEqual({ ok: false, reason: "already_credited" });

    const snap = pool.poolSnapshot();
    expect(snap.workers).toBeGreaterThanOrEqual(1);
    expect(snap.tasks).toBeGreaterThanOrEqual(1);
    expect(snap.by_kind["i18n-leak"].credits).toBeGreaterThanOrEqual(5);
  });
});
