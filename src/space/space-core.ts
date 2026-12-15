/**
 * Arctic space layer core (2026-12-15).
 *
 * Ground stations, launch sites and satellite networks that actually serve the
 * Arctic, plus the plain orbital geometry that explains why the region needs its
 * own infrastructure: a geostationary satellite sits at the horizon near 81.3 N
 * and a 8,000 km MEO near 63.7 N, so polar LEO and highly elliptical orbits are
 * what reach the pole.
 *
 * Every record carries a confidence label and public source URLs:
 *   VERIFIED - 2+ independent sources (agency, operator, reference)
 *   REPORTED - one credible source or industry press
 *   TARGET   - planned/contracted, not yet operating
 *
 * Coordinates are WGS84 decimal degrees. Pure data + math, no I/O.
 */

export const EARTH_RADIUS_KM = 6371;
export const ARCTIC_CIRCLE_LAT = 66.5622;
export const SVALBARD_LAT = 78.2298;
export const SPACE_UPDATED = "2026-12-15";

export type Confidence = "VERIFIED" | "REPORTED" | "TARGET";
export type SpaceKind = "ground-station" | "launch-site";

export type SpaceAsset = {
  id: string;
  name: string;
  kind: SpaceKind;
  operator: string;
  country: string;
  since: string;
  lat: number;
  lng: number;
  notes: string;
  confidence: Confidence;
  sources: string[];
};

export type SpaceNetwork = {
  id: string;
  name: string;
  operator: string;
  orbit: string;
  arcticRole: string;
  confidence: Confidence;
  sources: string[];
};

export const SPACE_ASSETS: SpaceAsset[] = [
  {
    id: "svalsat",
    name: "Svalbard Satellite Station (SvalSat)",
    kind: "ground-station",
    operator: "KSAT (Kongsberg Satellite Services)",
    country: "NO",
    since: "1997",
    lat: 78.2298,
    lng: 15.4078,
    notes:
      "On Platåberget above Longyearbyen. The world's largest polar ground station (160+ antennas in 2024) and, with TrollSat in Antarctica, one of the only two stations that can see every daily pass of a polar-orbiting LEO satellite.",
    confidence: "VERIFIED",
    sources: [
      "https://en.wikipedia.org/wiki/Svalbard_Satellite_Station",
      "https://www.esa.int/ESA_Multimedia/Images/2024/08/KSAT_ground_station_in_Svalbard",
    ],
  },
  {
    id: "inuvik-issf",
    name: "Inuvik Satellite Station Facility (ISSF)",
    kind: "ground-station",
    operator: "NRCan / Canada Centre for Mapping and Earth Observation (hosts DLR, SSC, CSA antennas)",
    country: "CA",
    since: "2010",
    lat: 68.3192,
    lng: -133.5335,
    notes:
      "Above the Arctic Circle in the Northwest Territories. S/X/Ka-band antennas that receive every pass of a polar-orbiting satellite; paired with Esrange for near-continuous northern coverage.",
    confidence: "VERIFIED",
    sources: [
      "https://dlr.de/en/dlr/about-us/history-of-dlr/a-decade-of-satellite-data-reception-in-inuvik",
      "https://spacenews.com/swedish-space-corporation-expands-at-the-inuvik-satellite-station-facility",
    ],
  },
  {
    id: "poker-flat",
    name: "Poker Flat Research Range / Alaska Ground Station",
    kind: "ground-station",
    operator: "University of Alaska Fairbanks",
    country: "US",
    since: "1969",
    lat: 65.118,
    lng: -147.479,
    notes:
      "Sounding-rocket range north of Fairbanks with NASA S/X-band ground-station services (Aqua, Aura, Terra, Landsat 7). 1.5° south of the Arctic Circle, still a high-latitude downlink for polar missions.",
    confidence: "REPORTED",
    sources: ["https://en.wikipedia.org/wiki/Poker_Flat_Research_Range"],
  },
  {
    id: "andoya",
    name: "Andøya Spaceport",
    kind: "launch-site",
    operator: "Andøya Space (Isar Aerospace on pad A)",
    country: "NO",
    since: "2023",
    lat: 69.27,
    lng: 16.02,
    notes:
      "The first orbital launch from European soil outside Russia: Isar Spectrum flight 2 reached sun-synchronous orbit with five satellites on 2026-09-05. Flight 1 (2025-03-30) was terminated about 30 s after liftoff.",
    confidence: "VERIFIED",
    sources: ["https://en.wikipedia.org/wiki/Andøya_Space", "https://orbitalradar.com/spaceports/andoya"],
  },
  {
    id: "esrange",
    name: "Esrange Space Center (LC-3 orbital complex)",
    kind: "launch-site",
    operator: "Swedish Space Corporation (SSC)",
    country: "SE",
    since: "1966 (sounding rockets), LC-3 2023",
    lat: 67.89,
    lng: 21.1,
    notes:
      "Above the Arctic Circle near Kiruna: sounding rockets and stratospheric balloons since 1966, an orbital complex since 2023 that has not yet reached orbit. Also a polar ground station, and a test bed for the Themis reusable stage.",
    confidence: "VERIFIED",
    sources: [
      "https://orbitalradar.com/spaceports/esrange",
      "https://newspaceeconomy.ca/2026/10/20/european-spaceports-2026",
    ],
  },
  {
    id: "saxavord",
    name: "SaxaVord Spaceport",
    kind: "launch-site",
    operator: "SaxaVord Spaceport Ltd",
    country: "GB",
    since: "2023 (CAA licence)",
    lat: 60.82,
    lng: -0.78,
    notes:
      "On Unst, Shetland: Europe's first fully licensed vertical orbital launch site (CAA, December 2023). Sub-Arctic at 60.8 N, but on the polar launch corridor; first orbital launch still pending in the 2026 sources.",
    confidence: "VERIFIED",
    sources: [
      "https://saxavord.com/wp-content/uploads/2026/02/SaxaVord-Spaceport-The-Place-for-Space-Brochure-January-2026.pdf",
      "https://keeptrack.space/deep-dive/andoya-spaceport",
    ],
  },
];

