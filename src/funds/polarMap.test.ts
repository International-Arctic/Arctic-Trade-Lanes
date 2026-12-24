/**
 * POLAR-MAP-20261218: the Arctic projection is the one map every funds page
 * shares, so its geometry and its SVG contract are pinned here: the pole is the
 * centre, radius falls monotonically towards the pole, the map is symmetric in
 * longitude, the Arctic Circle distance is honest, and a pin is always a real
 * link with escaped text.
 */
import { describe, expect, test } from "bun:test";
import { ARCTIC_CIRCLE_LAT, arcticDistanceKm, insideLand, landPath, landRings, polarMapSvg, polarPx, projectPolar } from "./polarMap";import { iceEdgeParts, iceEdgePath } from "./polarMap";

describe("polar stereographic projection (EPSG:3996 parameters)", () => {
  test("the pole is the origin and the map is centred on it", () => {
    const pole = projectPolar(90, 0);
    expect(pole.x).toBeCloseTo(0, 12);
    expect(pole.y).toBeCloseTo(0, 12);
    const px = polarPx(90, 0);
    expect(px.x).toBe(320);
    expect(px.y).toBe(320);
  });

  test("radius decreases monotonically towards the pole", () => {
    let prev = Infinity;
    for (let lat = 45; lat <= 89; lat += 2) {
      const r = projectPolar(lat, 0).r;
      expect(r).toBeLessThan(prev);
      prev = r;
    }
  });

  test("longitude is symmetric and rotates around the pole", () => {
    const a = projectPolar(70, 40);
    const b = projectPolar(70, -40);
    expect(a.r).toBeCloseTo(b.r, 12);
    expect(a.x).toBeCloseTo(-b.x, 12);
    expect(a.y).toBeCloseTo(b.y, 12);
    const quarter = projectPolar(70, 90);
    expect(quarter.x).toBeGreaterThan(0);
    expect(quarter.y).toBeCloseTo(0, 12);
  });

  test("latitude 45 sits exactly on the drawn edge", () => {
    const edge = polarPx(45, 0);
    expect(Math.hypot(edge.x - 320, edge.y - 320)).toBeCloseTo(300, 1);
  });

  test("the Arctic Circle distance is zero on the circle", () => {
    expect(arcticDistanceKm(ARCTIC_CIRCLE_LAT)).toBe(0);
    expect(arcticDistanceKm(70)).toBeGreaterThan(0);
    expect(arcticDistanceKm(60)).toBeLessThan(0);
  });
});

describe("polar map SVG contract", () => {
  const svg = polarMapSvg({
    ariaLabel: "test map",
    pins: [
      { id: "f1", name: "Fund <One>", lat: 64.1, lng: -21.9, href: "/funds/f1", radius: 6 },
      { id: "a1", name: "Asset", lat: 71.2, lng: 72.0, kind: "asset", linkedTo: "f1", href: "/funds/f1#assets" },
    ],
  });

  test("it is one accessible SVG with a title", () => {
    expect(svg.startsWith('<svg class="pm-svg"')).toBe(true);
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="test map"');
    expect(svg).toContain("<title>test map</title>");
    expect(svg.trim().endsWith("</svg>")).toBe(true);
  });

  test("every pin is a link and the text is escaped", () => {
    expect(svg).toContain('<a href="/funds/f1">');
    expect(svg).toContain('<a href="/funds/f1#assets">');
    expect(svg).toContain("Fund &lt;One&gt;");
    expect(svg).not.toContain("Fund <One>");
  });

  test("an asset pin is tethered to its fund and drawn as a diamond", () => {
    expect(svg).toContain('class="pm-tether"');
    expect(svg).toContain('class="pm-pin pm-asset"');
  });

  test("focus rings the selected fund and dims the others", () => {
    const focused = polarMapSvg({ ariaLabel: "f", focus: "f1", pins: [
      { id: "f1", name: "One", lat: 64, lng: 10 },
      { id: "f2", name: "Two", lat: 68, lng: 20 },
    ] });
    expect(focused).toContain('stroke-dasharray="3 3"');
    expect(focused).toContain("pm-dim");
  });

  test("a halo pin carries country context in its tooltip and a dimmed pin stays linked", () => {
    const filtered = polarMapSvg({ ariaLabel: "hz", pins: [
      { id: "f1", name: "One", lat: 64, lng: 10, href: "/funds/f1", halo: "2 Arctic horizon events in Norway" },
      { id: "f2", name: "Two", lat: 68, lng: 20, href: "/funds/f2", dimmed: true },
    ] });
    expect(filtered).toContain('class="pm-halo"');
    expect(filtered).toContain("2 Arctic horizon events in Norway");
    expect(filtered).toContain('<a href="/funds/f1">');
    expect(filtered).toContain('class="pm-pin pm-dim"');
    expect(filtered).toContain('<a href="/funds/f2">');
  });

  test("no pin coordinate leaks NaN into the markup", () => {
    expect(svg).not.toContain("NaN");
  });
});

