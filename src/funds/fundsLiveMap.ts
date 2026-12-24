/**
 * FUNDS-LIVE-MAP-20261218 -- the interactive OpenFreeMap/MapLibre map shared by
 * /funds and every /funds/<ID> page.
 *
 * The polar SVG (polarMap.ts) stays the crawler / no-JS / offline view; this
 * layer is the GIS-quality one: a real vector basemap on a globe projection, a
 * fund circle per register row sized by disclosed AUM and coloured by class,
 * one pin per named leader (clustered at world zoom, individual initials as you
 * zoom in), mapped Arctic assets tethered to their fund, the Arctic Circle
 * reference line, click popups and filters that also drive the fund cards.
 *
 * No new tile source: the site-wide service worker already caches
 * tiles.openfreemap.org CacheFirst, and the style is the same dark OpenFreeMap
 * style as /people-map and /space.
 */

import { assetIcon } from "./assetVisuals";
/** Server-side HTML escape for the static shells (the client script has its own). */
const escH = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** Compact AUM from the register's USD-billion figure -- the same scale as the map popup. */
const aumBn = (a: number) => (!(a > 0) ? "AUM not disclosed" : a >= 1000 ? `$${(a / 1000).toFixed(2)}T` : `$${a.toFixed(1)}B`);

export type LiveFund = {
  id: string;
  n: string;
  s: string;
  c: "sovereign" | "pension" | "insurance";
  a: number;
  ci: string;
  co: string;
  la: number;
  lo: number;
  h: string;
};

/** One legend entry for a mapped-asset visual kind. */
export type AssetKind = { k: string; label: string; color: string; count: number };
export type LivePerson = { f: string; n: string; t: string; i: number; c: number; la: number; lo: number; p?: string };
/** One mapped Arctic asset. k = visual kind (port/lng/oil/city/mine...), col = its
 * colour, ik = the registered icon key, b = an optional self-hosted brand logo. */
export type LiveAsset = { f: string; n: string; la: number; lo: number; id?: string; k?: string; lab?: string; col?: string; ik?: string; b?: string };

export type LiveData = {
  funds: LiveFund[];
  people: LivePerson[];
  assets: LiveAsset[];
  focus?: string | null;
  mode?: "register" | "fund";
  /** false when the page was opened with ?people=0: the leader pins start hidden. */
  peopleOn?: boolean;
  /** The infrastructure lane/ice/port document fetched by the map script. */
  infraUrl?: string;
  /** Inline SVG icon sprite (category -> data URL), so the map needs no icon host. */
  icons?: Record<string, string>;
  /** Asset kinds present on this map, for the legend chips. */
  assetKinds?: { k: string; label: string; color: string; count: number }[];
};

/** Short map label: the parenthetical acronym when the name has one, else two words. */
export function shortFundName(name: string): string {
  const s = String(name || "").trim();
  const par = s.match(/\(([A-Z0-9&.\-]{2,10})\)/);
  if (par) return par[1];
  const words = s.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(" ").slice(0, 22);
}

/* ---------- infrastructure icon sprite (2026-12-18) ----------------------
 * Hand-drawn 24x24 line glyphs, one per atlas category, rendered into a 44px
 * badge with a dark radial fill and the category colour. Pure SVG strings, so
 * no icon host, no generated imagery and no extra request: the client turns
 * each data URL into a MapLibre image with loadImage().
 */
const INFRA_COLORS: Record<string, string> = {
  port: "#38bdf8", mine: "#f59e0b", nuclear: "#a3e635", hydro: "#60a5fa", power: "#fde047",
  energy: "#fb923c", industry: "#94a3b8", shipyard: "#c084fc", rail: "#f87171",
  airport: "#e2e8f0", rescue: "#34d399", data: "#22d3ee",
  tanker: "#f59e0b", icebreaker: "#60a5fa", city: "#cbd5e1",
};
const INFRA_GLYPHS: Record<string, string> = {
  port: '<path d="M3 21h18"/><path d="M7 21V8h7"/><path d="M7 8l3.5-3.5"/><path d="M14 8v6"/><path d="M12 14h4v4h-4z"/><path d="M17.5 3v6"/><path d="M15 3h5"/><path d="M5 19.6c1.2-.9 2.3-.9 3.5 0s2.3.9 3.5 0 2.3-.9 3.5 0 2.3.9 3.5 0" stroke-opacity=".45"/>',
  mine: '<path d="M4 21 12 7l8 14"/><path d="M8.5 14h7"/><circle cx="12" cy="7" r="1.8"/><path d="M12 8.8V21"/><path d="M6.6 21l1.8-3.4M17.4 21l-1.8-3.4" stroke-opacity=".6"/><path d="M2.8 21h18.4"/><circle cx="9.7" cy="18.6" r=".8" fill="COLOR" stroke="none"/><circle cx="14.3" cy="18.6" r=".8" fill="COLOR" stroke="none"/>',
  nuclear: '<circle cx="12" cy="12" r="1.6" fill="COLOR" stroke="none"/><ellipse cx="12" cy="12" rx="8.6" ry="3.4"/><ellipse cx="12" cy="12" rx="8.6" ry="3.4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="8.6" ry="3.4" transform="rotate(120 12 12)"/><path d="M9 20.6h6M10.4 20.6v1.4M13.6 20.6v1.4" stroke-opacity=".55"/>',
  hydro: '<path d="M4 6h16"/><path d="M6 6v12M18 6v12"/><path d="M4 10.5c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0" stroke-opacity=".8"/><path d="M4 14c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0"/><path d="M9 18.8h6"/><circle cx="12" cy="18.8" r="1.5"/>',
  power: '<path d="M12 3v18"/><path d="M8.2 21h7.6"/><path d="M9 7h6M7.8 11h8.4M9.4 15h5.2" stroke-opacity=".85"/><path d="M9 7l3 4M15 7l-3 4M7.8 11l4.2 4M16.2 11 12 15M9.4 15l2.6 3M14.6 15 12 18" stroke-opacity=".45"/><path d="M14.9 2.4 10.8 8.2h2.7l-.9 4.4 4.6-6.2h-2.6l.3-4z" fill="COLOR" stroke="none"/>',
  energy: '<path d="M12 2.8c1.2 3.2-3.2 5-3.2 8.6a3.2 3.2 0 0 0 6.4 0c0-1.6-.9-2.8-1.6-3.7-.4 1.4-1.3 2-1.3 2S10.4 6.6 12 2.8z" fill="COLOR" stroke="none"/><path d="M4.5 21h15"/><path d="M7 17.8c1-1 2-1 3 0s2 1 3 0 2-1 3 0" stroke-opacity=".55"/>',
  industry: '<path d="M3 21V11l5-3v5l5-3v5l5-3v9z"/><path d="M2 21h20"/><path d="M17 8V4h3v10"/><path d="M6 15h.01M10 15h.01M14 15h.01M18 15h.01" stroke-width="2.3"/><path d="M5.5 5h3M5.5 7.4h3" stroke-opacity=".6"/>',
  shipyard: '<path d="M3 17h18l-3 4H6z"/><path d="M6.5 17V8h5"/><path d="M8.5 8 5.5 11"/><path d="M17 4v9M14.5 4h5"/><path d="M17 13v4"/><path d="M11.5 17V9.5" stroke-opacity=".6"/>',
  rail: '<rect x="6" y="3.5" width="12" height="12" rx="3"/><path d="M6 8.5h12"/><path d="M9.2 12.5h.01M14.8 12.5h.01" stroke-width="2.2"/><path d="M8 15.5 6 20M16 15.5l2 4.5"/><path d="M4 20.5h16"/><path d="M7 18.2h10" stroke-opacity=".45"/>',
  airport: '<path d="M12 2.5c1 0 1.6.8 1.6 1.8v4.6l6 3.6v2.4l-6-1.8v3.9l2 1.5v2l-3.6-1-3.6 1v-2l2-1.5v-3.9l-6 1.8v-2.4l6-3.6V4.3c0-1 .6-1.8 1.6-1.8z" fill="COLOR" stroke="none"/><path d="M3 21h18" stroke-dasharray="3 2" stroke-opacity=".7"/>',
  rescue: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v9.6M7.2 12h9.6"/><path d="M12 3.4v1.8M12 18.8v1.8M3.4 12h1.8M18.8 12h1.8" stroke-opacity=".55"/>',
  data: '<rect x="7.5" y="3.5" width="9" height="6" rx="1.2"/><rect x="7.5" y="14.5" width="9" height="6" rx="1.2"/><path d="M10 6.5h.01M10 17.5h.01" stroke-width="2"/><path d="M6.5 9.5h-2v9h2M17.5 9.5h2v9h-2" stroke-opacity=".5"/><path d="M12 9.5v5"/>',
  tanker: '<path d="M2 17h20l-3 4H5z"/><path d="M4 14h16v3H4z"/><circle cx="7.5" cy="12.4" r="1.4"/><circle cx="12" cy="12.4" r="1.4"/><circle cx="16.5" cy="12.4" r="1.4"/><path d="M19 10h2.5v4H19z"/><path d="M2 21h20" stroke-opacity=".45"/>',
  icebreaker: '<path d="M2 16h20l-2 4H4z"/><path d="M6 11h10v5H6z"/><path d="M16 8h3v8h-3z"/><path d="M11 5v6M8 5h6"/><path d="M1 22l3-2M5 23l3-2" stroke-opacity=".55"/>',
  city: '<path d="M2.5 21V12h5v9z"/><path d="M9 21V5h6v16z"/><path d="M16.5 21v-7h5v7z"/><path d="M11 9h2M11 12h2M11 15h2" stroke-opacity=".65"/><path d="M2 21h20"/>',
};

/** One icon badge as an SVG data URL (cached per category). rank >= 3 (flagship
 * sites) gets a dashed outer orbit and a warmer core so the two nuclear SMRs
 * and other marquee nodes read at a glance. */
export function infraIcon(cat: string, size = 44, rank = 1): string {
  const color = INFRA_COLORS[cat] || INFRA_COLORS.industry;
  const glyph = (INFRA_GLYPHS[cat] || INFRA_GLYPHS.industry).replace(/COLOR/g, color);
  let ticks = "";
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    const r1 = t % 3 === 0 ? 17.6 : 18.4;
    ticks += `<line x1="${(22 + Math.cos(a) * r1).toFixed(2)}" y1="${(22 + Math.sin(a) * r1).toFixed(2)}" x2="${(22 + Math.cos(a) * 19.4).toFixed(2)}" y2="${(22 + Math.sin(a) * 19.4).toFixed(2)}" stroke-opacity=".45" stroke-width=".7"/>`;
  }
  const orbit = rank >= 3 ? `<circle cx="22" cy="22" r="23.2" fill="none" stroke="${color}" stroke-opacity=".7" stroke-width="1.1" stroke-dasharray="2.5 2.5"/><circle cx="22" cy="22" r="25.6" fill="none" stroke="${color}" stroke-opacity=".22" stroke-width="3"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44">${rank >= 3 ? `<defs><radialGradient id="o" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity=".28"/></radialGradient></defs><circle cx="22" cy="22" r="22" fill="url(#o)"/>` : ""}<defs><radialGradient id="g" cx="50%" cy="36%" r="72%"><stop offset="0" stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="#04121c" stop-opacity=".95"/></radialGradient></defs><circle cx="22" cy="22" r="20" fill="url(#g)" stroke="${color}" stroke-width="1.6"/>${ticks}<circle cx="22" cy="22" r="16.4" fill="none" stroke="${color}" stroke-opacity=".3" stroke-width=".8"/>${orbit}<g transform="translate(11 11)" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const ICON_MEMO: Record<string, string> = {};
function infraIcons(): Record<string, string> {
  for (const k of Object.keys(INFRA_GLYPHS)) {
    if (!ICON_MEMO[k]) ICON_MEMO[k] = infraIcon(k);
    if (!ICON_MEMO[k + ":3"]) ICON_MEMO[k + ":3"] = infraIcon(k, 44, 3);
  }
  return { ...ICON_MEMO };
}

/** MapLibre stylesheet, needed once per page that carries the live map. */
export function fundsLiveMapAssets(): string {
  return '<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">';
}

export function fundsLiveMapCss(): string {
  return `.fm-wrap{margin:0}
