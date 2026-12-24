/**
 * FX-MODULE-20261218: the FX desk is the surface that explains every
 * conversion, so the tests pin the contract a visitor and a crawler see:
 * one canonical per edition, the full reciprocal hreflang cluster, RTL for
 * Arabic, the honest settlement wording, all four A/B sections present in
 * every edition, and a sitemap that lists every locale exactly once.
 */
import { describe, expect, test } from "bun:test";
import { fxDeskHTML, fxDeskSitemap, FX_LOCALES } from "./fxDesk";

const RATES = {
  base: "EUR" as const,
  rates: { USD: 1.08, JPY: 170.2, NOK: 11.6, RUB: 96.5, AED: 4.1 },
  sources: { ECB: { name: "ECB", url: "https://example.org/ecb", date: "2026-12-18" } },
  fetched_at: "2026-12-18T00:00:00.000Z",
};

describe("FX desk page", () => {
  test("every served edition renders the full desk", () => {
    for (const l of FX_LOCALES) {
      const html = fxDeskHTML(l, RATES);
      expect(html).toContain("<title>");
      expect(html).toContain(`href="https://arctictradelanes.com${l === "en" ? "" : "/" + l}/fx"`);
      for (const id of ["fx-desk", "fx-conv", "fx-rates", "fx-ladder", "fx-aum", "fx-feedback", "fx-agents"]) {
        expect(html).toContain(`id="${id}"`);
      }
      expect(html).toContain("/atl-fx.js");
      expect(html).toContain("USDC");
    }
  });

  test("hreflang is the whole cluster plus x-default, once each", () => {
    const head = fxDeskHTML("ja", RATES).split("</head>")[0];
    for (const l of FX_LOCALES) {
      expect(head.split(`hreflang="${l}"`).length - 1).toBe(1);
    }
    expect(head).toContain('hreflang="x-default" href="https://arctictradelanes.com/fx"');
  });

  test("Arabic is RTL and keeps the Latin figures isolated", () => {
    const html = fxDeskHTML("ar", RATES);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("<bdi");
  });

  test("an edition without a rate table still renders, honestly", () => {
    const html = fxDeskHTML("nn", null);
    expect(html).toContain("id=\"fx-rates\"");
    expect(html).toContain("no rate");
    expect(html).not.toContain("undefined");
  });

  test("an unknown language falls back to English copy", () => {
    const html = fxDeskHTML("xx", RATES);
    expect(html).toContain("FX desk -- every Arctic number in your money");
  });

  test("sitemap lists each edition once with the alternate cluster", () => {
    const xml = fxDeskSitemap();
    for (const l of FX_LOCALES) {
      const loc = `https://arctictradelanes.com${l === "en" ? "" : "/" + l}/fx`;
      expect(xml.split(`<loc>${loc}</loc>`).length - 1).toBe(1);
    }
    expect(xml.split("<url>").length - 1).toBe(FX_LOCALES.length);
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });
});
