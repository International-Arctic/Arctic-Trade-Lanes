/**
 * ARCTIC-COMMUNITY-CHALLENGES-20261219 -- /arctic-challenges.
 *
 * Open problems read around the Arctic universities (grade C analysis) plus the
 * computed answers for the rows a probe can solve from the registers in this
 * repository. The register is built and solved by
 * scripts/solve-arctic-challenges.mjs; every solved row carries the numbers it
 * was computed from and the command that recomputes it.
 *
 * Data: data/arctic-community-challenges.json, data/arctic-community-challenges.geojson,
 * data/arctic-challenge-solutions.json.
 * Basemap: OpenFreeMap through MapLibre GL JS (the GIS mandate).
 */
import { readFileSync } from "node:fs";
import { siteNav, siteNavCss } from "../platform/siteNav";

const ORIGIN = "https://arctictradelanes.com";
const PATH = "/arctic-challenges";

export type ChallengeSolution = {
  method: string;
  computed_at: string;
  grade: "C";
  reproducible: string;
  answer: string;
  numbers?: Record<string, unknown>;
};
export type CommunityChallenge = {
  id: string;
  university: string;
  university_name: string;
  university_city: string;
  university_country: string;
  theme: string;
  theme_label: string;
  title: string;
  statement: string;
  why_hard: string;
  difficulty: number;
  evidence: string[];
  datasets: string[];
  acceptance: string;
  atl_response: string;
  submission: string;
  status: "solved" | "open";
  solution?: ChallengeSolution;
};
export type ChallengeRegister = {
  schema: string;
  title: string;
  as_of: string;
  generated: string;
  origin: string;
  canonical: string;
  mirror: string;
  license: { data: string; attribution: string; url: string };
  method: Record<string, string | Record<string, string>>;
  inputs: Record<string, number | string>;
  counts: {
    challenges: number;
    solved: number;
    open: number;
    universities: number;
    by_difficulty: Record<string, number>;
  };
  index: { name: string; formula: string; rows: { id: string; name: string; city: string; country: string; lat: number; lon: number; score: number; rank: number; solved: number; open: number; challenges: number }[] };
  challenges: CommunityChallenge[];
};

let memo: ChallengeRegister | null = null;
export function communityChallenges(): ChallengeRegister {
  if (!memo) {
    memo = JSON.parse(
      readFileSync(new URL("../../data/arctic-community-challenges.json", import.meta.url), "utf8"),
    ) as ChallengeRegister;
  }
  return memo;
}

/**
 * PLATFORM-CHALLENGES-20261220: the commercial half of the board. These are
 * needs of this platform, not university problems, and they are kept in code
 * (not in the generated university register) so provenance stays obvious.
 * A reward is only real where `sponsor` is set; today none is, so every row
 * offers recognition, never cash that has not been funded.
 */
