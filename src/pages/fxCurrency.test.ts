/**
 * FX-CURRENCY-PAGES-20261219: the per-currency FX pages are A/B surfaces, so
 * the tests pin what a visitor, a crawler and the feedback store must see:
 * one canonical per edition, the reciprocal hreflang cluster, RTL for Arabic,
 * honest no-rate behaviour, arithmetic that matches the feed, and a sitemap
 * that lists every page exactly once.
 */
import { describe, expect, test } from "bun:test";
import { fxCurrencyCodes, fxCurrencyHTML, fxCurrencySitemap, FX_CURRENCY_LOCALES, isFxCurrency } from "./fxCurrency";

const RATES = {
  base: "EUR" as const,
  rates: { USD: 1.08, JPY: 170.2, NOK: 11.6, RUB: 96.5, AED: 4.1 },
  sources: { ECB: { name: "ECB", url: "https://example.org/ecb", date: "2026-12-18" } },
  fetched_at: "2026-12-18T00:00:00.000Z",
};

describe("FX currency pages", () => {
  test("every served edition renders the JPY page with its own canonical", () => {
    for (const l of FX_CURRENCY_LOCALES) {
      const html = fxCurrencyHTML(l, "JPY", RATES);
      expect(html).not.toBeNull();
      const p = l === "en" ? "" : `/${l}`;
      expect(html!).toContain(`<link rel="canonical" href="https://arctictradelanes.com${p}/fx/JPY">`);
      for (const id of ["fx-cur-page", "fx-conv", "fx-gates", "fx-cross", "fx-ladder", "fx-funds", "fx-feedback", "fx-more"]) {
        expect(html!).toContain(`id="${id}"`);
      }
      expect(html!).toContain("USDC");
      expect(html!).toContain('data-code="JPY"');
    }
  });

  test("hreflang is the whole cluster plus x-default, once each", () => {
    const head = fxCurrencyHTML("ja", "JPY", RATES)!.split("</head>")[0];
    for (const l of FX_CURRENCY_LOCALES) {
      expect(head.split(`hreflang="${l}"`).length - 1).toBe(1);
    }
    expect(head).toContain('hreflang="x-default" href="https://arctictradelanes.com/fx/JPY"');
  });

  test("Arabic is RTL and isolates the Latin figures", () => {
    const html = fxCurrencyHTML("ar", "JPY", RATES)!;
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("<bdi");
  });

  test("a page pinned to the visitor's currency never converts it to itself", () => {
    const ja = fxCurrencyHTML("ja", "JPY", RATES)!;
    expect(ja).not.toContain('<option value="JPY" selected>');
    expect(ja).toContain('<option value="USD" selected>');
    const us = fxCurrencyHTML("en", "USD", RATES)!;
    expect(us).not.toContain('<option value="USD" selected>');
    expect(us).toContain('<option value="EUR" selected>');
  });

  test("an unknown code is a 404, not a page", () => {
    expect(isFxCurrency("XYZ")).toBe(false);
    expect(fxCurrencyHTML("en", "XYZ", RATES)).toBeNull();
    expect(fxCurrencyHTML("en", "jpy", RATES)).not.toBeNull();
  });

  test("a currency the feed does not publish keeps the honest no-rate note", () => {
    const html = fxCurrencyHTML("en", "GBP", RATES)!;
    expect(html).toContain("·");
    expect(html).toContain("no rate is interpolated");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("undefined");
  });

  test("the USD fact matches the feed arithmetic (JPY per USD = 170.2/1.08)", () => {
    const html = fxCurrencyHTML("en", "JPY", RATES)!;
    const usd = 1 / (170.2 / 1.08);
    const shown = new Intl.NumberFormat("en", { maximumFractionDigits: 6 }).format(usd);
    expect(html).toContain(`$${shown}`);
  });

  test("the $1M / $30M gates are restated and the x402 ladder keeps the USDC figure", () => {
    const html = fxCurrencyHTML("en", "JPY", RATES)!;
    expect(html).toContain("HNWI line");
    expect(html).toContain("UHNWI gate");
    expect(html).toContain("The charge is the USDC figure");
  });

  test("the sitemap lists every code in every edition exactly once", () => {
    const xml = fxCurrencySitemap();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBe(fxCurrencyCodes().length * FX_CURRENCY_LOCALES.length);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toContain("https://arctictradelanes.com/fx/JPY");
    expect(locs).toContain("https://arctictradelanes.com/ja/fx/JPY");
  });
});
