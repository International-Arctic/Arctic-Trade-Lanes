import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CATEGORY_LABEL, horizonAudienceCounts, horizonByYear, horizonCountries, horizonEntries, horizonFilterActive, horizonFiltered, horizonForFund, horizonHref, horizonJson, horizonYearCounts, horizonYears, parseHorizonFilter } from "./horizon";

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
    const kuwait = horizonForFund("Kuwait", "ARC-FUND-040");
    expect(kuwait.every((e) => e.countries.includes("Kuwait") || e.funds.includes("ARC-FUND-040"))).toBe(true);
    // Iceland has no dated entry yet; when one is added this flips, and the contract above still holds.
    expect(horizonForFund("Iceland", "ARC-FUND-026").length).toBe(0);
  });

  test("machine view carries the contract", () => {
    const j = horizonJson() as { schema: string; count: number; categories: Record<string, number> };
    expect(j.schema).toBe("atl-arctic-horizon/1");
    expect(j.count).toBe(DATA.entries.length);
    expect(Object.values(j.categories).reduce((a, b) => a + b, 0)).toBe(DATA.entries.length);
  });
});

describe("horizon filter (the map rail)", () => {
  test("only an in-window year and a known category survive parsing", () => {
    expect(parseHorizonFilter({ year: "2029", cat: "route" })).toEqual({ year: 2029, cat: "route" });
    expect(parseHorizonFilter({ year: "1999" })).toEqual({});
    expect(parseHorizonFilter({ year: "2029.5" })).toEqual({});
    expect(parseHorizonFilter({ year: "nope" })).toEqual({});
    expect(parseHorizonFilter({ cat: "bogus" })).toEqual({});
    expect(parseHorizonFilter({})).toEqual({});
    expect(parseHorizonFilter({ year: null, cat: null })).toEqual({});
  });

  test("a filter keeps exactly the matching entries, and both dimensions intersect", () => {
    const all = horizonEntries();
    expect(horizonFiltered({})).toEqual(all);
    for (const y of horizonYears()) {
      const got = horizonFiltered({ year: y });
      expect(got.every((e) => e.date.startsWith(String(y)))).toBe(true);
      expect(got.length).toBe(all.filter((e) => e.date.startsWith(String(y))).length);
    }
    for (const c of ["icebreaker", "route", "financial", "liquidity"] as const) {
      expect(horizonFiltered({ cat: c }).every((e) => e.cat === c)).toBe(true);
      expect(horizonFiltered({ year: 2029, cat: c })).toEqual(all.filter((e) => e.date.startsWith("2029") && e.cat === c));
    }
    expect(horizonFilterActive({})).toBe(false);
    expect(horizonFilterActive({ year: 2029 })).toBe(true);
  });

  test("the rail covers the whole window, empty years included", () => {
    expect(horizonYears()).toEqual([2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036]);
  });

  test("rail bars sum to the set a click on that year would show", () => {
    const counts = horizonYearCounts({});
    expect([...counts.values()].reduce((s, c) => s + Object.values(c).reduce((a, b) => a + b, 0), 0)).toBe(horizonEntries().length);
    const ice = horizonYearCounts({ cat: "icebreaker" });
    expect([...ice.values()].reduce((s, c) => s + c.icebreaker, 0)).toBe(horizonFiltered({ cat: "icebreaker" }).length);
    expect([...ice.values()].every((c) => c.route + c.financial + c.liquidity === 0)).toBe(true);
  });

  test("country counts are distinct per entry and cover the set", () => {
    const set = horizonFiltered({ year: 2029 });
    const map = horizonCountries(set);
    expect(map.size).toBeGreaterThan(0);
    expect([...map.values()].reduce((a, b) => a + b, 0)).toBe(set.reduce((s, e) => s + new Set(e.countries).size, 0));
    for (const c of map.keys()) expect(set.some((e) => e.countries.includes(c))).toBe(true);
  });

  test("links are query-only so a filter stays on the locale edition", () => {
    expect(horizonHref({})).toBe("#horizon-map");
    expect(horizonHref({ year: 2029 })).toBe("?hz_year=2029#horizon-map");
    expect(horizonHref({ cat: "route" })).toBe("?hz_cat=route#horizon-map");
    expect(horizonHref({ year: 2029, cat: "route" })).toBe("?hz_year=2029&hz_cat=route#horizon-map");
  });
});
describe("horizon audience (who can act)", () => {
  test("every entry names at least one audience from the published vocabulary", () => {
    for (const e of horizonEntries()) {
      expect(Array.isArray(e.audience)).toBe(true);
      expect(e.audience!.length).toBeGreaterThan(0);
      for (const a of e.audience!) expect(["retail", "b2b", "b2g"]).toContain(a);
      expect(typeof e.access).toBe("string");
      expect(e.access!.length).toBeGreaterThan(10);
    }
  });

  test("the audience filter parses, intersects and counts honestly", () => {
    expect(parseHorizonFilter({ aud: "b2b" })).toEqual({ aud: "b2b" });
    expect(parseHorizonFilter({ aud: "nobody" })).toEqual({});
    const all = horizonEntries();
    for (const a of ["retail", "b2b", "b2g"] as const) {
      const got = horizonFiltered({ aud: a });
      expect(got).toEqual(all.filter((e) => e.audience!.includes(a)));
      expect(horizonAudienceCounts({}).get(a)).toBe(got.length);
    }
    const both = horizonFiltered({ year: 2029, aud: "b2b" });
    expect(both).toEqual(all.filter((e) => e.date.startsWith("2029") && e.audience!.includes("b2b")));
    expect(horizonHref({ aud: "b2g" })).toBe("?hz_aud=b2g#horizon-map");
  });

  test("the machine view carries the audience counts as plain numbers", () => {
    const j = horizonJson() as { audiences: Record<string, number> };
    expect(JSON.stringify(j.audiences)).not.toContain("{}");
    for (const a of ["retail", "b2b", "b2g"]) expect(typeof j.audiences[a]).toBe("number");
  });
});
