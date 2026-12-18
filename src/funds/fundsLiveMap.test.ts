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

  test("every locale edition carries the live map", () => {
    for (const l of ["en", "ru", "ja", "ar", "nn"] as const) {
      const html = fundsPage(l);
      expect(html).toContain('id="fm-map"');
      expect(payload(html).funds.length).toBe(48);
    }
  });
});
