import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { AUDIT_DATE, coordinateBand, osintQuality, parseCsv, parseSources } from "./provenance";

const root = new URL("../../", import.meta.url);

describe("source parsing", () => {
  test("a free-text CSV field splits into URL and bare-domain references", () => {
    const refs = parseSources("https://www.nbim.no cannor.gc.ca/eng/1396123434848 official register");
    expect(refs.length).toBe(2);
    expect(refs[0].host).toBe("nbim.no");
    expect(refs[1].url).toBe("https://cannor.gc.ca/eng/1396123434848");
    expect(refs[1].host).toBe("cannor.gc.ca");
  });

  test("object sources use the publisher as the label and never invent a URL", () => {
    const refs = parseSources([
      { publisher: "Ilisimatusarfik", url: "https://uk.uni.gl/news/2025" },
      { publisher: "No link here" },
    ]);
    expect(refs[0].url).toBe("https://uk.uni.gl/news/2025");
    expect(refs[0].text).toBe("Ilisimatusarfik");
    expect(refs[1].url).toBe("");
    expect(refs[1].text).toBe("No link here");
  });

  test("a repeated reference is counted once and a file name is not a domain", () => {
    const refs = parseSources("https://a.no/x https://a.no/x annual-report-2024-2025.pdf");
    expect(refs.length).toBe(1);
    expect(refs[0].host).toBe("a.no");
  });

  test("empty and absent fields yield no references", () => {
    expect(parseSources("")).toEqual([]);
    expect(parseSources(undefined)).toEqual([]);
    expect(parseSources(null)).toEqual([]);
  });
});

describe("CSV parsing", () => {
  test("quoted commas, escaped quotes and CRLF rows", () => {
    const rows = parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n');
    expect(rows).toEqual([
      ["a", "b"],
      ["x, y", 'he said "hi"'],
    ]);
  });
});

describe("coordinate basis", () => {
  test("explicit precision wins over the position quality", () => {
    expect(coordinateBand({ geo_precision: "building", position_quality: "admin_seat_fan" })).toBe("exact");
    expect(coordinateBand({ geo_precision: "area" })).toBe("site");
    expect(coordinateBand({ position_quality: "facility_site" })).toBe("site");
    expect(coordinateBand({ position_quality: "settlement_site" })).toBe("settlement");
    expect(coordinateBand({ position_quality: "admin_seat_fan" })).toBe("derived");
    expect(coordinateBand({ position_quality: "route_anchor" })).toBe("schematic");
    expect(coordinateBand({})).toBe("none");
  });
});

describe("OSINT quality audit", () => {
  const q = osintQuality();
  const by = new Map(q.registers.map((r) => [r.id, r]));

  test("the audit date is fixed so the report is reproducible", () => {
    expect(q.auditDate).toBe(AUDIT_DATE);
    expect(AUDIT_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(osintQuality())).toBe(JSON.stringify(q));
  });

  test("the atlas count reconciles with the published GeoJSON", () => {
    const gj = JSON.parse(readFileSync(new URL("atlas.4326.geojson", root), "utf8")) as { features: unknown[] };
    expect(by.get("atlas")!.records).toBe(gj.features.length);
  });

  test("the fund count reconciles with the published CSV", () => {
    const lines = readFileSync(new URL("dataset/arctic_pension_sovereign_funds.csv", root), "utf8")
      .split(/\r?\n/)
      .slice(1)
      .filter((l) => l.trim() !== "");
    expect(by.get("funds")!.records).toBe(lines.length);
  });

  test("every register keeps its counts ordered and its bands complete", () => {
    for (const r of q.registers) {
      expect(r.records).toBeGreaterThan(0);
      expect(r.sourced).toBeLessThanOrEqual(r.records);
      expect(r.multiRef).toBeLessThanOrEqual(r.sourced);
      expect(r.multiHost).toBeLessThanOrEqual(r.multiRef);
      expect(r.precise).toBeLessThanOrEqual(r.georef);
      expect(r.stale).toBeLessThanOrEqual(r.dated);
      expect(r.hosts).toBeLessThanOrEqual(q.totals.hosts);
      const bandSum = Object.values(r.bands).reduce((a, b) => a + b, 0);
      expect(bandSum).toBe(r.records);
      expect(r.bands.exact + r.bands.site).toBe(r.precise);
      if (r.newest) expect(r.newest >= r.oldest).toBe(true);
    }
  });

  test("the totals are the sum of the registers", () => {
    const sum = (k: "records" | "sourced" | "multiRef" | "sourceRefs" | "georef" | "precise" | "dated" | "stale") =>
      q.registers.reduce((a, r) => a + r[k], 0);
    for (const k of ["records", "sourced", "multiRef", "sourceRefs", "georef", "precise", "dated", "stale"] as const) {
      expect(q.totals[k]).toBe(sum(k));
    }
    expect(q.totals.registers).toBe(q.registers.length);
    expect(q.totals.hosts).toBeGreaterThanOrEqual(q.domains.length);
  });

  test("grades are only assigned where a share is meaningful", () => {
    for (const r of q.registers) {
      expect(["A", "B", "C", "-"]).toContain(r.grade);
      if (r.id === "gis-sources") expect(r.grade).toBe("-");
      if (r.grade === "A") expect(r.sourced / r.records).toBeGreaterThanOrEqual(0.8);
    }
  });

  test("no private field is carried into the machine view", () => {
    const s = JSON.stringify(q);
    for (const banned of ["email", "phone", "birth", "passport", "@gmail", "homeAddress"]) {
      expect(s.toLowerCase().includes(banned.toLowerCase())).toBe(false);
    }
  });
});
