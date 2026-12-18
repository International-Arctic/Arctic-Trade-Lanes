/**
 * POLAR-MAP-20261218 -- the Arctic projection used on every funds page.
 *
 * A north-polar stereographic projection with the EPSG:3996 parameters
 * (lat_0 = 90, lat_ts = 71, lon_0 = 0), rendered as plain inline SVG: no WebGL,
 * no basemap request, no JavaScript, so the map survives text browsers,
 * crawlers and offline reads, and every pin is a real <a href>.
 *
 * Coordinates: fund headquarters and the `atlas_id` anchors come from the
 * published WGS84 atlas; the land silhouette is Natural Earth 110m land
 * (public domain), clipped north of 45 N and simplified by
 * scripts/build-arctic-land.mjs. Graticule and Arctic Circle are computed,
 * not drawn by hand.
 */

import { readFileSync } from "node:fs";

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

/** Stable 32-bit FNV-1a hash, used for deterministic SVG ids (no mutable counter). */
function hash32(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Land silhouette path, projected once per server process. */
export function landPath(): string {
  if (LAND_PATH !== null) return LAND_PATH;
  const fc = JSON.parse(readFileSync(new URL("../../public/atlas/arctic-land-110m.json", import.meta.url), "utf8"));
  const parts: string[] = [];
  for (const ring of fc.rings as number[][][]) {
    let d = "";
    for (let i = 0; i < ring.length; i++) {
      const p = polarPx(ring[i][1], ring[i][0]);
      d += `${i ? "L" : "M"}${p.x} ${p.y}`;
    }
    parts.push(d + "Z");
  }
  LAND_PATH = parts.join("");
  return LAND_PATH;
}

export type PolarPin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  href?: string;
  color?: string;
  radius?: number;
  kind?: "fund" | "asset";
  /** asset pins draw a tether to this fund pin */
  linkedTo?: string;
  sub?: string;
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

  const fundPins = o.pins.filter((p) => (p.kind || "fund") === "fund");
  const assetPins = o.pins.filter((p) => p.kind === "asset");

  const tethers = assetPins.map((a) => {
    const anchor = a.linkedTo ? byId.get(a.linkedTo) : undefined;
    if (!anchor) return "";
    const p1 = polarPx(anchor.lat, anchor.lng);
    const p2 = polarPx(a.lat, a.lng);
    return `<line class="pm-tether${o.focus && anchor.id !== o.focus ? " pm-dim" : ""}" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
  }).join("");

  const pin = (p: PolarPin, isAsset: boolean) => {
    const xy = polarPx(p.lat, p.lng);
    const dim = o.focus && p.id !== o.focus && p.linkedTo !== o.focus;
    const r = isAsset ? 4.2 : Math.max(2.5, Math.min(12, p.radius ?? 4));
    const color = p.color || (isAsset ? "#34d399" : "#7cc8ff");
    const shape = isAsset
      ? `<rect x="${round(xy.x - r)}" y="${round(xy.y - r)}" width="${round(r * 2)}" height="${round(r * 2)}" transform="rotate(45 ${xy.x} ${xy.y})" fill="${esc(color)}" stroke="#03111f" stroke-width="1"/>`
      : `<circle cx="${xy.x}" cy="${xy.y}" r="${r}" fill="${esc(color)}" stroke="#03111f" stroke-width="1.2"/>`;
    const halo = !isAsset && o.focus === p.id
      ? `<circle cx="${xy.x}" cy="${xy.y}" r="${round(r + 5)}" fill="none" stroke="${esc(color)}" stroke-width="1.6" stroke-dasharray="3 3"/>`
      : "";
    const body = `<g class="pm-pin${dim ? " pm-dim" : ""}${isAsset ? " pm-asset" : ""}">${halo}${shape}<title>${esc(p.name)}${p.sub ? ` -- ${esc(p.sub)}` : ""}</title></g>`;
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
</g>
<circle cx="${CX}" cy="${CY}" r="${round(Math.hypot(circle.x - CX, circle.y - CY))}" class="pm-circle"/>
${compass}
${tethers}
${assetPins.map((p) => pin(p, true)).join("")}
${fundPins.map((p) => pin(p, false)).join("")}
</svg>`;
}

/** Styles for the polar map; scoped by the pm- prefix and safe to repeat. */
export function polarMapCss(): string {
  return `.pm-svg{display:block;width:100%;height:auto;background:#04101c;border-radius:0}
.pm-sea{fill:#061726;stroke:#1b3a56;stroke-width:1}
.pm-grat circle,.pm-grat line{fill:none;stroke:#14304a;stroke-width:.7}
.pm-circle{fill:none;stroke:#5eead4;stroke-width:1;stroke-dasharray:5 5;opacity:.75}
.pm-land{fill:#12314a;stroke:#2a5677;stroke-width:.6;stroke-linejoin:round}
.pm-tether{stroke:#34d399;stroke-width:.8;stroke-dasharray:2 3;opacity:.55}
.pm-pin{transition:opacity .15s}
.pm-dim{opacity:.28}
.pm-pin:hover{opacity:1}
.pm-svg text{fill:#7f9cb5;font:11px system-ui,sans-serif}
.pm-svg a:focus .pm-pin{outline:none;opacity:1}
a:focus-visible .pm-pin circle,a:focus-visible .pm-pin rect{stroke:#fff;stroke-width:2}`;
}