export const SPACE_NETWORKS: SpaceNetwork[] = [
  {
    id: "iridium",
    name: "Iridium NEXT",
    operator: "Iridium Communications",
    orbit: "LEO ~780 km, 86.4°, 66 operational + 9 spares",
    arcticRole:
      "The only commercial satellite system covering both poles continuously. L-band voice and data; Certus up to 704 kbit/s. The baseline for Arctic shipping, research and safety traffic.",
    confidence: "VERIFIED",
    sources: ["https://orbitalradar.com/satellites/operator/iridium", "https://ast-networks.com/insights/blog/starlink-alternatives"],
  },
  {
    id: "oneweb",
    name: "Eutelsat OneWeb",
    operator: "Eutelsat Group",
    orbit: "LEO ~1,200 km, 87.9°, 12 planes, 648 satellites",
    arcticRole:
      "Near-polar enterprise, government and maritime broadband. Tusass in Greenland chose Eutelsat OneWeb in October 2026.",
    confidence: "VERIFIED",
    sources: ["https://orbitalradar.com/satellites/operator/oneweb", "https://ast-networks.com/insights/blog/starlink-alternatives"],
  },
  {
    id: "asbm",
    name: "Arctic Satellite Broadband Mission (ASBM-1/2)",
    operator: "Space Norway (Heosat) with Viasat; US Space Force and Norwegian Armed Forces payloads",
    orbit: "HEO, two satellites launched 2024-08-11 on Falcon 9 from Vandenberg",
    arcticRole:
      "The first commercial broadband payload in a highly elliptical orbit (Viasat GX10A/GX10B Ka-band), giving persistent coverage over the North; also the first operational US DoD payload hosted on an international spacecraft (EPS-R).",
    confidence: "VERIFIED",
    sources: [
      "https://www.viasat.com/news/latest-news/corporate/2024/arctic-broadband-on-the-way-as-viasat-confirms-successful-launch",
      "https://www.northropgrumman.com/what-we-do/space/missions/arctic-satellite-broadband-mission",
      "https://spacenews.com/arctic-broadband-satellites-complete-key-tests-ahead-of-mid-2024-launch",
    ],
  },
  {
    id: "starlink",
    name: "Starlink",
    operator: "SpaceX",
    orbit: "LEO ~480–550 km, several shells including polar",
    arcticRole:
      "Consumer and maritime broadband across Alaska, Canada and the Nordics. The Government of Greenland has not authorised it since 2024. Satellite count is an industry figure, not an operator filing.",
    confidence: "REPORTED",
    sources: [
      "https://www.highnorthnews.com/en/elon-musks-starlink-expands-provide-coverage-much-arctic",
      "https://www.arctictoday.com/as-greenland-rejects-starlink-china-and-russia-tighten-military-ties",
    ],
  },
  {
    id: "iris2",
    name: "IRIS²",
    operator: "European Union / SpaceRISE (SES, Eutelsat, Hispasat)",
    orbit: "LEO + MEO: 290 satellites contracted 2024-12-16, expanded 2026 to 348 (330 LEO + 18 MEO)",
    arcticRole:
      "European sovereign connectivity including strategic Arctic areas. Contracted and funded; service is a target, with first launches planned for 2029 and services around 2030–31.",
    confidence: "TARGET",
    sources: [
      "https://www.satellitetoday.com/government-military/2024/10/31/europe-taps-group-led-by-eutelsat-hispasat-and-ses-to-build-iris%C2%B2-constellation",
      "https://europeanspaceflight.com/iris2-gets-green-light-with-more-money-and-more-satellites",
    ],
  },
  {
    id: "telesat-lightspeed",
    name: "Telesat Lightspeed",
    operator: "Telesat",
    orbit: "LEO, polar-capable",
    arcticRole:
      "Canadian sovereign and enterprise broadband capacity with high-latitude coverage; Viasat has said it will integrate Lightspeed capacity.",
    confidence: "REPORTED",
    sources: [
      "https://www.telesat.com/blog/how-telesat-lightspeed-can-serve-as-a-bridge-to-iris%c2%b2",
      "https://www.investing.com/news/company-news/viasat-launches-arctic-satellite-services-for-government-use-93CH-4038530",
    ],
  },
];

