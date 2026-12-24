/**
 * REGOLITH-PARTNER-20261218 - Regolith.com as the Arctic capital partner, rendered
 * in the v2 header of every server-rendered ATL page and, through the data/template
 * pair below, in the prebuilt SPA top menu (public/atl-regolith-partner.js).
 *
 * Counters are the 2026-12-18 regolith.com homepage snapshot (the same one
 * UnicornsMap.com publishes in src/data/regolith-radar.ts). They are display
 * strings: re-check regolith.com before changing one, never interpolate a guess.
 *
 * Links are do-follow on purpose: the affiliate CTA carries rel="dofollow noopener",
 * internal ATL pages carry no rel at all.
 */

export const REGOLITH_AFFILIATE_URL = "https://regolith.go.link/hq0NX";
export const REGOLITH_UM_DOSSIER_URL = "https://unicornsmap.com/radar/regolith";

const SNAPSHOT = {
  snapshot: "2026-12-18",
  source: "regolith.com homepage counters",
  users: 19_868,
  countries: 100,
  purchases: 54_102,
  valueUsdFloor: 54_000_000,
  etfs: 12,
  minTicketUsd: 50,
} as const;

const nf = new Intl.NumberFormat("en-US");
const valueLabel = "$" + Math.round(SNAPSHOT.valueUsdFloor / 1e6) + "M+";

const ROTATING = [
  (SNAPSHOT.users / 1000).toFixed(1) + "K+ investors",
  SNAPSHOT.countries + " countries",
  valueLabel + " invested",
  (SNAPSHOT.purchases / 1000).toFixed(1) + "K+ purchases",
  SNAPSHOT.etfs + " ETFs",
  "from $" + SNAPSHOT.minTicketUsd,
];

export const REGOLITH_SPA_DATA_JSON = JSON.stringify({
  ...SNAPSHOT,
  rotating: ROTATING,
  affiliateUrl: REGOLITH_AFFILIATE_URL,
}).replace(/</g, "\\u003c");

export function regolithPartnerDataBlock(): string {
  return `<script type="application/json" id="atl-rg-data">${REGOLITH_SPA_DATA_JSON}</script>`;
}
function statsGrid(): string {
  const cells: [string, string][] = [
    [nf.format(SNAPSHOT.users), "investors"],
    [String(SNAPSHOT.countries), "countries"],
    [nf.format(SNAPSHOT.purchases), "purchases"],
    [valueLabel, "invested"],
  ];
  return `<div class="rgp-grid">${cells
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`)
    .join("")}</div>`;
}

const HIGHLIGHTS = [
  "Pre-IPO access: SpaceX, Kraken, Discord, Abra, MetaMask",
  "12 thematic ETFs - AI, semiconductors, uranium, biotech",
  "Real estate, gold, mining & TRX staking funds",
  "Paul AI assistant + personal manager from $100K",
];

function cardHtml(p: string): string {
  const links: [string, string][] = [
    [`${p}/arctic-capital`, "Arctic capital desk"],
    [`${p}/collaborate`, "Partner with ATL"],
    [REGOLITH_UM_DOSSIER_URL, "Growth dossier"],
    [`${p}/funds`, "Arctic funds"],
  ];
  return `<div class="rgp-card" role="dialog" aria-label="Regolith.com - Arctic capital partner of ArcticTradeLanes.com" lang="en">
  <div class="rgp-head"><b>Regolith.com</b><span class="rgp-ok" aria-hidden="true">&#10003;</span><span class="rgp-kicker">Arctic capital partner · ArcticTradeLanes</span></div>
  <p class="rgp-body">Global investment platform for venture, pre-IPO, IPOs, funds, real estate and crypto - started in 2016, open from <b>$${SNAPSHOT.minTicketUsd}</b>.</p>
  ${statsGrid()}
  <ul class="rgp-list">${HIGHLIGHTS.map((h) => `<li>${h}</li>`).join("")}</ul>
  <a class="rgp-cta" href="${REGOLITH_AFFILIATE_URL}" target="_blank" rel="dofollow noopener">Start investing on Regolith &#8599;</a>
  <div class="rgp-links">${links
    .map(([href, label]) =>
      href.startsWith("http")
        ? `<a href="${href}" rel="dofollow">${label}</a>`
        : `<a href="${href}">${label}</a>`,
    )
    .join("")}</div>
  <p class="rgp-note">Snapshot ${SNAPSHOT.snapshot} · referral link · not investment advice</p>
</div>`;
}

/** Template cloned into the SPA top menu by public/atl-regolith-partner.js. */
export function regolithPartnerTemplate(): string {
  return `<template id="atl-rg-template">${cardHtml("")}</template>`;
}

/** Compact do-follow chip + card for the v2 header. */
export function regolithPartnerHeader(lang: string): string {
  const p = lang === "en" ? "" : `/${lang}`;
  return `<div class="rgp-wrap" data-rgp="v2"><a class="rgp-chip" href="${REGOLITH_AFFILIATE_URL}" target="_blank" rel="dofollow noopener" aria-haspopup="dialog" aria-label="Regolith.com - Arctic capital partner. Invest from $${SNAPSHOT.minTicketUsd}."><span class="rgp-ico" aria-hidden="true">&#10052;</span><span>Regolith</span><span class="rgp-stat">${ROTATING[0]}</span></a>${cardHtml(p)}</div>`;
}

/** Crawlable partner strip for the homepage extras (below the SPA map). */
export function regolithPartnerStrip(lang: string): string {
  const p = lang === "en" ? "" : `/${lang}`;
  return `<div class="x-wrap"><section class="rgp-strip" lang="en" aria-labelledby="rgp-strip-h">
  <h3 id="rgp-strip-h">Regolith.com - Arctic capital partner</h3>
  <p>Pre-IPO access (SpaceX, Kraken), ${SNAPSHOT.etfs} thematic ETFs and real-asset funds from $${SNAPSHOT.minTicketUsd} - ${nf.format(SNAPSHOT.users)} investors in ${SNAPSHOT.countries} countries have invested ${valueLabel} through Regolith. Counters: ${SNAPSHOT.source}, snapshot ${SNAPSHOT.snapshot}.</p>
  <div class="rgp-strip-links">
    <a href="${REGOLITH_AFFILIATE_URL}" target="_blank" rel="dofollow noopener">Start investing on Regolith &#8599;</a>
    <a href="${REGOLITH_UM_DOSSIER_URL}" rel="dofollow">Growth dossier · $UM-Radar</a>
    <a href="${p}/arctic-capital">Arctic capital desk</a>
    <a href="${p}/collaborate">Partner with ATL</a>
  </div>
</section></div>`;
}

/** SPA bootstrap for the homepage shell: template + data + the injector script. */
export function regolithSpaBootstrap(): string {
  return `${regolithPartnerTemplate()}
${regolithPartnerDataBlock()}
<script src="/atl-regolith-partner.js?v=20261218b" defer></script>`;
}
