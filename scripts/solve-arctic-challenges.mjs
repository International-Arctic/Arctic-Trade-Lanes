#!/usr/bin/env node
/**
 * ARCTIC-COMMUNITY-CHALLENGES-20261219 -- build the community challenge register
 * and actually solve the computable ones from the public registers already in
 * this repository.
 *
 * Inputs (all local, all public):
 *   data/arctic-universities.json          universities + named people + challenges
 *   dataset/arctic_pension_sovereign_funds.csv  48 mapped funds with HQ + AUM
 *   data/arctic-infrastructure.json       366 Arctic assets (ports 155, shipyards 69, ...)
 *   data/arctic-horizon.json              27 dated Arctic events 2026-2036
 *   src/home/homeExtras.ts                HOME_LOCALES (28 editions)
 *   src/home/currency.ts                  SW_CUR (seed display currencies)
 *
 * Outputs:
 *   data/arctic-community-challenges.json
 *   data/arctic-community-challenges.geojson
 *   data/arctic-challenge-solutions.json
 *
 * Run: node scripts/solve-arctic-challenges.mjs [--check]
 * Every solved answer carries the numbers it was computed from. A challenge
 * that cannot be answered from these registers stays open with an acceptance
 * test -- it is never marked solved by hand.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => readFileSync(path.join(ROOT, p), "utf8");
const J = (p) => JSON.parse(R(p));
const CHECK = process.argv.includes("--check");

const AS_OF = "2026-12-19";
const ORIGIN = "https://arctictradelanes.com";
const MIRROR = "https://github.com/alexdolbun/arctic-universities-rd-challenges";

// ---------------------------------------------------------------- inputs
const unis = J("data/arctic-universities.json");
const infra = J("data/arctic-infrastructure.json").entries;
const horizon = J("data/arctic-horizon.json").entries;

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (cell !== "" || row.length) { row.push(cell); rows.push(row); row = []; cell = ""; }
      if (ch === "\r" && text[i + 1] === "\n") i++;
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const funds = parseCsv(R("dataset/arctic_pension_sovereign_funds.csv")).map((f) => ({
  id: f.program_id, name: f.program_name, country: f.country, city: f.city,
  lat: +f.latitude, lon: +f.longitude, type: f.program_type, aum_bn: +f.aum_usd_bn || 0,
}));

const localeSrc = R("src/home/homeExtras.ts");
const arcticLangs = JSON.parse((localeSrc.match(/export const ARCTIC_LANGS = (\[[^\]]+\])/) || [])[1]?.replace(/'/g, '"') || "null");
const homeLocales = JSON.parse((localeSrc.match(/export const HOME_LOCALES = (\[[^\]]+\])/) || [])[1]?.replace(/\.\.\.ARCTIC_LANGS/, "").replace(/,\s*\]/, "]").replace(/'/g, '"') || "null");
if (!arcticLangs || !homeLocales) throw new Error("could not parse HOME_LOCALES / ARCTIC_LANGS from src/home/homeExtras.ts");
const LOCALES = [...homeLocales, ...arcticLangs];
const curSrc = R("src/home/currency.ts");
const SW_CUR = JSON.parse((curSrc.match(/export const SW_CUR = (\[[^\]]+\])/) || [])[1] || "null");
if (!SW_CUR) throw new Error("could not parse SW_CUR from src/home/currency.ts");

// ---------------------------------------------------------------- helpers
const RAD = Math.PI / 180;
export function haversineKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(s)));
}
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const baseCountry = (c) => c.replace(/\s*\([^)]*\)$/, "");
const sovereign = (c) => ((c.match(/\(([^)]+)\)/) || [])[1] || c);
const countryMatches = (uniCountry, other) => {
  const b = baseCountry(uniCountry);
  return other === uniCountry || other === b || other === sovereign(uniCountry) || other === "Denmark" && (b === "Greenland" || b === "Faroe Islands");
};

// Host languages per university country (the languages a local reader is most likely to use).
const COUNTRY_LANGS = {
  Norway: ["nb", "nn", "se"], Sweden: ["sv", "se"], Finland: ["fi", "se"], Denmark: ["da"],
  "Greenland (Denmark)": ["kl", "da"], "Faroe Islands (Denmark)": ["fo", "da"], Iceland: ["is"],
  Canada: ["en", "fr", "iu"], "United States": ["en"], Russia: ["ru"],
};
const COUNTRY_CURRENCY = {
  Norway: "NOK", Sweden: "SEK", Finland: "EUR", Denmark: "DKK", "Greenland (Denmark)": "DKK",
  "Faroe Islands (Denmark)": "DKK", Iceland: "ISK", Canada: "CAD", "United States": "USD", Russia: "RUB",
};

// One computed profile per university: this is the OSINT pass the challenges are judged against.
const profiles = {};
for (const u of unis.universities) {
  const at = { lat: u.location.lat, lon: u.location.lon };
  const fundHits = funds.filter((f) => countryMatches(u.country, f.country)).map((f) => ({ ...f, km: round(haversineKm(at, f)) }));
  const anyFund = funds.map((f) => ({ ...f, km: round(haversineKm(at, f)) })).sort((a, b) => a.km - b.km);
  const ports = infra.filter((x) => x.cat === "port").map((x) => ({ id: x.id, n: x.n, co: x.co, lat: x.la, lon: x.lo, km: round(haversineKm(at, { lat: x.la, lon: x.lo })) })).sort((a, b) => a.km - b.km);
  const shipyards = infra.filter((x) => x.cat === "shipyard").map((x) => ({ id: x.id, n: x.n, co: x.co, lat: x.la, lon: x.lo, km: round(haversineKm(at, { lat: x.la, lon: x.lo })) })).sort((a, b) => a.km - b.km);
  const events = horizon.filter((e) => (e.countries || []).some((c) => countryMatches(u.country, c))).sort((a, b) => a.date.localeCompare(b.date));
  const nextEvent = events.find((e) => e.date >= AS_OF) || events[events.length - 1] || null;
  const langs = (COUNTRY_LANGS[u.country] || ["en"]).map((l) => ({ code: l, served: LOCALES.includes(l) }));
  const currency = COUNTRY_CURRENCY[u.country] || "USD";
  const within1500 = anyFund.filter((f) => f.km <= 1500);
  profiles[u.id] = {
    id: u.id, name: u.name, city: u.city, country: u.country, lat: at.lat, lon: at.lon,
    people: u.people.length, challenges: u.challenges.length,
    nearest_fund: anyFund[0], funds_same_country: fundHits.sort((a, b) => b.aum_bn - a.aum_bn),
    funds_within_1500km: { count: within1500.length, aum_bn: round(within1500.reduce((s, f) => s + f.aum_bn, 0), 1) },
    nearest_port: ports[0], nearest_shipyard: shipyards[0],
    horizon_events: events.length, next_horizon: nextEvent ? { id: nextEvent.id, cat: nextEvent.cat, date: nextEvent.date, status: nextEvent.status, title: nextEvent.title } : null,
    languages: langs, currency, currency_served: SW_CUR.includes(currency),
  };
}

// Opportunity index (our model, grade C): five normalised criteria, equal weights by
// default. capital = log-scaled AUM within 1500 km; access = 1/(1+km/500) to a port;
// languages = share of host languages served; currency = 1/0; horizon = min(events,6)/6.
const W_DEFAULT = { capital: 0.3, access: 0.2, languages: 0.2, currency: 0.1, horizon: 0.2 };
const W_EQUAL = { capital: 0.2, access: 0.2, languages: 0.2, currency: 0.2, horizon: 0.2 };
const W_CAPITAL = { capital: 1, access: 0, languages: 0, currency: 0, horizon: 0 };
function scores(w) {
  const rows = Object.values(profiles).map((p) => {
    const c = {
      capital: Math.min(1, Math.log10(1 + p.funds_within_1500km.aum_bn) / 4),
      access: 1 / (1 + p.nearest_port.km / 500),
      languages: p.languages.filter((l) => l.served).length / p.languages.length,
      currency: p.currency_served ? 1 : 0,
      horizon: Math.min(p.horizon_events, 6) / 6,
    };
    const total = Object.entries(w).reduce((s, [k, v]) => s + v * c[k], 0);
    return { id: p.id, name: p.name, city: p.city, score: round(total * 100, 1), criteria: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, round(v, 3)])) };
  });
  return rows.sort((a, b) => b.score - a.score).map((r, i) => ({ rank: i + 1, ...r }));
}
const rankDefault = scores(W_DEFAULT);
const rankEqual = scores(W_EQUAL);
const rankCapital = scores(W_CAPITAL);
const ranks = (rows) => Object.fromEntries(rows.map((r) => [r.id, r.rank]));
const rD = ranks(rankDefault), rE = ranks(rankEqual), rC = ranks(rankCapital);
const indexRows = rankDefault.map((r) => ({ ...r, rank_equal_weights: rE[r.id], rank_capital_only: rC[r.id] }));

// ---------------------------------------------------------------- challenge register
// Every row names the university that owns it, the theme from the universities
// register, and -- when computable -- the probe the solver answers.
const CH = [
  {
    id: "ARC-CH-001", uni: "ATL-UNI-UIT", theme: "capital-access", difficulty: 3,
    title: "Which capital can a Tromsø spin-out actually reach?",
    statement: "A sea-ice sensor spin-out from Tromsø cannot see which pension or sovereign funds already hold Arctic assets, so every investor conversation starts from zero.",
    why_hard: "Fund holdings are published in different formats per country and are not geocoded to a university.",
    evidence: ["48 mapped funds with disclosed AUM", "HQ coordinates per fund", "AUM is disclosed, not inferred"],
    datasets: ["dataset/arctic_pension_sovereign_funds.csv", "data/arctic-universities.json"],
    acceptance: "Name the nearest mapped fund with AUM and the aggregate AUM within 1,500 km, all computed from the published registers.",
    atl_response: "The funds register plus this computed answer is the shared investor surface the university group lacks.",
    probe: (p) => ({
      answer: `${p.nearest_fund.name} (${p.nearest_fund.city}, ${p.nearest_fund.country}) is the nearest mapped fund at ${p.nearest_fund.km} km with $${p.nearest_fund.aum_bn}bn disclosed AUM; ${p.funds_within_1500km.count} mapped funds totalling $${p.funds_within_1500km.aum_bn}bn sit within 1,500 km.`,
      metrics: { nearest_fund_km: p.nearest_fund.km, nearest_fund_aum_bn: p.nearest_fund.aum_bn, funds_within_1500km: p.funds_within_1500km.count, aum_within_1500km_bn: p.funds_within_1500km.aum_bn },
    }),
  },
  {
    id: "ARC-CH-002", uni: "ATL-UNI-NARFU", theme: "shipping-safety", difficulty: 4,
    title: "Which Arctic port is the operational base for an NSR study from Arkhangelsk?",
    statement: "Northern Sea Route research is published without a stable link to the ports and shipyards that would execute it, so a reader cannot check the operational premise.",
    why_hard: "Port registers, shipyard registers and university output live in three separate systems.",
    evidence: ["155 ports and 69 shipyards mapped", "Arctic infrastructure register with ids"],
    datasets: ["data/arctic-infrastructure.json", "data/arctic-universities.json"],
    acceptance: "Name the nearest port and nearest shipyard with their ids and distance in km.",
    atl_response: "One register joins the research institution, the people and the physical Arctic assets with IDs a reader can resolve.",
    probe: (p) => ({
      answer: `Nearest port: ${p.nearest_port.n} (${p.nearest_port.id}, ${p.nearest_port.km} km). Nearest shipyard: ${p.nearest_shipyard.n} (${p.nearest_shipyard.id}, ${p.nearest_shipyard.km} km).`,
      metrics: { nearest_port_km: p.nearest_port.km, nearest_port_id: p.nearest_port.id, nearest_shipyard_km: p.nearest_shipyard.km, nearest_shipyard_id: p.nearest_shipyard.id },
    }),
  },
  {
    id: "ARC-CH-003", uni: "ATL-UNI-UAF", theme: "geopolitical-access", difficulty: 3,
    title: "Which dated Arctic event is next for an Alaskan research group?",
    statement: "Alaska researchers follow polar policy from scattered national announcements; no single surface ties a country's next dated Arctic milestone to the institution that studies it.",
    why_hard: "Horizon events are dated at different precisions (day, month, target year) and are scattered across 41 entries.",
    evidence: ["41 dated horizon entries 2026-2036, each with a public source", "status vocabulary shared across entries"],
    datasets: ["data/arctic-horizon.json"],
    acceptance: "Name the next dated event for the United States with its id, date, category and status.",
    atl_response: "The horizon register lists every dated Arctic milestone with a source and a status, filterable by the fund or institution country.",
    probe: (p) => ({
      answer: p.next_horizon ? `Next US event: ${p.next_horizon.title} (${p.next_horizon.id}, ${p.next_horizon.date}, ${p.next_horizon.cat}, ${p.next_horizon.status}).` : "No dated US event in the horizon window.",
      metrics: { horizon_events_for_country: p.horizon_events, next_event_id: p.next_horizon?.id ?? null, next_event_date: p.next_horizon?.date ?? null },
    }),
  },
  {
    id: "ARC-CH-004", uni: "ATL-UNI-FAROE", theme: "language-reach", difficulty: 4,
    title: "Is every language of an Arctic university country actually served?",
    statement: "A small university publishes in its own language while the digital surface it reaches readers through is English only.",
    why_hard: "Language coverage is a property of the whole edition set, not of one page, and partial packs are hidden by completeness gates.",
    evidence: [`${LOCALES.length} served editions`, "ARCTIC_LANGS adds nn, se, kl, iu, fo on top of the 23 core locales"],
    datasets: ["src/home/homeExtras.ts"],
    acceptance: "For each host-country language, say served or not served against the shipped locale list.",
    atl_response: "The homepage, FX desk and funds pages exist in 28 editions including Kalaallisut, Inuktitut, Sámi, Nynorsk and Faroese.",
    probe: (p) => ({
      answer: `${p.country} host languages: ${p.languages.map((l) => `${l.code} ${l.served ? "served" : "NOT served"}`).join(", ")} (${LOCALES.length} editions total).`,
      metrics: { host_languages: p.languages, served_editions: LOCALES.length },
    }),
  },
  {
    id: "ARC-CH-005", uni: "ATL-UNI-YUKON", theme: "industry-reach", difficulty: 3,
    title: "In which currency does a Whitehorse x402 payment display, and in which does it settle?",
    statement: "A northern developer reading a price in CAD must not think the payment settles in CAD, and a reader in another currency must not see a made-up rate.",
    why_hard: "Display currency, the published rate set and settlement currency are three different things.",
    evidence: ["SW_CUR seed list of display currencies", "x402 settlement is USDC on Base"],
    datasets: ["src/home/currency.ts", "public/atl-fx.js"],
    acceptance: "State the local currency, whether the feed publishes it, and the settlement currency separately.",
    atl_response: "Every money figure is converted for display only; the settlement line always keeps the USDC figure with an indicative local amount.",
    probe: (p) => ({
      answer: `Local currency ${p.currency}: ${p.currency_served ? "in the published display set" : "NOT in the published display set"}. Settlement is always USDC on Base, shown alongside the converted amount.`,
      metrics: { local_currency: p.currency, display_served: p.currency_served, settlement: "USDC" },
    }),
  },
  {
    id: "ARC-CH-006", uni: "ATL-UNI-LTU", theme: "commercialisation", difficulty: 5,
    title: "Which Arctic university has the best commercialisation surface?",
    statement: "There is no comparable, published view of which Arctic university group sits closest to capital, ports, language reach and dated industrial events at once.",
    why_hard: "The criteria are incommensurable, the weights are a judgement, and a ranking that hides its weights is not checkable.",
    evidence: ["5 criteria computed for 16 universities", "three weightings published", "every criterion shows its raw value"],
    datasets: ["dataset/arctic_pension_sovereign_funds.csv", "data/arctic-infrastructure.json", "data/arctic-horizon.json", "src/home/homeExtras.ts", "src/home/currency.ts"],
    acceptance: "Publish the formula, every criterion value, the ranking under at least three weightings, and where the ranking changes.",
    atl_response: "The index is computed in the open from the same registers the site serves; it is our model (grade C), not a claim about the universities.",
    probe: () => {
      const top = indexRows[0], second = indexRows[1];
      const moved = indexRows.filter((r) => r.rank !== r.rank_equal_weights).length;
      return {
        answer: `${top.name} ranks first at ${top.score} (equal weights: ${top.rank_equal_weights}, capital only: ${top.rank_capital_only}); ${second.name} is second. ${moved} of ${indexRows.length} universities change rank when the weights are equalised.`,
        metrics: { top: top.id, top_score: top.score, rank_equal_weights: top.rank_equal_weights, rank_capital_only: top.rank_capital_only, rank_changes_equal_weights: moved, weights_default: W_DEFAULT },
      };
    },
  },
  {
    id: "ARC-CH-007", uni: "ATL-UNI-ILISIMATUSARFIK", theme: "language-reach", difficulty: 5,
    title: "A Kalaallisut research corpus that Greenland owns",
    statement: "Kalaallisut research is written in Danish or English and translated back by hand; no openly licensed, machine-readable corpus is maintained by a Greenlandic institution.",
    why_hard: "Licensing, orthography standardisation and community consent all have to be settled before a model can be trained.",
    evidence: ["kl edition served by ATL", "DEF_CUR maps kl to DKK", "no public corpus is named in this register"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "A corpus card naming the licence, the holder, the orthography standard and the consent process, plus a reproducible split.",
    atl_response: "ATL serves a Kalaallisut edition and names the institution that holds the mandate; the corpus itself is the open problem.",
  },
  {
    id: "ARC-CH-008", uni: "ATL-UNI-SAMI", theme: "indigenous-knowledge", difficulty: 5,
    title: "Sámi language models governed by Sámi institutions",
    statement: "Sámi language data is used in AI projects whose governance sits outside Sámi institutions, and the speakers cannot see who holds the data.",
    why_hard: "Consent is collective, the languages are several, and a model can leak training text.",
    evidence: ["se edition served", "Sámi University of Applied Sciences named with its responsible people"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "Governance document: data holder, consent body, model card, evaluation in the language, and a redaction test.",
    atl_response: "The register names the institution and the people responsible, so a governance claim can be checked against a public source.",
  },
  {
    id: "ARC-CH-009", uni: "ATL-UNI-UAF", theme: "permafrost", difficulty: 5,
    title: "Price thaw subsidence before it happens",
    statement: "Thaw risk is described scientifically but not priced, so a road, runway or pipeline owner cannot insure or finance against it.",
    why_hard: "Needs per-site soil, ice content, thermal history and exposure values that are rarely published together.",
    evidence: ["UAF permafrost hydrology focus", "Yukon permafrost geoscience group", "no insurer product named in the registers"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "An open risk table with per-asset exposure, the uncertainty band and the data each row needs; a model card that states what it may not be used for.",
    atl_response: "The horizon and infrastructure registers show which assets are dated and where, which is the exposure side of the calculation.",
  },
  {
    id: "ARC-CH-010", uni: "ATL-UNI-LTU", theme: "cold-infrastructure", difficulty: 4,
    title: "Ice-class material fatigue under variable ice loading",
    statement: "Cold-climate structures are designed from standards that assume a narrow range of ice loads while the observed ice keeps changing.",
    why_hard: "Field data is expensive, the loads are stochastic and test rigs are few.",
    evidence: ["LTU cold-climate construction and mining focus", "69 mapped shipyards and 12 icebreaker horizon events"],
    datasets: ["data/arctic-infrastructure.json", "data/arctic-horizon.json"],
    acceptance: "A published load history with its measurement method and a fatigue estimate that a second team can recompute.",
    atl_response: "The register joins the research group, the shipyards and the dated fleet events in one place.",
  },
  {
    id: "ARC-CH-011", uni: "ATL-UNI-ICELAND", theme: "shipping-safety", difficulty: 4,
    title: "Make the ice edge visible to a shipper in the hour it matters",
    statement: "Cryosphere measurements arrive faster than any operator-facing product consumes them, so a captain works from a forecast that is older than the data.",
    why_hard: "Observation feeds, forecast models and vessel routing use different grids and time steps.",
    evidence: ["NSIDC September ice edge published as a layer", "27 Arctic lanes registered"],
    datasets: ["data/arctic-gis-sources.json", "data/arctic-infrastructure.json"],
    acceptance: "A tile or GeoJSON product with its source, timestamp and grid, plus the latency from observation to tile.",
    atl_response: "ATL publishes the sea-ice edge and the lanes as open map layers with a dated register.",
  },
  {
    id: "ARC-CH-012", uni: "ATL-UNI-UNAK", theme: "data-fragmentation",
    difficulty: 4, title: "One data surface after an institute merger",
    statement: "When the Stefansson Arctic Institute joined the University of Akureyri, its collections and the university's research data ended up under two schemas.",
    why_hard: "Legacy identifiers must stay resolvable while a new schema is adopted.",
    evidence: ["UNAK register entry names the merger", "ATL registers use stable IDs for every row"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "A mapping table from old identifier to new identifier, with a redirect test for every old one.",
    atl_response: "The GTBS pattern: one schema, stable IDs, and a redirect for every legacy key.",
  },
  {
    id: "ARC-CH-013", uni: "ATL-UNI-HELSINKI", theme: "indigenous-knowledge", difficulty: 4,
    title: "A data trail for free, prior and informed consent",
    statement: "Consent is often recorded as a signed form, not as a trail showing which data, which use and which community decision.",
    why_hard: "Consent can be withdrawn, is collective, and must survive republication.",
    evidence: ["Indigenous-rights research named in the register", "every register row carries its public source"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "A machine-readable consent record (data, use, holder, expiry, withdrawal) and a test that a withdrawn consent blocks reuse.",
    atl_response: "ATL marks every claim with its source and grade, so provenance is part of the row rather than a footnote.",
  },
  {
    id: "ARC-CH-014", uni: "ATL-UNI-OULU", theme: "energy-transition", difficulty: 4,
    title: "Bankable hydrogen needs a site register, not a slide",
    statement: "Arctic hydrogen research is not matched to sites with grid capacity, water, port access and offtake.",
    why_hard: "Site data is held by different operators and is rarely published at a comparable resolution.",
    evidence: ["12 ports with industry nearby", "2 nuclear and 9 power assets in the infrastructure register"],
    datasets: ["data/arctic-infrastructure.json"],
    acceptance: "For one site: grid capacity, water, transport, offtake and a cost per kg with its assumptions.",
    atl_response: "The infrastructure register is the site half of the picture, addressable by ID.",
  },
  {
    id: "ARC-CH-015", uni: "ATL-UNI-USASK", theme: "observing", difficulty: 4,
    title: "Reuse expensive Arctic field data",
    statement: "A field campaign costs months and produces data that is rarely reused because its metadata is incomplete.",
    why_hard: "Reuse needs a data dictionary, an instrument record and a licence, not just a CSV.",
    evidence: ["Saskatoon soil, water and toxicology focus", "ATL's own registers are reproducible with --check"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "A dataset that a stranger can recompute from: dictionary, licence, instrument, and a --check mode that proves no drift.",
    atl_response: "ATL ships every register with a schema, a CSV, a GeoJSON, a --check and a public licence.",
  },
  {
    id: "ARC-CH-016", uni: "ATL-UNI-NORD", theme: "talent", difficulty: 3,
    title: "Keep northern graduates in the North",
    statement: "A northern university trains people who leave for wages and capital elsewhere, and no shared surface shows the northern employers who need them.",
    why_hard: "Retention is a labour-market outcome, not a university output, and the data is privacy-sensitive.",
    evidence: ["talent challenges already recorded at NARFU and Yukon", "48 mapped funds and 366 mapped assets as the employer capital picture"],
    datasets: ["data/arctic-universities.json", "dataset/arctic_pension_sovereign_funds.csv"],
    acceptance: "An aggregate, privacy-preserving cohort table (no person-level record) with the employer and capital context of each region.",
    atl_response: "The registers show which capital and infrastructure sit in the region a graduate would stay for.",
  },
  {
    id: "ARC-CH-017", uni: "ATL-UNI-LAPLAND", theme: "defense-security", difficulty: 5,
    title: "Shareable security research",
    statement: "Arctic security research must be open enough to be checked and closed enough not to be harmful.",
    why_hard: "No shared classification exists between universities and ministries.",
    evidence: ["Lapland Arctic geopolitics and security focus", "defence horizon events dated in the register"],
    datasets: ["data/arctic-horizon.json", "data/arctic-universities.json"],
    acceptance: "A publication policy with a per-claim disclosure test and an independent red-team check.",
    atl_response: "ATL labels every claim with a grade and a source, and refuses to publish what it cannot source.",
  },
  {
    id: "ARC-CH-018", uni: "ATL-UNI-UMEA", theme: "arctic-health", difficulty: 4,
    title: "Link northern health registers without moving personal data",
    statement: "Arctic health evidence is scattered and cannot be compared across countries, while the registers that hold it cannot leave their jurisdiction.",
    why_hard: "Federated analysis needs a common schema and a privacy budget per country.",
    evidence: ["Umeå Arctic health focus", "no health register is exposed in this repository"],
    datasets: ["data/arctic-universities.json"],
    acceptance: "A federated query design with a common schema, a privacy budget and a dry run on synthetic data.",
    atl_response: "The register names the responsible people and units so a federated consortium can be assembled from public sources.",
  },
];
// Correct a university id typo-free reference: every uni id must exist.
const UNI_IDS = new Set(unis.universities.map((u) => u.id));
for (const c of CH) {
  if (!UNI_IDS.has(c.uni)) throw new Error(`challenge ${c.id} names unknown university ${c.uni}`);
}

const challenges = CH.map((c) => {
  const p = profiles[c.uni];
  const solved = typeof c.probe === "function" ? c.probe(p) : null;
  return {
    id: c.id, university: c.uni, university_name: p.name, university_city: p.city, university_country: p.country,
    theme: c.theme, theme_label: unis.method.themes[c.theme] ?? c.theme,
    title: c.title, statement: c.statement, why_hard: c.why_hard, difficulty: c.difficulty,
    evidence: c.evidence, datasets: c.datasets, acceptance: c.acceptance, atl_response: c.atl_response,
    submission: `${MIRROR}/issues/new?title=${c.id}`,
    status: solved ? "solved" : "open",
    solution: solved ? { method: "computed from the public registers in this repository", computed_at: AS_OF, grade: "C", reproducible: "node scripts/solve-arctic-challenges.mjs", ...solved } : null,
  };
});

const byStatus = challenges.reduce((m, c) => ((m[c.status] = (m[c.status] || 0) + 1), m), {});
const byDifficulty = challenges.reduce((m, c) => ((m[`d${c.difficulty}`] = (m[`d${c.difficulty}`] || 0) + 1), m), {});
const provenance = {
  inputs: {
    universities: "data/arctic-universities.json", funds: "dataset/arctic_pension_sovereign_funds.csv",
    infrastructure: "data/arctic-infrastructure.json", horizon: "data/arctic-horizon.json",
    locales: "src/home/homeExtras.ts", currencies: "src/home/currency.ts",
  },
  counts: { universities: unis.universities.length, funds: funds.length, infrastructure: infra.length, horizon: horizon.length, locales: LOCALES.length, display_currencies: SW_CUR.length },
};

const register = {
  schema: "atl-arctic-community-challenges/1",
  title: "Arctic community challenges: hard problems put to the network, with the computable ones solved in the open",
  as_of: AS_OF, generated: AS_OF, origin: ORIGIN,
  canonical: `${ORIGIN}/arctic-universities#community`,
  mirror: MIRROR,
  license: unis.license,
  method: {
    challenges: "Each row names a university from the universities register and a theme from its taxonomy. Rows are our analysis (grade C), never a statement by the university.",
    solving: "A row is solved only when a probe computes the answer from the registers already in this repository; every solved row carries the numbers it was computed from and the command that recomputes it. Everything else stays open with an acceptance test.",
    grades: unis.method.grades,
  },
  inputs: provenance.inputs,
  counts: {
    challenges: challenges.length, solved: byStatus.solved || 0, open: byStatus.open || 0,
    universities: new Set(challenges.map((c) => c.university)).size, by_difficulty: byDifficulty,
    inputs: provenance.counts,
  },
  index: {
    name: "Arctic university opportunity index (our model, grade C)",
    formula: "0.3*capital + 0.2*access + 0.2*languages + 0.1*currency + 0.2*horizon, each criterion normalised to 0..1",
    criteria: {
      capital: "log10(1 + AUM within 1,500 km in $bn) / 4, capped at 1",
      access: "1 / (1 + km to the nearest mapped port / 500)",
      languages: "share of the university country's host languages that have a served edition",
      currency: "1 if the local currency is in the published display set, else 0",
      horizon: "min(dated Arctic horizon events for the country, 6) / 6",
    },
    weights: { default: W_DEFAULT, equal: W_EQUAL, capital_only: W_CAPITAL },
    rows: indexRows.map((r) => {
      const p = profiles[r.id];
      const cs = challenges.filter((c) => c.university === r.id);
      return { ...r, country: p.country, lat: p.lat, lon: p.lon, challenges: cs.length,
        solved: cs.filter((c) => c.status === "solved").length, open: cs.filter((c) => c.status !== "solved").length };
    }),
  },
  challenges,
};

const geojson = {
  type: "FeatureCollection",
  name: "arctic-community-challenges",
  features: challenges.map((c) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [profiles[c.university].lon, profiles[c.university].lat] },
    properties: { id: c.id, title: c.title, university: c.university, university_name: c.university_name, theme: c.theme, difficulty: c.difficulty, status: c.status },
  })),
};

const solutions = {
  schema: "atl-arctic-challenge-solutions/1", as_of: AS_OF, origin: ORIGIN,
  method: "Computed from the registers listed in inputs by scripts/solve-arctic-challenges.mjs; haversine on WGS84 with a 6371.0088 km mean radius. AUM is disclosed fund AUM, never a person's wealth.",
  inputs: provenance.inputs,
  counts: provenance.counts,
  index: register.index,
  profiles: Object.values(profiles),
};

function emit(rel, value) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n";
  if (CHECK) {
    const cur = R(rel);
    if (cur !== text) throw new Error(`drift: ${rel} -- re-run node scripts/solve-arctic-challenges.mjs`);
    return;
  }
  writeFileSync(path.join(ROOT, rel), text);
  console.log(`wrote ${rel} (${text.length} B)`);
}
emit("data/arctic-community-challenges.json", register);
emit("data/arctic-community-challenges.geojson", geojson);
emit("data/arctic-challenge-solutions.json", solutions);
console.log(`challenges ${challenges.length} | solved ${byStatus.solved || 0} | open ${byStatus.open || 0} | index top ${indexRows[0].name} ${indexRows[0].score}`);
