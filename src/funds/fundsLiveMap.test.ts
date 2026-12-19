/**
 * FUNDS-LIVE-MAP-20261218: the interactive map payload and shell on both funds
 * surfaces. The boot script itself runs in a browser; here we pin what is
 * verifiable server-side -- the JSON contract, the layer toggles, the focus
 * mode and the no-JS fallbacks.
 */
import { describe, expect, test } from "bun:test";
import { fundsLiveMapAssets, fundsLiveMapCss, fundsLiveMapHtml, shortFundName } from "./fundsLiveMap";
import { fundPage, fundsPage } from "../pages/fundsMap";

function payload(html: string): any {
  const m = html.match(/<script type="application\/json" id="fm-data">([\s\S]*?)<\/script>/);
  expect(m).not.toBeNull();
  return JSON.parse(m![1].replace(/\\u003c/g, "<"));
}

describe("funds live map", () => {
  test("short labels prefer the parenthetical acronym", () => {
    expect(shortFundName("Government Pension Fund Global (GPFG)")).toBe("GPFG");
    expect(shortFundName("Alaska Permanent Fund Corporation")).toBe("Alaska Permanent");
    expect(shortFundName("ATL Test Fund (A&F-2)")).toBe("A&F-2");
  });

  test("the payload carries every fund, leader and mapped asset with finite coordinates", () => {
    const d = payload(fundsPage("en"));
    expect(d.funds.length).toBe(48);
    expect(d.people.length).toBeGreaterThan(60);
    expect(d.assets.length).toBeGreaterThan(0);
    for (const f of d.funds) {
      expect(Number.isFinite(f.la) && Number.isFinite(f.lo)).toBe(true);
      expect(["sovereign", "pension", "insurance"]).toContain(f.c);
      expect(f.h).toBe(`/funds/${f.id}`);
      expect(f.s.length).toBeGreaterThan(0);
    }
    const ids = new Set(d.funds.map((f: any) => f.id));
    for (const p of d.people) {
      expect(ids.has(p.f)).toBe(true);
      expect(p.c).toBeGreaterThan(0);
      expect(p.i).toBeLessThan(p.c);
    }
    expect(d.mode).toBe("register");
    expect(d.peopleOn).toBe(true);
  });

  test("?people=0 starts the leader layer off but keeps the toggle", () => {
    const html = fundsPage("en", {}, false);
    expect(payload(html).peopleOn).toBe(false);
    expect(html).toContain("People · off");
    expect(html).not.toContain('class="pm-pin pm-person"');
  });

  test("a fund page focuses its map on that fund", () => {
    const html = fundPage("ARC-FUND-001")!;
    const d = payload(html);
    expect(d.mode).toBe("fund");
    expect(d.focus).toBe("ARC-FUND-001");
    expect(d.funds.find((f: any) => f.id === "ARC-FUND-001")).toBeDefined();
    expect(html).toContain("fm-map is-fund");
  });

  test("the map shell is script-injection safe and carries the no-JS polar fallback", () => {
    const html = fundsPage("en");
    expect(html).not.toMatch(/<\/script>\s*<\/script>/);
    expect(html).toContain('<script type="application/json" id="fm-data">');
    expect(html).toContain('id="fm-map"');
    expect(html).toContain("/vendor/maplibre/maplibre-gl.js");
    expect(html).toContain('class="pm-svg"');
    expect(html).toContain("pm-details");
    expect(fundsLiveMapAssets()).toContain("maplibre-gl.css");
    expect(fundsLiveMapCss()).toContain(".fm-tgl");
    expect(fundsLiveMapCss()).toContain(".maplibregl-popup-content");
    expect(fundsLiveMapCss()).toContain("prefers-reduced-motion");
  });

  test("the boot script defines every helper it calls (maxzoom P0 regression, 2026-12-18)", () => {
    // A missing maxzoom() threw inside build() on the live globe: the fund
    // circles, 3D towers and leader pins after the people source never drew.
    const html = fundsPage("en");
    expect(html).toContain("clusterMaxZoom:maxzoom()");
    expect(html).toContain("function maxzoom()");
    expect(html).toContain("function hiddenKinds()");
  });

  test("mapped assets carry their kind, legend counts and a real brand image where one is licensed", () => {
    const d = payload(fundsPage("en"));
    expect(d.assets.every((a: any) => a.k && a.col && a.ik === `fm-i-a:${a.k}`)).toBe(true);
    expect(d.assetKinds.reduce((n: number, a: any) => n + a.count, 0)).toBe(d.assets.length);
    for (const a of d.assets) expect(d.assetKinds.some((k: any) => k.k === a.k)).toBe(true);
    expect(d.assets.some((a: any) => typeof a.b === "string" && a.b.startsWith("/assets/brands/"))).toBe(true);
  });
  test("the asset showcase renders one card per asset and flies the 3D map to it", () => {
    const html = fundsPage("en");
    const d = payload(html);
    expect(html).toContain('id="fm-gallery"');
    expect((html.match(/class="fm-gal"/g) || []).length).toBe(d.assets.length);
    expect((html.match(/class="fm-gal-go"/g) || []).length).toBe(d.assets.length);
    expect(html).toContain("map.flyTo");
    expect(html).toContain("fm-gallery ul{scroll-behavior:auto}");
  });
  test("the showcase opens one steppable spotlight, deep-linkable by ?asset=", () => {
    const html = fundsPage("en");
    const d = payload(html);
    // exactly one wiring loop: a second click listener would fly twice and stack popups
    expect((html.match(/querySelectorAll\('\.fm-gal-go'\)/g) || []).length).toBe(1);
    expect(html).toContain('id="fm-spot-status"');
    expect(html).toContain('role="status"');
    expect(html).toContain('data-spot="prev"');
    expect(html).toContain('data-spot="next"');
    expect(html).toContain("e.key==='ArrowRight'");
    expect(html).toContain("e.key==='ArrowLeft'");
    expect(html).toContain("e.key==='Escape'");
    expect(html).toContain("US.get('asset')");
    expect(html).toContain("u.set('asset'");
    expect(html).toContain("function openSpot");
    expect(html).toContain("function spotIndex");
    for (let i = 0; i < d.assets.length; i++) expect(html).toContain(`id="fm-gal-${i}" data-i="${i}"`);
  });
  test("the map bar carries the atlas fleet, cities and the $1T capital ring", () => {
    const html = fundsPage("en");
    expect(html).toContain('data-layer="fleet"');
    expect(html).toContain('data-layer="cities"');
    expect(html).toContain("INFRA.fleet");
    expect(html).toContain("INFRA.cities");
    expect(html).toContain("id:'fm-trillion'");
    expect(html).toContain("$1T+");
    // 8 of the 48 funds disclose $1T or more; the legend and the ring agree
    expect((html.match(/\$1T\+ 8/) || []).length).toBe(1);
    expect(html).toContain("disclosed AUM");
  });
  test("every locale edition carries the live map", () => {
    for (const l of ["en", "ru", "ja", "ar", "nn"] as const) {
      const html = fundsPage(l);
      expect(html).toContain('id="fm-map"');
      expect(payload(html).funds.length).toBe(48);
    }
  });
});
