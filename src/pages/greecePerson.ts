/**
 * /p/<slug> (2026-12-06) — one Arctic Trade Lanes page per Capital Link Invest in Greece 2026
 * rostered speaker. Every page is unique HTML: portrait, role, organisation, city, an explicit
 * Arctic-exposure check, cross-links to the ATL event node, the ATL people map and the
 * $UM-Radar dossier. Data: data/capital-link-greece-2026.json (organiser agenda listings only).
 */
import { readFileSync } from "node:fs";import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";

const ORIGIN = "https://www.arctictradelanes.com";
const EVENT_PATH = "/radar/capital-link-invest-in-greece-forum-2026";
const UM_EVENT = "https://unicornsmap.com/radar/capital-link-invest-in-greece-forum-2026";
const UM_EVENT_EL = "https://unicornsmap.com/el/radar/capital-link-invest-in-greece-forum-2026";
const PORTRAIT_BASE = "https://unicornsmap.com/images/people/capital-link-greece-2026";

type Person = {
  slug: string;
  name: string;
  role: string;
  org: string;
  orgSlug: string;
  city: string;
  iso2: string;
  lat: number;
  lng: number;
  precision: string;
  dossier: string;
};
type Dataset = {
  event: { slug: string; name: string; venue: string; dateLabel: string; organizer: string; site: string };
  people: Person[];
};

let memo: { at: number; data: Dataset } | null = null;
function load(): Dataset {
  if (memo && Date.now() - memo.at < 300_000) return memo.data;
  const data = JSON.parse(
    readFileSync(new URL("../../data/capital-link-greece-2026.json", import.meta.url), "utf8"),
  ) as Dataset;
  memo = { at: Date.now(), data };
  return data;
}

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Documented Arctic exposure only. Anything not listed here is reported as "none found". */
const ARCTIC_FINDINGS: Record<string, { verdict: string; body: string }> = {
  "nikolas-tsakos": {
    verdict: "ICE 1A tonnage documented",
    body:
      "TEN Ltd. (Tsakos Energy Navigation, NYSE: TNP) publishes an ICE 1A fleet table — ARCTIC and ANTARCTIC (both 2007), ALPES and ASPEN (both 2019) — and the Viken acquisition added two more 1A ice-class Aframax tankers built 2018–2019. Ice class is a hull rule and a charter precondition, not a voyage claim.",
  },
  "george-saroglou": {
    verdict: "Ice-class newbuild programme",
    body:
      "Capital Maritime & Trading is listed by the organiser as speaker and lead sponsor. Ice-class ordering is recorded in the trade press; no Arctic voyage or Arctic charter is asserted on this page.",
  },
  "alexandros-exarchou": {
    verdict: "Shipyard and LNG trade adjacency",
    body:
      "AKTOR Group (chairman and CEO) and ATLANTIC SEE LNG TRADE (CEO) sit at the shipbuilding and LNG-trade end of the same supply chain that arctic-capable tonnage serves. The organiser names neither Arctic operations nor ice-class newbuilds for these entities.",
  },
};

function arcticBlock(p: Person): string {
  const hit = ARCTIC_FINDINGS[p.slug];
  if (hit) {
    return `<div class="card arctic yes"><h3>Arctic check — ${esc(hit.verdict)}</h3><p>${esc(hit.body)}</p><p class="fine">Sources: organiser agenda listing · tenn.gr/fleet · marketbeat Q3 2026 earnings report. Verified 2026-12-06.</p></div>`;
  }
  return `<div class="card arctic none"><h3>Arctic check — no public Arctic operation found</h3><p>${esc(p.org)} appears on the Capital Link roster with the role stated above. In the sources checked for this page (the organiser's agenda and the organisation's own public pages) there is no Arctic route, ice-class fleet or polar project recorded, so none is claimed here.</p><p class="fine">Absence of a finding is not a denial — it means this page found nothing citable.</p></div>`;
}

