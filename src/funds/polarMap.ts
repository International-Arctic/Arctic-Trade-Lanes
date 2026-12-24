/**
 * POLAR-MAP-20261218 -- the Arctic projection used on every funds page.
 *
 * A north-polar stereographic projection with the EPSG:3996 parameters
 * (lat_0 = 90, lat_ts = 71, lon_0 = 0), rendered as plain inline SVG: no WebGL,
 * no basemap request, no JavaScript, so the map survives text browsers,
 * crawlers and offline reads, and every pin is a real <a href>.
 *
 * Coordinates: fund headquarters and the `atlas_id` anchors come from the
 * published WGS84 atlas; the land silhouette is Natural Earth 50m land
 * (public domain), clipped north of 45 N, simplified and area-filtered by
 * scripts/build-arctic-land.mjs. Graticule and Arctic Circle are computed,
 * not drawn by hand.
 */

import { readFileSync } from "node:fs";
import { assetGlyphMarkup } from "./assetVisuals";

export const ARCTIC_CIRCLE_LAT = 66.5622;
const D2R = Math.PI / 180;
const LAT_EDGE = 45;
const SIZE = 640;
const R_PX = 300;
const CX = SIZE / 2;
const CY = SIZE / 2;
const K0 = (1 + Math.sin(71 * D2R)) / 2;

export type PolarPoint = { x: number; y: number; r: number };

/** Spherical polar stereographic, EPSG:3996 parameters. x/y in unit-sphere radii. */
export function projectPolar(lat: number, lon: number): PolarPoint {
  const phi = Math.max(-90, Math.min(90, lat)) * D2R;
  const lam = ((lon + 180) % 360 + 360) % 360 - 180;
  const rho = 2 * K0 * Math.tan(Math.PI / 4 - phi / 2);
  return { x: rho * Math.sin(lam * D2R), y: -rho * Math.cos(lam * D2R), r: rho };
}

const R_EDGE = projectPolar(LAT_EDGE, 0).r;
export const POLAR_SCALE = R_PX / R_EDGE;

/** Great-circle-ish distance in km from a latitude to the Arctic Circle line. */
export function arcticDistanceKm(lat: number): number {
  return Math.round((lat - ARCTIC_CIRCLE_LAT) * 111.32 * 10) / 10;
}

/** Pixel position inside the SVG for a WGS84 coordinate. */
export function polarPx(lat: number, lon: number): { x: number; y: number } {
  const p = projectPolar(lat, lon);
  return { x: round(CX + p.x * POLAR_SCALE), y: round(CY + p.y * POLAR_SCALE) };
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[c]);
}

let LAND_PATH: string | null = null;
let LAND_RINGS: number[][][] | null = null;

/** The published land rings (lon, lat), read once per process. */
export function landRings(): number[][][] {
  if (LAND_RINGS === null) {
    const fc = JSON.parse(readFileSync(new URL("../../public/atlas/arctic-land-50m.json", import.meta.url), "utf8"));
    LAND_RINGS = fc.rings as number[][][];
  }
  return LAND_RINGS;
}

