/**
 * /radar/arc-uae-community-conference-2026 (2026-12-12)
 *
 * Arc UAE Community Conference, DMCC, Dubai, 11 December 2026, read through ATL's
 * lens: stablecoin settlement and cross-border payment lanes are trade lanes too --
 * the same clearing questions as an Arctic charter, priced in dirhams instead of
 * ice-class tonnage. The roster is the organiser's own published agenda (Luma).
 *
 * Data: data/arc-uae-community-conference-2026.json. No attendance, capital, AUM or
 * deal is asserted; every person is HANDLE_UNKNOWN until a handle is verified.
 * Basemap: OpenFreeMap through MapLibre GL JS, per the GIS mandate.
 */

import { readFileSync } from "node:fs";
import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";

const ORIGIN = "https://arctictradelanes.com";
const PAGE_PATH = "/radar/arc-uae-community-conference-2026";

type Person = { slug: string; name: string; org: string; role: string; handle: string; dossier: string; face?: string };
type Session = { t: string; k: number; title: string; who: string };
type Dataset = {
  contract: string;
  event: {
    slug: string; name: string; theme: string; date: string; dateLabel: string; venue: string;
    city: string; iso2: string; lat: number; lng: number; organizer: string; site: string;
    umPage: string; currencies: string[]; agenda: Session[];
  };
  people: Person[];
  orgs: string[];
  counts: Record<string, number>;
};

