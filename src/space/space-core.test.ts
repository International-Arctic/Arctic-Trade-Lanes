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
  SPACE_NETWORKS,  TERMINAL_CLASSES,
  SVALBARD_LAT,
  arcticAssets,  coverageRows,
  groundArcAtElevationKm,
  maxAngularRateDegS,
  maxDopplerKhz,
  maxLatitudeAtElevationDeg,
  maxLatitudeForInclination,
  elevationAtLatitudeDeg,
  elevationDeg,  footprintDiameterKm,
  horizonGroundArcKm,
  isArctic,
  maxVisibleLatitudeDeg,
  orbitBandRows,
  orbitGeometry,  passDurationSec,
  orbitalPeriodSec,
  orbitalSpeedKmS,
  satellitesForContinuousCoverage,
  visibleEarthFraction,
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

describe("link and coverage geometry", () => {
  test("a 10 deg masking angle shrinks the reach of every band", () => {
    for (const b of ORBIT_BANDS) {
      expect(maxLatitudeAtElevationDeg(b.altKm, 10)).toBeLessThanOrEqual(maxVisibleLatitudeDeg(b.altKm) + 1e-9);
      expect(groundArcAtElevationKm(b.altKm, 10)).toBeLessThan(horizonGroundArcKm(b.altKm));
    }
    expect(maxLatitudeAtElevationDeg(35786, 10)).toBeCloseTo(71.4, 1);
  });

  test("GEO does not clear a 10 deg mask at Svalbard", () => {
    expect(maxLatitudeAtElevationDeg(35786, 10)).toBeLessThan(SVALBARD_LAT);
    expect(maxLatitudeAtElevationDeg(40000, 10)).toBeCloseTo(72.2, 1);
    expect(maxLatitudeAtElevationDeg(40000, 10)).toBeGreaterThan(maxLatitudeAtElevationDeg(35786, 10));
  });

  test("visible share of the Earth: under 4% at 550 km, 42% at GEO", () => {
    expect(visibleEarthFraction(550) * 100).toBeCloseTo(3.97, 1);
    expect(visibleEarthFraction(35786) * 100).toBeCloseTo(42.4, 0);
  });

  test("a LEO pass is minutes, and a pole link needs a dozen-plus satellites", () => {
    expect(passDurationSec(550)).toBeGreaterThan(300);
    expect(passDurationSec(550)).toBeLessThan(600);
    expect(satellitesForContinuousCoverage(550)).toBe(14);
    expect(satellitesForContinuousCoverage(8000)).toBeLessThan(satellitesForContinuousCoverage(550));
    expect(satellitesForContinuousCoverage(1200)).toBe(9);
  });

  test("angular rate and doppler fall with altitude", () => {
    expect(maxAngularRateDegS(550)).toBeCloseTo(0.79, 1);
    expect(maxDopplerKhz(550, 1575.42)).toBeCloseTo(39.9, 0);
    expect(maxAngularRateDegS(35786)).toBeLessThan(0.01);
    expect(maxDopplerKhz(35786, 1575.42)).toBeLessThan(maxDopplerKhz(550, 1575.42));
  });

  test("inclination caps the latitude a satellite can ever reach", () => {
    expect(maxLatitudeForInclination(550, 53)).toBeCloseTo(76, 0);
    expect(maxLatitudeForInclination(550, 53)).toBeLessThan(SVALBARD_LAT);
    expect(maxLatitudeForInclination(550, 97.6)).toBe(90);
    expect(maxLatitudeForInclination(550, -53)).toBe(maxLatitudeForInclination(550, 53));
  });

  test("coverageRows carries every band and leaves the fixed GEO row static", () => {
    const rows = coverageRows();
    expect(rows).toHaveLength(ORBIT_BANDS.length);
    const geo = rows.find((r) => r.id === "geo")!;
    const leo = rows.find((r) => r.id === "leo-550")!;
    expect(geo.passSec).toBeNull();
    expect(geo.satsForPole).toBeNull();
    expect(geo.angularRateDegS).toBeNull();
    expect(leo.passSec).toBeGreaterThan(0);
    expect(leo.satsForPole).toBe(14);
    expect(leo.maxLatitudeAt10Deg).toBeLessThan(geo.maxLatitudeAt10Deg);
  });

  test("terminal classes are generic descriptions with no empty fields", () => {
    expect(TERMINAL_CLASSES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(TERMINAL_CLASSES.map((t) => t.id)).size).toBe(TERMINAL_CLASSES.length);
    for (const t of TERMINAL_CLASSES) {
      expect(t.name.length).toBeGreaterThan(3);
      expect(t.tracking.length).toBeGreaterThan(10);
      expect(t.arcticNote.length).toBeGreaterThan(40);
    }
  });
});