.fm-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid var(--line);background:#081726}
.fm-layers{display:flex;flex-wrap:wrap;gap:6px}
.fm-map{height:clamp(320px,52vh,470px);width:100%;background:#04101c}
.fm-map.is-fund{height:clamp(300px,46vh,430px)}
.fm-map .maplibregl-ctrl-attrib{font-size:10px;line-height:1.3;max-width:min(72vw,420px)}
.fm-map .maplibregl-ctrl-attrib a{font-size:10px}
.fm-map .maplibregl-ctrl-group{background:#0b1a2b}
.fm-map .maplibregl-ctrl-group button+button{border-top-color:#18324d}
.fm-map .maplibregl-ctrl-group button span{filter:invert(1) hue-rotate(180deg)}
.fm-map .maplibregl-ctrl-scale{background:rgba(4,16,28,.6);border-color:#8fa6bb;color:#c9d8e6;font-size:10px}
.fm-map .maplibregl-popup-content{background:#0b1a2b;color:#e6eef7;border:1px solid #18324d;border-radius:10px;padding:10px 12px;font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.fm-map .maplibregl-popup-tip{border-top-color:#0b1a2b!important;border-bottom-color:#0b1a2b!important}
.fm-map .maplibregl-popup-close-button{color:#8fa6bb;font-size:16px;padding:2px 6px}
@media (max-width:640px){.fm-map .maplibregl-popup-content{max-height:44dvh;max-height:44vh;overflow:auto;overscroll-behavior:contain}}
.fm-pop b{display:block;margin-bottom:1px;font-size:13.5px}
.fm-pop .fm-psub{color:#8fa6bb;font-size:12px}
.fm-pop ul{margin:6px 0;padding-left:16px;font-size:12.5px}
.fm-pop li{margin:2px 0}
.fm-pop a{font-size:12.5px;color:#7cc8ff}
.fm-cap{padding:8px 12px;border-top:1px solid var(--line);margin:0;font-size:12.5px;color:var(--mut)}
.fm-cap a{color:var(--acc)}
.fm-note{padding:18px;color:var(--mut);margin:0}
.fm-count{font-size:12px;color:var(--mut)}
.pm-details{border-top:1px solid var(--line)}
.pm-details summary{cursor:pointer;padding:10px 14px;font-size:13px;color:var(--mut)}
.pm-details summary:hover{color:var(--fg)}
.pm-details[open] summary{color:var(--fg);border-bottom:1px solid var(--line)}
.fm-tgl{font:inherit;font-size:12.5px;color:var(--fg);background:#0d2438;border:1px solid var(--line);border-radius:999px;padding:4px 11px;cursor:pointer}
.fm-tgl[aria-pressed="false"]{color:var(--mut);background:transparent}
.fm-tgl:focus-visible{outline:2px solid #fde047;outline-offset:2px}
.fm-key{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--mut);margin-left:2px}
.fm-akey{font:inherit;font-size:11.5px;background:none;border:0;padding:0;cursor:pointer;min-height:24px}
.fm-akey.off{opacity:.38;text-decoration:line-through}
.fm-akey:focus-visible{outline:2px solid #fde047;outline-offset:2px;border-radius:4px}
@media (pointer:coarse){.fm-akey{min-height:44px}}
.fm-key i{width:8px;height:8px;border-radius:50%;display:inline-block;border:1px solid #fde047;background:#0b1a2b}
.fm-sw{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11.5px;color:var(--mut);background:transparent;border:1px solid var(--line);border-radius:999px;padding:3px 9px;cursor:pointer}
.fm-sw i{width:8px;height:8px;border-radius:50%;display:inline-block}
.fm-sw.on,.fm-sw[aria-pressed="true"]{color:var(--fg);border-color:#fde047;background:#0d2438}
.fm-sw:focus-visible{outline:2px solid #fde047;outline-offset:2px}
.fm-aumk i{width:6px;height:6px;border:0;background:#8fa6bb}
.fm-aumk i:nth-of-type(2){width:10px;height:10px}
.fm-aumk i:nth-of-type(3){width:14px;height:14px}
.fm-hover .maplibregl-popup-content{padding:6px 9px;background:#0b1a2b;color:#e6eef7;border:1px solid #18324d;border-radius:8px;font:12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none}
.fm-hover .maplibregl-popup-tip{border-top-color:#0b1a2b!important;border-bottom-color:#0b1a2b!important}
.fm-hover b{display:block;font-size:12.5px}
.fm-hover span{color:#8fa6bb}
.fm-hover img.fm-face{width:26px;height:26px;border-radius:50%;object-fit:cover;float:left;margin:0 7px 0 0;border:1px solid #fde047}
.fm-pop img.fm-face{width:44px;height:44px;border-radius:50%;object-fit:cover;float:left;margin:0 10px 4px 0;border:1.5px solid #fde047;background:#0b1a2b}
.fm-pop img.fm-face.sm{width:22px;height:22px;border-width:1px;margin:0 6px 0 0;vertical-align:middle}
.fm-pop.fm-pw{display:flow-root;min-width:210px}
.fm-pop img.fm-brand{width:44px;height:44px;object-fit:contain;background:#0b1a2b;border:1px solid #18324d;border-radius:8px;float:left;margin:0 10px 4px 0;padding:3px}
.fm-3dhint{font-size:11.5px;color:var(--mut)}
@media (pointer:coarse){.fm-tgl,.fm-sw{padding:7px 12px;font-size:13px}}
@media (min-width:1600px){.fm-map{height:clamp(460px,60vh,620px)}.fm-map.is-fund{height:clamp(420px,52vh,560px)}.fm-bar{font-size:14px}}
@media (prefers-reduced-motion: reduce){.fm-tgl{transition:none}}
@media (min-width:1600px){.fm-map{height:clamp(460px,58vh,600px)}.fm-map.is-fund{height:clamp(420px,52vh,540px)}.fm-bar{font-size:14px}.fm-tgl{font-size:14px;padding:8px 14px}.fm-key{font-size:13px}.fm-cap{font-size:14px}}
@media (pointer:coarse){.fm-tgl,.fm-sw{min-height:44px}.fm-tgl{padding:8px 13px}.fm-sw{padding:7px 12px}.fm-map{height:clamp(340px,56vh,500px)}.fm-map .maplibregl-popup-close-button{width:44px;height:44px;font-size:22px;padding:0}}
.fm-pop .fm-face-rail{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0 6px}
.fm-pop .fm-face-rail img{width:26px;height:26px;border-radius:50%;object-fit:cover;border:1px solid #18324d}.fm-low .maplibregl-popup-content{backdrop-filter:none}
.fm-map:focus-visible{outline:2px solid #fde047;outline-offset:-2px}
@media (prefers-reduced-transparency: reduce){.fm-bar{background:#081726}}
.fm-pop .fm-pw{display:flex;gap:8px;align-items:flex-start}
.fm-gallery{border-top:1px solid var(--line);padding:10px 12px 0;background:#081726}
.fm-gallery h2{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:0 0 8px;font-weight:600}
.fm-gallery h2 span{text-transform:none;letter-spacing:0;margin-left:8px;font-weight:400}
.fm-gallery ul{display:flex;gap:10px;overflow-x:auto;padding:0 0 10px;margin:0;list-style:none;scroll-snap-type:x proximity}
.fm-gal{flex:0 0 auto;width:min(310px,84vw);display:flex;gap:9px;align-items:center;background:#0b1a2b;border:1px solid var(--line);border-radius:10px;padding:8px 10px;scroll-snap-align:start}
.fm-gal img{flex:0 0 auto;border-radius:8px;background:#04121c}
.fm-gal-t{min-width:0;display:flex;flex-direction:column;gap:2px;font-size:12.5px;line-height:1.3}
.fm-gal-t b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fm-gal-t span{color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fm-gal-t a{color:var(--acc)}
.fm-gal-go{margin-left:auto;flex:0 0 auto;font:inherit;font-size:11.5px;min-height:40px;padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:#0d2438;color:var(--fg);cursor:pointer}
.fm-gal-go:hover{border-color:#fde047;color:#fde047}
.fm-gal-go:focus-visible{outline:2px solid #fde047;outline-offset:2px}
@media (pointer:coarse){.fm-gal-go{min-height:44px}}
@media (prefers-reduced-motion: reduce){.fm-gallery ul{scroll-behavior:auto}}
.fm-gallery .fm-spot-status{margin:0 0 8px;font-size:11.5px;color:var(--mut)}
.fm-gal{position:relative}
.fm-gal-i{position:absolute;top:7px;left:9px;font:600 9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.1em;color:#6f8aa3}
.fm-gal.is-on{border-color:#fde047;box-shadow:0 0 0 1px #fde047 inset,0 0 20px rgba(253,224,71,.16)}
.fm-gal.is-on .fm-gal-go{border-color:#fde047;color:#fde047}
.fm-pop img.fm-akind{width:42px;height:42px;float:left;margin:0 9px 4px 0;border-radius:10px;background:#04121c;border:1px solid #18324d}
.fm-pop .fm-coord{font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#8fa6bb}
.fm-spot{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid #18324d}
.fm-spot button{font:inherit;font-size:11.5px;min-height:32px;padding:4px 10px;border-radius:999px;border:1px solid #18324d;background:#0d2438;color:#e6eef7;cursor:pointer}
.fm-spot button:hover{border-color:#fde047;color:#fde047}
.fm-spot button:focus-visible{outline:2px solid #fde047;outline-offset:2px}
.fm-spot .fm-spot-n{margin-left:auto;font-size:11px;color:#8fa6bb}
@media (pointer:coarse){.fm-spot button{min-height:44px}}
@media (prefers-reduced-motion: reduce){.fm-gal.is-on{box-shadow:0 0 0 1px #fde047 inset}}`;
}

export function fundsLiveMapHtml(d: LiveData): string {
  const mode = d.mode || (d.focus ? "fund" : "register");
  const aIcons: Record<string, string> = {};
  for (const a of d.assetKinds || []) aIcons[`a:${a.k}`] = assetIcon(a.k);
  const payload = JSON.stringify({ ...d, mode, icons: { ...infraIcons(), ...aIcons }, infraUrl: d.infraUrl || "/api/arctic-infrastructure.json" }).replace(/</g, "\\u003c");
  const people = d.people.length;
  const assets = d.assets.length;
  const fundById = new Map(d.funds.map((f) => [f.id, f]));
  const trillion = d.funds.filter((f) => (Number(f.a) || 0) >= 1000).length;
  const totalAum = d.funds.reduce((s, f) => s + (Number(f.a) || 0), 0);
  const gallery = d.assets.length
    ? `<section class="fm-gallery" id="fm-gallery" aria-label="Mapped Arctic asset showcase">
<h2>Asset showcase <span>${assets} mapped assets · a card flies the 3D map to its pin</span></h2>
<p class="fm-spot-status" id="fm-spot-status" role="status">Open a card, then step with ← →</p>
<ul>${d.assets
        .map((a, i) => {
          const f = a.f ? fundById.get(a.f) : undefined;
          return `<li class="fm-gal" id="fm-gal-${i}" data-i="${i}">
<span class="fm-gal-i" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
<img src="${assetIcon(a.k || "industry", 56)}" alt="" width="56" height="56" loading="lazy">
<div class="fm-gal-t"><b>${escH(a.n)}</b><span>${escH(a.lab || "mapped Arctic asset")}${f ? ` · <a href="${escH(f.h)}">${escH(f.n)}</a> · ${aumBn(Number(f.a) || 0)}` : ""}</span></div>
<button type="button" class="fm-gal-go" data-i="${i}" data-la="${Number(a.la)}" data-lo="${Number(a.lo)}" data-f="${escH(a.f || "")}" data-n="${escH(a.n)}" aria-label="Open asset ${i + 1} of ${assets}: ${escH(a.n)} on the 3D map">3D view →</button>
</li>`;
        })
        .join("")}</ul>
</section>`
    : "";
  return `<div class="fm-wrap" data-mode="${mode}">
<div class="fm-bar">
  <span class="fm-layers">
    <button type="button" class="fm-tgl" data-layer="people" aria-pressed="${d.peopleOn === false ? "false" : "true"}">People · ${d.peopleOn === false ? "off" : "on"}</button>
    <button type="button" class="fm-tgl" data-layer="assets" aria-pressed="true">Assets · on</button>
    <button type="button" class="fm-tgl" data-layer="infra" aria-pressed="true">Infrastructure · on</button>
    <button type="button" class="fm-tgl" data-layer="lanes" aria-pressed="true">Sea lanes · on</button>
    <button type="button" class="fm-tgl" data-layer="fleet" aria-pressed="true">Fleet · on</button>
    <button type="button" class="fm-tgl" data-layer="cities" aria-pressed="true">Cities · on</button>
    <button type="button" class="fm-tgl" data-fm="tilt" aria-pressed="true">3D · on</button>
    <button type="button" class="fm-tgl" data-fm="fit">Fit view</button>
    <button type="button" class="fm-sw on" data-cls="" aria-pressed="true">All</button>
    <button type="button" class="fm-sw" data-cls="sovereign" aria-pressed="false"><i style="background:#fde047"></i>Sovereign</button>
    <button type="button" class="fm-sw" data-cls="pension" aria-pressed="false"><i style="background:#7cc8ff"></i>Pension</button>
    <button type="button" class="fm-sw" data-cls="insurance" aria-pressed="false"><i style="background:#f472b6"></i>Managers</button>
    <span class="fm-key"><i></i>leader</span>
    ${(d.assetKinds || []).map((a) => `<button type="button" class="fm-key fm-akey" data-ak="${a.k}" aria-pressed="true" title="Show or hide ${a.label} assets"><i style="border:0;background:${a.color};transform:rotate(45deg)"></i>${a.label} ${a.count}</button>`).join("")}
    <span class="fm-key"><i style="border-color:#38bdf8;background:#0b1a2b"></i>port</span>
    <span class="fm-key"><i style="border-color:#f59e0b;background:#0b1a2b"></i>mine</span>
    <span class="fm-key"><i style="border-color:#a3e635;background:#0b1a2b"></i>nuclear</span>
    <span class="fm-key"><i style="border-color:#fde047;background:#0b1a2b"></i>power</span>
    <span class="fm-key fm-aumk" title="Fund circle size = disclosed AUM"><i></i><i></i><i></i>AUM</span>
    <span class="fm-key" title="Funds with $1 trillion or more disclosed AUM get a dashed gold ring"><i style="border:1px dashed #fde047;background:transparent"></i>$1T+ ${trillion}</span>
  </span>
  <span class="fm-count" id="fm-count" aria-live="polite">${d.funds.length} funds · ${aumBn(totalAum)} · ${people} people · ${assets} assets</span>
</div>
<div id="fm-map" class="fm-map${mode === "fund" ? " is-fund" : ""}" role="region" tabindex="0" aria-label="Interactive Arctic map: ${d.funds.length} fund headquarters, ${people} named leaders, ${assets} mapped Arctic assets. Every pin has a popup; the static polar projection below carries the same records as text links."></div>

${gallery}<p class="fm-cap">OpenFreeMap vector basemap (OpenStreetMap data) · fund circles sized by disclosed AUM, coloured by class · country bubbles aggregate headquarters until you zoom in, click one to dive · leader pins carry a public portrait where one resolved (Wikipedia/Wikimedia), a monogram badge otherwise, on a ring at their fund's published headquarters · mapped Arctic assets wear their own category badge (port, LNG, oil, city anchor...) inside a diamond, are joined to their fund by curved arcs and rise as 3D columns when the map is tilted · icon badges and 3D extrusions mark Arctic infrastructure (ports, mines, nuclear, hydro, power, industry, shipyards, rail, airports) from the atlas register, with sea lanes, the NSIDC September ice edge, the atlas fleet and city anchors, sea names and today's polar-night line · hover for a readout, click for the full record · funds at $1T+ disclosed AUM wear a dashed gold ring, a showcase card opens the 3D asset spotlight (← → steps, Esc closes, <code>?asset=</code> reopens) · <span id="fm-count-cap">filters stay in the URL, so a view is shareable</span><span id="fm-infra-cap"></span></p>
</div>
<script type="application/json" id="fm-data">${payload}</script>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var el=document.getElementById('fm-map');
  if(!el||!window.maplibregl) return;
  var reduced=false;
  try{reduced=window.matchMedia&&matchMedia('(prefers-reduced-data: reduce)').matches;}catch(e){}
  if(reduced){el.innerHTML='<p class="fm-note">The interactive basemap is paused because this device asked for reduced data. The polar projection below carries every fund, key person and asset pin with no tile requests.</p>';return;}
  var D={};
  try{D=JSON.parse(document.getElementById('fm-data').textContent||'{}');}catch(e){return;}
  var F=D.funds||[],P=D.people||[],X=D.assets||[],FOCUS=D.focus||null,MODE=D.mode||'register';
  var COARSE=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
  var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MEM=navigator.deviceMemory||8,CORES=navigator.hardwareConcurrency||8;
  var LOW=MEM<=4||CORES<=4;
  var ICONS=D.icons||{},READY=false,ICON_READY=false,INFRA=null,FACE={},AVT={};
  var hover=new maplibregl.Popup({closeButton:false,closeOnClick:false,offset:10,maxWidth:'280px',className:'fm-hover'});
  var byId={};F.forEach(function(f){byId[f.id]=f;});
  var focusFund=FOCUS?byId[FOCUS]:null;
  var map;
  try{
    map=new maplibregl.Map({container:'fm-map',style:'https://tiles.openfreemap.org/styles/dark',center:[16,64],zoom:1.45,antialias:false,fadeDuration:120,attributionControl:{compact:false},maxTileCacheSize:LOW?36:COARSE?60:160,touchPitch:true,dragRotate:!COARSE,pitchWithRotate:true,maxPitch:72});
  }catch(e){
    /* iOS in-app webViews (X, Instagram) can come up without a WebGL context.
       The old code threw here and the whole script died: dead map, dead pins,
       dead popups. Now the page says what happened and opens the no-JS polar
       projection, which carries the same records. */
    el.innerHTML='<p class="fm-note">The interactive basemap could not start on this device: WebGL is unavailable in this browser or in-app webview. The polar projection below carries every fund, key person and asset pin as text links.</p>';
    var det=document.querySelector('.pm-details');
    if(det){det.open=true;try{det.scrollIntoView({block:'nearest'});}catch(_){}}
    return;
  }
  if(!COARSE){map.addControl(new maplibregl.NavigationControl({showCompass:true}),'top-right');map.addControl(new maplibregl.FullscreenControl(),'top-right');}
  el.__map=map;  if(LOW)el.classList.add('fm-low');
  map.addControl(new maplibregl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-left');
  var popup=new maplibregl.Popup({offset:12,maxWidth:'320px',closeButton:true});
  /* A popup anchored to a pin near the edge is clipped by the map box (iOS in-app
     browsers make it worse: the toolbar and card below eat the screen). Every
     record popup pans the map just enough to stay fully inside the map. */
  function keepPopupInView(){
    if(!popup||!map)return;
    var tries=0;
    function step(){
      var pe=popup.getElement();if(!pe||tries++>3)return;
      var r=pe.getBoundingClientRect(),c=map.getContainer().getBoundingClientRect();
      var top=Math.max(c.top,0)+8,bot=Math.min(c.bottom,window.innerHeight)-8;
      if(bot-top<80)return;
      var dy=0;
      if(r.top<top)dy=top-r.top;else if(r.bottom>bot)dy=bot-r.bottom;
      if(Math.abs(dy)>1){map.panBy([0,dy],{duration:0});requestAnimationFrame(step);}
    }
    requestAnimationFrame(step);
  }
  var popupAddTo=popup.addTo.bind(popup);
  popup.addTo=function(m){var out=popupAddTo(m);keepPopupInView();return out;};
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function fc(feats){return {type:'FeatureCollection',features:feats};}
  function pt(la,lo,props){return {type:'Feature',geometry:{type:'Point',coordinates:[lo,la]},properties:props};}
  function ln(co,props){return {type:'Feature',geometry:{type:'LineString',coordinates:co},properties:props||{}};}
  function poly(la,lo,r,seg,stretch,rot){var co=[],cl=Math.max(0.2,Math.cos(la*Math.PI/180));for(var i=0;i<=seg;i++){var a=rot+i/seg*Math.PI*2;co.push([lo+Math.cos(a)*r/cl*(stretch||1),la+Math.sin(a)*r]);}return co;}
  function pg(la,lo,r,seg,stretch,rot,props){return {type:'Feature',geometry:{type:'Polygon',coordinates:[poly(la,lo,r,seg,stretch,rot)]},properties:props||{}};}
  function fmtAum(a){a=Number(a)||0;if(!(a>0))return 'AUM not disclosed';if(a>=1000)return '$'+(a/1000).toFixed(2)+'T';return '$'+a.toFixed(1)+'B';}
  function ini(n){return String(n||'?').split(' ').filter(Boolean).map(function(w){return w.charAt(0);}).join('').slice(0,2).toUpperCase();}
  function hash32(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0)%360;}  function maxzoom(){return MODE==='fund'?9:7;}
  function clsColor(c){return c==='sovereign'?'#fde047':c==='insurance'?'#f472b6':'#7cc8ff';}
  var COLOR=['match',['get','c'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'];
  var FONT=['Noto Sans Bold'],REG=['Noto Sans Regular'];
  var fundG=fc(F.map(function(f){return pt(f.la,f.lo,{id:f.id,n:f.n,s:f.s,c:f.c,a:Number(f.a)||0,ci:f.ci,co:f.co,h:f.h,t:(f.n+' '+f.ci+' '+f.co).toLowerCase()});}));
  var byFund={};P.forEach(function(p){(byFund[p.f]=byFund[p.f]||[]).push(p);});
  var personRows=[];
  function ringScale(){var z=map.getZoom();return Math.max(0.004,Math.min(1.35,Math.pow(2,2.6-z)));}
  function rebuildPeople(){
    var sc=ringScale();
    personRows=P.filter(function(p){return byId[p.f]&&(MODE!=='fund'||p.f===FOCUS);}).map(function(p){
      var f=byId[p.f],grp=byFund[p.f]||[p],i=grp.indexOf(p),n=grp.length;
      var ang=hash32(p.f)*Math.PI/180+(i+0.5)*(2*Math.PI/Math.max(1,n));
      var rr=Math.max(0.002,Math.min(0.5,(14+4*Math.min(n,6))*360/(512*Math.pow(2,map.getZoom()))));
      var la=p.la+Math.sin(ang)*rr;
      var lo=p.lo+Math.cos(ang)*rr/Math.max(0.25,Math.cos(p.la*Math.PI/180));
      return pt(la,lo,{f:p.f,k:f.c,n:p.n,t:p.t,fn:f.n,h:f.h,ini:ini(p.n),pp:p.p||'',t2:(f.n+' '+f.ci+' '+f.co+' '+p.n+' '+p.t).toLowerCase(),hq:[p.lo,p.la]});
    });
    if(map.getSource('fm-people'))map.getSource('fm-people').setData(personData());
    if(map.getSource('fm-spokes'))map.getSource('fm-spokes').setData(spokeData());
    if(map.getSource('fm-rings'))map.getSource('fm-rings').setData(ringData());
  }
  function personData(){
    var q=S.q;
    return fc(personRows.filter(function(r){var p=r.properties;return (!S.cls||p.k===S.cls)&&(!q||p.t2.indexOf(q)>-1);}).map(function(r){
      var props={};for(var k in r.properties)props[k]=r.properties[k];
      var pk=props.f+'|'+props.n,fk=FACE[pk];if(fk)props.fk=fk;else delete props.fk;
      var ak=AVT[pk];if(ak)props.ik=ak;else delete props.ik;
      return {type:'Feature',geometry:r.geometry,properties:props};
    }));
  }
  function refreshPeople(){if(map.getSource('fm-people'))map.getSource('fm-people').setData(personData());}
  function drawAvatar(p,i){
    try{
      var S2=64,c=document.createElement('canvas');c.width=c.height=S2;
      var x=c.getContext('2d'),hue=hash32(p.n+'|'+p.f);
      var g=x.createRadialGradient(24,18,4,32,32,31);
      g.addColorStop(0,'hsl('+hue+',58%,46%)');g.addColorStop(.65,'hsl('+((hue+28)%360)+',52%,24%)');g.addColorStop(1,'#061522');
      x.beginPath();x.arc(32,32,28,0,Math.PI*2);x.fillStyle=g;x.fill();
      x.lineWidth=5;x.strokeStyle=clsColor(p.k);x.stroke();
      x.beginPath();x.arc(32,32,30.8,0,Math.PI*2);x.lineWidth=1.4;x.strokeStyle='rgba(4,18,28,.92)';x.stroke();
      x.fillStyle='#f4faff';x.font='700 23px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ini(p.n),32,33.5);
      var key='fm-av-'+i;
      if(!map.hasImage(key))map.addImage(key,x.getImageData(0,0,S2,S2),{pixelRatio:2});
      AVT[p.f+'|'+p.n]=key;
    }catch(e){}
  }
  function loadFaces(){P.forEach(function(p,i){drawAvatar(p,i);});P.forEach(function(p,i){
    if(!p.p)return;
    var im=new Image();
    im.onload=function(){
      try{
        var S2=64,c=document.createElement('canvas');c.width=c.height=S2;
        var x=c.getContext('2d');
        x.save();x.beginPath();x.arc(32,32,28,0,Math.PI*2);x.clip();
        var iw=im.width||S2,ih=im.height||S2,m=Math.min(iw,ih);
        x.drawImage(im,(iw-m)/2,(ih-m)/2,m,m,0,0,S2,S2);x.restore();
        x.beginPath();x.arc(32,32,28,0,Math.PI*2);x.lineWidth=5;x.strokeStyle=clsColor(p.k);x.stroke();
        x.beginPath();x.arc(32,32,31,0,Math.PI*2);x.lineWidth=1.5;x.strokeStyle='rgba(4,18,28,.9)';x.stroke();
        var key='fm-face-'+i;
        if(!map.hasImage(key))map.addImage(key,x.getImageData(0,0,S2,S2),{pixelRatio:2});
        FACE[p.f+'|'+p.n]=key;
      }catch(e){}
      refreshPeople();
    };
    im.src=p.p;
  });}
  function arcPath(a,b){
    var b0=b[0];
    if(b0-a[0]>180)b0-=360;else if(a[0]-b0>180)b0+=360;
    var dx=b0-a[0],dy=b[1]-a[1],len=Math.sqrt(dx*dx+dy*dy)||1;
    var nx=-dy/len,ny=dx/len,bend=Math.min(16,len*0.18),pts=[];
    for(var i=0;i<=32;i++){var t=i/32,s=Math.sin(Math.PI*t)*bend;var lo=a[0]+dx*t+nx*s;var la=a[1]+dy*t+ny*s;pts.push([((lo+540)%360)-180,la]);}
    return pts;
  }
  var tethG=fc(X.map(function(x){var f=byId[x.f];if(!f)return null;return ln(arcPath([f.lo,f.la],[x.lo,x.la]),{f:x.f,c:f.c||'',t:((f.n||'')+' '+x.n).toLowerCase()});}).filter(Boolean));
  function spokeData(){return fc(personRows.map(function(r){var p=r.properties;return ln([[p.hq[0],p.hq[1]],[r.geometry.coordinates[0],r.geometry.coordinates[1]]],{f:p.f,k:p.k});}));}
  function ringData(){
    var g={};
    personRows.forEach(function(r){var p=r.properties,o=g[p.f]||(g[p.f]={k:p.k,hq:p.hq,pts:[]});o.pts.push(r.geometry.coordinates);});
    return fc(Object.keys(g).map(function(f){
      var o=g[f];if(o.pts.length<2)return null;
      var rr=0,cl=Math.max(0.25,Math.cos(o.hq[1]*Math.PI/180));
      o.pts.forEach(function(c){rr=Math.max(rr,Math.sqrt(Math.pow((c[0]-o.hq[0])*cl,2)+Math.pow(c[1]-o.hq[1],2)));});
      var co=[];for(var i=0;i<=40;i++){var an=i/40*Math.PI*2;co.push([o.hq[0]+Math.cos(an)*rr/cl,o.hq[1]+Math.sin(an)*rr]);}
      return ln(co,{k:o.k});
    }).filter(Boolean));
  }
  var assetG=fc(X.map(function(x){var f=byId[x.f]||{};return pt(x.la,x.lo,{f:x.f,n:x.n,c:f.c||'',k:x.k||'industry',lab:x.lab||'mapped Arctic asset',col:x.col||'#34d399',ik:x.ik||('fm-i-a:'+(x.k||'industry')),b:x.b||'',id:x.id||'',t:((f.n||'')+' '+x.n).toLowerCase()});}));
  var asset3dG=fc(X.map(function(x){var f=byId[x.f]||{},a=Number(f.a)||0,h=Math.round(2200+120*Math.sqrt(a));return pg(x.la,x.lo,0.004,4,1,hash32(x.n)*Math.PI/180,{f:x.f,n:x.n,lab:x.lab||'mapped Arctic asset',col:x.col||'#34d399',b:x.b||'',h:h});}));
  function coFeatures(list){
    var g={};
    list.forEach(function(f){var k=f.co,o=g[k];if(!o){o=g[k]={c:0,a:0,la:0,lo:0,a0:-1,so:0,pe:0,ins:0};}o.c++;o.a+=Number(f.a)||0;if((Number(f.a)||0)>o.a0){o.a0=Number(f.a)||0;o.la=f.la;o.lo=f.lo;}if(f.c==='sovereign')o.so++;else if(f.c==='pension')o.pe++;else o.ins++;});
    return Object.keys(g).map(function(k){var o=g[k];return pt(o.la,o.lo,{co:k,n:o.c,a:o.a,so:o.so,pe:o.pe,ins:o.ins,t:(k+' '+list.filter(function(f){return f.co===k;}).map(function(f){return f.n;}).join(' ')).toLowerCase()});});
  }
  var coG=fc(coFeatures(F));
  var CLUSTER=MODE!=='fund';
  var MZ=0;
  var S={cls:'',q:'',hide:{},people:D.peopleOn!==false,assets:true,infra:true,lanes:true,fleet:true,cities:true};
  function fundMatches(f){var peerOk=MODE!=='fund'||!focusFund||f.id===FOCUS||f.co===focusFund.co;return peerOk&&(!S.cls||f.c===S.cls)&&(!S.q||((f.n+' '+f.ci+' '+f.co).toLowerCase().indexOf(S.q)>-1));}
  var SPOT0=null;
  try{var US=new URLSearchParams(location.search);if(US.get('cls'))S.cls=US.get('cls');if(US.get('q'))S.q=US.get('q');if(US.get('hide'))US.get('hide').split(',').forEach(function(k){if(k)S.hide[k]=1;});if(US.get('asset'))SPOT0=US.get('asset');}catch(e){}
  function hiddenKinds(){return Object.keys(S.hide).filter(function(k){return S.hide[k];});}  /* Asset spotlight: one card, one popup, keyboard-steppable and deep-linkable
     (?asset=<atlas id>). The map flies to the pin in 3D and the popup carries
     prev/next, the fund's AUM and the coordinates. */
  var GAL_I=-1;
  function keyOf(x,i){return String((x&&x.f?x.f+':':'')+((x&&x.id)||('n'+i)));}
  function fmtCoord(la,lo){return Math.abs(la).toFixed(2)+'\u00b0'+(la>=0?'N':'S')+' '+Math.abs(lo).toFixed(2)+'\u00b0'+(lo>=0?'E':'W');}
  function spotIndex(pr){
    for(var i=0;i<X.length;i++){var x=X[i];if(x.f===pr.f&&((x.id&&x.id===pr.id)||x.n===pr.n))return i;}
    return -1;
  }
  function spotHtml(i){
    var x=X[i]||{},f=byId[x.f],ic=ICONS['a:'+(x.k||'industry')]||'';
    return '<div class="fm-pop fm-pw">'+(ic?'<img class="fm-akind" src="'+esc(ic)+'" alt="" width="42" height="42">':'')+
      '<div><b>'+esc(x.n)+'</b><span class="fm-psub">'+esc(x.lab||'mapped Arctic asset')+(f?' \u00b7 '+esc(f.n)+' \u00b7 '+fmtAum(f.a):'')+'</span>'+
      '<br><span class="fm-coord">'+esc(fmtCoord(Number(x.la),Number(x.lo)))+'</span>'+
      (f?'<br><a href="'+esc(f.h)+'#assets">Open the fund registry \u2192</a>':'')+
      '<div class="fm-spot"><button type="button" data-spot="prev" aria-label="Previous asset">\u2190 prev</button><button type="button" data-spot="next" aria-label="Next asset">next \u2192</button><span class="fm-spot-n">'+(i+1)+' / '+X.length+'</span></div></div></div>';
  }
  function spotStatus(i){
    var st=document.getElementById('fm-spot-status'),x=X[i];
    if(st)st.textContent=x?'Asset '+(i+1)+' of '+X.length+': '+x.n+' \u00b7 step with \u2190 \u2192, Esc closes':'Open a card, then step with \u2190 \u2192';
  }
  function openSpot(i,fly){
    if(!X.length)return;
    i=((i%X.length)+X.length)%X.length;
    GAL_I=i;
    var x=X[i],la=Number(x.la),lo=Number(x.lo);
    Array.prototype.forEach.call(document.querySelectorAll('.fm-gal'),function(c,j){
      c.classList.toggle('is-on',j===i);
      if(j===i){c.setAttribute('aria-current','true');try{c.scrollIntoView({block:'nearest',inline:'center',behavior:RM?'auto':'smooth'});}catch(e){}}
      else c.removeAttribute('aria-current');
    });
    if(!S.assets){S.assets=true;var tb=document.querySelector('[data-layer="assets"]');if(tb){tb.setAttribute('aria-pressed','true');tb.textContent='Assets \u00b7 on';}}
    apply();
    var show=function(){popup.setLngLat([lo,la]).setHTML(spotHtml(i)).addTo(map);};
    if(!isFinite(la)||!isFinite(lo)){show();spotStatus(i);syncUrl();return;}
    if(fly===true){
      var narrow=window.innerWidth<=820,mEl=document.getElementById('fm-map');
      /* On a phone the card scroll used to push the map (and its popup) off the
         top of the screen. Bring the map fully back into view, then fly with a
         top padding so the pin sits low and the popup grows upwards in view. */
      if(narrow&&mEl){try{mEl.scrollIntoView({block:'nearest',behavior:RM?'auto':'smooth'});}catch(e){}}
      var pad=narrow?{top:Math.min(240,Math.round((mEl?mEl.clientHeight:420)*0.5)),bottom:16,left:10,right:10}:undefined;
      if(RM)map.jumpTo({center:[lo,la],zoom:Math.max(map.getZoom(),5.6),pitch:0});
      else map.flyTo({center:[lo,la],zoom:LOW?4.6:5.6,pitch:LOW?0:55,bearing:-14,duration:1100,padding:pad});
    }
    show();spotStatus(i);syncUrl();
  }
  function closeSpot(){
    GAL_I=-1;
    Array.prototype.forEach.call(document.querySelectorAll('.fm-gal'),function(c){c.classList.remove('is-on');c.removeAttribute('aria-current');});
    popup.remove();
    var st=document.getElementById('fm-spot-status');
    if(st)st.textContent='Open a card, then step with \u2190 \u2192';
    syncUrl();
  }
  document.addEventListener('click',function(e){
    var b=e.target&&e.target.closest?e.target.closest('[data-spot]'):null;
    if(!b)return;
    var k=b.getAttribute('data-spot');
    if(k==='prev')openSpot(GAL_I-1,true);
    else if(k==='next')openSpot(GAL_I+1,true);
    else if(k==='close')closeSpot();
  });
  document.addEventListener('keydown',function(e){
    if(GAL_I<0)return;
    var tg=(e.target&&e.target.tagName)||'';
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(tg))return;
    if(e.key==='ArrowRight'){e.preventDefault();openSpot(GAL_I+1,true);}
    else if(e.key==='ArrowLeft'){e.preventDefault();openSpot(GAL_I-1,true);}
    else if(e.key==='Escape'){e.preventDefault();closeSpot();}
  });
  function syncUrl(){try{var u=new URLSearchParams(location.search);if(S.cls)u.set('cls',S.cls);else u.delete('cls');if(S.q)u.set('q',S.q);else u.delete('q');var hk=hiddenKinds();if(hk.length)u.set('hide',hk.join(','));else u.delete('hide');if(GAL_I>=0&&X[GAL_I])u.set('asset',keyOf(X[GAL_I],GAL_I));else u.delete('asset');history.replaceState(null,'',location.pathname+(u.toString()?'?'+u.toString():'')+location.hash);}catch(e){}}
  function fundFilter(){
    var a=[];
    if(MODE==='fund'&&focusFund)a.push(['any',['==',['get','id'],FOCUS],['==',['get','co'],focusFund.co]]);
    if(S.cls)a.push(['==',['get','c'],S.cls]);
    if(S.q)a.push(['in',S.q,['get','t']]);
    return a.length?['all'].concat(a):null;
  }
  function loadIcons(cb){
    var ks=Object.keys(ICONS);
    if(!ks.length){ICON_READY=true;return cb();}
    var left=ks.length;
    ks.forEach(function(k){
      var im=new Image();
      function done(){if(--left===0){ICON_READY=true;cb();}}
      im.onload=function(){
        try{
          var w=im.width||44,h=im.height||44,c=document.createElement('canvas');c.width=w;c.height=h;
          var cx=c.getContext('2d');cx.drawImage(im,0,0,w,h);
          if(!map.hasImage('fm-i-'+k))map.addImage('fm-i-'+k,cx.getImageData(0,0,w,h));
        }catch(e){}
        done();
      };
      im.onerror=done;
      im.src=ICONS[k];
    });
  }
  function loadInfra(){
    var url=D.infraUrl||'/api/arctic-infrastructure.json';
    fetch(url,{headers:{Accept:'application/json'}}).then(function(r){return r.ok?r.json():null;}).then(function(j){if(j){INFRA=j;addInfra();}}).catch(function(){});
  }
  function addInfra(){
    if(!INFRA||!READY||!ICON_READY||map.getSource('fm-infra'))return;
    var E=INFRA.entries||[];
    if(INFRA.lanes&&INFRA.lanes.length){
      map.addSource('fm-lanes',{type:'geojson',data:fc(INFRA.lanes.map(function(l){return ln(l.co,{n:l.n});}))});
      map.addLayer({id:'fm-lanes',type:'line',source:'fm-lanes',paint:{'line-color':'#5eead4','line-width':['interpolate',['linear'],['zoom'],1,0.4,4,1.3],'line-opacity':0.32,'line-dasharray':[3,2]}},'fm-spokes');
      map.addLayer({id:'fm-lanes-l',type:'symbol',source:'fm-lanes',minzoom:2.6,layout:{'symbol-placement':'line','text-field':['get','n'],'text-size':9,'text-font':FONT,'symbol-spacing':420,'text-max-angle':30},paint:{'text-color':'#99f6e4','text-opacity':0.55,'text-halo-color':'#04121c','text-halo-width':1}},'fm-spokes');
    }
    if(INFRA.ice&&INFRA.ice.parts&&INFRA.ice.parts.length){
      map.addSource('fm-ice',{type:'geojson',data:fc(INFRA.ice.parts.map(function(p,i){return ln(p,{i:i});}))});
      map.addLayer({id:'fm-ice',type:'line',source:'fm-ice',paint:{'line-color':'#7dd3fc','line-width':1,'line-opacity':0.4,'line-dasharray':[1,3]}},'fm-spokes');
    }
    map.addSource('fm-infra',{type:'geojson',data:fc(E.map(function(e){return pt(e.la,e.lo,{id:e.id,n:e.n,cat:e.cat,co:e.co,h:e.href,t:e.t||'',rank:e.rank||1});}))});
    var SHAPES={port:[0.034,6,2.3,46],mine:[0.024,5,1,150],nuclear:[0.02,12,1,340],hydro:[0.03,4,2.6,190],power:[0.013,4,1,290],energy:[0.022,6,1,170],industry:[0.026,4,1.7,115],shipyard:[0.028,4,2.4,75],rail:[0.022,4,3.2,34],airport:[0.02,4,4.4,16],rescue:[0.015,8,1,38],data:[0.019,4,1,95]};
    var extruded=E.filter(function(e){return Number(e.la)&&Number(e.lo);}).map(function(e){
      var sh=SHAPES[e.cat]||SHAPES.industry,rot=hash32(e.id)*Math.PI/180;
      return pg(Number(e.la),Number(e.lo),sh[0],sh[1],sh[2],rot,{cat:e.cat,h:sh[3],n:e.n,rank:e.rank||1});
    });
    map.addSource('fm-infra-3d',{type:'geojson',data:fc(extruded)});
    map.addLayer({id:'fm-infra-3d',type:'fill-extrusion',source:'fm-infra-3d',minzoom:LOW?4.5:2.8,maxzoom:7.5,paint:{'fill-extrusion-color':['match',['get','cat'],'nuclear','#a3e635','mine','#f59e0b','power','#fde047','hydro','#60a5fa','port','#38bdf8','shipyard','#c084fc','rail','#f87171','airport','#e2e8f0','rescue','#34d399','data','#22d3ee','energy','#fb923c','#94a3b8'],'fill-extrusion-height':['interpolate',['linear'],['zoom'],2.8,['*',0.18,['get','h']],6,['get','h'],10,['*',1.15,['get','h']]],'fill-extrusion-base':0,'fill-extrusion-opacity':0.74,'fill-extrusion-vertical-gradient':true}},'fm-towers-base');
    map.addSource('fm-infra',{type:'geojson',data:fc(E.map(function(e){return pt(e.la,e.lo,{id:e.id,n:e.n,cat:e.cat,co:e.co,h:e.href,t:e.t||'',rank:e.rank||1,ik:'fm-i-'+e.cat+((e.rank||1)>=3?':3':'')});}))});
    map.addLayer({id:'fm-infra-ring',type:'circle',source:'fm-infra',minzoom:1.5,filter:['==',['get','rank'],3],paint:{'circle-color':'transparent','circle-radius':['interpolate',['linear'],['zoom'],1.5,8,6,16],'circle-stroke-color':['match',['get','cat'],'nuclear','#a3e635','#fde047'],'circle-stroke-width':1,'circle-stroke-opacity':0.55,'circle-pitch-alignment':'viewport'}},'fm-assets');
    map.addLayer({id:'fm-infra-halo',type:'circle',source:'fm-infra',minzoom:1,filter:['in',['get','cat'],['literal',['nuclear','mine','power','hydro']]],paint:{'circle-color':['match',['get','cat'],'nuclear','#a3e635','mine','#f59e0b','power','#fde047','hydro','#60a5fa','#94a3b8'],'circle-radius':['interpolate',['linear'],['zoom'],1,3,5,8],'circle-opacity':0.14,'circle-blur':1}},'fm-assets');
    var zf=['any',['==',['get','rank'],3],['all',['>=',['zoom'],1],['==',['get','rank'],2]],['>=',['zoom'],3.2]];
    map.addLayer({id:'fm-infra',type:'symbol',source:'fm-infra',filter:zf,layout:{'icon-image':['get','ik'],'icon-size':['interpolate',['linear'],['zoom'],1,0.58,5,0.88,9,1.1],'icon-allow-overlap':false,'icon-padding':2,'symbol-sort-key':['-',0,['get','rank']]},paint:{'icon-opacity':['interpolate',['linear'],['zoom'],1,0.8,4,1]}},'fm-assets');
    map.addLayer({id:'fm-infra-l',type:'symbol',source:'fm-infra',minzoom:3,filter:['any',['all',['in',['get','cat'],['literal',['nuclear','mine','power','hydro']]],['>=',['zoom'],3]],['all',['==',['get','cat'],'port'],['>=',['zoom'],6]]],layout:{'text-field':['get','n'],'text-size':9.5,'text-max-width':16,'symbol-sort-key':['-',0,['get','rank']],'text-font':FONT,'text-offset':[0,1.6],'text-anchor':'top','text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#c9d8e6','text-halo-color':'#04121c','text-halo-width':1.2}},'fm-assets');
    if(INFRA.fleet&&INFRA.fleet.length){
      map.addSource('fm-fleet',{type:'geojson',data:fc(INFRA.fleet.map(function(v){return pt(v.la,v.lo,{k:v.k,n:v.n,co:v.co||'',t:v.t||'',h:v.href||'',ik:'fm-i-'+v.k});}))});
      map.addLayer({id:'fm-fleet-halo',type:'circle',source:'fm-fleet',minzoom:1.2,paint:{'circle-color':['match',['get','k'],'icebreaker','#60a5fa','#f59e0b'],'circle-radius':['interpolate',['linear'],['zoom'],1.2,4,6,9],'circle-opacity':0.12,'circle-blur':1}},'fm-assets');
      map.addLayer({id:'fm-fleet',type:'symbol',source:'fm-fleet',layout:{'icon-image':['get','ik'],'icon-size':['interpolate',['linear'],['zoom'],1,0.48,5,0.74,9,1],'icon-allow-overlap':false,'icon-padding':3},paint:{'icon-opacity':['interpolate',['linear'],['zoom'],1,0.72,4,1]}},'fm-assets');
      map.addLayer({id:'fm-fleet-l',type:'symbol',source:'fm-fleet',minzoom:5.5,layout:{'text-field':['get','n'],'text-size':9,'text-font':FONT,'text-offset':[0,1.4],'text-anchor':'top','text-max-width':13,'text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#fcd9a8','text-halo-color':'#04121c','text-halo-width':1}},'fm-assets');
    }
    if(INFRA.cities&&INFRA.cities.length){
      map.addSource('fm-cities',{type:'geojson',data:fc(INFRA.cities.map(function(v){return pt(v.la,v.lo,{n:v.n,co:v.co||'',pop:Number(v.pop)||0,h:v.href||'',ik:'fm-i-city'});}))});
      map.addLayer({id:'fm-cities-halo',type:'circle',source:'fm-cities',minzoom:2.2,paint:{'circle-color':'#cbd5e1','circle-radius':['interpolate',['linear'],['zoom'],2.2,2,6,5],'circle-opacity':0.1,'circle-blur':1}},'fm-assets');
      map.addLayer({id:'fm-cities',type:'symbol',source:'fm-cities',minzoom:2.6,layout:{'icon-image':['get','ik'],'icon-size':['interpolate',['linear'],['zoom'],2.6,0.4,6,0.62,9,0.85],'icon-allow-overlap':false,'icon-padding':3},paint:{'icon-opacity':0.85}},'fm-assets');
      map.addLayer({id:'fm-cities-l',type:'symbol',source:'fm-cities',minzoom:4.6,layout:{'text-field':['get','n'],'text-size':9,'text-font':REG,'text-offset':[0,1.3],'text-anchor':'top','text-max-width':13,'text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#dbe4ee','text-halo-color':'#04121c','text-halo-width':1}},'fm-assets');
    }
    bindHoverOne('fm-infra',function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t||pr.cat)+' · '+esc(pr.co)+'</span>';});
    var cats={};E.forEach(function(e){cats[e.cat]=(cats[e.cat]||0)+1;});
    var icap=document.getElementById('fm-infra-cap');
    if(icap)icap.textContent=' · '+E.length+' infrastructure nodes from the atlas register ('+Object.keys(cats).sort(function(a,b){return cats[b]-cats[a];}).map(function(k){return k+' '+cats[k];}).join(' · ')+')';
    apply();
  }
  function build(){
    try{map.setProjection({type:'globe'});}catch(e){}
    try{map.setSky({'sky-color':'#050d18','horizon-color':'#0a1c2e','fog-color':'#0a1c2e','atmosphere-blend':0.6});}catch(e){}    try{map.setLight({anchor:'map',color:'#bfdcf7',intensity:0.45,position:[1.35,212,32]});}catch(e){}
    try{map.setLight({anchor:'map',color:'#cfe4ff',intensity:0.45,position:[1.3,205,32]});}catch(e){}
    var grid=[];
    [60,70,80].forEach(function(la){var co=[];for(var lo=-180;lo<=180;lo+=4)co.push([lo,la]);grid.push(ln(co,{}));});
    for(var gm=-180;gm<180;gm+=30){var co2=[];for(var la2=60;la2<=90;la2+=2)co2.push([gm,la2]);grid.push(ln(co2,{}));}
    map.addSource('fm-grid',{type:'geojson',data:fc(grid)});
    map.addLayer({id:'fm-grid',type:'line',source:'fm-grid',paint:{'line-color':'#9fe8ff','line-width':0.5,'line-opacity':0.07}});
    var SEAS=[['Arctic Ocean',86,0,13],['Barents Sea',74.5,40,10],['Kara Sea',76,74,10],['Laptev Sea',77,115,10],['East Siberian Sea',75,165,10],['Chukchi Sea',71.5,-170,10],['Beaufort Sea',72,-145,10],['Baffin Bay',73,-62,9],['Greenland Sea',77,0,9],['Norwegian Sea',69,2,9],['Hudson Bay',60,-85,9],['Bering Strait',65.8,-169,8]];
    map.addSource('fm-seas',{type:'geojson',data:fc(SEAS.map(function(s){return pt(s[1],s[2],{n:s[0],sz:s[3]});}))});
    map.addLayer({id:'fm-seas',type:'symbol',source:'fm-seas',layout:{'text-field':['get','n'],'text-size':['get','sz'],'text-font':REG,'text-letter-spacing':0.22,'text-transform':'uppercase','text-allow-overlap':false,'text-padding':8},paint:{'text-color':'#9fd4ef','text-opacity':['interpolate',['linear'],['zoom'],1,0.5,2.6,0.32,5,0.16],'text-halo-color':'#04121c','text-halo-width':0.6}});
    var gl=[];
    [70,80].forEach(function(la){gl.push(pt(la,-24,{n:la+'\u00b0N'}));});
    [-120,-60,0,60,120,180].forEach(function(lo){gl.push(pt(61.5,lo,{n:lo===180?'180\u00b0':lo===0?'0\u00b0':(lo<0?(-lo)+'\u00b0W':lo+'\u00b0E')}));});
    map.addSource('fm-gratl',{type:'geojson',data:fc(gl)});
    map.addLayer({id:'fm-gratl',type:'symbol',source:'fm-gratl',layout:{'text-field':['get','n'],'text-size':8,'text-font':REG,'text-allow-overlap':true},paint:{'text-color':'#9fe8ff','text-opacity':0.28,'text-halo-color':'#04121c','text-halo-width':0.8}});
    var now=new Date(),dayMs=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-Date.UTC(now.getUTCFullYear(),0,0);
    var dec=-23.44*Math.cos(2*Math.PI*(dayMs/86400000+10)/365.24),term=90+dec;
    if(dec<0){
      var nightRing=[];for(var nl=-180;nl<=180;nl+=6)nightRing.push([nl,term]);for(var nl2=180;nl2>=-180;nl2-=6)nightRing.push([nl2,89.99]);
      map.addSource('fm-night',{type:'geojson',data:fc([{type:'Feature',geometry:{type:'Polygon',coordinates:[nightRing]},properties:{}}])});
      map.addLayer({id:'fm-night',type:'fill',source:'fm-night',paint:{'fill-color':'#01050c','fill-opacity':0.3}});
      var termLine=[];for(var tl=-180;tl<=180;tl+=4)termLine.push([tl,term]);
      map.addSource('fm-term',{type:'geojson',data:fc([ln(termLine,{})])});
      map.addLayer({id:'fm-term',type:'line',source:'fm-term',paint:{'line-color':'#c7d2fe','line-width':0.8,'line-opacity':0.22,'line-dasharray':[2,4]}});
      map.addLayer({id:'fm-term-l',type:'symbol',source:'fm-term',layout:{'symbol-placement':'line','text-field':'POLAR NIGHT \u00b7 SUN BELOW HORIZON','text-size':8.5,'text-font':REG,'symbol-spacing':700,'text-keep-upright':true},paint:{'text-color':'#c7d2fe','text-opacity':0.38,'text-halo-color':'#04121c','text-halo-width':1}});
    }
    var ac=[];for(var lo2=-180;lo2<=180;lo2+=2)ac.push([lo2,66.5622]);
    map.addSource('fm-ac',{type:'geojson',data:fc([ln(ac,{})])});
    map.addLayer({id:'fm-ac',type:'line',source:'fm-ac',paint:{'line-color':'#9fe8ff','line-width':1,'line-opacity':0.22,'line-dasharray':[2,4]}});
    map.addLayer({id:'fm-ac-l',type:'symbol',source:'fm-ac',layout:{'symbol-placement':'line','text-field':'ARCTIC CIRCLE · 66°33′N','text-size':9,'text-font':FONT,'symbol-spacing':600,'text-keep-upright':true},paint:{'text-color':'#9fe8ff','text-opacity':0.45,'text-halo-color':'#04121c','text-halo-width':1}});
    rebuildPeople();
    map.addSource('fm-rings',{type:'geojson',data:ringData()});
    map.addLayer({id:'fm-rings-glow',type:'line',source:'fm-rings',minzoom:2,paint:{'line-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'line-width':5,'line-opacity':0.08,'line-blur':4}});
    map.addLayer({id:'fm-rings',type:'line',source:'fm-rings',minzoom:2,paint:{'line-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'line-width':0.9,'line-opacity':0.28,'line-dasharray':[1,3]}});
    map.addSource('fm-spokes',{type:'geojson',data:spokeData()});
    map.addLayer({id:'fm-spokes-glow',type:'line',source:'fm-spokes',paint:{'line-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'line-width':4,'line-opacity':0.09,'line-blur':3}});
    map.addLayer({id:'fm-spokes',type:'line',source:'fm-spokes',paint:{'line-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'line-width':0.7,'line-opacity':0.25}});
    map.addSource('fm-teth',{type:'geojson',data:tethG});
    map.addLayer({id:'fm-teth-glow',type:'line',source:'fm-teth',paint:{'line-color':'#34d399','line-width':6,'line-opacity':0.10,'line-blur':4}});
    map.addLayer({id:'fm-teth',type:'line',source:'fm-teth',paint:{'line-color':'#34d399','line-width':1.1,'line-opacity':0.6,'line-dasharray':[2,1.6]}});
    map.addSource('fm-assets-3d',{type:'geojson',data:asset3dG});
    map.addLayer({id:'fm-assets-3d',type:'fill-extrusion',source:'fm-assets-3d',minzoom:3.2,maxzoom:11,paint:{'fill-extrusion-color':['get','col'],'fill-extrusion-height':['interpolate',['linear'],['zoom'],3.2,['*',0.3,['get','h']],6,['get','h'],10,['*',1.5,['get','h']]],'fill-extrusion-base':0,'fill-extrusion-opacity':0.82,'fill-extrusion-vertical-gradient':true}},'fm-teth');
    map.addSource('fm-assets',{type:'geojson',data:assetG});
    map.addLayer({id:'fm-a-halo',type:'circle',source:'fm-assets',paint:{'circle-color':['get','col'],'circle-radius':['interpolate',['linear'],['zoom'],1,7,6,15],'circle-opacity':0.15,'circle-blur':1}});
    map.addLayer({id:'fm-assets',type:'symbol',source:'fm-assets',layout:{'icon-image':['get','ik'],'icon-allow-overlap':true,'icon-size':['interpolate',['linear'],['zoom'],1,0.6,4,0.8,7,1.05]}});
    map.addLayer({id:'fm-assets-l',type:'symbol',source:'fm-assets',minzoom:4.2,layout:{'text-field':['get','n'],'text-size':9.5,'text-font':FONT,'text-offset':[0,1.5],'text-anchor':'top','text-max-width':14,'text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#a7f3d0','text-halo-color':'#04121c','text-halo-width':1.1}});
    map.addSource('fm-people',{type:'geojson',data:personData(),cluster:CLUSTER,clusterRadius:26,clusterMaxZoom:maxzoom()});
    map.addLayer({id:'fm-p-cl',minzoom:MZ,type:'circle',source:'fm-people',filter:['has','point_count'],paint:{'circle-color':'#0c2231','circle-stroke-color':'#fde047','circle-stroke-width':1.3,'circle-radius':['step',['get','point_count'],7,4,9,12,11,30,14],'circle-opacity':0.92}});
    map.addLayer({id:'fm-p-cl-n',minzoom:MZ,type:'symbol',source:'fm-people',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':10,'text-font':FONT,'text-allow-overlap':true},paint:{'text-color':'#fde047'}});
    map.addLayer({id:'fm-p-bg',minzoom:MZ,type:'circle',source:'fm-people',filter:['all',['!',['has','point_count']],['!',['has','fk']]],paint:{'circle-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'circle-radius':7.5,'circle-opacity':0.22,'circle-stroke-color':['match',['get','k'],'sovereign','#fde047','pension','#7cc8ff','insurance','#f472b6','#7cc8ff'],'circle-stroke-width':1.1,'circle-stroke-opacity':0.9}});
    map.addLayer({id:'fm-p-face',minzoom:MZ,type:'symbol',source:'fm-people',filter:['all',['!',['has','point_count']],['has','fk']],layout:{'icon-image':['get','fk'],'icon-size':['interpolate',['linear'],['zoom'],2,0.56,6,0.88,10,1.1],'icon-allow-overlap':true,'icon-ignore-placement':true}});
    map.addLayer({id:'fm-p-ini',minzoom:MZ,type:'symbol',source:'fm-people',filter:['all',['!',['has','point_count']],['!',['has','fk']]],layout:{'icon-image':['get','ik'],'icon-size':['interpolate',['linear'],['zoom'],2,0.52,6,0.82,10,1.05],'icon-allow-overlap':true,'icon-ignore-placement':true}});
    if(MODE==='fund')map.addLayer({id:'fm-p-name',minzoom:MZ,type:'symbol',source:'fm-people',filter:['!',['has','point_count']],layout:{'text-field':['get','n'],'text-size':11,'text-font':FONT,'text-variable-anchor':['top','bottom','left','right'],'text-radial-offset':3.2,'text-allow-overlap':true,'text-padding':1},paint:{'text-color':'#e6eef7','text-halo-color':'#04121c','text-halo-width':1.3}});
    else map.addLayer({id:'fm-p-name',minzoom:5,type:'symbol',source:'fm-people',filter:['!',['has','point_count']],layout:{'text-field':['get','n'],'text-size':10.5,'text-font':FONT,'text-variable-anchor':['top','bottom','left','right'],'text-radial-offset':3.2,'text-allow-overlap':false,'text-padding':2},paint:{'text-color':'#dbeafe','text-halo-color':'#04121c','text-halo-width':1.2}});
    map.addSource('fm-funds',{type:'geojson',data:fundG});
    map.addLayer({id:'fm-f-halo',type:'circle',source:'fm-funds',paint:{'circle-color':COLOR,'circle-radius':['interpolate',['linear'],['sqrt',['get','a']],0,9,47.7,20],'circle-opacity':0.11,'circle-blur':1}});
    var fundOpacity=MODE==='fund'?['case',['==',['get','id'],FOCUS],1,['interpolate',['linear'],['zoom'],1,0.22,2.2,0.4]]:['interpolate',['linear'],['zoom'],1,0.45,2.2,0.92];
    map.addLayer({id:'fm-funds',type:'circle',source:'fm-funds',paint:{'circle-color':COLOR,'circle-radius':['interpolate',['linear'],['sqrt',['get','a']],0,4.5,30,8,47.7,12],'circle-stroke-color':'#04121c','circle-stroke-width':1.4,'circle-opacity':fundOpacity}});
    var towerFeats=[];
    F.forEach(function(f){
      var a=Number(f.a)||0,rot=hash32(f.id)*Math.PI/180,r=0.014+0.0007*Math.sqrt(a),h1=60+9*Math.sqrt(a),h2=260+68*Math.sqrt(a);
      var col=f.id===FOCUS?'#fde047':clsColor(f.c);
      towerFeats.push(pg(f.la,f.lo,r*2.1,6,1,rot,{c:f.c,col:col,a:a,id:f.id,n:f.n,lvl:0,b:0,h:h1}));
      towerFeats.push(pg(f.la,f.lo,r,6,1,rot+Math.PI/6,{c:f.c,col:col,a:a,id:f.id,n:f.n,lvl:1,b:h1,h:h2}));
    });
    map.addSource('fm-towers',{type:'geojson',data:fc(towerFeats)});
    map.addLayer({id:'fm-towers-base',type:'circle',source:'fm-funds',minzoom:3.2,paint:{'circle-color':'#04121c','circle-radius':['interpolate',['linear'],['zoom'],3.2,5,8,9],'circle-opacity':0.85,'circle-stroke-color':COLOR,'circle-stroke-width':1.6,'circle-pitch-scale':'map'}},'fm-funds');
    map.addLayer({id:'fm-towers',type:'fill-extrusion',source:'fm-towers',minzoom:3.2,maxzoom:10,paint:{'fill-extrusion-color':['get','col'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','b'],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],3,0.5,6,0.74,9,0.85],'fill-extrusion-vertical-gradient':true}},'fm-funds');
    if(FOCUS){map.addLayer({id:'fm-focus-ring',type:'circle',source:'fm-funds',filter:['==',['get','id'],FOCUS],paint:{'circle-color':'transparent','circle-radius':24,'circle-stroke-color':COLOR,'circle-stroke-width':1.8,'circle-stroke-opacity':0.9}});}
    var trG=fc(F.filter(function(f){return (Number(f.a)||0)>=1000;}).map(function(f){return pt(f.la,f.lo,{id:f.id,n:f.n,a:Number(f.a)||0,co:f.co});}));
    map.addSource('fm-trillion',{type:'geojson',data:trG});
    map.addLayer({id:'fm-trillion',type:'circle',source:'fm-trillion',paint:{'circle-color':'transparent','circle-radius':['interpolate',['linear'],['zoom'],1,12,4,20,7,30],'circle-stroke-color':'#fde047','circle-stroke-width':1,'circle-stroke-opacity':0.7,'circle-pitch-alignment':'viewport'}});
    map.addLayer({id:'fm-trillion-l',type:'symbol',source:'fm-trillion',minzoom:2.1,layout:{'text-field':'$1T+','text-size':8.5,'text-font':FONT,'text-offset':[0,-2.4],'text-anchor':'bottom','text-allow-overlap':true},paint:{'text-color':'#fde047','text-halo-color':'#04121c','text-halo-width':1.1}});
    map.addLayer({id:'fm-labels',type:'symbol',source:'fm-funds',minzoom:1.7,layout:{'text-field':['get','s'],'text-size':['interpolate',['linear'],['zoom'],3,10,5,12],'text-font':FONT,'text-offset':[0,1.0],'text-anchor':'top','text-allow-overlap':false,'text-padding':2,'symbol-sort-key':['-',0,['get','a']]},paint:{'text-color':'#dbeafe','text-halo-color':'#04121c','text-halo-width':1.2}});
    if(MODE==='fund'&&focusFund){map.addLayer({id:'fm-focus-label',type:'symbol',source:'fm-funds',filter:['==',['get','id'],FOCUS],layout:{'text-field':['get','n'],'text-size':12,'text-font':FONT,'text-offset':[0,-4.2],'text-anchor':'top'},paint:{'text-color':'#fde047','text-halo-color':'#04121c','text-halo-width':1.4}});}
    if(MODE!=='fund'){
      map.addSource('fm-countries',{type:'geojson',data:coG});
      map.addLayer({id:'fm-co',type:'circle',source:'fm-countries',paint:{'circle-color':'#0c2231','circle-stroke-color':'#e6eef7','circle-stroke-width':1.3,'circle-radius':['interpolate',['linear'],['get','n'],1,9,6,13,13,17],'circle-opacity':['interpolate',['linear'],['zoom'],0,0.9,1.4,0.9,2.2,0],'circle-stroke-opacity':['interpolate',['linear'],['zoom'],0,0.9,1.4,0.9,2.2,0]}});
      map.addLayer({id:'fm-co-n',type:'symbol',source:'fm-countries',layout:{'text-field':['get','n'],'text-size':11,'text-font':FONT,'text-allow-overlap':false,'text-padding':3,'symbol-sort-key':['-',0,['get','n']]},paint:{'text-color':'#e6eef7','text-opacity':['interpolate',['linear'],['zoom'],0,1,1.4,1,2.2,0]}});
      map.addLayer({id:'fm-co-l',type:'symbol',source:'fm-countries',minzoom:1.5,layout:{'text-field':['get','co'],'text-size':9.5,'text-font':FONT,'text-offset':[0,1.6],'text-anchor':'top','text-allow-overlap':false,'symbol-sort-key':['-',0,['get','n']]},paint:{'text-color':'#c9d8e6','text-halo-color':'#04121c','text-halo-width':1.2,'text-opacity':['interpolate',['linear'],['zoom'],1.5,0.8,2.4,0,2.8,0]}});
    }
    READY=true;
    loadFaces();
    apply();bindHover();
    if(SPOT0!==null){for(var s0=0;s0<X.length;s0++){if(keyOf(X[s0],s0)===SPOT0){openSpot(s0,true);break;}}}
    map.on('zoomend',rebuildPeople);
    loadIcons(function(){loadInfra();});
  }
  map.on('load',function(){try{build();}catch(e){el.setAttribute('data-fm-error',String(e&&e.message||e));}});
  function fundPopup(f,lngLat){
    var ppl=P.filter(function(p){return p.f===f.id;});
    var html='<div class="fm-pop"><b>'+esc(f.n)+'</b><span class="fm-psub">'+fmtAum(f.a)+' · '+esc(f.ci)+', '+esc(f.co)+'</span>';
    if(ppl.length){html+='<div class="fm-face-rail">'+ppl.filter(function(p){return p.p;}).map(function(p){return '<img src="'+esc(p.p)+'" alt="'+esc(p.n)+'" loading="lazy">';}).join('')+'</div><ul>'+ppl.map(function(p){return '<li>'+esc(p.n)+' <span class="fm-psub">'+esc(p.t)+'</span></li>';}).join('')+'</ul>';}
    html+='<a href="'+esc(f.h)+'">Open the fund page →</a></div>';
    popup.setLngLat(lngLat).setHTML(html).addTo(map);
  }
  function personPopup(pr,lngLat){
    var face=pr.pp?'<img class="fm-face" src="'+esc(pr.pp)+'" alt="" width="44" height="44">':'';
    popup.setLngLat(lngLat).setHTML('<div class="fm-pop fm-pw">'+face+'<div><b>'+esc(pr.n)+'</b><span class="fm-psub">'+esc(pr.t)+'</span><br><a href="'+esc(pr.h)+'#people">'+esc(pr.fn)+' →</a></div></div>').addTo(map);
  }
  function infraPopup(pr,lngLat){
    popup.setLngLat(lngLat).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">'+esc(pr.t||pr.cat)+' · '+esc(pr.co)+'</span><br><a href="'+esc(pr.h)+'">Open in the Arctic atlas →</a></div>').addTo(map);
  }
  map.on('click',function(e){
    var cl=['fm-p-cl','fm-p-face','fm-p-bg','fm-p-ini','fm-assets','fm-assets-l','fm-assets-3d','fm-infra','fm-fleet','fm-fleet-l','fm-cities','fm-cities-l','fm-trillion','fm-towers','fm-funds','fm-co','fm-p-name','fm-lanes'].filter(function(x){return !!map.getLayer(x);});
    var fs=map.queryRenderedFeatures(e.point,{layers:cl});
    if(!fs.length)return;
    var top=fs[0],id=top.layer.id,pr=top.properties;
    var ll=(top.geometry&&top.geometry.type==='Point')?top.geometry.coordinates:e.lngLat;
    if(id==='fm-p-cl'){
      var src=map.getSource('fm-people'),c=top.geometry.coordinates;
      src.getClusterExpansionZoom(pr.cluster_id,function(err,z){
        if(err)return;
        if(z>map.getZoom()+1.2){ if(RM)map.jumpTo({center:c,zoom:z});else map.easeTo({center:c,zoom:z,duration:500}); return; }
        src.getClusterLeaves(pr.cluster_id,50,0,function(e2,leaves){
          if(e2||!leaves||!leaves.length)return;
          var html='<div class="fm-pop"><b>'+esc(pr.point_count)+' named leaders</b><ul>'+leaves.map(function(l){var q=l.properties;return '<li><a href="'+esc(q.h)+'#people">'+esc(q.n)+'</a> <span class="fm-psub">'+esc(q.t)+'</span></li>';}).join('')+'</ul></div>';
          popup.setLngLat(c).setHTML(html).addTo(map);
        });
      });
      return;
    }
    if(id==='fm-p-ini'||id==='fm-p-name'||id==='fm-p-bg'||id==='fm-p-face'){personPopup(pr,ll);return;}
    if(id==='fm-assets'||id==='fm-assets-l'||id==='fm-assets-3d'){var si=spotIndex(pr);if(si>=0){openSpot(si,false);return;}var f2=byId[pr.f];if(f2)popup.setLngLat(ll).setHTML('<div class="fm-pop fm-pw">'+(pr.b?'<img class="fm-brand" src="'+esc(pr.b)+'" alt="" width="44" height="44" loading="lazy">':'')+'<div><b>'+esc(pr.n)+'</b><span class="fm-psub">'+esc(pr.lab||'mapped Arctic asset')+' · '+esc(f2.n)+'</span><br><a href="'+esc(f2.h)+'#assets">Open the asset registry →</a></div></div>').addTo(map);return;}
    if(id==='fm-infra'){infraPopup(pr,ll);return;}
    if(id==='fm-fleet'||id==='fm-fleet-l'){popup.setLngLat(ll).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">'+esc(pr.t||pr.k)+' · '+esc(pr.co)+'</span>'+(pr.h?'<br><a href="'+esc(pr.h)+'">Open in the Arctic atlas →</a>':'')+'</div>').addTo(map);return;}
    if(id==='fm-cities'||id==='fm-cities-l'){popup.setLngLat(ll).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">'+(pr.pop?Math.round(Number(pr.pop)).toLocaleString('en')+' people · ':'')+esc(pr.co)+'</span>'+(pr.h?'<br><a href="'+esc(pr.h)+'">Open in the Arctic atlas →</a>':'')+'</div>').addTo(map);return;}
    if(id==='fm-trillion'){var tf=byId[pr.id];if(tf)fundPopup(tf,ll);return;}
    if(id==='fm-towers'){var t=byId[pr.id];if(t)fundPopup(t,e.lngLat);return;}
    if(id==='fm-lanes'){popup.setLngLat(e.lngLat).setHTML('<div class="fm-pop"><b>'+esc(pr.n)+'</b><span class="fm-psub">Arctic sea lane · atlas route geometry</span></div>').addTo(map);return;}
    if(id==='fm-funds'){var f=byId[pr.id];if(f)fundPopup(f,ll);return;}
    if(id==='fm-co'){
      var bb=[[Infinity,Infinity],[-Infinity,-Infinity]];
      F.forEach(function(f){if(f.co!==pr.co)return;bb[0][0]=Math.min(bb[0][0],f.lo);bb[0][1]=Math.min(bb[0][1],f.la);bb[1][0]=Math.max(bb[1][0],f.lo);bb[1][1]=Math.max(bb[1][1],f.la);});
      if(isFinite(bb[0][0])){ if(RM)map.fitBounds(bb,{padding:40,maxZoom:4,duration:0});else map.fitBounds(bb,{padding:40,maxZoom:4,duration:600}); }
    }
  });
  function assetHover(pr){var f=byId[pr.f];return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.lab||'mapped Arctic asset')+(f?' · '+esc(f.n):'')+'</span>';}
  function tiltLayers(on){
    ['fm-assets-3d'].forEach(function(id){if(map.getLayer(id))map.setLayoutProperty(id,'visibility',on?'visible':'none');});
  }
  function bindHoverOne(id,fn){
    /* Touch emulates hover on tap and never fires mouseleave, so the readout
       stuck over the map on phones. The tap popup carries the same record. */
    if(COARSE||!map.getLayer(id))return;
    map.on('mouseenter',id,function(){map.getCanvas().style.cursor='pointer';});
    map.on('mousemove',id,function(e){var html=fn(e.features&&e.features[0]?e.features[0].properties:{});if(!html)return;hover.setLngLat(e.lngLat).setHTML(html).addTo(map);});
    map.on('mouseleave',id,function(){map.getCanvas().style.cursor='';hover.remove();});
  }
  function bindHover(){
    var HOVER={
      'fm-funds':function(pr){var f=byId[pr.id];return f?'<b>'+esc(f.n)+'</b><span>'+fmtAum(f.a)+' · '+esc(f.ci)+', '+esc(f.co)+'</span>':'';},
      'fm-p-bg':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-face':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-ini':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-name':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t)+' · '+esc(pr.fn)+'</span>';},
      'fm-p-cl':function(pr){return '<b>'+esc(pr.point_count)+' named leaders</b><span>click to expand</span>';},
      'fm-assets':function(pr){return assetHover(pr);},
      'fm-assets-l':function(pr){return assetHover(pr);},
      'fm-assets-3d':function(pr){return assetHover(pr);},
      'fm-co':function(pr){return '<b>'+esc(pr.co)+'</b><span>'+esc(pr.n)+' funds · '+fmtAum(pr.a)+'<br>'+esc(pr.so)+' sovereign · '+esc(pr.pe)+' pension · '+esc(pr.ins)+' managers</span>';},
      'fm-infra':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t||pr.cat)+' · '+esc(pr.co)+'</span>';},
      'fm-fleet':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+esc(pr.t||pr.k)+' · '+esc(pr.co)+'</span>';},
      'fm-cities':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+(pr.pop?Math.round(Number(pr.pop)).toLocaleString('en')+' people · ':'')+esc(pr.co)+'</span>';},
      'fm-trillion':function(pr){return '<b>'+esc(pr.n)+'</b><span>'+fmtAum(pr.a)+' disclosed · $1T+ club</span>';},
      'fm-towers':function(pr){var f=byId[pr.id];return f?'<b>'+esc(f.n)+'</b><span>'+fmtAum(f.a)+' · '+esc(f.ci)+', '+esc(f.co)+'</span>':'';}
    };
    Object.keys(HOVER).forEach(function(id){bindHoverOne(id,HOVER[id]);});
  }
  function apply(){
    if(map.getLayer('fm-funds')){
      var ff=fundFilter();
      map.setFilter('fm-funds',ff);
      if(map.getLayer('fm-labels'))map.setFilter('fm-labels',ff);
      if(map.getLayer('fm-trillion'))map.setFilter('fm-trillion',ff);
      if(map.getLayer('fm-focus-ring'))map.setFilter('fm-focus-ring',['==',['get','id'],FOCUS]);
      if(map.getLayer('fm-labels'))map.setLayoutProperty('fm-labels','visibility',MODE==='fund'?'none':'visible');
      var xa=ff?[ff]:[];
      if(MODE==='fund')xa.push(['==',['get','f'],FOCUS]);
      if(!S.assets)xa.push(['==',['get','f'],'__none__']);
      var hk=hiddenKinds();
      if(hk.length)xa.push(['!',['in',['get','k'],['literal',hk]]]);
      var xf=xa.length?['all'].concat(xa):null;
      ['fm-assets','fm-assets-l','fm-assets-3d','fm-teth','fm-teth-glow'].forEach(function(id){if(map.getLayer(id))map.setFilter(id,xf);});
      if(map.getSource('fm-people'))map.getSource('fm-people').setData(personData());
      ['fm-p-cl','fm-p-cl-n','fm-p-bg','fm-p-face','fm-p-ini','fm-p-name','fm-rings','fm-spokes'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.people?'visible':'none');
      });
      ['fm-infra','fm-infra-halo','fm-infra-l'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.infra?'visible':'none');
      });
      ['fm-lanes','fm-lanes-l','fm-ice'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.lanes?'visible':'none');
      });
      ['fm-fleet','fm-fleet-halo','fm-fleet-l'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.fleet?'visible':'none');
      });
      ['fm-cities','fm-cities-halo','fm-cities-l'].forEach(function(id){
        if(map.getLayer(id))map.setLayoutProperty(id,'visibility',S.cities?'visible':'none');
      });
    }
    var q=S.q,nf=0,np=0,aum=0;
    F.forEach(function(f){if(fundMatches(f)){nf++;aum+=Number(f.a)||0;}});
    if(map.getSource('fm-countries'))map.getSource('fm-countries').setData(fc(coFeatures(F.filter(fundMatches))));
    personRows.forEach(function(r){var p=r.properties;if((!S.cls||p.k===S.cls)&&(!q||p.t2.indexOf(q)>-1))np++;});
    var cnt=document.getElementById('fm-count');
    var shownP=S.people?np:0;
    var shownX=S.assets?X.filter(function(x){var f=byId[x.f];return f&&!S.hide[x.k||'industry']&&(MODE!=='fund'||x.f===FOCUS)&&(!S.cls||f.c===S.cls)&&(!q||((f.n+' '+f.ci+' '+f.co+' '+x.n).toLowerCase().indexOf(q)>-1));}).length:0;
    var shownI=S.infra&&INFRA?(INFRA.entries||[]).length:0;
    if(cnt)cnt.textContent=(MODE==='fund'?nf+(nf===1?' fund':' funds')+' in view':(nf+' of '+F.length+' funds'))+' · '+shownP+(shownP===1?' person':' people')+' · '+shownX+' assets'+(INFRA?' · '+shownI+' infra nodes':'')+' · '+fmtAum(aum)+' disclosed';
  }
  function syncCls(){Array.prototype.forEach.call(document.querySelectorAll('[data-cls]'),function(b){var on=(b.getAttribute('data-cls')||'')===S.cls;b.classList.toggle('on',on);if(b.classList.contains('fm-sw'))b.setAttribute('aria-pressed',on?'true':'false');});}
  function wireControls(){
    Array.prototype.forEach.call(document.querySelectorAll('[data-cls]'),function(b){b.addEventListener('click',function(){S.cls=b.getAttribute('data-cls')||'';syncCls();syncUrl();apply();});});
    Array.prototype.forEach.call(document.querySelectorAll('[data-ak]'),function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-ak');S.hide[k]=!S.hide[k];b.setAttribute('aria-pressed',S.hide[k]?'false':'true');b.classList.toggle('off',!!S.hide[k]);syncUrl();apply();});});
    var qq=document.getElementById('q');
    if(qq){ if(S.q)qq.value=S.q; qq.addEventListener('input',function(){S.q=(qq.value||'').toLowerCase().trim();syncUrl();apply();}); }
    if(S.cls)syncCls();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wireControls);else wireControls();
  var tg=document.querySelectorAll('.fm-tgl');
  Array.prototype.forEach.call(tg,function(b){
    if(b.getAttribute('data-fm')==='tilt'){
      b.addEventListener('click',function(){
        var flat=map.getPitch()>5;
        b.setAttribute('aria-pressed',flat?'false':'true');
        b.textContent=flat?'3D · off':'3D · on';
        tiltLayers(!flat);
        map.easeTo({pitch:flat?0:52,duration:RM?0:700});
      });
      return;
    }
    if(b.getAttribute('data-fm')==='fit'){
      b.addEventListener('click',function(){
        var vis=F.filter(fundMatches);
        if(!vis.length)return;
        var lngs=vis.map(function(f){return f.lo;}),lats=vis.map(function(f){return f.la;});
        var b2=[[Math.min.apply(null,lngs),Math.min.apply(null,lats)],[Math.max.apply(null,lngs),Math.max.apply(null,lats)]];
        if(RM)map.fitBounds(b2,{padding:30,maxZoom:2.4,duration:0});else map.fitBounds(b2,{padding:30,maxZoom:2.4,duration:600});
      });
      return;
    }
    b.addEventListener('click',function(){var k=b.getAttribute('data-layer');if(k in S){S[k]=!S[k];b.setAttribute('aria-pressed',S[k]?'true':'false');apply();}});
  });  // Asset showcase: one card per mapped asset; the button flies the 3D map to
  // its pin (turning the asset layer back on if it was off) and opens its record.

  function syncTilt(){var on=map.getPitch()>8;var tb=document.querySelector('[data-fm="tilt"]');if(tb){tb.setAttribute('aria-pressed',on?'true':'false');tb.textContent=on?'3D · on':'3D · off';}tiltLayers(on);}
  map.on('pitchend',syncTilt);
  if(MODE==='fund'&&focusFund){map.jumpTo({center:[focusFund.lo,focusFund.la],zoom:LOW?3.4:4.2,pitch:LOW?0:44,bearing:-12});}
  else{map.jumpTo({center:[10,67.5],zoom:LOW?1.7:2.15,pitch:LOW?0:44,bearing:-6});}
  // Asset showcase: one card per mapped asset; a card opens the spotlight --
  // the 3D map flies to its pin, the popup steps prev/next, ?asset= reopens it.
  Array.prototype.forEach.call(document.querySelectorAll('.fm-gal-go'),function(b){
    b.addEventListener('click',function(){openSpot(Number(b.getAttribute('data-i'))||0,true);});
  });
  syncTilt();
})();
</script>`;
}
