import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.ATL_EDGE_POOL_DIR = mkdtempSync(join(tmpdir(), "atl-contract-"));
const { contributeContract, languageCatalog, WANTED_PACKS } = await import("./poolContract");
const { HOME_LOCALES } = await import("../home/homeExtras");
const { CREDITS } = await import("./poolCore");

describe("agent contribution contract", () => {
  const c = contributeContract();

  test("is one complete, self-describing document", () => {
    expect(c.name).toContain("Contribution Contract");
    expect(c.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(c.principle).toContain("Win-win");
    expect(c.quickstart.map((s) => s.step)).toEqual([1, 2, 3, 4]);
    expect(c.schemas.join_request).toBeTruthy();
    expect(c.schemas.result_response).toBeTruthy();
    expect(c.tools.mcp).toBe("https://arctictradelanes.com/mcp");
    expect(c.tools.openapi).toBe("https://arctictradelanes.com/openapi.json");
  });

  test("every task kind carries its credit value and the same guide the pool issues", () => {
    expect(c.task_kinds.map((t) => t.kind)).toEqual(["asset-hash", "i18n-leak", "pin-bbox"]);
    for (const t of c.task_kinds) {
      expect(t.credits).toBe(CREDITS[t.kind]);
      expect(t.output).toBeTruthy();
      expect(t.example).toBeTruthy();
      expect(t.available_now).toBeGreaterThanOrEqual(0);
    }
    const sum = c.task_kinds.reduce((s, t) => s + t.available_now, 0);
    expect(sum).toBe(c.pool_available.total);
  });

  test("the edge-pool channel states the win on both sides and the privacy terms", () => {
    const edge = c.channels.find((x) => x.id === "edge-pool");
    expect(edge.endpoints.map((e) => e.path)).toContain("/api/edge/pool/join");
    expect(edge.win.contributor.length).toBeGreaterThan(20);
    expect(edge.win.project.length).toBeGreaterThan(20);
    expect(edge.privacy).toContain("No IP");
    expect(edge.verification).toContain("recomputes");
    expect(edge.limits.hourly_credit_cap).toBeGreaterThan(0);
  });

  test("every served locale is listed with its native name and its own pages", () => {
    const langs = languageCatalog();
    expect(langs.length).toBe(HOME_LOCALES.length);
    expect(langs[0]).toMatchObject({ code: "en", native: "English", home: "/", contribute: "/contribute" });
    const ja = langs.find((l) => l.code === "ja");
    expect(ja.native).toBe("日本語");
    expect(ja.contribute).toBe("/ja/contribute");
    expect(ja.edge).toBe("/ja/edge");
    expect(ja.pool_i18n_task).toBe(true);
    for (const l of langs) expect(l.native.length).toBeGreaterThan(1);
    expect(WANTED_PACKS.map((w) => w.code)).toEqual(["kl", "se", "iu"]);
  });

  test("the pool block is the same public snapshot the pool endpoint serves", () => {
    expect(c.pool.window_hours).toBe(24);
    expect(c.pool_available.by_kind["i18n-leak"]).toBe(c.languages.filter((l) => l.pool_i18n_task).length);
  });
});