describe("link and coverage geometry", () => {
  test("orbital speed falls with altitude, period rises", () => {
    expect(orbitalSpeedKmS(550)).toBeGreaterThan(orbitalSpeedKmS(35786));
    expect(orbitalSpeedKmS(550)).toBeCloseTo(7.59, 1);
    expect(orbitalPeriodSec(550)).toBeCloseTo(5735, -1);
  });

  test("a 10 deg masking angle shrinks the reachable arc below the horizon arc", () => {
    const horizon = groundArcAtElevationKm(550, 0);
    const masked = groundArcAtElevationKm(550, 10);
    expect(masked).toBeLessThan(horizon);
    expect(masked).toBeCloseTo(1665, -1);
    expect(horizon).toBeCloseTo(horizonGroundArcKm(550), 6);
  });

  test("GEO cannot reach Svalbard at a 10 deg masking angle, LEO reaches even less", () => {
    expect(maxLatitudeAtElevationDeg(35786, 10)).toBeCloseTo(71.4, 1);
    expect(maxLatitudeAtElevationDeg(8000, 10)).toBeCloseTo(54.1, 1);
    expect(maxLatitudeAtElevationDeg(550, 10)).toBeCloseTo(15.0, 1);
  });

  test("inclination caps the latitude a satellite can ever serve", () => {
    expect(maxLatitudeForInclination(550, 53)).toBeCloseTo(76.0, 1);
    expect(maxLatitudeForInclination(550, 53)).toBeLessThan(SVALBARD_LAT);
    expect(maxLatitudeForInclination(550, 97.6)).toBe(90);
    expect(maxLatitudeForInclination(550, 97.6, 10)).toBe(90);
  });

  test("footprint and visible share match the spherical cap", () => {
    expect(footprintDiameterKm(550)).toBeCloseTo(5114, -1);
    expect(visibleEarthFraction(35786)).toBeCloseTo(0.424, 2);
    expect(visibleEarthFraction(550)).toBeCloseTo(0.0397, 3);
    expect(visibleEarthFraction(0)).toBe(0);
  });

  test("a LEO pass lasts minutes; ~14 satellites keep a pole covered", () => {
    expect(passDurationSec(550)).toBeCloseTo(439, -1);
    expect(satellitesForContinuousCoverage(550)).toBe(14);
    expect(satellitesForContinuousCoverage(1200)).toBe(9);
    expect(satellitesForContinuousCoverage(8000)).toBe(8);
    expect(satellitesForContinuousCoverage(550, 0)).toBeLessThan(satellitesForContinuousCoverage(550, 10));
  });

  test("peak angular rate and Doppler scale with orbital speed", () => {
    expect(maxAngularRateDegS(550)).toBeCloseTo(0.79, 1);
    expect(maxAngularRateDegS(550)).toBeGreaterThan(maxAngularRateDegS(35786) * 50);
    expect(maxDopplerKhz(550, 1575.42)).toBeCloseTo(39.9, 0);
  });

  test("coverage rows keep GEO and HEO geometry but leave moving-orbit figures null", () => {
    const rows = coverageRows();
    expect(rows).toHaveLength(ORBIT_BANDS.length);
    const geo = rows.find((r) => r.id === "geo")!;
    const heo = rows.find((r) => r.id === "heo-apogee")!;
    const leo = rows.find((r) => r.id === "leo-550")!;
    expect(geo.passSec).toBeNull();
    expect(geo.satsForPole).toBeNull();
    expect(heo.angularRateDegS).toBeNull();
    expect(geo.maxLatitudeAt10Deg).toBeGreaterThan(leo.maxLatitudeAt10Deg);
    expect(leo.passSec).toBe(439);
    expect(leo.satsForPole).toBe(14);
  });

  test("terminal classes are generic, unique and explain an Arctic consequence", () => {
    const ids = TERMINAL_CLASSES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TERMINAL_CLASSES) {
      expect(t.name.length).toBeGreaterThan(3);
      expect(t.arcticNote.length).toBeGreaterThan(80);
    }
    expect(ids).toContain("handheld");
    expect(ids).toContain("flat-panel");
  });
});
