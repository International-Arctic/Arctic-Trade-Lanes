/**
 * Tests for the Arctic space layer: the orbital geometry that explains why the
 * Arctic needs polar stations, and the integrity of the sourced asset list.
 */
import { describe, expect, test } from "bun:test";
import {
  ARCTIC_CIRCLE_LAT,
  EARTH_RADIUS_KM,
  ORBIT_BANDS,
  SPACE_ASSETS,
  SPACE_NETWORKS,
  SVALBARD_LAT,
  arcticAssets,
  elevationAtLatitudeDeg,
  elevationDeg,
  horizonGroundArcKm,
  isArctic,
  maxVisibleLatitudeDeg,
  orbitBandRows,
  orbitGeometry,
  round,
  spaceGeoJSON,
  spaceStats,
} from "./space-core";

describe("orbital geometry", () => {
  test("horizon ground arc grows with altitude", () => {
    expect(horizonGroundArcKm(550)).toBeCloseTo(2557, 0);
    expect(horizonGroundArcKm(35786)).toBeCloseTo(9041, 0);
    expect(horizonGroundArcKm(1200)).toBeGreaterThan(horizonGroundArcKm(550));
  });

  test("max visible latitude: GEO is nearly useless at the pole, MEO fails earlier", () => {
    expect(maxVisibleLatitudeDeg(35786)).toBeCloseTo(81.3, 1);
    expect(maxVisibleLatitudeDeg(8000)).toBeCloseTo(63.7, 1);
    expect(maxVisibleLatitudeDeg(550)).toBeCloseTo(23.0, 1);
  });

  test("a satellite overhead is at 90 deg, one at the horizon at 0 deg", () => {
    expect(elevationDeg(35786, 0)).toBeCloseTo(90, 6);
    expect(elevationDeg(35786, horizonGroundArcKm(35786))).toBeCloseTo(0, 6);
  });

  test("GEO barely clears the horizon at Svalbard, MEO and LEO from the equator do not", () => {
    const geo = elevationAtLatitudeDeg(35786, SVALBARD_LAT);
    expect(geo).toBeGreaterThan(0);
    expect(geo).toBeLessThan(5);
    expect(elevationAtLatitudeDeg(8000, SVALBARD_LAT)).toBeLessThan(0);
    expect(elevationAtLatitudeDeg(550, SVALBARD_LAT)).toBeLessThan(0);
  });

  test("elevation is antisymmetric in latitude for an equatorial-plane satellite", () => {
    expect(elevationAtLatitudeDeg(35786, 40)).toBeCloseTo(elevationAtLatitudeDeg(35786, -40), 9);
  });

  test("orbitGeometry keeps the raw numbers and orbitBandRows rounds for display", () => {
    const g = orbitGeometry(35786);
    expect(g.altKm).toBe(35786);
    expect(g.maxVisibleLatDeg).toBeCloseTo(81.3, 1);
    const rows = orbitBandRows();
    expect(rows).toHaveLength(ORBIT_BANDS.length);
    expect(rows.every((r) => Number.isFinite(r.elevationAtSvalbardDeg))).toBe(true);
    expect(round(1.26, 1)).toBe(1.3);
  });
});

describe("arctic filter", () => {
  test("the Arctic Circle boundary is inclusive and works in both hemispheres", () => {
    expect(isArctic(ARCTIC_CIRCLE_LAT)).toBe(true);
    expect(isArctic(ARCTIC_CIRCLE_LAT - 0.001)).toBe(false);
    expect(isArctic(-70)).toBe(true);
    expect(isArctic(60.82)).toBe(false);
  });

  test("only above-the-circle assets are listed as arctic", () => {
    const ids = arcticAssets().map((a) => a.id);
    expect(ids).toContain("svalsat");
    expect(ids).toContain("inuvik-issf");
    expect(ids).toContain("andoya");
    expect(ids).toContain("esrange");
    expect(ids).not.toContain("saxavord");
    expect(ids).not.toContain("poker-flat");
  });
});

describe("asset integrity", () => {
  test("ids are unique and coordinates are valid WGS84", () => {
    const ids = SPACE_ASSETS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of SPACE_ASSETS) {
      expect(a.lat).toBeGreaterThanOrEqual(-90);
      expect(a.lat).toBeLessThanOrEqual(90);
      expect(a.lng).toBeGreaterThanOrEqual(-180);
      expect(a.lng).toBeLessThanOrEqual(180);
    }
  });

  test("every claim carries a confidence label and a public https source", () => {
    for (const rec of [...SPACE_ASSETS, ...SPACE_NETWORKS]) {
      expect(["VERIFIED", "REPORTED", "TARGET"]).toContain(rec.confidence);
      expect(rec.sources.length).toBeGreaterThan(0);
      for (const s of rec.sources) expect(s.startsWith("https://")).toBe(true);
    }
  });

  test("a VERIFIED record is backed by at least two independent sources", () => {
    for (const rec of [...SPACE_ASSETS, ...SPACE_NETWORKS]) {
      if (rec.confidence === "VERIFIED") expect(rec.sources.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("networks describe an orbit and an Arctic role", () => {
    for (const n of SPACE_NETWORKS) {
      expect(n.orbit.length).toBeGreaterThan(5);
      expect(n.arcticRole.length).toBeGreaterThan(20);
    }
  });

  test("stats match the lists", () => {
    const s = spaceStats();
    expect(s.assets).toBe(SPACE_ASSETS.length);
    expect(s.networks).toBe(SPACE_NETWORKS.length);
    expect(s.arctic).toBe(arcticAssets().length);
    expect(s.byKind["ground-station"] + s.byKind["launch-site"]).toBe(SPACE_ASSETS.length);
  });
});

describe("geojson", () => {
  test("one point feature per asset, lng/lat order, arctic flag attached", () => {
    const fc = spaceGeoJSON();
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(SPACE_ASSETS.length);
    for (const f of fc.features) {
      expect(f.geometry.type).toBe("Point");
      const [lng, lat] = f.geometry.coordinates as [number, number];
      const src = SPACE_ASSETS.find((a) => a.id === f.properties.id)!;
      expect(lng).toBe(src.lng);
      expect(lat).toBe(src.lat);
      expect(f.properties.arcticCircle).toBe(isArctic(src.lat));
    }
    // The Svalbard pin is inside the Arctic Circle; the Shetland one is not.
    const sv = fc.features.find((f) => f.properties.id === "svalsat")!;
    const sx = fc.features.find((f) => f.properties.id === "saxavord")!;
    expect(sv.properties.arcticCircle).toBe(true);
    expect(sx.properties.arcticCircle).toBe(false);
  });
});
