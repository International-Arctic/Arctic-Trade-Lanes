/**
 * FUNDS-LOCALES-20261218: the funds register is only as good as its editions.
 * These tests pin the hreflang cluster, the translated copy, the RTL switch,
 * the country briefing count and the sitemap rows, so a future edit cannot
 * silently ship an edition that claims a locale it does not serve.
 */
import { describe, expect, test } from "bun:test";
import { HOME_LOCALES } from "../home/homeExtras";
import { countryAlphaAll } from "../funds/countryAlpha";
import { fundsPage, fundsSitemap } from "./fundsMap";

const SITE = "https://arctictradelanes.com";
const pre = (l: string) => (l === "en" ? "" : `/${l}`);
const h1 = (l: string) => fundsPage(l).match(/<h1>([^<]+)<\/h1>/)?.[1] || "";

describe("/funds locale editions", () => {
  test("every served locale has its own edition with a reciprocal hreflang cluster", () => {
    for (const l of HOME_LOCALES) {
      const html = fundsPage(l);
      expect(html).toContain(`<html lang="${l}"`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${pre(l)}/funds">`);
      for (const x of HOME_LOCALES) expect(html).toContain(`hreflang="${x}" href="${SITE}${pre(x)}/funds"`);
      expect(html).toContain(`hreflang="x-default" href="${SITE}/funds"`);
      expect(html).toContain(`<a href="${pre(l)}/funds" hreflang="${l}" lang="${l}" aria-current="page">`);
    }
  });

  test("titles are translated and unique per locale", () => {
    expect(h1("ru")).toContain("Арктики");
    expect(h1("ja")).not.toBe(h1("en"));
    expect(new Set(HOME_LOCALES.map(h1)).size).toBe(HOME_LOCALES.length);
  });

  test("RTL flips direction and an unknown locale falls back to English", () => {
    expect(fundsPage("ar")).toContain('dir="rtl"');
    expect(fundsPage("xx")).toBe(fundsPage("en"));
  });

  test("country briefings and the GIS USP strip render once in every edition", () => {
    const n = countryAlphaAll().length;
    for (const l of ["en", "ru", "ar"]) {
      const html = fundsPage(l);
      expect(html.match(/class="c-alpha"/g)?.length).toBe(n);
      expect(html.match(/id="gis-usps"/g)?.length).toBe(1);
    }
  });

  test("the sitemap carries every locale edition with alternates plus the 48 fund pages", () => {
    const xml = fundsSitemap();
    for (const l of HOME_LOCALES) expect(xml).toContain(`<loc>${SITE}${pre(l)}/funds</loc>`);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/funds"/>`);
    expect((xml.match(/<loc>https:\/\/arctictradelanes\.com\/funds\/ARC-FUND-/g) || []).length).toBe(48);
  });
});