export type OrbitBand = { id: string; label: string; altKm: number };

/** Representative orbit altitudes, named by the kind of system that flies there. */
export const ORBIT_BANDS: OrbitBand[] = [
  { id: "leo-550", label: "LEO 550 km (Starlink-class)", altKm: 550 },
  { id: "leo-1200", label: "LEO 1,200 km (OneWeb-class)", altKm: 1200 },
  { id: "meo-8000", label: "MEO 8,000 km (IRIS² MEO-class)", altKm: 8000 },
  { id: "geo", label: "GEO 35,786 km", altKm: 35786 },
];

export const deg = (rad: number): number => (rad * 180) / Math.PI;
export const rad = (d: number): number => (d * Math.PI) / 180;

/** Ground arc distance from the sub-satellite point to the horizon. */
export function horizonGroundArcKm(altKm: number): number {
  const r = EARTH_RADIUS_KM + Math.max(0, altKm);
  return EARTH_RADIUS_KM * Math.acos(EARTH_RADIUS_KM / r);
}

/** Highest latitude that can still see a satellite in an equatorial-plane orbit. */
export function maxVisibleLatitudeDeg(altKm: number): number {
  const r = EARTH_RADIUS_KM + Math.max(0, altKm);
  return deg(Math.acos(EARTH_RADIUS_KM / r));
}

/**
 * Elevation angle of a satellite above the local horizon, given the ground arc
 * between observer and sub-satellite point. 90° overhead, 0° at the horizon,
 * negative below it.
 */
export function elevationDeg(altKm: number, groundArcKm: number): number {
  const theta = Math.max(0, groundArcKm) / EARTH_RADIUS_KM;
  const r = EARTH_RADIUS_KM + Math.max(0, altKm);
  return deg(Math.atan2(Math.cos(theta) - EARTH_RADIUS_KM / r, Math.sin(theta)));
}

/** Elevation at a given latitude for a satellite on the same meridian over the equator. */
export function elevationAtLatitudeDeg(altKm: number, latDeg: number): number {
  return elevationDeg(altKm, rad(Math.min(90, Math.abs(latDeg))) * EARTH_RADIUS_KM);
}

export function orbitGeometry(altKm: number) {
  return {
    altKm,
    maxVisibleLatDeg: maxVisibleLatitudeDeg(altKm),
    horizonGroundArcKm: horizonGroundArcKm(altKm),
  };
}

export const round = (n: number, d = 1): number => Number(n.toFixed(d));

export function orbitBandRows() {
  return ORBIT_BANDS.map((b) => {
    const g = orbitGeometry(b.altKm);
    return {
      ...b,
      maxVisibleLatDeg: round(g.maxVisibleLatDeg),
      horizonGroundArcKm: Math.round(g.horizonGroundArcKm),
      elevationAtSvalbardDeg: round(elevationAtLatitudeDeg(b.altKm, SVALBARD_LAT)),
    };
  });
}

export const isArctic = (lat: number): boolean => Math.abs(lat) >= ARCTIC_CIRCLE_LAT;

export const arcticAssets = (): SpaceAsset[] => SPACE_ASSETS.filter((a) => isArctic(a.lat));

export function spaceStats() {
  const byKind: Record<SpaceKind, number> = { "ground-station": 0, "launch-site": 0 };
  for (const a of SPACE_ASSETS) byKind[a.kind] += 1;
  const byConfidence: Record<Confidence, number> = { VERIFIED: 0, REPORTED: 0, TARGET: 0 };
  for (const a of [...SPACE_ASSETS, ...SPACE_NETWORKS]) byConfidence[a.confidence] += 1;
  return {
    assets: SPACE_ASSETS.length,
    networks: SPACE_NETWORKS.length,
    arctic: arcticAssets().length,
    byKind,
    byConfidence,
    countries: [...new Set(SPACE_ASSETS.map((a) => a.country))].sort(),
  };
}

export function spaceGeoJSON() {
  return {
    type: "FeatureCollection" as const,
    name: "arctic-space",
    updated: SPACE_UPDATED,
    features: SPACE_ASSETS.map((a) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [a.lng, a.lat] },
      properties: {
        id: a.id,
        name: a.name,
        kind: a.kind,
        operator: a.operator,
        country: a.country,
        since: a.since,
        confidence: a.confidence,
        arcticCircle: isArctic(a.lat),
      },
    })),
  };
}
