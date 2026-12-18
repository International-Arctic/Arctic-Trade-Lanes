import { readFileSync } from "node:fs";
import { EDGE_HEAD, EDGE_BOOT } from "../components/edgeApp";

/**
 * /radar/capital-link-shipping-webinar-series-2026 (2026-12-11) — Capital Link
 * Shipping Sectors Webinar Series, December 2026. EN / EL / NB. Roster is the
 * official Capital Link table + panel graphics checked 2026-12-11. Additive-only;
 * no attendance, AUM or deal is asserted. No Arctic operation is asserted for any
 * company without a public source.
 */
type Person = {
  slug: string; name: string; short?: string; title: string; org: string; org_slug: string;
  ticker?: string; sector?: string; city: string; country: string; lat: number; lng: number;
  note?: string; source_conflict?: string;
};
type Org = { slug: string; name: string; tickers?: string[]; domain?: string; city: string; country: string };
type Pack = {
  event: { name: string; dateLabel: string; organizer: string; site: string; city: string; country: string;
    lat: number; lng: number; sessions: { sector: string; date: string; time: string; label: string }[]; sources: string[] };
  people: Person[]; orgs: Org[];
};

const pack: Pack = JSON.parse(readFileSync(new URL("../../data/capital-link-shipping-2026.json", import.meta.url), "utf8"));
const ORIGIN = "https://arctictradelanes.com";
const PATH = "/radar/capital-link-shipping-webinar-series-2026";

const T = {
  en: {
    kicker: "Capital Link · Shipping Sectors Webinar Series · December 2026",
    h1: "Capital Link Shipping Webinar Series 2026",
    sub: "Six sector panels · Product Tanker, Crude Tanker, Dry Bulk, LNG, Container, LPG",
    intro: "Verified roster mapped from the official Capital Link webinar table and the official panel graphics (checked 11 December 2026). Names, roles, companies and tickers are reproduced from the organiser material. No attendance, AUM, allocation or deal is asserted.",
    online: "Online webinar series · Capital Link, New York · times ET",
    roster: "Verified roster",
    conflicts: "Source discrepancies (kept, not resolved)",
    conflictsNote: "Two primary Capital Link artefacts disagree. Both names are documented; neither is dropped. Check the live organiser page before quoting a final panel.",
    arctic: "Arctic relevance check",
    arcticNote: "The series itself is not an Arctic event. No company below is asserted to operate in Arctic waters without a public source; ice-class and Arctic capability are not inferred from the sector label. Trade-lane context: LNG, LPG, crude, product, dry-bulk and container shipping are global corridors that connect to Arctic and near-Arctic energy and commodity flows.",
    sources: "Sources",
    back: "Arctic Trade Lanes",
    um: "UnicornsMap event page",
    data: "Open dataset (GitHub)",
  },
  el: {
    kicker: "Capital Link · Σειρά Webinar Ναυτιλιακών Τομέων · Δεκέμβριος 2026",
    h1: "Capital Link Shipping Webinar Series 2026",
    sub: "Έξι πάνελ τομέων · Product Tanker, Crude Tanker, Dry Bulk, LNG, Container, LPG",
    intro: "Επαληθευμένη σύνθεση από τον επίσημο πίνακα του Capital Link και τα επίσημα γραφικά των πάνελ (έλεγχος 11 Δεκεμβρίου 2026). Ονόματα, ρόλοι, εταιρείες και χρηματιστηριακοί κωδικοί αναπαράγονται από το υλικό του διοργανωτή. Δεν δηλώνεται συμμετοχή, AUM ή συμφωνία.",
    online: "Διαδικτυακή σειρά · Capital Link, Νέα Υόρκη · ώρες ET",
    roster: "Επαληθευμένη σύνθεση",
    conflicts: "Διαφορές πηγών (διατηρούνται)",
    conflictsNote: "Δύο κύρια αρχεία του Capital Link διαφωνούν. Και τα δύο ονόματα τεκμηριώνονται και δεν αφαιρείται κανένα. Ελέγξτε την τρέχουσα σελίδα του διοργανωτή.",
    arctic: "Έλεγχος αρκτικής συνάφειας",
    arcticNote: "Η σειρά δεν είναι αρκτική εκδήλωση. Δεν δηλώνεται αρκτική δραστηριότητα για καμία εταιρεία χωρίς δημόσια πηγή. Το κλάδο-πλαίσιο: LNG, LPG, αργό, προϊόντα, dry bulk και containers συνδέουν παγκόσμιους διαδρόμους με αρκτικές ροές ενέργειας.",
    sources: "Πηγές",
    back: "Arctic Trade Lanes",
    um: "Σελίδα UnicornsMap",
    data: "Ανοιχτό dataset (GitHub)",
  },
  nb: {
    kicker: "Capital Link · Shipping Sectors Webinar Series · desember 2026",
    h1: "Capital Link Shipping Webinar Series 2026",
    sub: "Seks sektorpaneler · Product Tanker, Crude Tanker, Dry Bulk, LNG, Container, LPG",
    intro: "Verifisert deltakerliste fra Capital Links offisielle webinar-tabell og offisielle panelgrafikk (kontrollert 11. desember 2026). Navn, roller, selskaper og tickere er gjengitt fra arrangørmaterialet. Ingen oppmøtetall, AUM eller avtale hevdes.",
    online: "Nettseminar · Capital Link, New York · tidspunkter ET",
    roster: "Verifisert deltakerliste",
    conflicts: "Kildemotsetninger (beholdt, ikke løst)",
    conflictsNote: "To primære Capital Link-dokumenter er uenige. Begge navn er dokumentert; ingen fjernes. Sjekk arrangørens side før endelig panel siteres.",
    arctic: "Arktisk relevans",
    arcticNote: "Serien er ikke en arktisk hendelse. Ingen selskap hevdes å operere i arktiske farvann uten offentlig kilde. Fagkontekst: LNG, LPG, råolje, produkter, tørrbulk og container er globale korridorer som kobles til arktiske energistrømmer.",
    sources: "Kilder",
    back: "Arctic Trade Lanes",
    um: "UnicornsMap-side",
    data: "Åpent datasett (GitHub)",
  },
};

