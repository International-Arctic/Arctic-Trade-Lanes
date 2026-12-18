/**
 * EXPLORE-20261217: the hub is only worth its links if they are correct, unique and reachable.
 * These tests pin the data shape, the locale-link rules and the rendered page for every locale,
 * so a future edit cannot silently ship a dead or duplicated do-follow link.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { EXPLORE_GROUPS, V2_LOCALES, exHref, renderExplore } from "./atlV2";

const SITE = "https://arctictradelanes.com";
const allItems = EXPLORE_GROUPS.flatMap((g) => g.items);

describe("explore hub data", () => {
  test("groups are unique, titled and non-empty", () => {
    const ids = EXPLORE_GROUPS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of EXPLORE_GROUPS) {
      expect(g.k.startsWith("ex_g_")).toBe(true);
      expect(g.items.length).toBeGreaterThan(0);
    }
  });

  test("every href is an internal path, unique inside its group", () => {
    for (const g of EXPLORE_GROUPS) {
      const hs = g.items.map((i) => i.h);
      expect(new Set(hs).size).toBe(hs.length);
      for (const h of hs) {
        expect(h.startsWith("/")).toBe(true);
        expect(h.includes("http")).toBe(false);
      }
    }
  });

  test("locale lists only name served locales", () => {
    for (const i of allItems) {
      if (Array.isArray(i.l)) for (const l of i.l) expect(V2_LOCALES as readonly string[]).toContain(l);
    }
  });

  test("every entry carries a description", () => {
    for (const i of allItems) {
      expect(i.t.length).toBeGreaterThan(2);
      expect(i.d.length).toBeGreaterThan(20);
    }
  });
});

describe("exHref locale rules", () => {
  test("English always gets the canonical path", () => {
    expect(exHref("en", "/space", "all")).toBe("/space");
    expect(exHref("en", "/", "all")).toBe("/");
  });
  test("an all-locale surface is prefixed, home becomes /<lc>", () => {
    expect(exHref("ru", "/space", "all")).toBe("/ru/space");
    expect(exHref("ar", "/", "all")).toBe("/ar");
  });
  test("a listed locale is prefixed, an unlisted one falls back to English", () => {
    expect(exHref("el", "/radar/x", ["el"])).toBe("/el/radar/x");
    expect(exHref("ru", "/radar/x", ["el"])).toBe("/radar/x");
  });
  test("no locale list means English only", () => {
    expect(exHref("ja", "/funds", undefined)).toBe("/funds");
  });
  test("a file-backed surface falls back to English when the locale page does not exist", () => {
    expect(exHref("nn", "/funding", "all", true)).toBe("/funding");
    expect(exHref("ru", "/funding", "all", true)).toBe("/ru/funding");
    expect(exHref("nn", "/space", "all")).toBe("/nn/space");
  });  test("a file-backed surface falls back to English when the locale page does not exist", () => {
    expect(exHref("nn", "/funding", "all", true)).toBe("/funding");
    expect(exHref("ru", "/funding", "all", true)).toBe("/ru/funding");
    expect(exHref("nn", "/space", "all")).toBe("/nn/space");
  });
});

describe("renderExplore", () => {
  test("all 22 locales render with their own canonical and hreflang cluster", () => {
    for (const l of V2_LOCALES) {
      const html = renderExplore(l);
      const p = l === "en" ? "" : `/${l}`;
      expect(html.startsWith("<!doctype html>")).toBe(true);
      expect(html).toContain(`<html lang="${l}"`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${p}/explore">`);
      expect(html).toContain(`hreflang="x-default" href="${SITE}/explore"`);
    }
  });

  test("Arabic is served RTL", () => {
    expect(renderExplore("ar")).toContain('dir="rtl"');
  });

  test("every entry for the locale appears as a do-follow link", () => {
    for (const l of ["en", "ru", "el", "ko", "ar"]) {
      const html = renderExplore(l);
      for (const i of allItems) {
        expect(html).toContain(`href="${exHref(l, i.h, i.l)}"`);
      }
      expect(html).not.toContain('rel="nofollow"');
    }
  });

  test("the x402 ladder is the one price list from commercial-offers.json", () => {
    const d = JSON.parse(readFileSync("data/commercial-offers.json", "utf8"));
    const html = renderExplore("en");
    for (const s of d.ladder.skus) expect(html).toContain(`data-usd="${s.price}"`);
  });

  test("the published sitemap cluster lists the hub in every locale", () => {
    for (const l of V2_LOCALES) {
      const p = l === "en" ? "" : `/${l}`;
      expect(renderExplore(l)).toContain(`href="${p}/explore" hreflang="${l}"`);
    }
  });
});
