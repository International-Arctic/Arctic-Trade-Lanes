import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { atlasMapData, atlasMapPage } from "./atlasMap";

const d = atlasMapData();
const manifest = JSON.parse(readFileSync(new URL("../../factpages/.routes.json", import.meta.url), "utf8")) as {
  routes?: Record<string, string>;
};
const routes = new Set(Object.keys(manifest.routes || {}));
// Dynamically served app routes (no static file in factpages/, so not in the manifest);
// each one is a live Hono route -- /funds is fundsPage() in src/pages/fundsMap.ts.
const dynamicRoutes = new Set(["/funds"]);

describe("atlas asset map", () => {
  test("every asset has a finite in-range coordinate and a loaded icon", () => {
    expect(d.assets.length).toBeGreaterThan(1000);
    for (const a of d.assets) {
      expect(Number.isFinite(a.lo) && Math.abs(a.lo) <= 180).toBe(true);
      expect(Number.isFinite(a.la) && Math.abs(a.la) <= 90).toBe(true);
      expect(typeof d.icons[a.ic]).toBe("string");
      expect(a.n.length).toBeGreaterThan(0);
    }
  });

  test("every pin links to a served page (index or fact page)", () => {
    for (const a of d.assets) {
      expect(a.h.startsWith("/")).toBe(true);
      expect(routes.has(a.h) || dynamicRoutes.has(a.h)).toBe(true);
    }
  });

  test("the icon vocabulary carries planes, jets, yachts, ships and tankers", () => {
    const glyphs = new Set(d.assets.map((a) => a.ic.split("-")[1]));
    for (const g of ["plane", "jet", "yacht", "icebreaker", "tanker", "anchor", "shipyard", "factory", "train", "heli", "city", "grant"]) {
      expect(glyphs.has(g)).toBe(true);
    }
  });

  test("lane lines are real linestrings and the band is a polygon", () => {
    expect(d.lines.length).toBeGreaterThan(20);
    for (const l of d.lines) {
      expect(l.co.length).toBeGreaterThan(1);
      for (const [lon, lat] of l.co) {
        expect(Number.isFinite(lon) && Number.isFinite(lat)).toBe(true);
      }
    }
    expect(d.band?.geometry?.type).toBe("Polygon");
  });

  test("the rendered page carries the data safely and every layer chip", async () => {
    const html = await atlasMapPage().text();
    expect(html).toContain("window.__ASSETS__=");
    expect(html).toContain("window.__CFG__=");
    expect(html).toContain("atlas-map-sw.js");
    expect(html).not.toContain("</script><script>alert");
    for (const layer of new Set(d.assets.map((a) => a.l))) {
      expect(html).toContain(`data-layer="${layer}"`);
    }
  });

  test("the page carries the 3D capital/infrastructure tower toggle", async () => {
    const html = await atlasMapPage().text();
    expect(html).toContain('id="t3d"');
    expect(html).toContain("type: 'fill-extrusion'");
    expect(html).toContain("'fill-extrusion-height':['get','h']".replace(/:/g, ": ").replace(/,/g, ", "));
    expect(html).toContain("a.l === 'funds'");
    expect(html).toContain("AUM (USD bn)");
    expect(html).toContain("s3.setData(extrudeFC())");
  });
});