describe("land silhouette (Natural Earth 50m, public domain)", () => {
  test("the Arctic is in the silhouette and the ocean is not", () => {
    expect(insideLand(78.7, 16)).toBe(true); // Svalbard
    expect(insideLand(80.8, 50)).toBe(true); // Franz Josef Land (absent from the old 110m cut)
    expect(insideLand(72, -40)).toBe(true); // Greenland
    expect(insideLand(85, 0)).toBe(false); // Arctic Ocean
    expect(insideLand(75, 40)).toBe(false); // Barents Sea
  });

  test("the path is compact relative SVG and stays within the page budget", () => {
    const d = landPath();
    expect(d.length).toBeLessThanOrEqual(40_000);
    expect(d.startsWith("M")).toBe(true);
    expect(d).not.toMatch(/[ML][-\d.]+\s[-\d.]+[ML]/);
    expect(landRings().length).toBeGreaterThanOrEqual(200);
  });
});
describe("sea-ice reference edge (NSIDC Sea Ice Index v4.0)", () => {
  test("the September median edge is sourced and stays inside the Arctic", () => {
    const parts = iceEdgeParts();
    expect(parts.length).toBeGreaterThanOrEqual(5);
    for (const part of parts) for (const [, lat] of part) expect(lat).toBeGreaterThan(ARCTIC_CIRCLE_LAT - 0.5);
    expect(iceEdgePath().startsWith("M")).toBe(true);
  });

  test("the map draws the ice edge under the pins with a source credit", () => {
    const svg = polarMapSvg({ ariaLabel: "ice map", pins: [] });
    expect(svg).toContain('class="pm-ice"');
    expect(svg).toContain("NSIDC");
    expect(svg.indexOf('class="pm-ice"')).toBeLessThan(svg.indexOf('class="pm-circle"'));
  });
});

describe("rim clamping (pins outside the 45N edge)", () => {
  test("a fund below the map edge is clamped inside the circle and says so", () => {
    const svg = polarMapSvg({ ariaLabel: "rim", pins: [
      { id: "f1", name: "Singapore fund", lat: 1.35, lng: 103.8, href: "/funds/f1" },
      { id: "f2", name: "Oslo fund", lat: 59.9, lng: 10.7, href: "/funds/f2" },
    ] });
    expect(svg).toContain("pm-rim");
    expect(svg).toContain("shown at the rim: outside the 45N map edge");
    const radii = [...svg.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="[\d.]+" fill="#7cc8ff"/g)]
      .map((m) => Math.hypot(Number(m[1]) - 320, Number(m[2]) - 320));
    expect(radii.length).toBe(2);
    for (const d of radii) expect(d).toBeLessThanOrEqual(300);
    expect(Math.max(...radii)).toBeGreaterThan(290);
  });

  test("an asset tether starts and ends at the clamped positions", () => {
    const svg = polarMapSvg({ ariaLabel: "rim tether", pins: [
      { id: "f1", name: "Singapore fund", lat: 1.35, lng: 103.8, href: "/funds/f1" },
      { id: "a1", name: "Asset", lat: 70, lng: 20, kind: "asset", linkedTo: "f1", href: "/funds/f1#assets" },
    ] });
    const m = svg.match(/<line class="pm-tether" x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/);
    expect(m).not.toBeNull();
    expect(Math.hypot(Number(m![1]) - 320, Number(m![2]) - 320)).toBeLessThanOrEqual(300);
  });
});
