/**
 * FUNDS-CHROME-20261218: the shell shared by /funds and every /funds/<ID> page,
 * matching the homepage's dense, map-forward design language (top bar with
 * section pills, micro-label eyebrows, a fact rail instead of plain stat boxes,
 * framed map card, sticky filter toolbar).
 *
 * Additive on purpose: it only styles and wraps what the pages already render.
 * No figure is introduced here -- every number is passed in by the caller from
 * the same dataset, registry and horizon the pages already use.
 */

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type ChromeFact = { v: string; k: string };

/**
 * The site bar. `current` marks the funds section; `trail` (fund pages) adds the
 * register / fund id as pills after the nav.
 */
export function fundsTopBar(o: { current?: "funds" | "fund"; trail?: string[] } = {}): string {
  const on = (k: "funds" | "fund") => (k === "funds" ? (o.current === "funds" || o.current === "fund") : o.current === k) ? ' class="atl-pill atl-on" aria-current="page"' : ' class="atl-pill"';
  return `<header class="atl-bar">
  <div class="atl-bar-in">
    <a class="atl-brand" href="/">ArcticTradeLanes <small>Northern Sea Route GIS OSINT</small></a>
    <nav class="atl-pills" aria-label="Sections">
      <a class="atl-pill" href="/arctic-economic-atlas">Atlas 2026-36</a>
      <a class="atl-pill" href="/people-map">People map</a>
      <a${on("funds")} href="/funds">Funds</a>
      <a class="atl-pill" href="/funds-3d">3D globe</a>
      <a class="atl-pill" href="/space">Space</a>
      <a class="atl-pill" href="/edge">Edge</a>
      <a class="atl-pill" href="/fx">FX desk</a>
      <a class="atl-pill" href="/public-assets">Public assets</a>
      <a class="atl-pill" href="/arctic-universities">Universities</a>
      <a class="atl-pill" href="/partners">Partners</a>
      ${(o.trail || []).map((t, i) => `<span class="atl-crumb" aria-hidden="${i ? "false" : "true"}">${esc(t)}</span>`).join("")}
    </nav>
    <span class="atl-badge">Static register snapshot</span>
    <a class="atl-quiet" href="/atlas/atlas.geojson">GeoJSON</a>
  </div>
</header>`;
}

/** The page hero: eyebrow trail, h1, lede and a fact rail. */
export function fundsHero(o: { eyebrow: string[]; title: string; lede: string; facts: ChromeFact[]; chips?: string[] }): string {
  return `<section class="atl-hero">
  <p class="atl-eyebrow">${o.eyebrow.map((e, i) => `${i ? '<i aria-hidden="true"></i>' : ""}<span>${esc(e)}</span>`).join("")}</p>
  <h1>${esc(o.title)}</h1>
  <p class="lede">${esc(o.lede)}</p>
  <ul class="atl-facts">${o.facts.map((f) => `<li><b>${esc(f.v)}</b><span>${esc(f.k)}</span></li>`).join("")}</ul>
  ${o.chips?.length ? `<p class="atl-chiprow">${o.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("")}</p>` : ""}
</section>`;
}

/** The header strip of the polar map card. */
export function fundsMapHead(o: { title: string; sub: string; href: string; label: string }): string {
  return `<div class="atl-maphead"><b>${esc(o.title)}</b><span>${esc(o.sub)}</span><a class="atl-ghost" href="${esc(o.href)}">${esc(o.label)} →</a></div>`;
}

/** One section heading in the homepage idiom: gold mark, label, right-hand note. */
export function fundsH2(label: string, note = ""): string {
  return `<h2 class="atl-h2">${esc(label)}${note ? `<em>${esc(note)}</em>` : ""}</h2>`;
}

/**
 * The register's bottom menu (2026-12-18): one compact nav shared by /funds and
 * every fund page -- the same sections as the top pills, so a reader who
 * reaches the end never has to scroll back up to keep going.
 */