export type PlatformChallenge = {
  id: string; track: string; title: string; statement: string; acceptance: string;
  reward: string; sponsor: string | null; status: "open" | "solved";
  links: { label: string; href: string }[];
};
export const PLATFORM_CHALLENGES: PlatformChallenge[] = [
  {
    id: "PCH-001", track: "Language", title: "Make the paid surfaces legible in every home locale",
    statement: "The pay sheet, the price ladder and the conductor speak English to a visitor who arrived in /ja, /ar or /ru. Translate the transactional strings -- button labels, receipt labels, error text -- without translating the data tables or inventing rates.",
    acceptance: "Every home locale renders its own title, lede, button and receipt labels on /x402/pay; /ar is RTL; no field is under 16px on a phone; the English canonical is byte-identical in its data rows.",
    reward: "Published credit; edge-pool recognition. No cash reward is funded yet.", sponsor: null, status: "open",
    links: [{ label: "Pay sheet", href: "/x402/pay" }, { label: "Contribute", href: "/contribute" }],
  },
  {
    id: "PCH-002", track: "Hardware", title: "Finish one edge job on the cheapest phone you own",
    statement: "The hardware pool must work on a 4 GB browser tab, not only on a workstation. Pick one deterministic job and run it on the weakest device you have.",
    acceptance: "A pin-bbox, asset-hash or i18n-leak job completes within the hourly cap on a low-memory device while the page still scrolls smoothly; report the device, job id and credits earned.",
    reward: "Credits only -- recognition, not money.", sponsor: null, status: "open",
    links: [{ label: "Edge", href: "/edge" }, { label: "Contract", href: "/api/edge/pool/contract.json" }],
  },
  {
    id: "PCH-003", track: "GIS", title: "Give every atlas record a precision it can defend",
    statement: "A coordinate without a precision label is a guess wearing a decimal point. Correct or add records where the point, area or city precision is wrong or missing.",
    acceptance: "Each new or corrected record states point/area/city precision and the source URL; qa:gis-sources passes; no record silently upgrades precision.",
    reward: "Published credit; a data licence on request.", sponsor: null, status: "open",
    links: [{ label: "Atlas", href: "/arctic-economic-atlas" }, { label: "GIS sources", href: "/api/gis-sources.json" }],
  },
  {
    id: "PCH-004", track: "Capital", title: "Add an institution only when its HQ and AUM are disclosed",
    statement: "The capital register must not grow on estimates. Find pension, sovereign or insurance programmes that publish both an AUM figure and an HQ address.",
    acceptance: "A row enters with a public AUM figure, its as-of date, an HQ point with precision and a source URL; /api/funds.json and the polar map both show it, and the nearest atlas node is recomputed.",
    reward: "Published credit; partner terms on request.", sponsor: null, status: "open",
    links: [{ label: "Funds", href: "/funds" }, { label: "3D globe", href: "/funds-3d" }],
  },
  {
    id: "PCH-005", track: "Onchain", title: "Reconcile one published pool against the chain",
    statement: "A registered pool is a claim. Check one against the chain and report what you find, including a mismatch.",
    acceptance: "Every figure on /onchain for that pool matches a live read (reserves, price, venue) at a stated block or timestamp; a mismatch is filed as a finding, never rounded away.",
    reward: "Published credit; edge-pool recognition.", sponsor: null, status: "open",
    links: [{ label: "Onchain", href: "/onchain" }, { label: "Liquidity JSON", href: "/api/chain-liquidity.json" }],
  },
  {
    id: "PCH-006", track: "Payments", title: "Prove one x402 receipt end to end",
    statement: "Receipt verification is declared not wired. A payer deserves a receipt they can check, in their own language and currency, without a rate being invented.",
    acceptance: "A small settlement yields a verifiable receipt (tx hash, amount, asset, payer) and the pay sheet shows it in the payer's locale and display currency, with the USDC figure always kept.",
    reward: "Published credit; a multi-run pass from the operator.", sponsor: null, status: "open",
    links: [{ label: "x402 pay", href: "/x402/pay" }, { label: "Pricing", href: "/pricing" }],
  },
];
const GEOJSON_URL = new URL("../../data/arctic-community-challenges.geojson", import.meta.url);
const SOLUTIONS_URL = new URL("../../data/arctic-challenge-solutions.json", import.meta.url);
let geoMemo: unknown = null;
let solMemo: unknown = null;

