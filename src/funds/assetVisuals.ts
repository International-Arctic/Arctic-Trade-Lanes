/**
 * FUND-ASSET-VISUALS-20261218 -- the one visual vocabulary for the mapped
 * Arctic assets of the funds register.
 *
 * Every asset named in data/fund-arctic-assets.json gets a kind (LNG, oil,
 * port, city anchor, mine, power, industry, rail, data, shipyard), a colour and
 * a hand-drawn 24x24 glyph. The same glyph feeds the MapLibre icon badge on the
 * live globe and the inline marker on the no-JS polar projection, so a pin
 * means the same thing in both views. Everything is vector: no image
 * generation, no icon host, no extra request.
 */

export type AssetLook = { kind: string; label: string; color: string; glyph: string };

const COLORS: Record<string, string> = {
  lng: "#7dd3fc",
  oil: "#fbbf24",
  port: "#38bdf8",
  city: "#cbd5e1",
  mine: "#f59e0b",
  power: "#fde047",
  energy: "#fb923c",
  industry: "#94a3b8",
  rail: "#f87171",
  data: "#22d3ee",
  shipyard: "#c084fc",
  airport: "#e2e8f0",
  rescue: "#34d399",
};

const LABELS: Record<string, string> = {
  lng: "LNG terminal",
  oil: "Oil terminal",
  port: "Port",
  city: "City anchor",
  mine: "Mine",
  power: "Power plant",
  energy: "Energy",
  industry: "Industry",
  rail: "Rail",
  data: "Data centre",
  shipyard: "Shipyard",
  airport: "Airport",
  rescue: "Rescue station",
};

const GLYPHS: Record<string, string> = {
  lng: '<path d="M3 21h18"/><path d="M6 21v-5.5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3V21"/><path d="M9 21v-3.5h6V21"/><path d="M12 2.6c1.6 2.6-1.6 3.7-1.6 5.7a1.9 1.9 0 0 0 3.8 0c0-1-.5-1.8-1-2.4-.3 1-.9 1.4-.9 1.4S10.9 5.2 12 2.6z"/>',
  oil: '<path d="M3 21h18"/><path d="M7.5 21 12 5l4.5 16"/><path d="M9.2 15h5.6"/><path d="M10.4 10.5h3.2"/><path d="M12 2.3c.9 1.4-.8 2.1-.8 3.2a.8.8 0 0 0 1.6 0c0-.5-.2-1-.5-1.4-.1.6-.4.8-.4.8s-.7-1.3.1-2.6z"/>',
  port: '<path d="M3 21h18"/><path d="M6 21V6h12"/><path d="M6 6 3.5 9"/><path d="M13 6v6"/><path d="M10 12h6l-1.2 4.5H11.2z"/><path d="M17.5 6v2.5"/>',
  city: '<path d="M3 21h18"/><path d="M5 21V11h4v10"/><path d="M9 21V5h5v16"/><path d="M14 21v-7h5v7"/><path d="M6.5 14h1M6.5 17h1M11 8h1M11 11h1M11 14h1M16 16.5h1M16 19h1"/>',
  mine: '<path d="M3 21h18"/><path d="M5 21 12 7l7 14"/><path d="M8.3 14.5h7.4"/><circle cx="12" cy="7" r="1.7"/><path d="M12 8.7V21"/>',
  power: '<path d="M13.2 2.5 6.5 13h4.3l-1 8.5 7.2-11h-4.4z"/>',
  energy: '<path d="M12 2.8c1.2 3.2-3.2 5-3.2 8.6a3.2 3.2 0 0 0 6.4 0c0-1.6-.9-2.8-1.6-3.7-.4 1.4-1.3 2-1.3 2S10.4 6.6 12 2.8z"/><path d="M4.5 21h15"/><path d="M7 17.8c1-1 2-1 3 0s2 1 3 0 2-1 3 0"/>',
  industry: '<path d="M3 21V10l5-3v5l5-3v5l5-3v10z"/><path d="M2 21h20"/><path d="M17 8V3.5h3V14"/><path d="M6 15h.01M10 15h.01M14 15h.01M18 15h.01" stroke-width="2.3"/>',
  rail: '<rect x="6" y="3.5" width="12" height="12" rx="3"/><path d="M6 8.5h12"/><path d="M9.2 12.5h.01M14.8 12.5h.01" stroke-width="2.2"/><path d="M8 15.5 6 20M16 15.5l2 4.5"/><path d="M4 20.5h16"/>',
  data: '<rect x="7.5" y="3.5" width="9" height="6" rx="1.2"/><rect x="7.5" y="14.5" width="9" height="6" rx="1.2"/><path d="M10 6.5h.01M10 17.5h.01" stroke-width="2"/><path d="M6.5 9.5h-2v9h2M17.5 9.5h2v9h-2"/><path d="M12 9.5v5"/>',
  shipyard: '<path d="M3 17h18l-3 4H6z"/><path d="M6.5 17V8h5"/><path d="M8.5 8 5.5 11"/><path d="M17 4v9M14.5 4h5"/><path d="M17 13v4"/>',
  airport: '<path d="M12 2.5c1 0 1.6.8 1.6 1.8v4.6l6 3.6v2.4l-6-1.8v3.9l2 1.5v2l-3.6-1-3.6 1v-2l2-1.5v-3.9l-6 1.8v-2.4l6-3.6V4.3c0-1 .6-1.8 1.6-1.8z"/><path d="M3 21h18" stroke-dasharray="3 2"/>',
  rescue: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v9.6M7.2 12h9.6"/><path d="M12 3.4v1.8M12 18.8v1.8M3.4 12h1.8M18.8 12h1.8"/>',
};

