import { joinBand } from "./join";
/**
 * /radar/capital-link-invest-in-greece-forum-2026 (2026-12-05)
 *
 * Capital Link's 28th Annual Invest in Greece Forum, The Metropolitan Club,
 * New York, Monday 7 December 2026 — read through ATL's lens: the Greek
 * shipowning and shipping-finance complex is the largest merchant fleet in the
 * world, and TEN Ltd. (lead sponsor), Capital Maritime, ONEX Shipyards and
 * ATLANTIC SEE LNG TRADE are exactly the capital and yard lanes this site tracks.
 *
 * Data: data/capital-link-greece-2026.json (91 organiser-listed speakers, city-level
 * pins; the roster and the headshot URLs are the organiser's own). Every person links
 * to their $UM-Radar dossier on unicornsmap.com. Basemap: OpenFreeMap through
 * MapLibre GL JS, per the GIS mandate.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";

const ORIGIN = "https://arctictradelanes.com";
const PAGE_PATH = "/radar/capital-link-invest-in-greece-forum-2026";
// Share-card asset is content-hashed; resolve the newest one at boot so a card
// rebuild never needs a code edit. X/Twitter cannot render SVG, so this must be a
// raster file (1200x630 JPEG, <5 MB) — favicon.svg was the old, broken value.
const OG_CARD = (() => {
  try {
    const dir = new URL("../../public/og/", import.meta.url);
    const names = readdirSync(dir)
      .filter((f) => f.startsWith("atl-capital-link-greece") && /\.(jpg|png)$/i.test(f))
      .map((f) => ({ f, t: statSync(new URL(f, dir)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    if (names.length) return names[0].f;
  } catch {}
  return "atl-capital-link-greece-2026-023c0736.jpg";
})();

type Person = {
  slug: string; name: string; role: string; org: string; orgSlug: string;
  city: string; iso2: string; lat: number; lng: number; precision: string; dossier: string;
};
type Dataset = {
  contract: string;
  event: {
    slug: string; name: string; theme: string; date: string; dateLabel: string; venue: string;
    lat: number; lng: number; dinner: string; dinnerLat: number; dinnerLng: number;
    organizer: string; auspices: string; cooperation: string; leadSponsors: string; award: string;
    sessions: number; speakersListed: number; site: string; umPage: string; currencies: string[];
  };
  counts: { people: number; cities: number };
  people: Person[];
};

let memo: { at: number; data: Dataset } | null = null;
function load(): Dataset {
  if (memo && Date.now() - memo.at < 5 * 60 * 1000) return memo.data;
  const data = JSON.parse(
    readFileSync(new URL("../../data/capital-link-greece-2026.json", import.meta.url), "utf8"),
  ) as Dataset;
  memo = { at: Date.now(), data };
  return data;
}

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function capitalLinkGreeceGeoJSON(): Response {
  const d = load();
  const features: unknown[] = [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [d.event.lng, d.event.lat] },
      properties: { kind: "venue", name: d.event.name, venue: d.event.venue, date: d.event.dateLabel, confidence: "HIGH (organiser venue tab + OSM way 265345825)" },
    },
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [d.event.dinnerLng, d.event.dinnerLat] },
      properties: { kind: "venue", name: "Capital Link Hellenic Leadership Award Dinner", venue: "New York Yacht Club, 37 West 44th Street", date: "2026-12-07 19:00–22:00 ET", confidence: "HIGH (organiser award-info tab)" },
    },
    ...d.people.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: {
        kind: "person", slug: p.slug, name: p.name, role: p.role, org: p.org,
        city: p.city, iso2: p.iso2, precision: p.precision, dossier: p.dossier,
        source: d.event.site, confidence: "HIGH (organiser agenda listing)",
      },
    })),
  ];
  return new Response(
    JSON.stringify({
      type: "FeatureCollection",
      contract: "atl-capital-link-greece-geojson-v1",
      source: d.event.site,
      generated_for: ORIGIN + PAGE_PATH,
      features,
    }),
    {
      headers: {
        "content-type": "application/geo+json; charset=utf-8",
        "cache-control": "public, max-age=300, stale-while-revalidate=3600",
        "access-control-allow-origin": "*",
      },
    },
  );
}

const EL = {
  title: "28ο Ετήσιο Επενδυτικό Φόρουμ Capital Link για την Ελλάδα — 91 ομιλητές, Νέα Υόρκη, 7 Δεκεμβρίου | Arctic Trade Lanes",
  desc: "Το 28ο Ετήσιο Invest in Greece Forum του Capital Link, The Metropolitan Club, Νέα Υόρκη, 7 Δεκεμβρίου 2026 — 91 ομιλητές καταχωρισμένοι από τον διοργανωτή, με χάρτη, σελίδες προσώπων και την ελληνική ναυτιλιακή οπτική.",
  kicker: "Κεφαλαιακή συγκρότηση · Νέα Υόρκη · 2026-12-07",
  h1: "28ο Ετήσιο Επενδυτικό Φόρουμ Capital Link για την Ελλάδα",
  theme: "Ελλάδα: Από την Ανάκαμψη στην Ηγεσία — Νέα Εποχή Επενδύσεων, Καινοτομίας και Παγκόσμιας Συνδεσιμότητας",
  intro: "Η ελληνική ναυτιλία ελέγχει τον μεγαλύτερο εμπορικό στόλο παγκοσμίως και το φόρουμ αυτό είναι η ετήσια συνάντηση κεφαλαίου, ναυτιλίας και κράτους. Η σελίδα απεικονίζει το φόρουμ όπως το δημοσιεύει ο διοργανωτής: 91 ονόματα, 20 συνεδριάσεις, κάθε πρόσωπο σε χάρτη με τη δική του σελίδα. Καμία δήλωση συμμετοχής, καμία συναλλαγή, κανένα AUM δεν προβάλλεται.",
};

export function capitalLinkGreecePage(lang: "en" | "el" = "en"): Response {
  const isEl = lang === "el";
  const TITLE = isEl ? EL.title : "Capital Link Invest in Greece Forum 2026 — 91 speakers, New York, 7 December | Arctic Trade Lanes";
  const DESC = isEl ? EL.desc : "The 28th Capital Link Invest in Greece Forum, The Metropolitan Club, New York, 7 December 2026 — 91 organiser-listed speakers mapped, EUR-first, read through the Arctic shipping-and-capital lens: TEN Ltd., Capital Maritime, ONEX Shipyards, ATLANTIC SEE LNG TRADE.";
  const d = load();
  const e = d.event;
  const people = d.people;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.name,
    startDate: "2026-12-07T07:30:00-05:00",
    endDate: "2026-12-07T18:30:00-05:00",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    description:
      "28th annual Capital Link Invest in Greece Forum, \"Greece: From Recovery to Leadership\", The Metropolitan Club, New York, 7 December 2026. 91 organiser-listed speakers.",
    location: {
      "@type": "Place",
      name: "The Metropolitan Club",
      address: { "@type": "PostalAddress", streetAddress: "1 East 60th Street", addressLocality: "New York", addressRegion: "NY", postalCode: "10065", addressCountry: "US" },
      geo: { "@type": "GeoCoordinates", latitude: e.lat, longitude: e.lng },
    },
    organizer: { "@type": "Organization", name: e.organizer, url: e.site },
    url: ORIGIN + PAGE_PATH,
    sameAs: e.umPage,
    performer: people.slice(0, 12).map((p) => ({ "@type": "Person", name: p.name, jobTitle: p.role, url: p.dossier })),
  };

  const rows = people
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(
      (p) =>
        `<tr data-k="${esc((p.name + " " + p.role + " " + p.org + " " + p.city).toLowerCase())}">` +
        `<td><a href="/p/${esc(p.slug)}">${esc(p.name)}</a> <a href="${esc(p.dossier)}" target="_blank" rel="noopener" title="$UM-Radar dossier" style="color:#5d7b8d">&#8599;</a></td>` +
        `<td>${esc(p.role)}</td><td>${esc(p.org)}</td><td>${esc(p.city)}</td></tr>`,
    )
    .join("");

  const chips = e.currencies
    .map((c, i) => `<span class="ccy${i === 0 ? " first" : ""}">${c}${i === 0 ? " · local-first" : ""}</span>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<link rel="canonical" href="${ORIGIN}${isEl ? "/el" + PAGE_PATH : PAGE_PATH}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${PAGE_PATH}">
<link rel="alternate" hreflang="el" href="${ORIGIN}/el${PAGE_PATH}">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}${PAGE_PATH}">
<meta property="og:title" content="Capital Link Invest in Greece Forum 2026 — 91 speaker pins, New York, 7 December">
<meta property="og:description" content="Greece: From Recovery to Leadership. 20 sessions, 91 organiser-listed speakers, EUR-first currency block, every name linked to its dossier.">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:url" content="${ORIGIN}${isEl ? "/el" + PAGE_PATH : PAGE_PATH}">
<meta property="og:locale" content="${isEl ? "el_GR" : "en_US"}">
<meta property="og:image" content="${ORIGIN}/og/${OG_CARD}">
<meta property="og:image:secure_url" content="${ORIGIN}/og/${OG_CARD}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Capital Link Invest in Greece Forum 2026 — 91 Greek maritime and capital-markets speakers, Metropolitan Club, New York, 7 December">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@alexdolbun">
<meta name="twitter:image" content="${ORIGIN}/og/${OG_CARD}">
<meta name="twitter:image:alt" content="91 Capital Link Invest in Greece Forum 2026 speakers mapped on ArcticTradeLanes.com">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root{--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff;--gold:#ffd27a}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061019;color:var(--ink)}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 16px;border-bottom:1px solid var(--line);background:#08161f;flex-wrap:wrap}
header a.brand{font-weight:700;font-size:14px;color:var(--ice);text-decoration:none}
header nav a{color:var(--mut);font-size:12px;text-decoration:none;margin-left:12px}@media(max-width:640px){header nav a{min-height:44px;display:inline-flex;align-items:center}}
@media(max-width:640px){header nav a{padding:10px 0;display:inline-flex;align-items:center;min-height:44px;font-size:12.5px}.bar .meta{display:none}}
header nav a:hover{color:#fff}header nav a.langsw{border:1px solid var(--line);border-radius:999px;padding:2px 8px;color:var(--ice);font-weight:700}
.wrap{max-width:1180px;margin:0 auto;padding:22px 16px 40px}
.kicker{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6f8b9c}
h1{font-size:clamp(22px,3.4vw,33px);line-height:1.15;margin:6px 0 8px;letter-spacing:-.01em}
.theme{color:var(--ice);font-size:15px;margin-bottom:10px}
.meta{color:#9fb6c4;font-size:13px;line-height:1.6}
.meta b{color:#dbe9f2}
.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
.kpi{border:1px solid #23445c;background:#0c2231;border-radius:10px;padding:9px 13px;min-width:112px}
.kpi .n{font-size:19px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}
.kpi .l{font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:#6f8b9c;margin-top:2px}
.ccybar{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 4px}
.ccy{font-size:10.5px;font-weight:700;border:1px solid #23445c;border-radius:999px;padding:3px 9px;color:#cfe3ee;background:#0a1c27}
.ccy.first{border-color:var(--gold);color:var(--gold);background:#241c06}
#map{height:380px;border:1px solid var(--line);border-radius:12px;overflow:hidden;margin:14px 0 6px;background:#04101a}
.mapnote{font-size:10.5px;color:#5d7b8d;margin-bottom:18px}
.grid2{display:grid;grid-template-columns:1.2fr .8fr;gap:22px;align-items:start}
@media(max-width:900px){.grid2{grid-template-columns:1fr}.grid2>*{min-width:0}}.tblwrap{max-width:100%}.tblwrap table{min-width:0}input,select,textarea{max-width:100%}
h2{font-size:15px;letter-spacing:.02em;margin:20px 0 8px;color:#fff}
p{font-size:13px;line-height:1.62;color:#c3d3dd;margin:8px 0}
ul{font-size:13px;line-height:1.6;color:#c3d3dd;margin:8px 0 8px 18px}
.card{border:1px solid #23445c;background:#0a1a24;border-radius:12px;padding:14px 15px}
.card h3{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#6f8b9c;margin-bottom:6px}
.cta{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.cta a{font-size:12px;font-weight:700;text-decoration:none;padding:9px 12px;border-radius:9px;border:1px solid #23445c;background:#0c2231;color:#cfe3ee}
.cta a.pri{background:#0f3a2b;border-color:#25d0a2;color:#7cf0c6}
.cta a.gold{background:#3a2c0b;border-color:#c9922a;color:var(--gold)}
#q{width:100%;margin:10px 0 8px;padding:9px 11px;border-radius:9px;border:1px solid #23445c;background:#08161f;color:#e8eef4;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th{text-align:left;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#6f8b9c;padding:6px 6px;border-bottom:1px solid #1d3648;position:sticky;top:0;background:#061019}
td{padding:6px 6px;border-bottom:1px dotted #1d3648;color:#c3d3dd;vertical-align:top}
td a{color:#a9d8ef;text-decoration:none}
td a:hover{color:#fff}
.tblwrap{max-height:560px;overflow:auto;border:1px solid #1d3648;border-radius:10px}
footer{padding:14px 16px;border-top:1px solid var(--line);font-size:10.5px;color:#5d7b8d}
footer a{color:#7fa4b8;text-decoration:none}
.maplibregl-ctrl-attrib{font-size:9px}
</style>
${EDGE_HEAD}</head>
<body>
<header>
  <a class="brand" href="/">Arctic Trade Lanes</a>
  <nav><a href="/">Map</a><a href="/people-map">People map</a><a href="/funding">Funding</a><a href="/companies">Registry</a><a href="https://unicornsmap.com/capital" rel="noopener" target="_blank">Capital registry</a><a href="${lang === "el" ? PAGE_PATH : "/el" + PAGE_PATH}" hreflang="${lang === "el" ? "en" : "el"}" class="langsw">${lang === "el" ? "EN" : "EL"}</a></nav>
</header>
<div class="wrap">
  <div class="kicker">${isEl ? EL.kicker : "Capital formation · New York · 2026-12-07"}</div>
  <h1>${isEl ? EL.h1 : "28th Annual Capital Link Invest in Greece Forum"}</h1>
  <div class="theme">${isEl ? EL.theme : "Greece: From Recovery to Leadership — A New Era of Investment, Innovation and Global Connectivity"}</div>
  ${isEl ? '<p lang="el">' + EL.intro + '</p>' : ""}
  <div class="meta">
    <b>${esc(e.dateLabel)}</b> · ${esc(e.venue)} · ${esc(e.organizer)}<br>
    Under the auspices of the ${esc(e.auspices)} · in cooperation with ${esc(e.cooperation)}<br>
    Lead sponsors: ${esc(e.leadSponsors)} · Award dinner: ${esc(e.dinner)}
  </div>

  <div class="kpis">
    <div class="kpi"><div class="n">${e.speakersListed}</div><div class="l">organiser-listed speakers</div></div>
    <div class="kpi"><div class="n">${e.sessions}</div><div class="l">sessions</div></div>
    <div class="kpi"><div class="n">${d.counts.cities}</div><div class="l">cities in the roster</div></div>
    <div class="kpi"><div class="n">EUR</div><div class="l">local-first currency</div></div>
  </div>
  <div class="ccybar">${chips}</div>

  <div id="map"></div>
  <div class="mapnote">Pins: the Metropolitan Club (venue, OSM way 265345825) and the New York Yacht Club (award dinner), plus every roster name at its organisation's city. City-level placement, offset for legibility — not a home address. Basemap © OpenStreetMap contributors, tiles by OpenFreeMap.</div>
  <div class="card" id="arctic-proven" style="margin-bottom:18px">
    <h3>Arctic-proven capital in this roster</h3>
    <p>Two Greek-controlled fleets are documented in the open record as operating in Arctic conditions; they carry the deal-flow interest on this page. The other 89 listed organisations show no public Arctic operation in the sources checked and are not presented as Arctic exposure.</p>
    <ul>
      <li><b>TEN Ltd. — Tsakos Energy Navigation (NYSE: TNP)</b>. Nikolas P. Tsakos, founder and CEO, is on the roster. TEN's own fleet table certifies <b>ICE 1A</b> tonnage — ARCTIC and ANTARCTIC (both 2007), ALPES and ASPEN (both 2019) — and the Viken acquisition added two more 1A ice-class Aframax tankers built 2018-2019. Sources: <a href="https://www.tenn.gr/fleet" target="_blank" rel="noopener">tenn.gr/fleet</a> · <a href="https://www.marketbeat.com/earnings/reports/2026-11-19-tenneco-inc-stock" target="_blank" rel="noopener">Q3 2026 call</a>.</li>
      <li><b>Dynagas</b> (Prokopiou group, Athens) — five Arc7 icebreaking and four Arc4 LNG carriers working Yamal LNG, with Northern Sea Route transits recorded since 2022. <b>Not on the 2026 Capital Link roster</b>; carried here because it is the one Greek-controlled fleet with year-round Arctic LNG capability, and the counterparty any Arctic LNG charter conversation in Athens runs into. Sources: <a href="https://gcaptain.com/eus-next-russia-sanctions-package-adrift-following-greek-veto-to-protect-arctic-lng-shipping-interests" target="_blank" rel="noopener">gCaptain</a> · <a href="https://www.urgewald.org/en/media/dynagas-linked-vessels-delivered-russian-arctic-lng-worth-eu235-billion-eu-greece-secured" target="_blank" rel="noopener">Urgewald 2026</a> · <a href="https://www.vesselfinder.com/news/4097-Dynagas-to-take-over-five-new-Yamal-LNG-carriers" target="_blank" rel="noopener">VesselFinder</a>.</li>
    </ul>
    <p style="font-size:11px;color:#5d7b8d">Checked 2026-12-06 against the pages cited. Ice class and vessel employment are quoted from the owner, the filer and the press; no charter rate, cargo volume or revenue is asserted on this page.</p>
    <div class="cta"><a class="pri" href="https://unicornsmap.com/radar/capital-link-invest-in-greece-forum-2026">Full 91-name dossier on $UM-Radar &#8599;</a><a href="/people-map?cls=greek_maritime">Map the Greek maritime cohort &#8599;</a></div>
  </div>


  <div class="grid2">
    <div>
      <h2>Why an Arctic trade site carries this node</h2>
      <p>Greek owners control the largest merchant fleet under any flag, and the forum's sponsor row is this site's subject matter: <b>TEN Ltd.</b> (NYSE: TEN) is a lead sponsor, <b>Capital Maritime</b> and <b>ONEX Shipyards &amp; Technologies</b> speak, and the 2026 Capital Link Hellenic Leadership Award goes to <b>Alexandros Exarchou</b>, chairman and CEO of AKTOR Group and CEO of ATLANTIC SEE LNG TRADE. Shipbuilding capacity, LNG trade and the capital that finances ice-class tonnage are the same conversation in Athens, Seoul and Kirkenes.</p>
      <p>This page maps the forum as the organiser publishes it: 91 names, their titles, their organisations and the session each is listed in on the Capital Link agenda. Nothing here is an attendance claim, a deal, an AUM figure or a net-worth estimate — the organiser publishes none of those, so none is asserted.</p>
      <h2>Roster — ${people.length} names</h2>
      <input id="q" type="search" placeholder="Filter by name, title, organisation or city…" aria-label="Filter roster">
      <div class="tblwrap">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Organisation</th><th>City</th></tr></thead>
          <tbody id="rows">${rows}</tbody>
        </table>
      </div>
      <p style="margin-top:8px;font-size:11px;color:#5d7b8d">Each name opens its own Arctic Trade Lanes page (portrait, role, organisation, Arctic exposure check) with a link out to the $UM-Radar dossier.</p>
    </div>
    <div>
      <div class="card">
        <h3>Programme, as published</h3>
        <ul>
          <li>Prime Minister's message — H.E. Kyriakos Mitsotakis (webcast)</li>
          <li>The new Greek economy · the Greek capital market</li>
          <li>Greece's tax &amp; investment landscape</li>
          <li>Greek issuers — landmark capital raisings at home and abroad</li>
          <li>Greek real estate · the affordable housing opportunity</li>
          <li>Energy resources, exploration &amp; investment</li>
          <li>The Greek institutional investor perspective</li>
          <li>Why Greece? International investors' perspectives</li>
          <li>Banking, tourism, technology, infrastructure</li>
          <li>Award dinner — New York Yacht Club, 19:00–22:00 ET</li>
        </ul>
        <p style="font-size:11px;color:#5d7b8d">Source: capitallink.com forum agenda, read 2026-12-05.</p>
      </div>
      <div class="card" style="margin-top:14px">
        <h3>Take the data</h3>
        <p style="font-size:12px">GeoJSON: <a href="/api/capital-link-invest-in-greece-forum-2026.geojson" style="color:#a9d8ef">venue + ${people.length} person pins</a><br>
        Dossier: <a href="${esc(e.umPage)}" target="_blank" rel="noopener" style="color:#a9d8ef">unicornsmap.com${esc(new URL(e.umPage).pathname)}</a></p>
        <div class="cta">
          <a class="pri" href="https://unicornsmap.com/x402/pay" target="_blank" rel="noopener">Pay 5 USDC via @bankrbot</a>
          <a class="gold" href="https://bankr.bot?ref=um-radar" target="_blank" rel="noopener">Bankr ↗</a>
          <a href="/people-map?gat=1">Owner gatherings</a>
        </div>
      </div>
    </div>
  </div>
</div>
${joinBand(lang)}
<footer>
  Arctic Trade Lanes · <a href="/">map</a> · <a href="/people-map">people</a> · <a href="https://unicornsmap.com/radar/capital-link-invest-in-greece-forum-2026" rel="noopener" target="_blank">$UM-Radar dossier</a> · Public OSINT only, not investment advice.
</footer>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  fetch("/api/capital-link-invest-in-greece-forum-2026.geojson", { headers: { accept: "application/json" } })
    .then(function(r){ return r.json(); })
    .then(function(d){
      var map = new maplibregl.Map({
        container: "map",
        style: "https://tiles.openfreemap.org/styles/dark",
        center: [18, 43],
        zoom: 1.7,
        attributionControl: { compact: true },
        maxTileCacheSize: (window.matchMedia && matchMedia("(pointer:coarse)").matches) ? 50 : 100,
      });
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 100 }), "bottom-left");
      map.on("load", function(){
        map.addSource("clg", { type: "geojson", data: d, cluster: true, clusterRadius: 42, clusterMaxZoom: 9 });
        map.addLayer({ id: "clg-cl", type: "circle", source: "clg", filter: ["has", "point_count"],
          paint: { "circle-color": "#0d3b4f", "circle-stroke-color": "#9fe8ff", "circle-stroke-width": 1.4,
                   "circle-radius": ["step", ["get", "point_count"], 15, 10, 20, 40, 27] } });
        map.addLayer({ id: "clg-cl-n", type: "symbol", source: "clg", filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 11, "text-font": ["Noto Sans Bold"] },
          paint: { "text-color": "#dff4ff" } });
        map.addLayer({ id: "clg-pt", type: "circle", source: "clg", filter: ["!", ["has", "point_count"]],
          paint: { "circle-color": ["match", ["get", "kind"], "venue", "#facc15", "person", "#9fe8ff", "#7cf0c6"],
                   "circle-radius": ["match", ["get", "kind"], "venue", 8, "person", 4, 6],
                   "circle-stroke-color": "#04121c", "circle-stroke-width": 1.2 } });
        map.on("click", "clg-pt", function(e){
          var f = e.features && e.features[0];
          if (!f) return;
          var pr = f.properties || {};
          var where = pr.slug ? "/p/" + pr.slug : (pr.person ? "https://unicornsmap.com/person/" + pr.person : (pr.href || ""));
          var um = pr.slug ? "https://unicornsmap.com/person/" + pr.slug : "";
          new maplibregl.Popup({ closeButton: true, maxWidth: "260px" })
            .setLngLat(f.geometry.coordinates)
            .setHTML('<b style="color:#fff">' + (pr.label || "") + '</b><br><span style="color:#9fb6c4;font-size:11px">' + (pr.sub || "") + '</span>' +
              (where ? '<br><a style="color:#9fe8ff;font-size:11px" href="' + where + '">Profile &rarr;</a>' : "") +
              (um ? ' <a style="color:#5d7b8d;font-size:11px" href="' + um + '" target="_blank" rel="noopener">$UM dossier</a>' : ""))
            .addTo(map);
        });
        map.on("click", "clg-cl", function(e){
          var f = e.features && e.features[0];
          if (!f) return;
          map.getSource("clg").getClusterExpansionZoom(f.properties.cluster_id).then(function(z){
            map.easeTo({ center: f.geometry.coordinates, zoom: z });
          });
        });
        map.on("mouseenter", "clg-pt", function(){ map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", "clg-pt", function(){ map.getCanvas().style.cursor = ""; });
      });
    });
})();
document.getElementById("clg-q").addEventListener("input", function(e){
  var v = e.target.value.toLowerCase().trim(), n = 0;
  document.querySelectorAll("#clg-roster tr[data-k]").forEach(function(tr){
    var on = !v || tr.getAttribute("data-k").indexOf(v) !== -1;
    tr.style.display = on ? "" : "none"; if (on) n++;
  });
  document.getElementById("clg-count").textContent = String(n);
});
</script>
${EDGE_BOOT}</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-atl-page": "capital-link-greece-2026",
    },
  });
}
