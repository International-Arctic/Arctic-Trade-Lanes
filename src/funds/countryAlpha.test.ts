import { describe, expect, test } from "bun:test";
import { countryAlphaAll, countryAlphaCard, countryAlphaFor, countryAlphaJson, gisUsps } from "./countryAlpha";
import { fundsJson } from "../pages/fundsMap";

describe("fund country alpha", () => {
  const all = countryAlphaAll();

  test("every country in the funds register has a briefing", () => {
    const fundCountries = new Set(fundsJson().map((f) => f.country));
    for (const c of fundCountries) expect(countryAlphaFor(c)).not.toBeNull();
    expect(all.length).toBe(fundCountries.size);
  });

  test("each briefing carries languages, a currency, a sourced manager and sourced plans", () => {
    for (const a of all) {
      expect(a.iso2).toMatch(/^[A-Z]{2}$/);
      expect(a.flag.length).toBeGreaterThan(0);
      expect(a.languages.length).toBeGreaterThan(0);
      for (const l of a.languages) expect(l.native.length).toBeGreaterThan(0);
      expect(a.currency.code).toMatch(/^[A-Z]{3}$/);
      expect(a.leader.name.length).toBeGreaterThan(1);
      expect(a.leader.source).toMatch(/^https:\/\//);
      expect(a.plans.length).toBeGreaterThan(0);
      for (const p of a.plans) {
        expect(p.source).toMatch(/^https:\/\//);
        expect(p.summary.length).toBeGreaterThan(20);
      }
    }
  });

  test("lookup is exact and JSON is serializable", () => {
    expect(countryAlphaFor("Norway")?.flag).toBe("🇳🇴");
    expect(countryAlphaFor("Atlantis")).toBeNull();
    expect(JSON.parse(JSON.stringify(countryAlphaJson())).length).toBe(all.length);
  });

  test("cards render languages in their own names, the currency and do-follow source links", () => {
    const html = countryAlphaCard(countryAlphaFor("Norway")!, { funds: [{ id: "ARC-FUND-001", name: "GPFG" }] });
    expect(html).toContain("Norsk bokmål");
    expect(html).toContain("NOK");
    expect(html).toContain("/funds/ARC-FUND-001");
    expect(html).not.toContain('rel="nofollow"');
  });

  test("GIS OSINT USP strip links only real ATL surfaces", () => {
    const html = gisUsps();
    expect(html).toContain("/api/gis-sources.json");
    expect(html).toContain("/api/funds.geojson");
    expect(html).not.toContain("unicornsmap.com");
  });
});