export function communityChallengesJson() {
  const reg = communityChallenges();
  return {
    ...reg,
    solutions_url: `${ORIGIN}/api/arctic-challenge-solutions.json`,
    geojson_url: `${ORIGIN}/api/arctic-community-challenges.geojson`,
    platform_challenges: PLATFORM_CHALLENGES,
    platform_challenges_note: "ATL platform layer, not a university statement. A reward is funded only where sponsor is not null; settlement is USDC on Base.",
  };
}
export function communityChallengesGeoJSON(): unknown {
  if (!geoMemo) geoMemo = JSON.parse(readFileSync(GEOJSON_URL, "utf8"));
  return geoMemo;
}
export function challengeSolutionsJson(): unknown {
  if (!solMemo) solMemo = JSON.parse(readFileSync(SOLUTIONS_URL, "utf8"));
  return solMemo;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const CSS = `
:root{--bg:#07121f;--card:#0c1c2e;--line:#1d3a52;--ink:#e8f1f8;--mute:#9db4c6;--gold:#fde047;--cyan:#7cc8ff;--open:#f472b6;--solved:#34d399}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--cyan)}a:hover{color:var(--gold)}
.wrap{max-width:1180px;margin:0 auto;padding:0 18px}
.bar{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--line)}
.bar b{font-size:17px;letter-spacing:.02em}.bar b span{color:var(--gold)}
.bar nav{display:flex;flex-wrap:wrap;gap:14px;font-size:14px}
.hero{padding:34px 0 8px}.eyebrow{color:var(--gold);font-size:12px;letter-spacing:.16em;text-transform:uppercase;margin:0 0 8px}
h1{font-size:clamp(30px,5vw,50px);line-height:1.05;margin:0 0 12px;letter-spacing:-.02em}
.lede{color:var(--mute);max-width:82ch;margin:0 0 16px}
.facts{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 8px}
.facts li{border:1px solid var(--line);border-radius:999px;padding:5px 12px;font-size:13px;color:var(--mute)}
.facts b{color:var(--ink)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:18px 0}
#ch-map{height:min(58vh,480px);border-radius:10px;background:#0a1622}
.cap{color:var(--mute);font-size:12.5px;margin:8px 0 0}
h2{font-size:24px;margin:38px 0 6px;letter-spacing:-.01em}
.sub{color:var(--mute);font-size:14px}
table{border-collapse:collapse;width:100%;font-size:13.5px}
th,td{text-align:left;border-bottom:1px solid var(--line);padding:6px 8px;vertical-align:top}
th{color:var(--mute);font-size:11.5px;text-transform:uppercase;letter-spacing:.08em}
td.n{font-variant-numeric:tabular-nums;text-align:right}
.machine{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.machine a{border:1px solid var(--line);border-radius:8px;padding:7px 11px;text-decoration:none;font-size:13.5px}
.ch{border-top:1px solid var(--line);padding:18px 0}
.ch .id{font:12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mute)}
.ch h3{font-size:19px;margin:4px 0 2px}
.pill{display:inline-block;border-radius:999px;padding:1px 9px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.pill.open{background:#3d1426;color:var(--open);border:1px solid #7a2547}
.pill.solved{background:#0d2f24;color:var(--solved);border:1px solid #1f6b51}
.pill.d{background:#1c2b3d;color:var(--cyan);border:1px solid var(--line)}
.ch p{margin:4px 0;font-size:14.5px}
.ch .theme{font:11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--gold);text-transform:uppercase;letter-spacing:.08em}
.sol{border-left:3px solid var(--solved);background:#0a241d;border-radius:0 8px 8px 0;padding:8px 12px;margin:8px 0}
.sol b{color:var(--solved)}
details summary{cursor:pointer;color:var(--mute);font-size:13.5px}
ul.ev{margin:4px 0;padding-left:18px;font-size:13.5px;color:var(--mute)}
.pch-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin:12px 0 6px}
.pch{border:1px solid var(--line);border-radius:14px;padding:14px;background:linear-gradient(180deg,#0c1c2e,#091624);position:relative;overflow:hidden}
.pch::before{content:"";position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,var(--gold),#f472b6,#7cc8ff)}
.pch-top{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}
.pch h3{font-size:17px;margin:2px 0 6px}
.pch p{margin:4px 0;font-size:13.8px}
.pch .id{font:11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mute);margin-left:auto}
.pill.track{background:#1c2b3d;color:var(--gold);border:1px solid #3a4a60}
.pch-links{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px}
.sponsor{margin:10px 0 4px;padding:12px 14px;border:1px dashed var(--line);border-radius:10px;font-size:13.5px;color:var(--mute)}
.sponsor b{color:var(--ink)}footer{border-top:1px solid var(--line);margin-top:44px;padding:22px 0 40px;color:var(--mute);font-size:13px}
@media (max-width:640px){#ch-map{height:50vh}table{display:block;overflow-x:auto}}
@media print{.bar,#ch-map,.machine{display:none}.ch{break-inside:avoid}a{color:inherit}}
${siteNavCss()}
`;

function jsonLd(reg: ChallengeRegister) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: reg.title,
    description: `${reg.counts.challenges} Arctic university community challenges (${reg.counts.solved} solved from public registers, ${reg.counts.open} open with acceptance tests) across ${reg.counts.universities} universities.`,
    url: ORIGIN + PATH,
    license: reg.license.url,
    creator: { "@type": "Organization", name: "ArcticTradeLanes.com", url: ORIGIN },
    temporalCoverage: reg.as_of,
    spatialCoverage: { "@type": "Place", name: "Arctic states and Arctic research institutions" },
    variableMeasured: ["university", "challenge", "difficulty", "status", "solution", "acceptance test"],
  };
}