/** Even-odd point-in-polygon over the silhouette; holes are separate rings too. */
export function insideLand(lat: number, lon: number): boolean {
  const x = ((lon + 180) % 360 + 360) % 360 - 180;
  let inside = false;
  for (const ring of landRings()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && x < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Stable 32-bit FNV-1a hash, used for deterministic SVG ids (no mutable counter). */
function hash32(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Land silhouette path, projected once per server process.
 *
 * Relative integer commands with error feedback: every vertex is rounded to
 * the nearest pixel but the rounding residue is carried into the next one, so
 * the path never drifts more than half a pixel from the projected coastline
 * while the path text stays short enough to inline on every funds page.
 */
export function landPath(): string {
  if (LAND_PATH !== null) return LAND_PATH;
  const parts: string[] = [];
  for (const ring of landRings()) {
    let errX = 0, errY = 0, px = 0, py = 0, d = "";
    for (let i = 0; i < ring.length; i++) {
      const p = polarPx(ring[i][1], ring[i][0]);
      const tx = p.x + errX, ty = p.y + errY;
      const qx = Math.round(tx), qy = Math.round(ty);
      errX = tx - qx; errY = ty - qy;
      if (i === 0) d = `M${qx} ${qy}`;
      else if (qx !== px || qy !== py) d += `l${qx - px} ${qy - py}`;
      px = qx; py = qy;
    }
    parts.push(d + "Z");
  }
  LAND_PATH = parts.join("");
  return LAND_PATH;
}
let ICE_PARTS: number[][][] | null = null;
let ICE_PATH: string | null = null;

/**
 * The NSIDC September median sea-ice edge (climatology 1981-2010), read once
 * per process. It is a reference line, not a forecast or a navigation limit.
 */
export function iceEdgeParts(): number[][][] {
  if (ICE_PARTS === null) {
    const fc = JSON.parse(readFileSync(new URL("../../public/atlas/arctic-ice-sept-median.json", import.meta.url), "utf8"));
    ICE_PARTS = fc.parts as number[][][];
  }
  return ICE_PARTS;
}

/** Ice-edge polylines, projected with the same error-feedback integer encoding as the land. */
export function iceEdgePath(): string {
  if (ICE_PATH !== null) return ICE_PATH;
  const parts: string[] = [];
  for (const line of iceEdgeParts()) {
    let errX = 0, errY = 0, px = 0, py = 0, d = "";
    for (let i = 0; i < line.length; i++) {
      const p = polarPx(line[i][1], line[i][0]);
      const tx = p.x + errX, ty = p.y + errY;
      const qx = Math.round(tx), qy = Math.round(ty);
      errX = tx - qx; errY = ty - qy;
      if (i === 0) d = `M${qx} ${qy}`;
      else if (qx !== px || qy !== py) d += `l${qx - px} ${qy - py}`;
      px = qx; py = qy;
    }
    if (d) parts.push(d);
  }
  ICE_PATH = parts.join("");
  return ICE_PATH;
}

export type PolarPin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  href?: string;
  color?: string;
  radius?: number;
  kind?: "fund" | "asset" | "person";
  /** asset pins draw a tether to this fund pin; person pins orbit it */
  linkedTo?: string;
  /** fund-asset visual kind (port, lng, city, mine...): the pin draws that glyph badge */
  assetKind?: string;
  /** position of a person pin on its fund's ring */
  ringIndex?: number;
  ringCount?: number;
  sub?: string;
  /** dashed halo for country-level context (e.g. a horizon filter), text goes in the tooltip */
  halo?: string;
  /** force the pin into the background layer (an active filter that excludes it) */
  dimmed?: boolean;
};

export type PolarMapOptions = {
  pins: PolarPin[];
  lang?: string;
  ariaLabel: string;
  focus?: string;
  title?: string;
};

/** Inline SVG Arctic-projection map. Deterministic, no client JS. */
export function polarMapSvg(o: PolarMapOptions): string {
  const byId = new Map(o.pins.map((p) => [p.id, p]));
  const clipId = `pm-clip-${hash32(o.ariaLabel + o.pins.map((p) => p.id).join(","))}`;

  // Graticule: parallels every 10 degrees, meridians every 30.
  const parallels: string[] = [];
  for (let lat = 50; lat <= 80; lat += 10) {
    const p = polarPx(lat, 0);
    const r = round(Math.hypot(p.x - CX, p.y - CY));
    parallels.push(`<circle cx="${CX}" cy="${CY}" r="${r}"/>`);
  }
  const meridians: string[] = [];
  for (let lon = 0; lon < 360; lon += 30) {
    const p = polarPx(LAT_EDGE, lon);
    meridians.push(`<line x1="${CX}" y1="${CY}" x2="${p.x}" y2="${p.y}"/>`);
  }
  const circle = polarPx(ARCTIC_CIRCLE_LAT, 0);

  // Latitude labels along the 180-degree meridian (the bottom of the map),
  // where no compass label sits.
  const latLabels = [60, 70, 80].map((lat) => {
    const p = polarPx(lat, 180);
    return `<text class="pm-glat" x="${p.x}" y="${round(p.y - 3)}" text-anchor="middle">${lat}&deg;N</text>`;
  }).join("");

  const fundPins = o.pins.filter((p) => (p.kind || "fund") === "fund");
  const assetPins = o.pins.filter((p) => p.kind === "asset");
  const personPins = o.pins.filter((p) => p.kind === "person");

  // Pins outside the 45N map edge (observer-state funds in Singapore,
  // Beijing, New York...) are clamped to the rim instead of floating over the
  // page margin; the tooltip says so, so the record stays honest and clickable.
  const RIM = R_PX - 4;
  function clampXy(x: number, y: number): { x: number; y: number; rim: boolean } {
    const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
    if (d <= RIM) return { x, y, rim: false };
    const s = RIM / d;
    return { x: round(CX + dx * s), y: round(CY + dy * s), rim: true };
  }
  function placed(lat: number, lng: number): { x: number; y: number; rim: boolean } {
    const p = polarPx(lat, lng);
    return clampXy(p.x, p.y);
  }

  const tethers = assetPins.map((a) => {
    const anchor = a.linkedTo ? byId.get(a.linkedTo) : undefined;
    if (!anchor) return "";
    const p1 = placed(anchor.lat, anchor.lng);
    const p2 = placed(a.lat, a.lng);
    return `<line class="pm-tether${o.focus && anchor.id !== o.focus ? " pm-dim" : ""}" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
  }).join("");

  const RING_PX = 9.5;
  const anchorIds = new Set(o.pins.filter((p) => p.kind === "person" && p.linkedTo).map((p) => p.linkedTo));
  const pin = (p: PolarPin, isAsset: boolean) => {
    const base = placed(p.lat, p.lng);
    const isPerson = p.kind === "person";
    let xy = { x: base.x, y: base.y };
    if (isPerson) {
      const anchor = p.linkedTo ? byId.get(p.linkedTo) : undefined;
      const a = anchor ? placed(anchor.lat, anchor.lng) : base;
      const n = Math.max(1, p.ringCount ?? 1);
      const rot = (parseInt(hash32(p.linkedTo || p.id), 36) % 360) * D2R;
      const ang = rot - Math.PI / 2 + ((p.ringIndex ?? 0) + 0.5) * ((2 * Math.PI) / n);
      xy = clampXy(round(a.x + Math.cos(ang) * RING_PX), round(a.y + Math.sin(ang) * RING_PX)) as { x: number; y: number };
    }
    const rim = base.rim;
    const dim = (o.focus && p.id !== o.focus && p.linkedTo !== o.focus) || p.dimmed;
    const r = isPerson ? 2.3 : isAsset ? 6.4 : Math.max(2.5, Math.min(12, p.radius ?? 4));
    const color = p.color || (isPerson ? "#f8fafc" : isAsset ? "#34d399" : "#7cc8ff");
    const shape = isPerson
      ? `<circle cx="${xy.x}" cy="${xy.y}" r="${r}" fill="${esc(color)}" stroke="#03111f" stroke-width=".9"/>`
      : isAsset
      ? assetGlyphMarkup(p.assetKind || "port", xy.x, xy.y, r)
      : `<circle cx="${xy.x}" cy="${xy.y}" r="${r}" fill="${esc(color)}" stroke="#03111f" stroke-width="1.2"/>`;
    const halo = !isAsset && !isPerson && o.focus === p.id
      ? `<circle cx="${xy.x}" cy="${xy.y}" r="${round(r + 5)}" fill="none" stroke="${esc(color)}" stroke-width="1.6" stroke-dasharray="3 3"/>`
      : !isAsset && !isPerson && p.halo
        ? `<circle class="pm-halo" cx="${xy.x}" cy="${xy.y}" r="${round(r + 4)}" fill="none" stroke="#fde047" stroke-width="1.2" stroke-dasharray="2 3" opacity=".85"/>`
        : "";
    const orbit = !isAsset && !isPerson && anchorIds.has(p.id)
      ? `<circle class="pm-orbit" cx="${xy.x}" cy="${xy.y}" r="${RING_PX + 2}" fill="none"/>`
      : "";
    const body = `<g class="pm-pin${dim ? " pm-dim" : ""}${isAsset ? " pm-asset" : ""}${isPerson ? " pm-person" : ""}${rim ? " pm-rim" : ""}">${halo}${orbit}${shape}<title>${esc(p.name)}${p.sub ? ` -- ${esc(p.sub)}` : ""}${p.halo ? ` -- ${esc(p.halo)}` : ""}${rim ? " -- shown at the rim: outside the 45N map edge" : ""}</title></g>`;
    return p.href ? `<a href="${esc(p.href)}">${body}</a>` : body;
  };

  const compass = [
    { lon: 0, t: "0&deg;" },
    { lon: 90, t: "90&deg;E" },
    { lon: 180, t: "180&deg;" },
    { lon: 270, t: "90&deg;W" },
  ].map(({ lon, t }) => {
    const p = polarPx(LAT_EDGE + 2.5, lon);
    return `<text x="${p.x}" y="${p.y}" dominant-baseline="middle" text-anchor="middle">${t}</text>`;
  }).join("");

  return `<svg class="pm-svg" viewBox="0 0 ${SIZE} ${SIZE}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(o.ariaLabel)}" lang="en" dir="ltr">
<title>${esc(o.title || o.ariaLabel)}</title>
<defs><clipPath id="${clipId}"><circle cx="${CX}" cy="${CY}" r="${R_PX}"/></clipPath></defs>
<circle cx="${CX}" cy="${CY}" r="${R_PX}" class="pm-sea"/>
<g clip-path="url(#${clipId})">
<g class="pm-grat">${parallels.join("")}${meridians.join("")}</g>
<path class="pm-land" d="${landPath()}"/>
<path class="pm-ice" d="${iceEdgePath()}"><title>September median sea-ice edge, 1981-2010 (NSIDC Sea Ice Index v4.0)</title></path>
</g>
${latLabels}
<circle cx="${CX}" cy="${CY}" r="${round(Math.hypot(circle.x - CX, circle.y - CY))}" class="pm-circle"/>
${compass}
${tethers}
${assetPins.map((p) => pin(p, true)).join("")}
${fundPins.map((p) => pin(p, false)).join("")}
${personPins.map((p) => pin(p, false)).join("")}
</svg>`;
}

/** Styles for the polar map; scoped by the pm- prefix and safe to repeat. */
export function polarMapCss(): string {
  return `.pm-svg{display:block;width:100%;height:auto;background:#04101c;border-radius:0}
.pm-sea{fill:#061726;stroke:#1b3a56;stroke-width:1}
.pm-grat circle,.pm-grat line{fill:none;stroke:#14304a;stroke-width:.7}
.pm-circle{fill:none;stroke:#5eead4;stroke-width:1;stroke-dasharray:5 5;opacity:.75}
.pm-land{fill:#12314a;stroke:#2a5677;stroke-width:.6;stroke-linejoin:round}
.pm-ice{fill:none;stroke:#7dd3fc;stroke-width:1;stroke-dasharray:4 3;opacity:.55}
.pm-asset-badge .pm-ab-bg{fill:#04121c;stroke-width:1.2}
.pm-asset-badge .pm-ab-glyph{fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pm-tether{stroke:#34d399;stroke-width:.8;stroke-dasharray:2 3;opacity:.55}
.pm-orbit{stroke:#94a3b8;stroke-width:.7;stroke-dasharray:1 2.5;opacity:.4}
.pm-person:hover circle{fill:#fde047}
.pm-pin{transition:opacity .15s}
.pm-dim{opacity:.28}
.pm-pin:hover{opacity:1}
.pm-svg text{fill:#7f9cb5;font:11px system-ui,sans-serif}
.pm-svg .pm-glat{fill:#6f8ea8;font-size:9px;opacity:.85;paint-order:stroke;stroke:#04101c;stroke-width:2px}
.pm-svg a:focus .pm-pin{outline:none;opacity:1}
a:focus-visible .pm-pin circle,a:focus-visible .pm-pin rect{stroke:#fff;stroke-width:2}`;
}