function esc(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function capitalLinkShippingGeoJSON(): Response {
  const features = pack.people.map((p) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    properties: {
      slug: p.slug, name: p.name, title: p.title, org: p.org, org_slug: p.org_slug,
      ticker: p.ticker || "", sector: p.sector || "", city: p.city, country: p.country,
      precision: "city", pin_type: "person", event: "capital-link-shipping-webinar-series-2026",
      source: "Capital Link Shipping Sectors Webinar Series, December 2026",
    },
  }));
  return new Response(
    JSON.stringify({
      type: "FeatureCollection",
      name: "capital-link-shipping-dec2026",
      updated: "2026-12-11",
      note: "City-level pins. Webinar series is online; pins are company/panelist city bases, not a venue.",
      features,
    }),
    { headers: { "content-type": "application/geo+json; charset=utf-8", "cache-control": "public, max-age=300" } },
  );
}

export function capitalLinkShippingPage(lang: "en" | "el" | "nb" = "en"): Response {
  const t = T[lang];
  const u = `${ORIGIN}${PATH}`;
  const locales = ["en", "el", "nb"];
  const alt = (l: string) => (l === "en" ? u : `${ORIGIN}/${l}${PATH}`);
  const sectors = [...new Set(pack.people.map((p) => p.sector || "Panel"))];
  const conflicts = pack.people.filter((p) => p.source_conflict);
  const rows = sectors
    .map((sector) => {
      const people = pack.people.filter((p) => (p.sector || "Panel") === sector);
      const date = pack.event.sessions.find((d) => d.sector === sector);
      return `<section class="sec">
  <h2>${esc(sector)} <span class="when">${date ? esc(date.label) : ""}</span></h2>
  <table><thead><tr><th>Name</th><th>Role</th><th>Company</th><th>Ticker</th><th>City</th></tr></thead><tbody>
  ${people.map((p) => `<tr>
    <td>${p.slug ? `<a href="https://unicornsmap.com/person/${esc(p.slug)}">${esc(p.name)}</a>` : esc(p.name)}</td>
    <td>${esc(p.title)}</td>
    <td>${p.org ? (p.org_slug ? `<a href="https://unicornsmap.com/company/${esc(p.org_slug)}">${esc(p.org)}</a>` : esc(p.org)) : "—"}</td>
    <td class="tk">${esc(p.ticker || "\u2014")}</td>
    <td>${esc(p.city)}</td>
  </tr>`).join("")}
  </tbody></table></section>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
${EDGE_HEAD}
<title>${esc(t.h1)} | Arctic Trade Lanes</title>
<meta name="description" content="${esc(t.intro.slice(0, 155))}">
<link rel="canonical" href="${u}">
${locales.map((l) => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join("\n")}
<meta property="og:type" content="event">
<meta property="og:title" content="${esc(t.h1)}">
<meta property="og:description" content="${esc(t.sub)}">
<meta property="og:url" content="${u}">
<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Event",
    name: pack.event.name,
    startDate: "2026-12-09T09:30:00-05:00",
    endDate: "2026-12-16T10:30:00-05:00",
    eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: { "@type": "VirtualLocation", url: pack.event.organizer_site },
    organizer: { "@type": "Organization", name: "Capital Link", url: pack.event.organizer_site },
    description: t.intro,
  })}</script>
<style>
:root{--bg:#0b1720;--fg:#e8f1f6;--muted:#9db4c2;--line:#1d3648;--acc:#5fc8b0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--acc)}main{max-width:1080px;margin:0 auto;padding:28px 18px 64px}
.kicker{color:var(--muted);font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(28px,5vw,44px);margin:6px 0 8px}h2{font-size:20px;margin:28px 0 10px}
.sub{color:var(--muted);font-size:18px}.meta{color:var(--muted);font-size:14px;margin:10px 0 18px}
.intro{background:#102430;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.sec{border-top:1px solid var(--line);margin-top:26px}.when{color:var(--muted);font-weight:400;font-size:14px;margin-left:8px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600}.tk{white-space:nowrap;color:#c3d3dd}
.warn{border:1px solid #6b4a1d;background:#2a2113;border-radius:10px;padding:12px 14px;margin-top:22px}
.warn h2{margin:0 0 6px;font-size:18px}.arctic{border:1px solid var(--line);background:#0f2029;border-radius:10px;padding:12px 14px;margin-top:22px}
footer{margin-top:34px;color:var(--muted);font-size:13px}nav a{margin-right:14px}
</style>
</head>
<body>
<main>
<nav><a href="/">${esc(t.back)}</a><a href="https://unicornsmap.com/radar/capital-link-shipping-webinar-series-2026">${esc(t.um)}</a></nav>
<p class="kicker">${esc(t.kicker)}</p>
<h1>${esc(t.h1)}</h1>
<p class="sub">${esc(t.sub)}</p>
<p class="meta">${esc(t.online)} · <a href="${esc(pack.event.organizer_site)}">capitallink.com</a></p>
<p class="intro">${esc(t.intro)}</p>
<h2>${esc(t.roster)} <span class="when">${pack.people.length} people · ${pack.orgs.length} organizations</span></h2>
${rows}
${conflicts.length ? `<div class="warn"><h2>${esc(t.conflicts)}</h2><p>${esc(t.conflictsNote)}</p><ul>${conflicts.map((p) => `<li><strong>${esc(p.name)}</strong> — ${esc(p.source_conflict || "")}</li>`).join("")}</ul></div>` : ""}
<div class="arctic"><h2>${esc(t.arctic)}</h2><p>${esc(t.arcticNote)}</p>${lang === "en" ? `<p>ASYAD and Arctic LNG 2 logistics: public reporting links four former ASYAD LNG carriers (Orion, Kosmos, Luch, Merkuriy) to the sanctioned Arctic LNG 2 export chain via the Saam floating storage unit near Murmansk. The UK sanctioned the four vessels on 16 June 2026. The ships were sold in 2026 and reflagged through intermediaries; no Arctic operation is asserted for ASYAD's current fleet.</p><ul><li><a href="https://en.portnews.ru/news/392962">PortNews: UK sanctions 27 ships including LNG carriers Orion, Kosmos, Merkuriy and Luch</a></li><li><a href="https://www.business-standard.com/world-news/russia-expands-lng-dark-fleet-with-four-tankers-to-ramp-up-arctic-exports-126051800198_1.html">Business Standard: Russia expands LNG dark fleet with four tankers</a></li><li><a href="https://www.smmbd.org/russia-linked-lng-carrier-merkuriy-loads-at-arctic-hub-expanding-shadow-fleet-capacity">SMM Bangladesh: Merkuriy loads at Arctic hub</a></li></ul>` : ""}</div>
<h2>${esc(t.sources)}</h2>
<ul>${pack.event.sources.map((s) => `<li><a href="${esc(s)}">${esc(s)}</a></li>`).join("")}</ul>
<footer>Arctic Trade Lanes · ${new Date().getUTCFullYear()} · Data checked 2026-12-11 · City-level pins only · No attendance, AUM or deal asserted.</footer>
</main>
${EDGE_BOOT}
</body></html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-atl-page": "capital-link-shipping-2026",
    },
  });
}