let memo: { at: number; data: Dataset } | null = null;
function load(): Dataset {
  if (memo && Date.now() - memo.at < 5 * 60 * 1000) return memo.data;
  const data = JSON.parse(
    readFileSync(new URL("../../data/arc-uae-community-conference-2026.json", import.meta.url), "utf8"),
  ) as Dataset;
  memo = { at: Date.now(), data };
  return data;
}

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function arcUaeGeoJSON(): Response {
  const d = load();
  const features: unknown[] = [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [d.event.lng, d.event.lat] },
      properties: {
        kind: "venue", name: d.event.name, venue: d.event.venue, date: d.event.dateLabel,
        confidence: "HIGH (OpenStreetMap; DMCC HQ at Uptown Tower, Jumeirah Lakes Towers)",
      },
    },
    ...d.people.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [d.event.lng, d.event.lat] },
      properties: {
        kind: "person", slug: p.slug, name: p.name, role: p.role, org: p.org,
        city: d.event.city, iso2: d.event.iso2, precision: "venue-ring",
        dossier: d.event.umPage,
      },
    })),
  ];
  return new Response(
    JSON.stringify({
      type: "FeatureCollection",
      contract: "atl-arc-uae-community-conference-2026-geojson-v1",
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

export function arcUaePage(): Response {
  const d = load();
  const e = d.event;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.name,
    startDate: "2026-12-11T12:00:00+04:00",
    endDate: "2026-12-11T15:30:00+04:00",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    description:
      "Arc UAE Community Conference 2026, DMCC, Dubai, 11 December 2026: stablecoins, cross-border payments and onchain settlement for the UAE market. The organiser's agenda names 24 panellists and moderators.",
    location: {
      "@type": "Place",
      name: "DMCC conference venue",
      address: { "@type": "PostalAddress", addressLocality: "Dubai", addressRegion: "Jumeirah Lakes Towers", addressCountry: "AE" },
      geo: { "@type": "GeoCoordinates", latitude: e.lat, longitude: e.lng },
    },
    organizer: { "@type": "Organization", name: "Pulsar Money", url: e.site },
    url: ORIGIN + PAGE_PATH,
    sameAs: e.umPage,
    performer: d.people.map((p) => ({ "@type": "Person", name: p.name, jobTitle: p.role, worksFor: p.org })),
  };

  const rows = d.people
    .map(
      (p) =>
        `<tr><td>${p.face ? `<img class="face" src="${esc(p.face)}" alt="${esc(p.name)}" width="34" height="34" loading="lazy" onerror="this.style.display='none'">` : ""}${p.dossier ? `<a href="${esc(p.dossier)}">${esc(p.name)}</a>` : esc(p.name)}</td>` +
        `<td>${esc(p.role)}</td><td>${esc(p.org)}</td>` +
        `<td class="num">${esc(p.handle || "HANDLE_UNKNOWN")}</td></tr>`,
    )
    .join("");

  const agendaRows = e.agenda
    .map(
      (s) =>
        `<tr><td class="num">${esc(s.t)}</td><td><b>${esc(s.title)}</b>${s.who ? `<br><span class="who">${esc(s.who)}</span>` : ""}</td></tr>`,
    )
    .join("");

  const chips = e.currencies
    .map((c, i) => `<span class="ccy${i === 0 ? " first" : ""}">${esc(c)}${i === 0 ? " · local-first" : ""}</span>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arc UAE Community Conference 2026 — Dubai stablecoin conference mapped | Arctic Trade Lanes</title>
<meta name="description" content="Arc UAE Community Conference, DMCC Dubai, 11 December 2026. The organiser's agenda mapped: 24 panellists and moderators across payments, perps, stablecoin adoption, funding and onchain infrastructure. AED-first, Arabic and English.">
<link rel="canonical" href="${ORIGIN}${PAGE_PATH}">
<meta property="og:title" content="Arc UAE Community Conference 2026 — the Dubai stablecoin agenda, mapped">
<meta property="og:description" content="Payments, perps and the stablecoin economy; banking on blockchain; funding the next cycle; how onchain goes mainstream; stablecoin adoption in the UAE. Real venue pin, AED-first currency block.">
<meta property="og:image" content="https://unicornsmap.com/images/og/og-arc-uae-2026-9f1c2a.jpg">
<meta property="og:type" content="article">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root{--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff;--gold:#ffd27a}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061019;color:var(--ink)}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 16px;border-bottom:1px solid var(--line);background:#08161f;flex-wrap:wrap}
header a.brand{font-weight:700;font-size:14px;color:var(--ice);text-decoration:none}
header nav a{color:var(--mut);font-size:12px;text-decoration:none;margin-left:12px}
header nav a:hover{color:#fff}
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
h2{font-size:15px;letter-spacing:.02em;margin:22px 0 8px;color:#fff}
p{font-size:13px;line-height:1.62;color:#c3d3dd;margin:8px 0}
.arline{font-size:13.5px;line-height:1.9;color:#cfe3ee;margin:10px 0;padding:10px 12px;border-left:3px solid var(--gold);background:#0a1a24;border-radius:0 8px 8px 0}
table{width:100%;border-collapse:collapse;font-size:12.5px;margin:8px 0 4px}
th{text-align:left;font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:#6f8b9c;border-bottom:1px solid #23445c;padding:7px 6px}
td{border-bottom:1px solid #14293a;padding:8px 6px;vertical-align:top;color:#cfe3ee}
td a{color:#eaf6ff;text-decoration:none;border-bottom:1px dotted #3d6b86}
td.num{font-variant-numeric:tabular-nums;color:#8fd6a8;font-weight:700;white-space:nowrap}
.face{width:34px;height:34px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:8px;border:1px solid #2b5468}
.who{font-size:11.5px;color:#8fa9b8}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
.cta a{font-size:12.5px;font-weight:700;text-decoration:none;padding:9px 14px;border-radius:9px;border:1px solid #23445c;color:#dff2fb;background:#0d2634}
.cta a.pay{border-color:#ffd27a;color:#1b1300;background:linear-gradient(180deg,#ffe0a3,#ffc65c)}
.src{font-size:11px;color:#7d97a7;line-height:1.7}
.src a{color:#9fd3e8;text-decoration:none}
footer{border-top:1px solid var(--line);margin-top:26px;padding-top:12px;font-size:11px;color:#6f8b9c}
</style>
${EDGE_HEAD}</head>
<body>
<header><a class="brand" href="/">Arctic Trade Lanes</a><nav><a href="/people-map">People map</a><a href="/radar">Radar</a><a href="${esc(e.umPage)}" target="_blank" rel="noopener">$UM-Radar dossier</a></nav></header>
<main class="wrap">
<p class="kicker">Event dossier · Arc UAE Community Conference 2026 · Dubai</p>
<h1>Arc UAE Community Conference 2026 — the Dubai stablecoin agenda, mapped</h1>
<p class="theme">${esc(e.theme)}</p>
<p class="meta"><b>${esc(e.venue)}</b> · ${esc(e.dateLabel)} · organised by <b>${esc(e.organizer)}</b> · ${d.counts.sessions} agenda cards · ${d.counts.people} named people · registration approval required, exact address released to approved registrants only.</p>
<div class="kpis">
  <div class="kpi"><div class="n">${d.counts.people}</div><div class="l">Named people</div></div>
  <div class="kpi"><div class="n">${d.counts.orgs}</div><div class="l">Organisations</div></div>
  <div class="kpi"><div class="n">${d.counts.sessions}</div><div class="l">Agenda cards</div></div>
  <div class="kpi"><div class="n">AED</div><div class="l">Currency first</div></div>
</div>
<div class="ccybar">${chips}</div>
<div id="map"></div>
<p class="mapnote">Pin: the DMCC conference venue district, Jumeirah Lakes Towers, Dubai (real coordinates, OpenStreetMap). The exact street address is registration-gated on the organiser page, so no door is claimed. People pins sit on the venue ring only because the organiser publishes no personal location. Basemap © OpenStreetMap contributors, served by OpenFreeMap.</p>

<p class="arline" lang="ar" dir="rtl">مؤتمر مجتمع Arc في الإمارات، 11 ديسمبر 2026 في مركز دبي للسلع المتعددة (DMCC): أجندة المنظّم تسمّي 24 متحدثاً وميسّراً حول المدفوعات والعقود الدائمة واقتصاد العملات المستقرة والتمويل والبنية التحتية على السلسلة. الدّرهم أولاً، ولا يُنسب أي حضور أو رأس مال أو صفقة.</p>

<h2>Why a trade-lane site maps a Dubai payments conference</h2>
<p>Stablecoin settlement is a lane. A cross-border payment between Dubai, Mumbai, Manila and Moscow clears through correspondent banks and, increasingly, through onchain rails that price the same three things an Arctic charter prices: counterparty risk, settlement time and the cost of carrying the asset in between. The companies in this room build exactly that middle layer in the UAE, a jurisdiction that has written its own dirham stablecoin rules.</p>
<p>For ATL the useful signal is the linkage, not any single title: a payments fintech (Wirex, Transak, Fuze), an exchange (ChangeNOW), a bank (AMINA), a research university (Draper), venture vehicles (NewTribe, BFF, CV VC, Cicada) and infrastructure providers (Aurora, Avail, Protofire) meeting in one afternoon. Who is talking to whom is the map; no deal is claimed because none is published.</p>

<h2>Organiser agenda · 11 December 2026 · Dubai time (UTC+4)</h2>
<table>
<thead><tr><th>Time</th><th>Session and participants</th></tr></thead>
<tbody>${agendaRows}</tbody>
</table>
<p class="src">Times, titles and participants are the organiser's own published agenda (<a href="${esc(e.site)}" target="_blank" rel="noopener">luma.com/ovzd0i0e</a>). Programme only — no attendance, capital or deal is asserted.</p>

<h2>Named people</h2>
<table>
<thead><tr><th>Name</th><th>Session role</th><th>Organisation</th><th>Handle</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<p class="src">Roles are the organiser's session assignments, not the subjects' own titles. Every X handle is HANDLE_UNKNOWN until verified against the person's or company's official account.</p>

<h2>Access</h2>
<div class="cta">
  <a class="pay" href="https://unicornsmap.com/x402/pay?for=${esc(e.slug)}&amp;ccy=AED" target="_blank" rel="noopener">Unlock the full dossier — x402, AED-first</a>
  <a href="https://bankr.bot?ref=um-radar" target="_blank" rel="noopener">Trade on Bankr</a>
  <a href="${esc(e.umPage)}" target="_blank" rel="noopener">$UM-Radar event page</a>
</div>
<p class="src">x402 settlement via @bankrbot; the AED price is a display currency — settlement clears in USDC at the live cross-rate.</p>

<h2>Sources</h2>
<p class="src">
Organiser: <a href="${esc(e.site)}" target="_blank" rel="noopener">luma.com/ovzd0i0e</a> (agenda, venue statement, registration) · Venue geocoding: OpenStreetMap via Nominatim and Photon, both resolving DMCC / Uptown Tower, Jumeirah Lakes Towers to 25.0606917, 55.1415732 · Panel images: the organiser's own uploads on the Luma page. Every claim above is carried on the $UM-Radar node with its confidence; nothing is inferred from a photograph.
</p>

<footer>Arctic Trade Lanes — Arctic and trade-lane GIS OSINT. Dubai trade-lane dossier generated from the $UM-Radar event node. Verified 2026-12-12. <a href="https://unicornsmap.com/" target="_blank" rel="noopener">unicornsmap.com</a></footer>
</main>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  if(!window.maplibregl) return;
  var map = new maplibregl.Map({
    container: "map",
    style: "https://tiles.openfreemap.org/styles/dark",
    center: [${e.lng.toFixed(4)}, ${e.lat.toFixed(4)}],
    zoom: 13.2,
    attributionControl: true
  });
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100 }), "bottom-left");
  map.on("load", function(){
    fetch("${ORIGIN}/api/arc-uae-community-conference-2026.geojson", { headers: { "Accept": "application/json" } })
      .then(function(r){ return r.json(); })
      .then(function(gj){
        map.addSource("arc", { type: "geojson", data: gj });
        map.addLayer({ id: "arc-dot", type: "circle", source: "arc", paint: {
          "circle-radius": ["case", ["==", ["get","kind"], "venue"], 9, 6],
          "circle-color": ["case", ["==", ["get","kind"], "venue"], "#ffd27a", "#4fc3f7"],
          "circle-stroke-color": "#04101a", "circle-stroke-width": 1.5,
          "circle-opacity": 0.95
        }});
        map.on("click", "arc-dot", function(ev){
          var p = ev.features[0].properties, c = ev.features[0].geometry.coordinates.slice();
          var html = "<b>" + p.name + "</b><br>" + (p.role || "") + (p.org ? "<br>" + p.org : "") + (p.venue ? "<br>" + p.venue : "");
          new maplibregl.Popup({ closeButton: true, maxWidth: "280px" }).setLngLat(c).setHTML(html).addTo(map);
        });
        map.on("mouseenter", "arc-dot", function(){ map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", "arc-dot", function(){ map.getCanvas().style.cursor = ""; });
      })
      .catch(function(){});
  });
})();
</script>
${EDGE_BOOT}</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
}