export function fundsFooter(o: { current?: string; lang?: string; extra?: string } = {}): string {
  const l = o.lang || "en";
  const pre = l === "en" ? "" : `/${l}`;
  const on = (k: string) => (o.current === k ? ' aria-current="page"' : "");
  const link = (href: string, label: string, k?: string) => `<a href="${href}"${k ? on(k) : ""}>${label}</a>`;
  return `<footer class="top atl-foot">
  <nav class="atl-foot-nav" aria-label="Site">
    ${link(`${pre}/funds`, "Funds", "funds")}
    ${link(`${pre}/fx`, "FX desk", "fx")}
    ${link("/arctic-economic-atlas?layer=funds", "Atlas")}
    ${link("/people-map", "People map")}
    ${link("/arctic-capital", "Capital")}
    ${link(`${pre}/space`, "Space")}
    ${link(`${pre}/edge`, "Edge")}
    ${link("/public-assets", "Public assets")}
    ${link("/arctic-universities", "Universities")}
    ${link("/agents", "Agents")}
    ${link("/x402/pay", "x402")}
  </nav>
  ${o.extra || ""}
  <p class="atl-foot-line">ArcticTradeLanes.com \u00b7 Arctic GIS OSINT atlas \u00b7 figures reproduced as published, never estimated \u00b7 <a href="/api/funds.json">/api/funds.json</a> \u00b7 <a href="/data/arctic_pension_sovereign_funds.csv">CSV</a></p>
  <p class="atl-foot-line">AI stack: SubQ.ai Savant 1.4 · Zo Computer</p>
</footer>`;
}