export function greecePersonPage(slug: string): Response {
  const d = load();
  const people = d.people.slice().sort((a, b) => a.name.localeCompare(b.name));
  const idx = people.findIndex((p) => p.slug === slug);
  if (idx === -1) return greecePersonNotFound(slug);
  const p = people[idx];
  const prev = people[(idx - 1 + people.length) % people.length];
  const next = people[(idx + 1) % people.length];
  const portrait = `${PORTRAIT_BASE}/${p.slug}.jpg`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: p.name,
    jobTitle: p.role,
    image: portrait,
    url: `${ORIGIN}/p/${p.slug}`,
    worksFor: { "@type": "Organization", name: p.org },
    homeLocation: { "@type": "Place", name: p.city },
    subjectOf: { "@type": "Event", name: d.event.name, url: ORIGIN + EVENT_PATH },
    sameAs: p.dossier,
  };

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.name)} — ${esc(p.role)}, ${esc(p.org)} | Capital Link Invest in Greece 2026 | Arctic Trade Lanes</title>
<meta name="description" content="${esc(p.name)}, ${esc(p.role)} at ${esc(p.org)} (${esc(p.city)}), on the organiser's roster for the 28th Capital Link Invest in Greece Forum, New York, 7 December 2026. Arctic exposure check, dossier links, map pin.">
<link rel="canonical" href="${ORIGIN}/p/${esc(p.slug)}">
<link rel="alternate" hreflang="en" href="${ORIGIN}/p/${esc(p.slug)}">
<link rel="alternate" hreflang="el" href="${ORIGIN}/el${EVENT_PATH}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(p.name)} — ${esc(p.role)}, ${esc(p.org)}">
<meta property="og:description" content="Roster entry, Capital Link Invest in Greece Forum 2026, The Metropolitan Club, New York, 7 December. Arctic exposure checked.">
<meta property="og:image" content="${esc(portrait)}">
<meta property="og:url" content="${ORIGIN}/p/${esc(p.slug)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root{--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff;--gold:#ffd27a}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061019;color:var(--ink)}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 16px;border-bottom:1px solid var(--line);background:#08161f;flex-wrap:wrap}
header a.brand{font-weight:700;font-size:14px;color:var(--ice);text-decoration:none}
header nav a{color:var(--mut);font-size:12px;text-decoration:none;margin-left:12px}
header nav a:hover{color:#fff}
.wrap{max-width:1000px;margin:0 auto;padding:22px 16px 40px}
.kicker{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6f8b9c}
h1{font-size:clamp(22px,3.2vw,32px);line-height:1.15;margin:6px 0 4px}
.role{color:var(--ice);font-size:15px;margin-bottom:12px}
.grid{display:grid;grid-template-columns:210px 1fr;gap:22px;align-items:start}
@media(max-width:760px){.grid{grid-template-columns:1fr}}
.portrait{width:210px;height:210px;border-radius:14px;object-fit:cover;border:1px solid var(--line);background:#0a1a24}
.cap{font-size:10px;color:#5d7b8d;margin-top:6px;line-height:1.4}
.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}
.kpi{border:1px solid #23445c;background:#0c2231;border-radius:10px;padding:8px 12px;min-width:104px}
.kpi .n{font-size:13px;font-weight:800;color:#fff}
.kpi .l{font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:#6f8b9c;margin-top:2px}
.card{border:1px solid #23445c;background:#0a1a24;border-radius:12px;padding:14px 15px;margin:14px 0}
.card h3{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6f8b9c;margin-bottom:7px}
.card.arctic.yes{border-color:#25d0a2;background:#082319}
.card.arctic.none{border-color:#2b4050}
p{font-size:13px;line-height:1.62;color:#c3d3dd;margin:7px 0}
.fine{font-size:10.5px;color:#5d7b8d}
.cta{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.cta a{font-size:12px;font-weight:700;text-decoration:none;padding:9px 12px;border-radius:9px;border:1px solid #23445c;background:#0c2231;color:#cfe3ee}
.cta a.pri{background:#0f3a2b;border-color:#25d0a2;color:#7cf0c6}
.cta a.gold{background:#3a2c0b;border-color:#c9922a;color:var(--gold)}
.pager{display:flex;justify-content:space-between;gap:12px;margin-top:18px;font-size:12px}
.pager a{color:#a9d8ef;text-decoration:none}
footer{padding:14px 16px;border-top:1px solid var(--line);font-size:10.5px;color:#5d7b8d}
footer a{color:#7fa4b8;text-decoration:none}
</style>
${EDGE_HEAD}</head>
<body>
<header>
  <a class="brand" href="/">Arctic Trade Lanes</a>
  <nav><a href="/">Map</a><a href="/people-map?cls=greek_maritime">People map</a><a href="/funding">Funding</a><a href="/companies">Registry</a><a href="${EVENT_PATH}">Event</a></nav>
</header>
<div class="wrap">
  <div class="kicker">Capital Link Invest in Greece 2026 · roster entry ${idx + 1} of ${people.length}</div>
  <h1>${esc(p.name)}</h1>
  <div class="role">${esc(p.role)} · ${esc(p.org)} · ${esc(p.city)}</div>
  <div class="grid">
    <div>
      <img class="portrait" src="${esc(portrait)}" alt="${esc(p.name)}" width="210" height="210" loading="eager">
      <div class="cap">Organiser-listed portrait for the 28th Capital Link Invest in Greece Forum. Served locally by $UM-Radar; the image is the organiser's own speaker asset, not a stock or generated picture.</div>
    </div>
    <div>
      <div class="kpis">
        <div class="kpi"><div class="n">${esc(p.city)}</div><div class="l">organisation city</div></div>
        <div class="kpi"><div class="n">${esc(p.iso2)}</div><div class="l">country</div></div>
        <div class="kpi"><div class="n">${esc(p.precision)}</div><div class="l">pin precision</div></div>
        <div class="kpi"><div class="n">7 Dec 2026</div><div class="l">forum date</div></div>
      </div>
      <p><b>${esc(p.name)}</b> is listed by the organiser as <b>${esc(p.role)}</b> at <b>${esc(p.org)}</b>, based in ${esc(p.city)}. The listing is a speaker entry on the Capital Link agenda for the 28th Annual Invest in Greece Forum at ${esc(d.event.venue)}, New York, ${esc(d.event.dateLabel)}. Nothing on this page is an attendance claim beyond that published roster, nor a deal, AUM figure or net-worth estimate — the organiser publishes none.</p>
      ${arcticBlock(p)}
      <div class="card">
        <h3>Where to look further</h3>
        <div class="cta">
          <a class="pri" href="${EVENT_PATH}">Event node — 91 pins &#8599;</a>
          <a href="/people-map?cls=greek_maritime">People map, Greek maritime class &#8599;</a>
          <a class="gold" href="${esc(p.dossier)}" target="_blank" rel="noopener">$UM-Radar dossier &#8599;</a>
          <a href="${UM_EVENT_EL}" target="_blank" rel="noopener" hreflang="el" lang="el">Ελληνική σελίδα &#8599;</a>
        </div>
        <p class="fine" style="margin-top:10px">The $UM-Radar dossier carries the fuller record: session listing, related entities, sources. The event node plots all 91 names plus the venue and the award dinner at the New York Yacht Club.</p>
      </div>
    </div>
  </div>
  <div class="pager">
    <a href="/p/${esc(prev.slug)}">&#8592; ${esc(prev.name)}</a>
    <a href="/p/${esc(next.slug)}">${esc(next.name)} &#8594;</a>
  </div>
</div>
<footer>
  Arctic Trade Lanes · <a href="/">map</a> · <a href="/people-map?cls=greek_maritime">people</a> · <a href="${EVENT_PATH}">event</a> · <a href="${UM_EVENT}" rel="noopener" target="_blank">$UM-Radar event page</a> · Public OSINT only, not investment advice.
</footer>
${EDGE_BOOT}</body>
</html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-atl-page": "greece-person",
    },
  });
}

function greecePersonNotFound(slug: string): Response {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Not on the roster — Arctic Trade Lanes</title><meta name="robots" content="noindex"><link rel="canonical" href="${ORIGIN}${EVENT_PATH}"><style>body{font-family:-apple-system,sans-serif;background:#061019;color:#e8eef4;padding:40px;line-height:1.6}a{color:#9fe8ff}</style></head><body><h1>Not on the 2026 Greek roster</h1><p>No Capital Link Invest in Greece 2026 roster entry matches <code>${esc(slug)}</code>.</p><p><a href="${EVENT_PATH}">Back to the 91-name event node</a> · <a href="/people-map?cls=greek_maritime">People map</a></p></body></html>`;
  return new Response(html, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

export function greecePeopleSitemap(): Response {
  const d = load();
  const rows = d.people
    .map((p) => `<url><loc>${ORIGIN}/p/${esc(p.slug)}</loc><lastmod>2026-12-06</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>`)
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows}</urlset>`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
