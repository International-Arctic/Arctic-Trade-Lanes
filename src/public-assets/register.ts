/**
 * PUBLIC-ASSETS-20261219 -- the Arctic public assets register.
 *
 * One curated OSINT dataset (data/arctic-public-assets.json) of publicly owned
 * or publicly funded Arctic assets: nuclear icebreakers and nuclear cargo
 * ships, scientific stations, satellite ground stations, spaceports, Norwegian
 * public structures, icebreakers, coast guard vessels and research vessels.
 *
 * The register is built and validated by scripts/build-arctic-public-assets.py;
 * this module only reads it, names the kinds and exports the machine views.
 * Nothing here invents a fact: every entry carries its own sources and grades.
 */
import { readFileSync } from "node:fs";

export type Source = {
  publisher: string;
  title?: string;
  url: string;
  retrieved: string;
  kind?: string;
  license?: string;
};

export type Fact = { k: string; v: string; grade: "A" | "B" | "C"; src: number[] };

export type Asset = {
  id: string;
  kind: string;
  name: string;
  name_local?: string | null;
  country: string;
  iso2: string;
  operator: string;
  ownership: string;
  status: string;
  class?: string | null;
  commissioned?: number | null;
  location: {
    lat: number;
    lon: number;
    place: string;
    role: string;
    precision: string;
    precision_m?: number | null;
    arctic_band: string;
  };
  facts: Fact[];
  sources: Source[];
  tags: string[];
  note?: string;
  vessel?: Record<string, unknown>;
  station?: Record<string, unknown>;
  structure?: Record<string, unknown>;
};

export type RegisterCounts = {
  total: number;
  by_kind: Record<string, number>;
  by_country: Record<string, number>;
  by_status: Record<string, number>;
  by_band: Record<string, number>;
  facts: number;
  sources: number;
};

export type Register = {
  schema: string;
  title: string;
  as_of: string;
  generated: string;
  license: { data: string; attribution: string; url: string };
  crs: { display: string; polar: string };
  counts: RegisterCounts;
  assets: Asset[];
};

export const ORIGIN = "https://arctictradelanes.com";

const REGISTER_URL = new URL("../../data/arctic-public-assets.json", import.meta.url);
const GEOJSON_URL = new URL("../../data/arctic-public-assets.geojson", import.meta.url);
const CSV_URL = new URL("../../dataset/arctic_public_assets.csv", import.meta.url);
const SCHEMA_URL = new URL("../../data/schemas/arctic-public-assets.schema.json", import.meta.url);

let registerMemo: Register | null = null;
let geojsonMemo: any = null;
let schemaMemo: any = null;
let csvMemo: string | null = null;

export function arcticPublicAssets(): Register {
  if (!registerMemo) registerMemo = JSON.parse(readFileSync(REGISTER_URL, "utf8")) as Register;
  return registerMemo;
}

export function arcticPublicAssetsGeoJSON(): any {
  if (!geojsonMemo) geojsonMemo = JSON.parse(readFileSync(GEOJSON_URL, "utf8"));
  return geojsonMemo;
}

export function arcticPublicAssetsCsv(): string {
  if (csvMemo === null) csvMemo = readFileSync(CSV_URL, "utf8");
  return csvMemo;
}

export function arcticPublicAssetsSchema(): any {
  if (!schemaMemo) schemaMemo = JSON.parse(readFileSync(SCHEMA_URL, "utf8"));
  return schemaMemo;
}

/** Human names and colours per kind. The order is the order on the page. */
export const KIND_META: Record<string, { label: string; short: string; color: string }> = {
  nuclear_icebreaker: { label: "Nuclear icebreakers", short: "Nuclear icebreaker", color: "#f472b6" },
  nuclear_cargo_ship: { label: "Nuclear cargo ships", short: "Nuclear cargo", color: "#fb7185" },
  icebreaker: { label: "Icebreakers", short: "Icebreaker", color: "#60a5fa" },
  coast_guard_vessel: { label: "Coast guard vessels", short: "Coast guard", color: "#a78bfa" },
  research_vessel: { label: "Research vessels", short: "Research vessel", color: "#22d3ee" },
  research_station: { label: "Research stations", short: "Research station", color: "#34d399" },
  satellite_ground_station: { label: "Satellite ground stations", short: "Ground station", color: "#38bdf8" },
  spaceport: { label: "Spaceports", short: "Spaceport", color: "#fb923c" },
  public_structure: { label: "Norwegian public structures", short: "Public structure", color: "#fde047" },
};

export const KIND_ORDER = Object.keys(KIND_META);

export function kindMeta(kind: string): { label: string; short: string; color: string } {
  return KIND_META[kind] ?? { label: kind.replace(/_/g, " "), short: kind.replace(/_/g, " "), color: "#94a3b8" };
}

const STATUS_LABEL: Record<string, string> = {
  in_service: "In service",
  under_construction: "Under construction",
  launched: "Launched",
  laid_up: "Laid up",
  museum: "Museum",
  decommissioned: "Decommissioned",
  seasonal: "Seasonal",
  planned: "Planned",
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status] ?? status.replace(/_/g, " ");
}

const BAND_LABEL: Record<string, string> = {
  arctic: "Arctic (north of the Arctic Circle)",
  subarctic: "Subarctic (60-66.56 N)",
  gateway: "Gateway (south of 60 N: homeport, builder or HQ)",
};

export function bandLabel(band: string): string {
  return BAND_LABEL[band] ?? band;
}

export function assetsByKind(): { kind: string; meta: { label: string; short: string; color: string }; assets: Asset[] }[] {
  const reg = arcticPublicAssets();
  return KIND_ORDER.filter((kind) => reg.assets.some((a) => a.kind === kind)).map((kind) => ({
    kind,
    meta: kindMeta(kind),
    assets: reg.assets.filter((a) => a.kind === kind),
  }));
}

/** The compact pin payload the map script reads. */
export type MapPin = {
  id: string;
  n: string;
  k: string;
  la: number;
  lo: number;
  co: string;
  op: string;
  st: string;
  pl: string;
};

export function mapPins(): MapPin[] {
  return arcticPublicAssets().assets.map((a) => ({
    id: a.id,
    n: a.name,
    k: a.kind,
    la: a.location.lat,
    lo: a.location.lon,
    co: a.country,
    op: a.operator,
    st: statusLabel(a.status),
    pl: a.location.place,
  }));
}

/** The Arctic Circle reference line, as a GeoJSON LineString (one degree steps). */
export function arcticCircleGeoJSON(): { type: "Feature"; properties: { name: string }; geometry: { type: "LineString"; coordinates: [number, number][] } } {
  const coordinates: [number, number][] = [];
  for (let lon = -180; lon <= 180; lon += 1) coordinates.push([lon, 66.5622]);
  return {
    type: "Feature",
    properties: { name: "Arctic Circle (66.5622 N)" },
    geometry: { type: "LineString", coordinates },
  };
}

/** The API view: the register plus where its other machine surfaces live. */
export function publicAssetsJson() {
  return {
    ...arcticPublicAssets(),
    canonical: `${ORIGIN}/public-assets`,
    schema_url: `${ORIGIN}/api/schemas/arctic-public-assets.schema.json`,
    geojson_url: `${ORIGIN}/api/arctic-public-assets.geojson`,
    csv_url: `${ORIGIN}/api/arctic-public-assets.csv`,
  };
}
