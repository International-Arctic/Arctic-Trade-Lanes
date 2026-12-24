/**
 * ATL CIRCLE (2026-11-07) - the people-first surface.
 *
 * Three additive blocks appended to the homepage extras: a manifesto line, an Arctic
 * people/gathering circle map with face pins, a full live-filterable Arctic capital
 * registry, and the commercial-potential band.
 *
 * Rules kept from the house canon:
 *   - every visible string comes from circle.i18n.json (22 locales) or neutral data
 *   - no invented names, no net-worth figures, no AI imagery; faces are public dossiers
 *   - 100% server-rendered, zero network on interaction: the filter is one array pass
 *   - ASCII only source (wrangler/Bun mangles multi-byte literals in this file tree)
 */
import { readFileSync } from "node:fs";

type Dict = Record<string, string>;
type Tri = { en: string; ru?: string; zh?: string };

const I18N: Record<string, Dict> = JSON.parse(readFileSync(new URL("./circle.i18n.json", import.meta.url), "utf8"));
export const CIRCLE: {
  owners: { slug: string; face: string; tier: string; place: string; coords: [number, number]; name: Tri; role: Tri }[];
  gatherings: { d: string; e: string; n: string; v: string; c: string; coords: [number, number]; kind: string; polar: boolean; u: string }[];
} = JSON.parse(readFileSync(new URL("./circle.data.json", import.meta.url), "utf8"));

export const CIRCLE_LOCALES = ["en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it", "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is"] as const;

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tri = (v: Tri, lang: string) => (lang === "ru" && v.ru) || (lang === "zh" && v.zh) || v.en;
const pre = (lang: string) => (lang === "en" ? "" : `/${lang}`);
const umUrl = (slug: string) => `https://unicornsmap.com/${slug === "alexdolbun" ? "" : ""}person/${slug}`;

/** Deterministic per-slug jitter so pins in one city never stack. */
function jitter(slug: string, span: number): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) h = (h ^ slug.charCodeAt(i)) * 16777619;
  const a = ((h >>> 8) % 1000) / 500 - 1;
  const b = ((h >>> 18) % 1000) / 500 - 1;
  return [a * span, b * span];
}

/** North-centred azimuthal (equidistant on the sphere): the pole is the canvas centre. */
const R = 448;
function project(lat: number, lon: number): [number, number] {
  const r = (Math.max(-90, Math.min(90, lat)) === 90 ? 0 : ((90 - lat) / 90) * R);
  const t = ((lon - 20) * Math.PI) / 180;
  return [500 + r * Math.sin(t), 500 - r * Math.cos(t)];
}

function initials(name: string): string {
  const p = name.replace(/[^\p{L} ]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || "A") + (p[p.length - 1]?.[0] || "")).toUpperCase();
}

