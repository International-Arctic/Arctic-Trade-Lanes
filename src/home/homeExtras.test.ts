/**
 * HOME-INFRA-20261218: pins the infrastructure strip in the atlas section and
 * its join to data/arctic-infrastructure.json. The counts are asserted against
 * the file itself, so a rebuilt dataset (more ports, a new nuclear entry)
 * cannot drift from what the homepage shows.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { homeExtrasHtml, infraGroupCounts, infraStripHtml } from "./homeExtras";

const INFRA = JSON.parse(readFileSync(new URL("../../data/arctic-infrastructure.json", import.meta.url), "utf8")) as {
  as_of: string;
  counts: Record<string, number>;
};

describe("infrastructure strip", () => {
  test("every atlas infrastructure entry lands in exactly one display group", () => {
    const groups = infraGroupCounts(INFRA.counts);
    const total = Object.values(INFRA.counts).reduce((a, b) => a + b, 0);
    expect(groups.reduce((a, g) => a + g.count, 0)).toBe(total);
    expect(groups.find((g) => g.key === "port")!.count).toBe(INFRA.counts.port + INFRA.counts.shipyard);
    expect(groups.find((g) => g.key === "nuclear")!.count).toBe(INFRA.counts.nuclear);
  });

  test("an unknown category is never dropped silently", () => {
    const groups = infraGroupCounts({ port: 1, something_new: 3 });
    expect(groups.reduce((a, g) => a + g.count, 0)).toBe(4);
  });

  test("the strip carries one icon chip per group, the as-of date and the map links", () => {
    const html = infraStripHtml();
    expect(html).toContain(INFRA.as_of);
    expect(html.match(/<svg/g)!.length).toBe(infraGroupCounts(INFRA.counts).length);
    expect(html).toContain('href="/funds-3d"');
    expect(html).toContain('href="/arctic-economic-atlas"');
    expect(html).toContain("<b>155</b>");
  });

  test("the homepage atlas section renders the strip and the capital desk", () => {
    const en = homeExtrasHtml("en");
    expect(en).toContain('id="atlx-atlas"');
    expect(en).toContain("x-infra-list");
    expect(en).toContain('id="atlx-capital"');
    expect(en).toContain("data-cp-card");
  });
});