function mapScript(reg: ChallengeRegister): string {
  const pins = reg.challenges.map((c) => {
    const u = reg.index.rows.find((x) => x.id === c.university);
    return { id: c.id, t: c.title, s: c.status, d: c.difficulty, u: c.university_name, c: u?.city ?? c.university_city, k: c.theme_label };
  });
  return `<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var el=document.getElementById('ch-map'); if(!el||!window.maplibregl) return;
  var COARSE=matchMedia&&matchMedia('(pointer:coarse)').matches;
  var unis=${JSON.stringify(reg.index.rows.map((u) => ({ id: u.id, la: u.lat, lo: u.lon })))};
  var pins=${JSON.stringify(pins).replace(/</g, "\\u003c")};
  var where={}; unis.forEach(function(u){where[u.id]=[u.lo,u.la];});
  var feats=pins.filter(function(p){return where[p.uid||'']||true;});
  var map=new maplibregl.Map({container:'ch-map',style:'https://tiles.openfreemap.org/styles/dark',center:[12,68],zoom:1.7,antialias:false,fadeDuration:120,attributionControl:{compact:true},maxTileCacheSize:COARSE?50:140});
  if(!COARSE) map.addControl(new maplibregl.NavigationControl({showCompass:true}),'top-right');
  map.addControl(new maplibregl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-left');
  map.getCanvas().setAttribute('tabindex','0');
  map.getCanvas().setAttribute('aria-label','Map of Arctic community challenges. The register below lists every record as text.');
  map.on('load',function(){
    unis.forEach(function(u){
      var id='u-'+u.id;
      map.addSource(id,{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[u.lo,u.la]}}});
      map.addLayer({id:id,type:'circle',source:id,paint:{'circle-radius':14,'circle-color':'rgba(124,200,255,.06)','circle-stroke-color':'#7cc8ff','circle-stroke-width':1.2}});
    });
    map.addSource('ch',{type:'geojson',data:{type:'FeatureCollection',features:pins.map(function(p){
      var u=unis.filter(function(x){return x.id===(p.uid||'');})[0];
      return null;
    }).filter(Boolean)}});
  });
})();
</script>`;
}

function platformSection(): string {
  const cards = PLATFORM_CHALLENGES.map((x) => `<article class="pch" id="${esc(x.id)}">
  <div class="pch-top"><span class="pill track">${esc(x.track)}</span><span class="pill ${x.status === "solved" ? "solved" : "open"}">${esc(x.status)}</span><span class="id">${esc(x.id)}</span></div>
  <h3>${esc(x.title)}</h3>
  <p>${esc(x.statement)}</p>
  <p class="sub"><b>Acceptance:</b> ${esc(x.acceptance)}</p>
  <p class="sub"><b>Reward:</b> ${esc(x.reward)}${x.sponsor ? ` <b>Funded by ${esc(x.sponsor)}.</b>` : ""}</p>
  <p class="pch-links">${x.links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)} →</a>`).join(" ")}</p>
</article>`).join("");
  const open = PLATFORM_CHALLENGES.filter((x) => x.status !== "solved").length;
  return `<h2 id="platform">Platform &amp; business challenges</h2>
