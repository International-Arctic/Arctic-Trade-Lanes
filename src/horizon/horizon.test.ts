import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CATEGORY_LABEL, horizonByYear, horizonEntries, horizonForFund, horizonJson } from "./horizon";

const DATA = JSON.parse(readFileSync(new URL("../../data/arctic-horizon.json", import.meta.url), "utf8")) as {
  schema: string;
  window: { from: number; to: number };
  entries: { id: string; cat: string; date: string; precision: string; date_end?: string; status: string; countries: string[]; funds: string[]; sources: string[] }[];
};

const CATS = new Set(["icebreaker", "route", "financial", "liquidity"]);
const FUND_IDS = new Set(
  [
    "ARC-FUND-001", "ARC-FUND-002", "ARC-FUND-003", "ARC-FUND-004", "ARC-FUND-005", "ARC-FUND-006", "ARC-FUND-007", "ARC-FUND-008",
    "ARC-FUND-009", "ARC-FUND-010", "ARC-FUND-011", "ARC-FUND-012", "ARC-FUND-013", "ARC-FUND-014", "ARC-FUND-015", "ARC-FUND-016",
    "ARC-FUND-017", "ARC-FUND-018", "ARC-FUND-019", "ARC-FUND-020", "ARC-FUND-021", "ARC-FUND-022", "ARC-FUND-023", "ARC-FUND-024",
    "ARC-FUND-025", "ARC-FUND-026", "ARC-FUND-027", "ARC-FUND-028", "ARC-FUND-029", "ARC-FUND-030", "ARC-FUND-031", "ARC-FUND-032",
    "ARC-FUND-033", "ARC-FUND-034", "ARC-FUND-035", "ARC-FUND-036", "ARC-FUND-037", "ARC-FUND-038", "ARC-FUND-039", "ARC-FUND-040",
    "ARC-FUND-041", "ARC-FUND-042", "ARC-FUND-043", "ARC-FUND-044", "ARC-FUND-045", "ARC-FUND-046", "ARC-FUND-047", "ARC-FUND-048",
  ],
);

describe("arctic horizon data", () => {
  test("schema and window", () => {
    expect(DATA.schema).toBe("atl-arctic-horizon/1");
    expect(DATA.window).toEqual({ from: 2026, to: 2036 });
    expect(DATA.entries.length).toBeGreaterThanOrEqual(25);
  });

  test("every entry is a sourced, dated, in-window event", () => {
    const ids = new Set<string>();
    for (const e of DATA.entries) {
      expect(e.id).toMatch(/^HZ-[A-Z0-9-]+$/);
      expect(ids.has(e.id)).toBe(false);
      ids.add(e.id);
      expect(CATS.has(e.cat)).toBe(true);
      expect(["day", "month", "year"]).toContain(e.precision);
      expect(e.date).toMatch(/^\d{4}(-\d{2}){0,2}$/);
      const year = Number(e.date.slice(0, 4));
      expect(year).toBeGreaterThanOrEqual(DATA.window.from);
      expect(year).toBeLessThanOrEqual(DATA.window.to);
      expect(e.countries.length).toBeGreaterThan(0);
      expect(e.sources.length).toBeGreaterThan(0);
      for (const s of e.sources) expect(s.startsWith("https://")).toBe(true);
      for (const f of e.funds) expect(FUND_IDS.has(f)).toBe(true);
    }
  });

  test("every category is populated and labelled", () => {
    for (const c of CATS) {
      expect(DATA.entries.some((e) => e.cat === c)).toBe(true);
      expect(CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]).toBeTruthy();
    }
  });

  test("entries sort chronologically", () => {
    const dates = horizonEntries().map((e) => e.date);
    expect([...dates].sort()).toEqual(dates);
  });

  test("year grouping keeps every entry once", () => {
    const grouped = [...horizonByYear().values()].flat();
    expect(grouped.length).toBe(horizonEntries().length);
  });

  test("a fund sees its country's events plus its own explicit ones", () => {
    const alaska = horizonForFund("United States", "ARC-FUND-005");
    expect(alaska.some((e) => e.funds.includes("ARC-FUND-005"))).toBe(true);
    expect(alaska.every((e) => e.countries.includes("United States") || e.funds.includes("ARC-FUND-005"))).toBe(true);
    const none = horizonForFund("Kuwait", "ARC-FUND-040");
    expect(none.length).toBe(0);
  });

  test("machine view carries the contract", () => {
    const j = horizonJson() as { schema: string; count: number; categories: Record<string, number> };
    expect(j.schema).toBe("atl-arctic-horizon/1");
    expect(j.count).toBe(DATA.entries.length);
    expect(Object.values(j.categories).reduce((a, b) => a + b, 0)).toBe(DATA.entries.length);
  });
});