function fmt(iso: string, lang: string): string {
  try {
    return new Intl.DateTimeFormat(lang === "nb" ? "nb-NO" : lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  } catch {
    return iso;
  }
}

export const CIRCLE_CSS = `
#atl-x .x-man{position:relative;padding:52px 0 44px;margin:0 0 8px;border-bottom:1px solid var(--x-line);background:radial-gradient(120% 140% at 50% -20%,#12324a 0%,#0b1220 62%)}
#atl-x .x-man-k{font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--x-acc);margin:0 0 12px}
#atl-x .x-man-line{font-size:clamp(20px,3.1vw,34px);line-height:1.24;font-weight:800;letter-spacing:-.01em;margin:0 0 14px;max-width:26ch}
#atl-x .x-man-line .x-ell{color:var(--x-acc)}
#atl-x .x-man-sub{margin:0 0 18px;max-width:68ch;color:var(--x-mute)}
#atl-x .x-count{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;padding:0;list-style:none}
#atl-x .x-count li{font:600 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;padding:8px 11px;border-radius:8px;background:#0f2236;border:1px solid #1f4d6b;color:#a5f3fc}
#atl-x .x-circle{display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}
@media (min-width:960px){#atl-x .x-circle{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:start}}
#atl-x .x-mapbox{position:relative;border:1px solid var(--x-line);border-radius:16px;overflow:hidden;background:#08101c}
#atl-x .x-map{display:block;width:100%;height:auto;touch-action:manipulation}
#atl-x .x-map .gr{fill:none;stroke:#173a52;stroke-width:.7}
#atl-x .x-map .gr-arc{stroke:#22d3ee;stroke-width:.9;stroke-dasharray:3 5;opacity:.5}
#atl-x .x-map .gr-core{fill:#0d2133}
#atl-x .x-map .cap{fill:#5f7f99;font:9px ui-monospace,monospace;letter-spacing:.14em}
#atl-x .x-map .mk{fill:#22d3ee}
#atl-x .x-map a{cursor:pointer;outline:none}
#atl-x .x-map a .hit{fill:transparent}
#atl-x .x-map a .dot{fill:#0b1220;stroke:#7dd3fc;stroke-width:1.6}
#atl-x .x-map a .ini{fill:#cffafe;font:700 8px ui-monospace,monospace;text-anchor:middle;dominant-baseline:central;pointer-events:none}
#atl-x .x-map a .face{stroke:#22d3ee;stroke-width:1.6}
#atl-x .x-map a.gath .dia{fill:#f59e0b;stroke:#0b1220;stroke-width:1.2}
#atl-x .x-map a.gath.polar .dia{fill:#a7f3d0}
#atl-x .x-map a:hover .dot,#atl-x .x-map a:focus-visible .dot{stroke:#f59e0b;stroke-width:2.4}
#atl-x .x-map a:hover .face,#atl-x .x-map a:focus-visible .face{stroke:#f59e0b;stroke-width:2.6}
#atl-x .x-map .lbl{fill:#e5edf7;font:700 8px system-ui,sans-serif;paint-order:stroke;stroke:#08101c;stroke-width:2.4;pointer-events:none;opacity:0;transition:opacity .12s}
#atl-x .x-map a:hover .lbl,#atl-x .x-map a:focus-visible .lbl{opacity:1}
#atl-x .x-maphint{position:absolute;inset-inline:0;bottom:0;padding:6px 10px;font:10px/1.4 ui-monospace,monospace;color:#7f96ad;background:linear-gradient(transparent,#08101c 70%)}
#atl-x .x-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 0;padding:0;list-style:none}
#atl-x .x-tabs button{font:600 12px/1 system-ui,sans-serif;padding:9px 12px;min-height:38px;border-radius:999px;border:1px solid var(--x-line);background:#0d1a2b;color:var(--x-mute);cursor:pointer}
#atl-x .x-tabs button[aria-pressed="true"]{background:#0e3b4d;border-color:#22d3ee;color:#cffafe}
#atl-x .x-roster{display:grid;gap:10px;max-height:none}
@media (min-width:960px){#atl-x .x-roster{max-height:612px;overflow:auto;padding-inline-end:4px}}
#atl-x .x-row{display:grid;grid-template-columns:44px minmax(0,1fr);gap:11px;align-items:start;background:var(--x-card);border:1px solid var(--x-line);border-radius:12px;padding:11px 12px;content-visibility:auto;contain-intrinsic-size:auto 96px}
#atl-x .x-row[hidden]{display:none}
#atl-x .x-row:target,#atl-x .x-row.x-hit{border-color:#22d3ee;box-shadow:0 0 0 1px #22d3ee inset}
#atl-x .x-row .x-ava{width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #22d3ee;background:#12324a;display:block}
#atl-x .x-row .x-ava-i{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:800 14px/1 system-ui,sans-serif;color:#cffafe;background:radial-gradient(circle at 35% 30%,#164e63,#0b1220 72%);border:2px solid #22d3ee}
#atl-x .x-row h4{margin:0;font-size:14px;line-height:1.3}
#atl-x .x-row p{margin:3px 0 0;font-size:12.5px;color:var(--x-mute)}
#atl-x .x-row .x-meta{font:11px/1.4 ui-monospace,monospace;color:#7f96ad;letter-spacing:.02em}
#atl-x .x-row .x-tier2{display:inline-block;font:700 10px/1 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;padding:3px 7px;border-radius:5px;background:#3b2a07;color:#fcd34d;border:1px solid #6b4e0f;margin-inline-end:6px}
#atl-x .x-row .x-tier2.inst{background:#0f2236;color:#7dd3fc;border-color:#1f4d6b}
#atl-x .x-row .x-tier2.gath{background:#3d2a06;color:#fbbf24;border-color:#6b4e0f}
#atl-x .x-row .x-tier2.gath.polar{background:#052e2b;color:#6ee7b7;border-color:#0f5f52}
#atl-x .x-card-cta{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
#atl-x .x-card-cta a{font-size:12px;min-height:34px;display:inline-flex;align-items:center;padding:0 10px;border-radius:8px;border:1px solid var(--x-line);color:var(--x-ink);text-decoration:none}
#atl-x .x-card-cta a:hover{border-color:#22d3ee;color:#cffafe}
#atl-x .x-facet{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
#atl-x .x-facet button{font:600 11.5px/1 system-ui,sans-serif;padding:8px 10px;min-height:34px;border-radius:8px;border:1px solid var(--x-line);background:#0d1a2b;color:var(--x-mute);cursor:pointer}
#atl-x .x-facet button[aria-pressed="true"]{background:#0e3b4d;border-color:var(--x-acc);color:#cffafe}
#atl-x .x-facet .x-sep{flex:1 1 12px}
#atl-x .x-regfilter{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}
#atl-x .x-regfilter input{flex:1 1 220px;padding:10px 12px;border-radius:10px;border:1px solid var(--x-line);background:#0a1626;color:var(--x-ink);font:inherit;min-height:44px}
#atl-x .x-tbl{width:100%;border-collapse:collapse;font-size:13px}
#atl-x .x-tbl caption{text-align:start;padding:0 0 8px;color:var(--x-mute);font-size:12px}
#atl-x .x-tbl th,#atl-x .x-tbl td{text-align:start;padding:8px 10px;border-bottom:1px solid #16273b;vertical-align:top}
#atl-x .x-tbl th{font:700 10.5px/1.3 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:#7f96ad;position:sticky;top:0;background:var(--x-bg)}
#atl-x .x-tbl tr[hidden]{display:none}
#atl-x .x-tbl td bdi{font-family:ui-monospace,monospace}
#atl-x .x-scroll{max-height:560px;overflow:auto;border:1px solid var(--x-line);border-radius:12px;content-visibility:auto}
#atl-x .x-com{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))}
#atl-x .x-com .x-k{font:800 26px/1 ui-monospace,monospace;color:var(--x-acc);display:block;margin-bottom:6px}
#atl-x .x-hn{font:700 11px/1.4 ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:#fbbf24;margin:22px 0 8px}
`;

interface People { slug: string; tier?: string; name: Tri; role: Tri; coords?: [number, number]; source_url?: string; public_source?: string; affiliation?: Tri }

/* ---------------------------------------------------------------- manifesto */

export function manifestoBand(s: Dict): string {
  const counts = ["155 ports", "713 programmes", "1,326 companies", "42 capital rows", "12 owner gatherings"];
  return `<section id="atlx-manifesto" aria-labelledby="atlx-manifesto-h"><div class="x-wrap">
<p class="x-man-k">${esc(s.man_k || "The Arctic board")}</p>
<h2 id="atlx-manifesto-h" class="x-man-line">${esc(s.man_line || "Every Arctic port, programme and counterparty on one open map - while the money is still deciding")}<span class="x-ell" aria-hidden="true">&#8230;</span></h2>
<p class="x-man-sub">${esc(s.man_sub || "")}</p>
<ul class="x-count">${counts.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
<div class="x-cta"><a href="#atlx-circle">${esc(s.man_cta1 || "Open the circle")}</a><a href="#atlx-registry">${esc(s.man_cta2 || "Open the registry")}</a><a href="#atlx-commercial">${esc(s.man_cta3 || "Commercial potential")}</a></div>
</div></section>`;
}

/* ------------------------------------------------------------------- circle */

export function circleSection(lang: string, s: Dict, people: People[], umRadarUrl: (slug: string, lang: string) => string): string {
  const L = lang;
  const p = pre(L);
  const owners = CIRCLE.owners;
  const gath = CIRCLE.gatherings.slice().sort((a, b) => a.d.localeCompare(b.d));

  type Pin = { id: string; kind: "owner" | "official" | "gath"; lat: number; lon: number; label: string; href: string; inner: string; polar?: boolean };
  const pins: Pin[] = [];

  owners.forEach((o) => {
    const [j1, j2] = jitter(o.slug, 16);
    const [x, y] = project(o.coords[0], o.coords[1]);
    pins.push({
      id: `ow-${o.slug}`, kind: "owner", lat: o.coords[0], lon: o.coords[1],
      label: `${tri(o.name, L)} - ${o.place}`,
      href: `#x-p-${o.slug}`,
      inner: `<circle class="face" cx="0" cy="0" r="11" fill="url(#fx${o.slug})" filter="url(#sha)"/><circle class="hit" cx="0" cy="0" r="17"/>`,
    });
    (pins[pins.length - 1] as Pin & { dx?: number; dy?: number }).dx = j1;
    (pins[pins.length - 1] as Pin & { dx?: number; dy?: number }).dy = j2;
    (pins[pins.length - 1] as any).xy = [x, y];
  });

  people.forEach((x) => {
    if (!x.coords) return;
    const [j1, j2] = jitter(x.slug, 14);
    const [x0, y0] = project(x.coords[0], x.coords[1]);
    pins.push({
      id: `of-${x.slug}`, kind: "official", lat: x.coords[0], lon: x.coords[1],
      label: `${tri(x.name, L)} - ${tri(x.role, L)}`,
      href: `#x-p-${x.slug}`,
      inner: `<circle class="dot" cx="0" cy="0" r="9"/><text class="ini" y=".5">${esc(initials(tri(x.name, L)))}</text><circle class="hit" cx="0" cy="0" r="16"/>`,
    });
    (pins[pins.length - 1] as any).dx = j1;
    (pins[pins.length - 1] as any).dy = j2;
    (pins[pins.length - 1] as any).xy = [x0, y0];
  });

  gath.forEach((g) => {
    const [x, y] = project(g.coords[0], g.coords[1]);
    pins.push({
      id: `ga-${g.d}-${g.n.replace(/\W+/g, "-").toLowerCase()}`, kind: "gath", lat: g.coords[0], lon: g.coords[1],
      label: `${g.n} - ${g.v}, ${g.c}`, href: `#x-g-${g.d}`, polar: g.polar,
      inner: `<rect class="dia" x="-4.6" y="-4.6" width="9.2" height="9.2" transform="rotate(45)" /><circle class="hit" cx="0" cy="0" r="14"/>`,
    });
    (pins[pins.length - 1] as any).xy = [x, y];
    (pins[pins.length - 1] as any).dx = 0;
    (pins[pins.length - 1] as any).dy = 0;
  });

  const defs = owners.map((o) => `<pattern id="fx${o.slug}" width="22" height="22" patternUnits="userSpaceOnUse"><image href="${esc(o.face)}" width="22" height="22" preserveAspectRatio="xMidYMin slice"/></pattern>`).join("");

  const marks = pins.map((pin) => {
    const [x, y] = (pin as any).xy as [number, number];
    const dx = (pin as any).dx || 0;
    const dy = (pin as any).dy || 0;
    const cls = pin.kind === "gath" ? `gath${pin.polar ? " polar" : ""}` : pin.kind;
    return `<g transform="translate(${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)})"><a class="${cls}" href="${esc(pin.href)}" data-k="${pin.kind}" aria-label="${esc(pin.label)}"><title>${esc(pin.label)}</title>${pin.inner}<text class="lbl" y="${pin.kind === "gath" ? -12 : -17}" text-anchor="middle">${esc(pin.label.slice(0, 30))}</text></a></g>`;
  }).join("");

  const rings = [30, 50, 70, 89].map((lat) => `r="${(((90 - lat) / 90) * R).toFixed(1)}"`).join(" ");
  const meridians = [0, 40, 80, 120, 160, 200, 240, 280, 320].map((a) => {
    const t = ((a - 20) * Math.PI) / 180;
    return `<line class="gr" x1="500" y1="500" x2="${(500 + R * Math.sin(t)).toFixed(0)}" y2="${(500 - R * Math.cos(t)).toFixed(0)}"/>`;
  }).join("");

  const map = `<div class="x-mapbox">
<svg class="x-map" viewBox="0 0 1000 1000" role="group" aria-label="${esc(s.cir_map_aria || "North-centred map of the Arctic cast: owners, public office and gatherings")}">
<defs>${defs}<filter id="sha" x="-3" y="-3" width="7" height="7"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#000" flood-opacity=".65"/></filter></defs>
<circle class="gr-core" cx="500" cy="500" r="${R}"/>
${rings ? `<circle class="gr-arc" cx="500" cy="500" r="${(((90 - 66.5) / 90) * R).toFixed(1)}"/>` : ""}
${rings.split(" ").map((r) => `<circle class="gr" cx="500" cy="500" ${r}/>`).join("")}
${meridians}
<text class="cap" x="500" y="16" text-anchor="middle">N 90</text>
<text class="cap" x="16" y="500" dy="-4">W</text>
<text class="cap" x="984" y="500" dy="-4" text-anchor="end">E</text>
<circle class="mk" cx="500" cy="500" r="2.4"/>
${marks}
</svg>
<div class="x-maphint">${esc(s.cir_hint || "Azimuthal, north-centred. Dashed ring = Arctic Circle. Faces are owners, initials are public office, diamonds are gatherings. Tab through them.")}</div>
</div>`;

  const tierChip = (t?: string) => (t === "UHNWI" ? `<span class="x-tier2">UHNWI</span>` : t === "institution" ? `<span class="x-tier2 inst">${esc(s.cir_inst || "Public office")}</span>` : `<span class="x-tier2">HNWI</span>`);

  const ownerRows = owners.map((o) => `<div class="x-row" id="x-p-${esc(o.slug)}" data-k="owner">
<img class="x-ava" src="${esc(o.face)}" width="44" height="44" loading="lazy" decoding="async" alt="">
<div><h4><a class="x-name-link" href="${esc(p)}/people/${esc(o.slug)}">${esc(tri(o.name, L))}</a></h4>
<p>${esc(tri(o.role, L))}</p><p class="x-meta">${tierChip(o.tier)}${esc(o.tier === "UHNWI" ? "" : "")}${esc(o.place)}</p>
<div class="x-card-cta"><a href="${esc(umRadarUrl(o.slug, L))}" target="_blank" rel="noopener">${esc(s.cir_dossier || "Dossier")} &#8599;</a><a href="#atlx-yacht">${esc(s.cir_yacht || "Polar charter lane")}</a></div></div>
</div>`).join("");

  const officialRows = people.map((x) => `<div class="x-row" id="x-p-${esc(x.slug)}" data-k="official">
<span class="x-ava-i" aria-hidden="true">${esc(initials(tri(x.name, L)))}</span>
<div><h4><a class="x-name-link" href="${esc(p)}/people/${esc(x.slug)}">${esc(tri(x.name, L))}</a></h4>
<p>${esc(tri(x.role, L))}</p><p class="x-meta">${tierChip(x.tier)}${x.coords ? `${x.coords[0].toFixed(3)} / ${x.coords[1].toFixed(3)}` : ""}</p>
<div class="x-card-cta">${x.source_url ? `<a href="${esc(x.source_url)}" target="_blank" rel="noopener">${esc(x.public_source || s.cir_source || "Source")} &#8599;</a>` : ""}<a href="${esc(umRadarUrl(x.slug, L))}" target="_blank" rel="noopener">${esc(s.cir_dossier || "Dossier")} &#8599;</a></div></div>
</div>`).join("");

  const gathRows = gath.map((g) => {
    const id = `x-g-${g.d}`;
    return `<div class="x-row" id="${esc(id)}" data-k="gath${g.polar ? " polar" : ""}">
<span class="x-ava-i" aria-hidden="true">&#9670;</span>
<div><h4>${esc(g.n)}</h4>
<p><time datetime="${esc(g.d)}">${esc(fmt(g.d, L))}</time>${g.e ? ` &#8211; ${esc(fmt(g.e, L))}` : ""} &#183; ${esc(g.v)}, ${esc(g.c)}</p>
<p class="x-meta"><span class="x-tier2 gath${g.polar ? " polar" : ""}">${esc(g.polar ? s.cir_polar || "Polar" : g.kind)}</span></p>
<div class="x-card-cta"><a href="${esc(g.u)}" target="_blank" rel="noopener">${esc(s.cir_site || "Organiser")} &#8599;</a><a href="${esc(p)}/advertise">${esc(s.cir_sponsor || "Sponsor a slot")}</a></div></div>
</div>`;
  }).join("");

  return `<section id="atlx-circle" aria-labelledby="atlx-circle-h"><div class="x-wrap">
<p class="x-kick">${esc(s.cir_kick || "People first")}</p>
<h2 id="atlx-circle-h">${esc(s.cir_h || "")}</h2><p class="x-lede">${esc(s.cir_lede || "")}</p>
<div class="x-circle">${map}
<div>
<ul class="x-tabs" role="group" aria-label="${esc(s.cir_filter || "Filter the circle")}">
<li><button type="button" data-f="all" aria-pressed="true">${esc(s.cir_all || "Everyone")} <span class="x-small"></span></button></li>
<li><button type="button" data-f="owner" aria-pressed="false">${esc(s.cir_owners || "Owners")}</button></li>
<li><button type="button" data-f="official" aria-pressed="false">${esc(s.cir_officials || "Public office")}</button></li>
<li><button type="button" data-f="gath" aria-pressed="false">${esc(s.cir_gath || "Gatherings")}</button></li>
</ul>
<div class="x-roster">${ownerRows}${officialRows}${gathRows}</div>
</div></div>
<p class="x-small">${esc(s.cir_note || "")}</p>
<div class="x-cta" style="margin-top:12px"><a href="https://unicornsmap.com/?utm_source=arctictradelanes&amp;utm_medium=circle" target="_blank" rel="noopener">${esc(s.cir_um || "UnicornsMap dossier index")} &#8599;</a><a href="#atlx-contribute">${esc(s.cir_add || "Add a person")}</a><a href="${esc(p)}/advertise">${esc(s.cir_sponsor || "Sponsor a slot")}</a></div>
</div></section>`;
}

/* ----------------------------------------------------------------- registry */

export function registrySection(lang: string, s: Dict, reg: any): string {
  const p = pre(lang);
  const n = (v: number) => Number(v || 0).toLocaleString(lang);
  const funds = (reg.funds || []) as any[];
  const stocks = (reg.stocks || []) as any[];
  const gov = (reg.govbiz || []) as any[];
  const countries = new Set<string>();
  [...funds, ...stocks].forEach((r) => r.c && countries.add(String(r.c)));
  gov.forEach((g) => g.c && countries.add(String(g.c)));

  const fundRows = funds.map((f) => `<tr data-k="fund"><td>${esc(f.n)}</td><td>${esc(f.t)}</td><td>${esc(f.r)}</td><td><bdi>${esc(f.amt || "-")}</bdi> ${esc(f.ccy || "")}</td><td class="x-meta">${esc(f.dl || "-")}</td><td>${f.u ? `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(s.reg_open || "Open")} &#8599;</a>` : ""}</td></tr>`).join("");
  const stockRows = stocks.map((x) => `<tr data-k="listed"><td>${esc(x.n)}</td><td>${esc(x.s || "-")}</td><td>${esc(x.c || "")}</td><td>${esc(x.x || "-")}</td><td class="x-meta">${esc(x.d || "")}</td><td>${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(s.reg_open || "Open")} &#8599;</a>` : ""}</td></tr>`).join("");
  const govRows = gov.map((g) => `<tr data-k="gov"><td>${esc(g.n)}</td><td>${esc(g.c)}</td><td>${esc(String(g.k))}</td><td>${esc(s.reg_programs || "programmes")}</td><td class="x-meta">-</td><td><a href="${esc(p)}/companies">${esc(s.reg_open || "Open")} &#8599;</a></td></tr>`).join("");

  const chips = [
    ["all", s.reg_f_all || "All rows", funds.length + stocks.length + gov.length],
    ["fund", s.reg_funds_h || "Capital / grants", funds.length],
    ["listed", s.reg_stocks_h || "Listed companies", stocks.length],
    ["gov", s.reg_gov_h || "Government bodies", gov.length],
  ].map(([k, label, c]) => `<button type="button" data-f="${esc(k)}" aria-pressed="${k === "all" ? "true" : "false"}">${esc(String(label))} <b>${n(Number(c))}</b></button>`).join("");

  return `<section id="atlx-registry" aria-labelledby="atlx-registry-h"><div class="x-wrap">
<p class="x-kick">${esc(s.reg_kick || "Registry")}</p>
<h2 id="atlx-registry-h">${esc(s.reg_h || "")}</h2><p class="x-lede">${esc(s.reg_lede2 || s.reg_lede || "")}</p>
<p class="x-badge">${n(funds.length)} ${esc(s.reg_funds_h || "funds")} &#183; ${n(stocks.length)} ${esc(s.reg_stocks_h || "listed")} &#183; ${n(gov.length)} ${esc(s.reg_gov_h || "bodies")} &#183; ${n(countries.size)} ${esc(s.reg_countries || "countries")}</p>
<div class="x-facet" role="group" aria-label="${esc(s.reg_facet || "Filter by row type")}">${chips}<span class="x-sep"></span><a href="/api/atl-registry.json" download>JSON</a> <a href="/api/atl-registry.csv" download>CSV</a></div>
<div class="x-regfilter"><label for="atlx-rg-q" class="x-small" style="flex:1 1 100%">${esc(s.reg_search_h || "Search registry")}</label>
<input id="atlx-rg-q" type="search" placeholder="${esc(s.reg_search_ph || "Fund, ticker, country, agency...")}" autocomplete="off" spellcheck="false">
<button type="button" id="atlx-rg-clear">${esc(s.reg_clear || "Clear")}</button>
<span id="atlx-rg-count" class="x-small" aria-live="polite"></span></div>
<div class="x-scroll"><table class="x-tbl" id="atlx-rg-tbl">
<caption>${esc(s.reg_caption || "")}</caption>
<thead><tr><th scope="col">${esc(s.reg_c_name || "Name")}</th><th scope="col">${esc(s.reg_c_type || "Type")}</th><th scope="col">${esc(s.reg_c_place || "Country")}</th><th scope="col">${esc(s.reg_c_detail || "Detail")}</th><th scope="col">${esc(s.reg_c_date || "Date")}</th><th scope="col">${esc(s.reg_c_src || "Source")}</th></tr></thead>
<tbody>${fundRows}${stockRows}${govRows}</tbody></table></div>
<p class="x-small">${esc(s.reg_src || "")}</p>
<div class="x-cta" style="margin-top:12px"><a href="${esc(p)}/companies">${esc(s.reg_view_all || "Company index")}</a><a href="/api/atl-registry.json">${esc(s.reg_api || "Machine feed")}</a><a href="${esc(p)}/x402/pay">${esc(s.reg_cta1 || "Bulk extract")}</a><a href="${esc(p)}/advertise">${esc(s.reg_sponsor || "Sponsor a row class")}</a></div>
</div></section>`;
}

/* ------------------------------------------------------------------ circuit */

/**
 * THE CIRCUIT (2026-11-07). The polar yacht dossier used to be three prose cards.
 * It is now a dated board of the gatherings where expedition-capable owners and the
 * brokers who charter to them actually meet - verified dates, organiser link, and one
 * paid slot per row. Polar-flagged rows are the Arctic-native ones.
 */
export function circuitSection(lang: string, s: Dict): string {
  const p = pre(lang);
  const now = Date.now();
  const upcoming = CIRCLE.gatherings
    .filter((g) => Date.parse(`${g.e || g.d}T23:59:59Z`) >= now - 86400000 * 2)
    .sort((a, b) => a.d.localeCompare(b.d));
  const next = upcoming[0];
  const rows = upcoming.map((g) => `<tr data-k="gath${g.polar ? " polar" : ""}">
<td><time datetime="${esc(g.d)}">${esc(fmt(g.d, lang))}</time>${g.e ? ` &#8211; ${esc(fmt(g.e, lang))}` : ""}</td>
<td><strong>${esc(g.n)}</strong><br><span class="x-meta">${esc(g.v)}, ${esc(g.c)}</span></td>
<td><span class="x-tier2 ${g.polar ? "polar" : ""}">${esc(g.polar ? s.cir_polar || "Polar" : g.kind)}</span></td>
<td class="x-meta"><a href="${esc(g.u)}" target="_blank" rel="noopener">${esc(s.cir_site || "Organiser")} &#8599;</a> &#183; <a href="${esc(p)}/advertise">${esc(s.yc_sponsor || "Sponsor this row")}</a></td>
</tr>`).join("");

  const kpi = [
    ["30k", s.yacht_y1_h || "Visitors at the benchmark show"],
    ["&euro;4.3bn", s.yacht_y2_h || "Of yachts in the water"],
    ["17-19 Nov", next ? fmt(next.d, lang) : s.yc_next_h || "Next gathering"],
  ];

  return `<section id="atlx-yacht" aria-labelledby="atlx-yacht-h"><div class="x-wrap">
<p class="x-kick">${esc(s.yc_kick || "The polar yacht circuit")}</p>
<h2 id="atlx-yacht-h">${esc(s.yacht_h)}</h2><p class="x-lede">${esc(s.yacht_lede)}</p>
<div class="x-com">${kpi.map(([k, label]) => `<div class="x-card"><span class="x-k">${esc(k)}</span><p>${esc(label)}</p></div>`).join("")}</div>
<h3 class="x-hn">${esc(s.yc_board_h || "Where the owners actually are, next twelve months")}</h3>
<div class="x-scroll"><table class="x-tbl"><thead><tr><th scope="col">${esc(s.reg_c_date || "Date")}</th><th scope="col">${esc(s.yc_gath || "Gathering")}</th><th scope="col">${esc(s.reg_c_type || "Type")}</th><th scope="col">${esc(s.yc_act || "Act")}</th></tr></thead><tbody>${rows}</tbody></table></div>
<div class="x-grid" style="margin-top:14px">
<div class="x-card"><h3>${esc(s.yacht_y3_h)}</h3><p>${esc(s.yacht_y3_p)}</p></div>
<div class="x-card"><h3>${esc(s.yc_pitch_h || "Why a row here converts")}</h3><p>${esc(s.yc_pitch_p || "A broker, a yard, a charter agent or a polar guide buys a row when the audience is already in the room. Text is server-rendered, so the row is indexed before the show opens.")}</p></div>
</div>
<p class="x-small">${esc(s.yacht_src)}</p>
<div class="x-disc" role="note">${esc(s.yacht_disclaimer)}</div>
<div class="x-cta" style="margin-top:12px"><a href="${esc(p)}/advertise">${esc(s.yc_sponsor || "Sponsor this row")}</a><a href="${esc(p)}/x402/pay">${esc(s.yc_cta_x402 || "Pull the circuit as data (5 USDC)")}</a><a href="#atlx-circle">${esc(s.cir_owners || "Owners")}</a></div>
</div></section>`;
}

/* --------------------------------------------------------------- commercial */

export function commercialSection(s: Dict): string {
  const kpi = [
    ["132", s.com_k1 || "countries served by the marine-equipment trade alone"],
    ["30k", s.com_k2 || "visitors at the Monaco benchmark show, ~EUR 4.3bn of yachts in the water"],
    ["1,326", s.com_k3 || "companies in the register, 135 listed across exchanges"],
    ["713", s.com_k4 || "public programmes with a named owner and a deadline"],
    ["24", s.com_k5 || "machine-payable surfaces (x402 + MCP + A2A) already live"],
    ["<0.5 ms", s.com_k6 || "warm render budget per page, served from RAM"],
  ];
  const lanes = [
    ["29-349 USD", s.com_l1_h || "Dossier space", s.com_l1_p || "Monthly placement on a person dossier: extra locales, frame slots, do-follow links, city top slot, verified badge."],
    ["5 USDC", s.com_l2_h || "Route intelligence", s.com_l2_p || "Per machine-paid report. Agents settle, no account, no invoice. The same rail powers bulk registry extracts."],
    ["0.004 USD/row", s.com_l3_h || "Graph licensing", s.com_l3_p || "The register sold by the row with weekly deltas - the pre-seed revenue line that does not need sales calls."],
  ];
  return `<section id="atlx-commercial" aria-labelledby="atlx-commercial-h"><div class="x-wrap">
<p class="x-kick">${esc(s.com_kick || "Why this closes deals")}</p>
<h2 id="atlx-commercial-h">${esc(s.com_h || "")}</h2><p class="x-lede">${esc(s.com_lede || "")}</p>
<div class="x-com">${kpi.map(([k, label]) => `<div class="x-card"><span class="x-k">${esc(k)}</span><p>${esc(label)}</p></div>`).join("")}</div>
<h3 class="x-hn">${esc(s.com_lanes || "Three live money lanes")}</h3>
<div class="x-grid">${lanes.map(([price, h, body]) => `<div class="x-card"><p class="x-meta" style="font:700 14px ui-monospace,monospace;color:#fbbf24">${esc(price)}</p><h3 style="margin:6px 0 4px">${esc(h)}</h3><p>${esc(body)}</p></div>`).join("")}</div>
<h3 class="x-hn">${esc(s.com_cap || "Capital readiness")}</h3>
<div class="x-grid">
<div class="x-card"><h3>${esc(s.com_c1_h || "Pre-seed, honestly framed")}</h3><p>${esc(s.com_c1_p || "")}</p></div>
<div class="x-card"><h3>${esc(s.com_c2_h || "$ATL token")}</h3><p>${esc(s.com_c2_p || "")}</p></div>
<div class="x-card"><h3>${esc(s.com_c3_h || "Who is in the room")}</h3><p>${esc(s.com_c3_p || "")}</p></div>
</div>
<div class="x-cta" style="margin-top:14px"><a href="#atlx-contribute">${esc(s.com_cta1 || "Join the interest list")}</a><a href="#atlx-circle">${esc(s.com_cta2 || "See the circle")}</a><a href="#atlx-registry">${esc(s.com_cta3 || "Inspect the registry")}</a><a href="/people-map">${esc(s.com_cta4 || "Owners and officials on the map")}</a><a href="https://unicornsmap.com/capital" target="_blank" rel="noopener">${esc(s.com_cta5 || "Capital registry")} &#8599;</a><a href="https://bankr.bot?ref=um-radar" target="_blank" rel="noopener">Bankr &#8599;</a></div>
<p class="x-small">${esc(s.com_note || "")}</p>
</div></section>`;
}

/* --------------------------------------------------------------------- wire */

export function circleScript(): string {
  return `(function(){var root=document.getElementById('atl-x');if(!root)return;var sec=document.getElementById('atlx-circle');var q=document.getElementById('atlx-rg-q');var rows=root.querySelectorAll('.x-roster .x-row,.x-tbl tbody tr');var state={kind:'all',text:''};
function apply(){var n=0;for(var i=0;i<rows.length;i++){var el=rows[i];var k=el.getAttribute('data-k')||'all';var ok=(state.kind==='all')||(state.kind===k)||(state.kind==='gath'&&k.indexOf('gath')===0);if(ok&&state.text){ok=el.textContent.toLowerCase().indexOf(state.text)>-1}el.hidden=!ok;if(ok)n++}
var c=document.getElementById('atlx-rg-count');if(c)c.textContent=state.text||state.kind!=='all'?(n+' / '+rows.length):''}
root.querySelectorAll('.x-tabs button,.x-facet button[data-f]').forEach(function(b){b.addEventListener('click',function(){var f=b.getAttribute('data-f');if(f==='all'||f==='fund'||f==='listed'||f==='gov'){state.kind=f;root.querySelectorAll('.x-facet button[data-f]').forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false')});if(f!=='all'){state.text=q?q.value.trim().toLowerCase():''}}else{state.kind=f;root.querySelectorAll('.x-tabs button').forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false')})}apply()})});
if(q){var t;q.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){state.text=q.value.trim().toLowerCase();apply()},60)});var cl=document.getElementById('atlx-rg-clear');if(cl)cl.addEventListener('click',function(){q.value='';state.text='';apply()})}
root.querySelectorAll('.x-map a').forEach(function(a){a.addEventListener('mouseenter',function(){var id=a.getAttribute('href').slice(1);var r=document.getElementById(id);if(r)r.classList.add('x-hit')});a.addEventListener('mouseleave',function(){var id=a.getAttribute('href').slice(1);var r=document.getElementById(id);if(r)r.classList.remove('x-hit')})});
apply()})();`;
}

/** Pre-built interaction script; the filter is one array pass, no network. */
export const CIRCLE_JS = circleScript();
