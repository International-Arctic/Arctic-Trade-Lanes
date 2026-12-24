/**
 * FUNDS-CHROME-20261218: pins the homepage-grade shell on both funds surfaces.
 * Every figure is caller-supplied, so these tests only assert structure --
 * the dataset contract itself stays in qa-funds.mjs.
 */
import { describe, expect, test } from "bun:test";
import { fundsChromeCss, fundsH2, fundsHero, fundsMapHead, fundsTopBar } from "./fundsChrome";
import { fundPage, fundsPage } from "../pages/fundsMap";

const css = fundsChromeCss();

describe("funds chrome", () => {
  test("the top bar marks the current section and keeps the section pills", () => {
    const register = fundsTopBar({ current: "funds" });
    expect(register).toContain('aria-current="page"');
    expect(register).toContain('href="/funds"');
    for (const href of ["/arctic-economic-atlas", "/people-map", "/space", "/edge"]) {
      expect(register).toContain(`href="${href}"`);
    }
    expect(register).toContain("Static register snapshot");
    const fund = fundsTopBar({ current: "fund", trail: ["ARC-FUND-007"] });
    expect(fund).toContain("ARC-FUND-007");
    expect(fund).toContain("atl-on");
  });

  test("the hero joins its eyebrow trail and renders every fact", () => {
    const html = fundsHero({
      eyebrow: ["Arctic capital", "GIS OSINT register"],
      title: "Arctic pension and sovereign wealth capital",
      lede: "Every fund we could place.",
      facts: [{ v: "48", k: "funds mapped" }, { v: "$20.6T", k: "AUM" }],
      chips: ["Retail · B2B · B2G"],
    });
    expect(html).toContain("<h1>Arctic pension and sovereign wealth capital</h1>");
    expect(html).toContain('<i aria-hidden="true"></i>');
    expect(html.match(/<li>/g)?.length).toBe(2);
    expect(html).toContain("Retail · B2B · B2G");
  });

  test("the map head and section heading carry their labels", () => {
    expect(fundsMapHead({ title: "Polar projection", sub: "EPSG:3996", href: "/x", label: "Open" })).toContain("Polar projection");
    expect(fundsH2("Fund records", "48 rows")).toContain("<em>48 rows</em>");
  });

  test("the CSS carries the homepage idiom, not a second palette", () => {
    for (const token of [".atl-bar", ".atl-pill.atl-on", ".atl-facts", ".atl-maphead", ".atl-toolbar", ".aul", ".atl-kpis", "@media (hover:none)"]) {
      expect(css).toContain(token);
    }
    expect(css).toContain("var(--gold)");
    expect(css).not.toMatch(/#0b1220\b/);
  });

  test("the register renders the bar, the hero, the toolbar count and the card rails once", () => {
    const html = fundsPage("en");
    expect(html.match(/class="atl-bar"/g)?.length).toBe(1);
    expect(html.match(/class="atl-hero"/g)?.length).toBe(1);
    expect(html.match(/<h1>/g)?.length).toBe(1);
    expect(html).toContain('id="shown"');
    expect(html).toContain("48 of 48 funds");
    expect(html).toContain('class="controls atl-toolbar"');
    expect((html.match(/<article class="card" id="[^"]+" data-cls="(sovereign|pension|insurance)"/g) || []).length).toBe(48);
    expect(html.match(/class="aul"/g)?.length).toBe(48);    expect(html.match(/class="atl-jump"/g)?.length).toBe(1);
    for (const href of ["#polar-map", "#countries", "#fund-assets", "#horizon", "#list", "#contribute"]) expect(html).toContain(`href="${href}"`);
  });

  test("a fund page renders the bar with its id, its KPIs and the map head", () => {
    const html = fundPage("ARC-FUND-001") || "";
    expect(html).toContain("ARC-FUND-001");
    expect(html.match(/class="atl-kpis"/g)?.length).toBe(1);
    expect(html).toMatch(/named leaders?/);
    expect(html).toMatch(/registry entr(y|ies)/);
    expect(html).toContain("km</b>");
    expect(html).toContain("Open on the atlas");
    expect(html.match(/<h1>/g)?.length).toBe(1);
  });
});
