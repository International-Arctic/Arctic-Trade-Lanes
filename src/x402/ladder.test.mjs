import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* The pass ledger and secret are process-global at import time, so the test
 * points them at a throwaway dir before the module loads -- a test must never
 * spend runs from the production ledger. */
const dir = mkdtempSync(join(tmpdir(), "atl-passes-"));
process.env.ATL_X402_DEMAND_DIR = dir;
process.env.ATL_PASS_SECRET = "test-secret-not-the-real-one";

const { ladderRows, ladderSkus, nextSku, paymentHeader, savingsPct, singleSku, skuById, skuForAmount, unitPriceUsdc } = await import("./catalog");
const { consumePass, decodePass, encodePass, issuePass, passRemaining } = await import("./passes");

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("price ladder", () => {
  test("ids are unique and every row is a real product", () => {
    const rows = ladderSkus();
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    for (const r of rows) {
      expect(r.price).toBeGreaterThan(0);
      expect(r.runs).toBeGreaterThanOrEqual(1);
      expect(r.name.length).toBeGreaterThan(0);
    }
  });

  test("the single run keeps the 5 USDC contract and is the dearest per run", () => {
    const one = singleSku();
    expect(one.price).toBe(5);
    expect(one.runs).toBe(1);
    for (const r of ladderSkus()) if (r.runs > 1) expect(unitPriceUsdc(r)).toBeLessThan(one.price);
  });

  test("savings are honest: pct matches price against runs at the single rate", () => {
    for (const r of ladderSkus()) {
      const expected = r.runs > 1 ? Math.round((1 - r.price / (5 * r.runs)) * 100) : 0;
      expect(savingsPct(r)).toBe(expected);
    }
  });

  test("an amount names a SKU exactly -- 50 is not a 5 USDC payment", () => {
    expect(skuForAmount("5")?.id).toBe("run-1");
    expect(skuForAmount(5)?.id).toBe("run-1");
    expect(skuForAmount("50")).toBeNull();
    expect(skuForAmount("5.5")).toBeNull();
    /* numeric equality, not a string prefix: "5.00" is the same amount, "50" is not */
    expect(skuForAmount("5.00")?.id).toBe("run-1");
    expect(skuForAmount("nope")).toBeNull();
    for (const r of ladderSkus()) expect(skuForAmount(r.price)?.id).toBe(r.id);
  });

  test("every header the ladder publishes is one the rail parses back", () => {
    const wallet = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";
    for (const r of ladderRows(wallet)) {
      expect(r.header).toBe(paymentHeader(wallet, r.price));
      const amount = r.header.split(":")[2];
      expect(skuForAmount(amount)?.id).toBe(r.id);
      expect(r.buy).toBe(`/x402/pay?sku=${encodeURIComponent(r.id)}`);
    }
  });

  test("the upsell walks up the ladder and stops at the top", () => {
    const rows = [...ladderSkus()].sort((a, b) => a.price - b.price);
    expect(nextSku(rows[0])?.id).toBe(rows[1].id);
    expect(nextSku(rows[rows.length - 1])).toBeNull();
  });

  test("skuById is exact", () => {
    expect(skuById("run-1")?.price).toBe(5);
    expect(skuById("no-such-sku")).toBeUndefined();
  });
});

describe("prepaid passes", () => {
  test("a pass round-trips through base64url with its fields intact", () => {
    const sku = skuById("run-5");
    const pass = issuePass(sku, 1_800_000_000_000);
    const back = decodePass(encodePass(pass), 1_800_000_000_001);
    expect(back).toMatchObject({ id: pass.id, sku: "run-5", runs: 5, expiresAt: pass.expiresAt });
  });

  test("editing the run count or the id breaks the signature", () => {
    const pass = issuePass(skuById("run-5"));
    expect(decodePass(encodePass({ ...pass, runs: 500 }))).toEqual({ ok: false, reason: "pass_bad_signature" });
    expect(decodePass(encodePass({ ...pass, id: "0123456789abcdef" }))).toEqual({ ok: false, reason: "pass_bad_signature" });
  });

  test("an expired pass is refused by name", () => {
    const pass = issuePass(skuById("run-5"), 1_000);
    expect(decodePass(encodePass(pass), pass.expiresAt + 1)).toEqual({ ok: false, reason: "pass_expired" });
  });

  test("garbage is unreadable, never a crash", () => {
    expect(decodePass("")).toEqual({ ok: false, reason: "pass_unreadable" });
    expect(decodePass("not-base64-json")).toEqual({ ok: false, reason: "pass_unreadable" });
    expect(decodePass(Buffer.from(JSON.stringify({ id: "short" })).toString("base64url"))).toEqual({ ok: false, reason: "pass_unreadable" });
  });

  test("a pass spends exactly the runs it was issued for, then is exhausted", () => {
    const sku = skuById("run-5");
    const token = encodePass(issuePass(sku));
    expect(passRemaining(token)).toBe(5);
    const left = [];
    for (let i = 0; i < 5; i += 1) {
      const r = consumePass(token);
      expect(r.ok).toBe(true);
      left.push(r.remaining);
    }
    expect(left).toEqual([4, 3, 2, 1, 0]);
    expect(consumePass(token)).toEqual({ ok: false, reason: "pass_exhausted" });
    expect(passRemaining(token)).toBe(0);
  });

  test("the ledger on disk is the record: one row per redeemed run, no buyer identity", () => {
    const sku = skuById("run-5");
    const pass = issuePass(sku);
    const token = encodePass(pass);
    consumePass(token);
    consumePass(token);
    const rows = readFileSync(join(dir, "x402-passes.ndjson"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((r) => r.id === pass.id);
    expect(rows.length).toBe(2);
    expect(Object.keys(rows[0]).sort()).toEqual(["id", "sku", "t"]);
  });

  test("two passes never share a ledger count", () => {
    const a = encodePass(issuePass(skuById("run-5")));
    const b = encodePass(issuePass(skuById("run-5")));
    consumePass(a);
    expect(passRemaining(a)).toBe(4);
    expect(passRemaining(b)).toBe(5);
  });
});