export function fundsChromeCss(): string {
  return `
.atl-bar{border-bottom:1px solid var(--line);background:linear-gradient(180deg,#081624,#06101b)}
.atl-bar-in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:9px 18px;max-width:1280px;margin:0 auto;font-size:13px}
.atl-brand{font-weight:800;color:var(--fg);text-decoration:none;font-size:15px;white-space:nowrap}
.atl-brand small{font-weight:500;color:var(--mut);font-size:11px;letter-spacing:.07em;text-transform:uppercase}
.atl-pills{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.atl-pill{border:1px solid var(--line);border-radius:999px;padding:3px 11px;color:#b9cbdd;text-decoration:none;font-size:12.5px;white-space:nowrap;line-height:1.5}
.atl-pill:hover{border-color:#2b4a66;color:var(--fg)}
.atl-pill.atl-on{border-color:var(--gold);color:var(--gold);background:rgba(253,224,71,.08)}
.atl-crumb{font-size:12px;color:var(--mut);white-space:nowrap}
.atl-badge{background:var(--gold);color:#07121f;font-weight:700;border-radius:5px;padding:2px 8px;font-size:11.5px;letter-spacing:.02em;white-space:nowrap}
.atl-quiet{margin-left:auto;color:var(--acc);text-decoration:none;font-size:12.5px;white-space:nowrap}
.atl-hero{padding:26px 0 6px}
.atl-eyebrow{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);font-weight:600}
.atl-eyebrow i{display:inline-block;width:26px;height:1px;background:#2b4a66}
.atl-eyebrow span:first-child{color:var(--gold)}
.atl-facts{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 4px;padding:0}
.atl-facts li{min-width:132px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#0c1c2e,#0a1727)}
.atl-facts b{display:block;font-size:20px;color:var(--gold);font-variant-numeric:tabular-nums;line-height:1.15}
.atl-facts span{display:block;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.atl-facts.atl-facts-sm li{min-width:104px;padding:6px 10px}
.atl-facts.atl-facts-sm b{font-size:16px}
.atl-chiprow{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}.atl-jump{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 2px}
.atl-jump a{font-size:12.5px;color:#b9cbdd;text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:4px 12px;background:#081726}
.atl-jump a:hover{border-color:#2b4a66;color:var(--fg)}
.atl-maphead{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px;padding:10px 14px;border-bottom:1px solid var(--line);background:#081828}
.atl-maphead b{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#a9cbe8}
.atl-maphead span{font-size:12px;color:var(--mut)}
.atl-maphead a{margin-left:auto}
.atl-ghost{font-size:13px;text-decoration:none;white-space:nowrap}
@media (min-width:1100px){.pm-figure .pm-svg{max-width:800px;margin:0 auto;display:block}}
.atl-h2{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#cfe0ee;border-bottom:1px solid var(--line);padding:0 0 8px;margin:34px 0 10px}
.atl-h2::before{content:"";width:8px;height:8px;background:var(--gold);display:inline-block;transform:rotate(45deg);flex:none}
.atl-h2 em{margin-left:auto;font-style:normal;font-size:12px;letter-spacing:.02em;text-transform:none;color:var(--mut);font-weight:400}
.atl-toolbar{position:sticky;top:0;z-index:20;background:rgba(7,18,31,.92);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);margin:14px 0;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.atl-count{margin-left:auto;align-self:center;font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}
#list .card{transition:border-color .18s ease,box-shadow .18s ease}
#list .card:hover{border-color:#2b4a66;box-shadow:0 8px 22px rgba(0,0,0,.25)}
#list .card[data-cls]{border-left:3px solid var(--c,#18324d)}
#list .card[data-cls=sovereign]{--c:#fde047}#list .card[data-cls=pension]{--c:#7cc8ff}#list .card[data-cls=insurance]{--c:#f472b6}
.aul{display:block;height:4px;border-radius:999px;background:#0f2236;margin-top:6px;overflow:hidden}
.aul span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#7cc8ff,#fde047)}
.atl-hero.atl-hero-fund{padding:18px 16px 14px;background:radial-gradient(120% 160% at 100% 0%,rgba(253,224,71,.07),transparent 46%),linear-gradient(180deg,#0c1c2e,#081522);border:1px solid var(--line);border-left:3px solid var(--c,#fde047);border-radius:12px;margin:18px 0 6px}
.atl-hero-fund .atl-eyebrow{margin-bottom:6px}
.atl-kpis{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0;padding:0}
.atl-kpis li{border:1px solid var(--line);border-radius:999px;padding:4px 11px;font-size:12.5px;color:#c9d8e6;background:#0a1827}
.atl-kpis b{color:var(--gold);font-variant-numeric:tabular-nums}
.c-alpha .meta bdi{unicode-bidi:isolate}
@media (hover:none){
.atl-pill:hover{border-color:var(--line);color:#b9cbdd}
#list .card:hover{border-color:var(--line);box-shadow:none}
}
.atl-foot{margin-top:26px;border-top:1px solid var(--line);padding-top:14px}
.atl-foot-nav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;margin:0 0 10px}
.atl-foot-nav a{color:#b9cbdd;text-decoration:none;border-bottom:1px dotted transparent;padding-bottom:1px}
.atl-foot-nav a:hover{color:var(--fg);border-bottom-color:#2b4a66}
.atl-foot-nav a[aria-current]{color:var(--gold);border-bottom-color:var(--gold)}
.atl-foot-line{font-size:12px;color:var(--mut);margin:6px 0 0}
.atl-foot-line a{color:var(--acc)}
@media (pointer:coarse){.atl-foot-nav a{min-height:44px;display:inline-flex;align-items:center}.atl-pill,.atl-quiet,.atl-ghost{min-height:44px;display:inline-flex;align-items:center}}
@media (max-width:640px){
.atl-bar-in{padding:8px 12px;gap:6px 10px}
.atl-badge{display:none}
.atl-pills{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;min-width:0;width:100%}
.atl-pills::-webkit-scrollbar{display:none}
.atl-pill,.atl-crumb{flex:0 0 auto}
.atl-toolbar{position:static}
}
`;
}