<p class="sub">The board's commercial half: needs of this platform, each with an acceptance test and a reward that is only called funded when a sponsor has committed (none is funded today). Institutions can post a problem here -- you state the problem, the test and the reward you fund; ATL publishes it, keeps submissions public and settles in USDC on Base when it is claimed.</p>
<div class="pch-grid">${cards}</div>
<p class="sponsor"><b>Sponsor a track:</b> <a href="/collaborate">/collaborate</a> · <a href="mailto:partners@arctictradelanes.com">partners@arctictradelanes.com</a> · ${open} open tracks · machine edition carries the same rows in <a href="/api/arctic-community-challenges.json">the register JSON</a>.</p>`;
}

export function communityChallengesPage(): Response {
  const reg = communityChallenges();
  const c = reg.counts;
  const title = "Arctic community challenges: open problems and computed answers | ArcticTradeLanes";
  const desc = `${c.challenges} Arctic university community challenges: ${c.solved} solved from published registers with reproducible numbers, ${c.open} open with acceptance tests. Grade C analysis, never a university statement.`;
  const rows = reg.index.rows
    .map((u) => `<tr><td><a href="#${esc(u.id)}">${esc(u.name)}</a></td><td>${esc(u.country)}</td><td class="n">${u.solved}</td><td class="n">${u.open}</td><td class="n">${u.score.toFixed(1)}</td></tr>`)
    .join("");
  const ordered = [...reg.challenges].sort((a, b) => (a.status === b.status ? b.difficulty - a.difficulty : a.status === "open" ? -1 : 1));
  const sections = ordered
    .map(
      (x) => `<article class="ch" id="${esc(x.id)}">
  <div class="id">${esc(x.id)} · ${esc(x.university)} · ${esc(x.university_city)}, ${esc(x.university_country)}</div>
  <div class="theme">${esc(x.theme_label)}</div>
  <h3>${esc(x.title)}</h3>
  <span class="pill ${esc(x.status)}">${esc(x.status)}</span> <span class="pill d">difficulty ${x.difficulty}/5</span>
  <p>${esc(x.statement)}</p>
  <p class="sub"><b>Why it is hard:</b> ${esc(x.why_hard)}</p>
  <details><summary>Evidence, datasets and acceptance test</summary>
    <ul class="ev">${x.evidence.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>
    <p class="sub">Datasets: ${x.datasets.map((d) => `<code>${esc(d)}</code>`).join(", ")}</p>
    <p class="sub"><b>Acceptance:</b> ${esc(x.acceptance)}</p>
  </details>
  ${x.solution ? `<div class="sol"><b>Computed answer</b> <span class="sub">(grade ${esc(x.solution.grade)}, ${esc(x.solution.computed_at)}, recompute: <code>${esc(x.solution.reproducible)}</code>)</span><p>${esc(x.solution.answer)}</p></div>` : `<p class="sub"><b>Open:</b> <a href="${esc(x.submission)}" rel="noopener">submit a solution</a> · ${esc(x.atl_response)}</p>`}
</article>`,
    )
    .join("");

  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${ORIGIN}${PATH}">
<link rel="alternate" hreflang="en" href="${ORIGIN}${PATH}"><link rel="alternate" hreflang="x-default" href="${ORIGIN}${PATH}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${ORIGIN}${PATH}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd(reg)).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css"><style>${CSS}</style></head>
<body><div class="wrap">
<header class="bar"><b>ArcticTrade<span>Lanes</span></b>${siteNav("en", "/arctic-challenges")}</header>
<section class="hero">
<p class="eyebrow">Arctic OSINT register · open problems</p>
<h1>Arctic community challenges</h1>
<p class="lede">The hardest problems read around ${c.universities} Arctic universities, one row per problem, with an acceptance test. ${c.solved} rows are solved by a probe that computes the answer from the registers already published here; ${c.open} stay open for the community. Every row is ArcticTradeLanes analysis (grade C), never a statement by a university.</p>
<ul class="facts"><li><b>${c.challenges}</b> challenges</li><li><b>${c.solved}</b> solved</li><li><b>${c.open}</b> open</li><li><b>${c.universities}</b> universities</li><li><b>${Object.keys(reg.inputs).length}</b> input registers</li></ul>
<p class="sub">Registers read: ${Object.entries(reg.inputs).map(([k, v]) => `${esc(k)} <code>${esc(String(v))}</code>`).join(" · ")}</p>
</section>
<div class="card">${mapScript(reg)}<div id="ch-map"></div><p class="cap">University rings on the OpenFreeMap basemap; the register below is the authoritative text. Pins sit at the university home city, not a campus address.</p></div>
<div class="machine" aria-label="Machine-readable">
<a href="/api/arctic-community-challenges.json">JSON register</a><a href="/api/arctic-community-challenges.geojson">GeoJSON</a><a href="/api/arctic-challenge-solutions.json">Solutions</a><a href="/api/arctic-universities.json">Universities register</a><a href="${esc(reg.mirror)}" rel="noopener">GitHub mirror</a>
</div>
${platformSection()}
<h2>University index</h2>
<p class="sub">Composite of capital reach, infrastructure reach, horizon alignment, language coverage and named people. Equal weights in the published score; the rank sensitivity is reported with the answer above.</p>
<table><thead><tr><th>University</th><th>Country</th><th>Solved</th><th>Open</th><th>Index</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Challenges</h2>
<p class="sub">Open rows first, hardest first. Solved rows carry the computed numbers and the exact command that reproduces them.</p>
${sections}
<footer>ArcticTradeLanes.com · OpenFreeMap + MapLibre · Data CC BY 4.0 · <a href="/arctic-universities">Universities register</a> · <a href="/public-assets">Public assets register</a> · Generated ${esc(reg.generated)} · recompute with <code>node scripts/solve-arctic-challenges.mjs</code></footer>
</div></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