const ATLAS_PREFIX: Record<string, string> = {
  "ARC-PORT": "port",
  "ARC-CITY": "city",
  "ARC-FAC": "industry",
  "ARC-SHIP": "shipyard",
  "ARC-RAIL": "rail",
  "ARC-LANE": "port",
  "ARC-MINE": "mine",
  "ARC-PROG": "industry",
  "ARC-TNK": "port",
};

/** Resolve one asset to its visual kind. The atlas category wins; a name that
 *  says LNG or oil refines a generic port/terminal; the atlas id prefix is the
 *  fallback when the infrastructure register has no row for the id. */
export function assetLook(name: string, atlasId?: string, cat?: string): AssetLook {
  const n = String(name || "");
  let kind = cat && GLYPHS[cat] ? cat : "";
  if (!kind && atlasId) kind = ATLAS_PREFIX[String(atlasId).slice(0, 8)] || "";
  const generic = kind === "" || kind === "port" || kind === "industry" || kind === "energy";
  if (generic && /LNG|gas export|gas terminal|liquef/i.test(n)) kind = "lng";
  else if (generic && /(oil|petroleum|crude)/i.test(n)) kind = "oil";
  if (!kind || !GLYPHS[kind]) kind = "industry";
  return { kind, label: LABELS[kind] || LABELS.industry, color: COLORS[kind] || COLORS.industry, glyph: GLYPHS[kind] };
}

export function assetLookOf(kind: string): AssetLook {
  const k = GLYPHS[kind] ? kind : "industry";
  return { kind: k, label: LABELS[k] || LABELS.industry, color: COLORS[k] || COLORS.industry, glyph: GLYPHS[k] };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** One icon badge as an SVG data URL: a diamond (the old asset marker, grown
 *  up) with the category glyph upright inside. Cached by the caller. */
export function assetBadgeSvg(kind: string, size = 44): string {
  const l = assetLookOf(kind);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44"><defs><radialGradient id="g" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${l.color}" stop-opacity=".32"/><stop offset="1" stop-color="#04121c" stop-opacity=".96"/></radialGradient></defs><rect x="9.5" y="9.5" width="25" height="25" rx="4" transform="rotate(45 22 22)" fill="url(#g)" stroke="${l.color}" stroke-width="1.7"/><rect x="12.5" y="12.5" width="19" height="19" rx="2.5" transform="rotate(45 22 22)" fill="none" stroke="${l.color}" stroke-opacity=".28" stroke-width=".8"/><g transform="translate(10 10)" fill="none" stroke="${l.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${l.glyph}</g></svg>`;
}

export function assetIcon(kind: string, size = 44): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(assetBadgeSvg(kind, size))}`;
}

/** The icon set MapLibre registers: kind -> data URL, keyed `a:<kind>` so it
 *  never collides with the infrastructure icons. */
export function assetIconSet(kinds: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of kinds) out[`a:${k}`] = assetIcon(k);
  return out;
}

/** Inline marker for the no-JS polar projection: a small diamond with the
 *  glyph, in the same colours as the live badge. */
export function assetGlyphMarkup(kind: string, x: number, y: number, r = 6.4): string {
  const l = assetLookOf(kind);
  const s = (r * 1.15) / 12;
  const half = 2 * r;
  return `<g class="pm-asset-badge"><rect x="${round1(x - r)}" y="${round1(y - r)}" width="${round1(half)}" height="${round1(half)}" rx="1.6" transform="rotate(45 ${round1(x)} ${round1(y)})" fill="#04121c" stroke="${l.color}" stroke-width="1.1"/><g transform="translate(${round1(x - 12 * s)} ${round1(y - 12 * s)}) scale(${round2(s)})" fill="none" stroke="${l.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${l.glyph}</g></g>`;
}

/** Legend entries for the kinds present in the register, largest count first. */
export function assetLegend(kinds: string[]): { kind: string; label: string; color: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const k of kinds) counts[k] = (counts[k] || 0) + 1;
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))
    .map((k) => ({ kind: k, label: assetLookOf(k).label, color: assetLookOf(k).color, count: counts[k] }));
}
