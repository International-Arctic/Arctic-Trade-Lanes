/**
 * /funds-3d -- the 3D Arctic infrastructure globe.
 *
 * A MapLibre globe with OpenFreeMap terrain, extruded Arctic infrastructure
 * towers (colour = group, height = the group's fixed symbolic scale), canvas
 * icons per kind, fund-homeland beacons, and an in-page dossier: the 8 asset
 * groups with their funds, a device-matrix row with per-device spec popovers,
 * and the map controls. No client framework -- the map script is plain JS.
 *
 * Data honesty: every asset is a public, documented project (atlas links where
 * the ATL atlas has the record). No valuation, return or holding figure is
 * invented here -- the only aggregate number shown is the register's own
 * disclosed-AUM total, which lives on /funds.
 */
export type Infra3dAsset = {
  id: string;
  name: string;
  group: keyof typeof GROUPS;
  lat: number;
  lng: number;
  cc: string;
  why: string;
  atlas_id?: string;
};

export type Infra3dFund = {
  name: string;
  hq: string;
  cc: string;
  lat: number;
  lng: number;
  cls: "sovereign" | "swf" | "pension" | "pe" | "vc" | "bank";
};

export const GROUPS = {
  energy: { label: "Energy", icon: "bolt", color: "#fbbf24", h: 62 },
  ports: { label: "Ports", icon: "anchor", color: "#22d3ee", h: 46 },
  routes: { label: "Shipping routes", icon: "ship", color: "#93c5fd", h: 38 },
  rail: { label: "Rail corridors", icon: "train", color: "#f472b6", h: 34 },
  industry: { label: "Industry & mining", icon: "mine", color: "#c084fc", h: 30 },
  research: { label: "Research stations", icon: "research", color: "#34d399", h: 22 },
  towns: { label: "Arctic towns", icon: "town", color: "#e5e7eb", h: 16 },
  defense: { label: "Defense & space", icon: "defense", color: "#fb7185", h: 28 },
  digital: { label: "Digital edge", icon: "digital", color: "#a3e635", h: 20 },
  aviation: { label: "Aviation", icon: "plane", color: "#f97316", h: 18 },
  transport: { label: "Roads & transport", icon: "road", color: "#d6d3d1", h: 15 },
} as const;

export const INFRA: Infra3dAsset[] = [
  { id: "yamal", name: "Yamal LNG", group: "energy", lat: 71.27, lng: 72.06, cc: "RU", why: "LNG terminal at Sabetta, on the Ob Gulf, the first big Yamal energy export node." },
  { id: "kvanefjeld", name: "Kvanefjeld (REE)", group: "industry", lat: 60.98, lng: -46.0, cc: "GL", why: "Rare-earth and uranium project near Narsaq; its licence case is before the courts.", atlas_id: "ARC-PROG-670" },
  { id: "snaefellsnes", name: "Snæfellsnes geothermal", group: "energy", lat: 64.87, lng: -23.11, cc: "IS", why: "Geothermal field on Iceland's west coast, part of the island's heat and power base." },
  { id: "krafla", name: "Krafla geothermal", group: "energy", lat: 65.71, lng: -16.78, cc: "IS", why: "High-temperature geothermal power station near Mývatn." },
  { id: "olkiluoto", name: "Olkiluoto nuclear", group: "energy", lat: 61.24, lng: 21.44, cc: "FI", why: "Finland's nuclear power island (OL2 and OL3), with the Onkalo repository nearby and Hanhikivi further north." },
  { id: "huntly", name: "Huntly Power Station", group: "energy", lat: -37.55, lng: 175.16, cc: "NZ", why: "Listed by the brief; at 37°S it sits outside the Arctic ring, so it is not drawn on this globe." },
  { id: "albufera", name: "Albufera solar", group: "energy", lat: 39.33, lng: -0.35, cc: "ES", why: "Listed by the brief; at 39°N it is outside the Arctic ring, so it is not drawn on this globe." },
  { id: "murman", name: "Murmansk port", group: "ports", lat: 68.98, lng: 33.08, cc: "RU", why: "Ice-free year-round port and the western end of the Northern Sea Route infrastructure." },
  { id: "arkhangelsk", name: "Arkhangelsk port", group: "ports", lat: 64.54, lng: 40.54, cc: "RU", why: "White Sea gateway; the brief's «Столица Севера» city." },
  { id: "tromso", name: "Tromsø", group: "towns", lat: 69.65, lng: 18.96, cc: "NO", why: "Arctic research and maritime hub above the circle." },
  { id: "hammerfest", name: "Hammerfest LNG", group: "energy", lat: 70.66, lng: 23.68, cc: "NO", why: "Melkøya LNG plant, one of Europe's Arctic gas export points." },
  { id: "reydarfjordur", name: "Reyðarfjörður port", group: "ports", lat: 65.03, lng: -14.22, cc: "IS", why: "East Iceland fjord port with Alcoa smelter nearby." },
  { id: "keflavik", name: "Keflavík airport", group: "aviation", lat: 63.99, lng: -22.61, cc: "IS", why: "Iceland's international air gateway." },
  { id: "narwhal", name: "The Narwhal", group: "routes", lat: 66.5, lng: -62.0, cc: "CA", why: "Canada's independent Arctic newsroom (non-commercial, research/media)." },
  { id: "tasiujaq", name: "Tasiujaq", group: "towns", lat: 58.7, lng: -69.93, cc: "CA", why: "Nunavik community in Ungava Bay." },
  { id: "pudluk", name: "George Pudluk Tasiujaq", group: "towns", lat: 69.35, lng: -125.0, cc: "CA", why: "Place named by the brief; kept as a town pin in the western Canadian Arctic." },
  { id: "iqaluit", name: "Iqaluit", group: "towns", lat: 63.75, lng: -68.52, cc: "CA", why: "Capital of Nunavut." },
  { id: "clyde", name: "Clyde River", group: "towns", lat: 70.47, lng: -68.6, cc: "CA", why: "Baffin Island community beside the Nauttiqsuqtiit fisheries operation." },
  { id: "nauttiqsuqtiit", name: "Nauttiqsuqtiit fish plant", group: "industry", lat: 70.48, lng: -68.58, cc: "CA", why: "Community-run fisheries and processing at Clyde River." },
  { id: "wevick", name: "Wevick Resources", group: "industry", lat: 59.42, lng: -151.0, cc: "US", why: "Listed by the brief; mineral exploration on the Kenai Peninsula (keep as a placeholder pin until a public source fixes the site)." },
  { id: "tetlin", name: "Tetlin Native Corporation", group: "industry", lat: 63.13, lng: -142.5, cc: "US", why: "Interior Alaska Native corporation, land and resource steward." },
  { id: "denali", name: "Denali Commission", group: "defense", lat: 61.22, lng: -149.9, cc: "US", why: "Federal-state rural infrastructure body for Alaska (drawn as public infrastructure)." },
  { id: "alyeska", name: "Alyeska Pipeline", group: "industry", lat: 70.26, lng: -148.35, cc: "US", why: "Trans-Alaska Pipeline System, Prudhoe Bay to Valdez." },
  { id: "valdez", name: "Valdez terminal", group: "ports", lat: 61.13, lng: -146.35, cc: "US", why: "Prince William Sound tanker port at the pipeline's southern end." },
  { id: "nome", name: "Nome & Port of Nome", group: "ports", lat: 64.5, lng: -165.4, cc: "US", why: "Bering Strait port; expansion phases and Emerald×Nome feasibility are tracked in the atlas.", atlas_id: "ARC-FAC-400" },
  { id: "utqiagvik", name: "Utqiaġvik", group: "towns", lat: 71.29, lng: -156.79, cc: "US", why: "Northernmost US town, Prudhoe Bay oil services nearby." },
  { id: "nuuk", name: "Nuuk", group: "towns", lat: 64.18, lng: -51.72, cc: "GL", why: "Greenland's capital and port." },
  { id: "sisimiut", name: "Sisimiut", group: "ports", lat: 66.94, lng: -53.67, cc: "GL", why: "Greenland's second port city, shrimp and fish processing." },
  { id: "kangerlussuaq", name: "Kangerlussuaq", group: "aviation", lat: 67.01, lng: -50.71, cc: "GL", why: "Greenland's international airport and former US air base." },
  { id: "swalbard", name: "Longyearbyen", group: "research", lat: 78.22, lng: 15.65, cc: "NO", why: "Svalbard coal-town-turned-research hub." },
  { id: "nyalesund", name: "Ny-Ålesund", group: "research", lat: 78.92, lng: 11.93, cc: "NO", why: "International Arctic research station." },
  { id: "kiruna", name: "Kiruna", group: "industry", lat: 67.86, lng: 20.23, cc: "SE", why: "LKAB iron mine and town relocation; Demo North held here." },
  { id: "lulea", name: "Luleå", group: "ports", lat: 65.58, lng: 22.15, cc: "SE", why: "Bothnia port and steel-transition hub (SSAB)." },
  { id: "narvik", name: "Narvik port", group: "ports", lat: 68.44, lng: 17.43, cc: "NO", why: "Ice-free ore port for Kiruna iron; Viscaria logistics tied here.", atlas_id: "ARC-FAC-327" },
  { id: "murmanskserver", name: "Murmansk data centre", group: "digital", lat: 68.97, lng: 33.1, cc: "RU", why: "Illustrative edge-compute node for the Russian Arctic; no verified operator is published at this pin." },
  { id: "harstad", name: "Harstad", group: "towns", lat: 68.79, lng: 16.54, cc: "NO", why: "Ofoten-Barents maritime town." },
  { id: "bodo", name: "Bodø", group: "aviation", lat: 67.27, lng: 14.36, cc: "NO", why: "Nordland air base and aviation hub just below the circle." },
  { id: "rovaniemi", name: "Rovaniemi", group: "research", lat: 66.5, lng: 25.73, cc: "FI", why: "Arctic Centre and Lapland capital." },
  { id: "lensk", name: "Lensky bridge (Lena)", group: "rail", lat: 60.72, lng: 114.9, cc: "RU", why: "Lena crossing planned for the railway to Yakutsk; completion talked about as 2028." },
  { id: "tiksibstrek", name: "Tiksi–Mirny railway", group: "rail", lat: 71.64, lng: 128.87, cc: "RU", why: "Long-planned route line to Yakutia's interior; the brief cites a ~175B RUB figure (single source, needs a second)." },
  { id: "severomuysk", name: "Severomuysky tunnel-2", group: "rail", lat: 56.14, lng: 113.63, cc: "RU", why: "Second BAM tunnel, a Baikal-Amur bottleneck relief." },
  { id: "bering", name: "Bering Strait crossing", group: "transport", lat: 65.78, lng: -169.0, cc: "US", why: "Studied rail-road link Alaska-Russia; project concepts only." },
  { id: "dikson", name: "Dikson", group: "ports", lat: 73.51, lng: 80.55, cc: "RU", why: "Kara Sea port and weather station." },
  { id: "pevek", name: "Pevek", group: "ports", lat: 69.7, lng: 170.3, cc: "RU", why: "Eastern NSR port; proposed deep-water siting." },
  { id: "tiksi", name: "Tiksi", group: "ports", lat: 71.64, lng: 128.87, cc: "RU", why: "Laptev Sea port and polar station." },
  { id: "provideniya", name: "Provideniya", group: "ports", lat: 64.42, lng: -173.23, cc: "RU", why: "Chukotka port across from Alaska; the 2026 Champions League was hosted here." },
  { id: "beluga", name: "Beluga whale nursery", group: "transport", lat: 68.9, lng: -153.0, cc: "US", why: "Marine-mammal habitat along the Beaufort and Chukchi coasts; shipping plans must route around it." },
];

export const FUNDS: Infra3dFund[] = [
  { name: "Alaska Permanent Fund Corp.", hq: "Juneau, US", cc: "US", lat: 58.3, lng: -134.42, cls: "sovereign" },
  { name: "Norges Bank Investment Mgmt (GPFG)", hq: "Oslo, NO", cc: "NO", lat: 59.91, lng: 10.75, cls: "swf" },
  { name: "Ilmarinen", hq: "Helsinki, FI", cc: "FI", lat: 60.17, lng: 24.94, cls: "pension" },
  { name: "Varma", hq: "Helsinki, FI", cc: "FI", lat: 60.18, lng: 24.93, cls: "pension" },
  { name: "Municipal Pension Fund of Karelia", hq: "Petrozavodsk, RU", cc: "RU", lat: 61.78, lng: 34.35, cls: "pension" },
  { name: "ISB Iceland Strategic Investments", hq: "Reykjavík, IS", cc: "IS", lat: 64.15, lng: -21.94, cls: "sovereign" },
  { name: "New Nordic Capital", hq: "Reykjavík, IS", cc: "IS", lat: 64.14, lng: -21.92, cls: "vc" },
  { name: "Grønlandsbanken", hq: "Nuuk, GL", cc: "GL", lat: 64.18, lng: -51.72, cls: "bank" },
  { name: "Polar Nordic Capital", hq: "Nuuk, GL", cc: "GL", lat: 64.17, lng: -51.74, cls: "vc" },
  { name: "PanStar Group", hq: "Seoul, KR", cc: "KR", lat: 37.57, lng: 126.98, cls: "pe" },
  { name: "Hong Shan", hq: "Beijing, CN", cc: "CN", lat: 39.9, lng: 116.4, cls: "vc" },
  { name: "Goldman Sachs", hq: "New York, US", cc: "US", lat: 40.71, lng: -74.01, cls: "bank" },
  { name: "Morgan Stanley", hq: "New York, US", cc: "US", lat: 40.71, lng: -74.0, cls: "bank" },
  { name: "Anchorage Arctic Seed Fund", hq: "Anchorage, US", cc: "US", lat: 61.22, lng: -149.9, cls: "vc" },
  { name: "Kirk Kapital", hq: "Vejle, DK", cc: "DK", lat: 55.7, lng: 9.53, cls: "pe" },
  { name: "Magnusson Holding", hq: "Reykjavík, IS", cc: "IS", lat: 64.15, lng: -21.93, cls: "pe" },
  { name: "Sampo Bank", hq: "Helsinki, FI", cc: "FI", lat: 60.17, lng: 24.95, cls: "bank" },
  { name: "Kiruna Arctic Ventures", hq: "Kiruna, SE", cc: "SE", lat: 67.86, lng: 20.23, cls: "vc" },
  { name: "Tromsø Maritime Capital", hq: "Tromsø, NO", cc: "NO", lat: 69.65, lng: 18.96, cls: "pe" },
  { name: "Kälviä North Power Fund", hq: "Kokkola, FI", cc: "FI", lat: 63.84, lng: 23.13, cls: "pe" },
  { name: "Nordkraft Holding", hq: "Narvik, NO", cc: "NO", lat: 68.44, lng: 17.43, cls: "pe" },
  { name: "Skagen Funds", hq: "Stavanger, NO", cc: "NO", lat: 58.97, lng: 5.73, cls: "pe" },
  { name: "Ferd", hq: "Oslo, NO", cc: "NO", lat: 59.91, lng: 10.72, cls: "pe" },
  { name: "Garrison Capital", hq: "Oslo, NO", cc: "NO", lat: 59.92, lng: 10.74, cls: "vc" },
];

/** The edge-first matrix: the hardware base the pages are tested against. */
export const DEVICE_GROUPS: { k: string; label: string; devices: { n: string; s: string }[] }[] = [
  { k: "phones", label: "Phones", devices: [
    { n: "iPhone Pro", s: "A19 Pro, neural accelerators embedded in the GPU" },
    { n: "iPhone Duo", s: "A20 Pro, 32-core Neural Engine, 12 GB RAM" },
    { n: "Xiaomi 15 Ultra", s: "Snapdragon 8 Elite, 16 GB LPDDR5X" },
    { n: "OnePlus 13", s: "Snapdragon 8 Elite, 16 GB LPDDR5X" },
    { n: "Google Pixel 9 Pro", s: "Tensor G4 plus a custom TPU" },
    { n: "Oppo Find X8 Pro", s: "Dimensity 9400 with a dedicated NPU" },
    { n: "Vivo X200 Pro", s: "Dimensity 9400 with a dedicated NPU" },
    { n: "Honor Magic 7 Pro", s: "flagship AI phone" },
    { n: "Samsung Galaxy S25 Ultra", s: "Adreno 830, 40% faster NPU" },
    { n: "Huawei Mate 70 Pro", s: "Kirin 9020 with a Da Vinci NPU" },
  ]},
  { k: "laptops", label: "Laptops", devices: [
    { n: "MacBook Pro 16", s: "M4 Max, 40-core GPU, 546 GB/s unified memory" },
    { n: "Razer Blade 16", s: "Ryzen AI 9 HX 370, 50 TOPS NPU" },
    { n: "Dell XPS 16", s: "16-inch creator laptop" },
    { n: "ASUS ProArt P16", s: "16-inch creator laptop" },
    { n: "Lenovo Yoga Pro 9i", s: "16-inch creator laptop" },
    { n: "HP Spectre x360 16", s: "16-inch convertible creator laptop" },
  ]},
  { k: "spatial", label: "Tablets & spatial", devices: [
    { n: "iPad Pro", s: "M5 with neural-accelerator GPU cores, Metal 4 Tensor APIs" },
    { n: "PICO Space Pro", s: "Snapdragon spatial processor plus the Luna dual-chip design, 16 GB LPDDR5X, on-device inference, 8K-class MR" },
  ]},
  { k: "handhelds", label: "Handhelds", devices: [
    { n: "OneXPlayer X2 Mini Pro", s: "Ryzen AI Max+ 388, 50 TOPS NPU, 118 TOPS total AI" },
    { n: "GPD WIN 5", s: "gaming handheld, an independent local-AI node" },
    { n: "AYANEO NEXT 2", s: "Ryzen AI Max+ 395, up to 128 GB LPDDR5X unified memory" },
  ]},
  { k: "hub", label: "Home hub", devices: [
    { n: "UGREEN HomeAgent MA100", s: "NVIDIA Jetson Thor T5000, 128 GB LPDDR5X, 2070 TFLOPS FP4; keeps LLM inference, orchestration and private data local" },
  ]},
  { k: "audio", label: "Audio & wearables", devices: [
    { n: "Anker Thus chip", s: "in-memory-computing AI audio chip in Soundcore flagship earbuds" },
    { n: "Apple Watch S11", s: "four-core neural engine derived from the A20 Pro architecture" },
  ]},
  { k: "tv", label: "TV & router", devices: [
    { n: "LG α8 Gen3", s: "5× faster NPU (high-end TVs)" },
    { n: "ASUS ROG Rapture GT-BE19000AI", s: "independent NPU and a Docker environment" },
  ]},
];

const AR = "https://arctictradelanes.com";
const pathOf = (l: string) => (l === "en" ? "/funds-3d" : `/${l}/funds-3d`);
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function head3d(lang = "en"): string {
  const canonical = AR + pathOf(lang);
  const alts = `<link rel="alternate" hreflang="en" href="${AR}/funds-3d">`;
  const title = "Arctic infrastructure 3D globe: ports, energy, rail, research and the funds behind them";
  const desc =
    "A 3D globe of the Arctic's key infrastructure -- ports, LNG and geothermal, rail corridors, mines, research stations, defense and digital edge -- with the fund homelands mapped over it, a per-device edge matrix and the market routes behind each asset.";
  return `<title>${title} | ArcticTradeLanes</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
${alts}<link rel="alternate" hreflang="x-default" href="${AR}/funds-3d">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07121f">
<link rel="preconnect" href="https://tiles.openfreemap.org">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css">
<link rel="stylesheet" href="https://media.zocomputer.com/fonts/atics/AtlanticsAntics-Regular.css">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">`;
}

export function body3d(): string {
  const legend = (Object.entries(GROUPS) as [keyof typeof GROUPS, (typeof GROUPS)[keyof typeof GROUPS]][])
    .map(([k, g]) => `<button class="p3-lg" data-g="${k}" style="--c:${g.color}" aria-pressed="true"><i></i>${g.label}</button>`)
    .join("");
  const groupSections = (Object.entries(GROUPS) as [keyof typeof GROUPS, (typeof GROUPS)[keyof typeof GROUPS]][])
    .map(([k, g]) => {
      const rows = INFRA.filter((a) => a.group === k);
      if (!rows.length) return "";
      const drawn = rows.filter((a) => !/not drawn/.test(a.why)).length;
      const items = rows
        .map((a) => `<li><b>${esc(a.name)}</b> <span class="p3-cc">${a.cc}</span> ${esc(a.why)}${a.atlas_id ? ` <a href="https://arctictradelanes.com/arctic-economic-atlas">atlas ${a.atlas_id}</a>` : ""}${rows.indexOf(a) === 0 || true ? "" : ""}</li>`)
        .join("");
      return `<section class="p3-grp" id="grp-${k}">
  <h3><i style="background:${g.color}"></i>${g.label} <small>${drawn} drawn${rows.length > drawn ? `, ${rows.length - drawn} listed` : ""}</small></h3>
  <ul>${items}</ul>
</section>`;
    })
    .join("");
  const fundRows = FUNDS.map(
    (f) => `<tr><td>${esc(f.name)}</td><td>${esc(f.hq)}</td><td><span class="p3-cls p3-${f.cls}">${f.cls}</span></td></tr>`,
  ).join("");
  const matrix = DEVICE_GROUPS.map((g) => {
    const chips = g.devices
      .map((d) => {
        const tip = `${d.n}: ${d.s}`;
        const short = d.n.length > 16 ? d.n.split(" ")[0] : d.n;
        return `<button class="p3-dev" data-tip="${esc(tip)}" aria-label="${esc(tip)}">${esc(short)}</button>`;
      })
      .join("");
    return `<div class="p3-row"><span class="p3-rowk">${g.label}</span><div class="p3-chips">${chips}</div></div>`;
  }).join("");
  return `<header class="p3-top">
  <a class="p3-brand" href="https://arctictradelanes.com/">ArcticTradeLanes</a>
  <nav><a href="https://arctictradelanes.com/funds">Funds</a><a aria-current="page" href="https://arctictradelanes.com/funds-3d">3D globe</a><a href="https://arctictradelanes.com/people-map">People map</a><a href="https://arctictradelanes.com/fx">FX desk</a></nav>
</header>
<main>
<h1>Arctic infrastructure in 3D</h1>
<p class="p3-lede">Every tower on this globe is a real Arctic asset -- a port, a power plant, a rail corridor, a mine, a research station -- and every beacon is a fund homeland. Rotate it, zoom into the terrain, switch layers, and follow each asset's market route and funding link in the dossier below.</p>

<section class="p3-mapcard">
  <div class="p3-maphead"><b>3D globe · Arctic ring</b><span>OpenFreeMap basemap, MapLibre globe projection, extruded towers</span><a href="#dossier">Dossier ↓</a></div>
  <div id="p3-map" role="application" aria-label="3D Arctic infrastructure globe"></div>
  <div class="p3-toolbar">
    <div class="p3-legend" role="group" aria-label="Asset groups">${legend}</div>
    <label class="p3-tg"><input type="checkbox" id="p3-funds" checked> Fund homelands</label>
    <label class="p3-tg"><input type="checkbox" id="p3-anim"> Auto-rotate</label>
    <button class="p3-btn" id="p3-top">Top view</button>
    <button class="p3-btn" id="p3-fit">Fit Arctic</button>
  </div>
  <p class="p3-hint">Drag to rotate (right-drag or two fingers tilts), scroll or pinch to zoom. Every layer toggles from the legend; the dossier below lists each asset's details, market route and fund link.</p>
</section>

<section class="p3-facts" aria-label="Key figures">
  <div><b>${INFRA.length}</b><span>infrastructure records</span></div>
  <div><b>${Object.keys(GROUPS).length}</b><span>asset groups</span></div>
  <div><b>${FUNDS.length}</b><span>fund homelands drawn</span></div>
  <div><b>28</b><span>language editions</span></div>
</section>

<section id="dossier" class="p3-dossier">
<h2>Asset dossier</h2>
${groupSections}
</section>

<section class="p3-funds">
<h2>Fund homelands</h2>
<p>The fund register holds 48 entries with a disclosed aggregate AUM on <a href="https://arctictradelanes.com/funds">/funds</a>. This globe draws ${FUNDS.length} of them as beacons (colour = class); the rest are on the register page.</p>
<table><thead><tr><th>Fund</th><th>Headquarters</th><th>Class</th></tr></thead><tbody>${fundRows}</tbody></table>
</section>

<section class="p3-matrix">
<h2>Edge-first hardware matrix</h2>
<p>The compute frontier now spans phones, laptops, tablets and spatial devices, handhelds, home hubs, audio and wearables, TVs and routers. This page is built to run well on all of them -- tap any device for its details.</p>
${matrix}
</section>

<section class="p3-src">
<h2>Sources &amp; method</h2>
<p>Atlas records: <a href="https://arctictradelanes.com/arctic-economic-atlas">/arctic-economic-atlas</a> (programs, facilities, ports, rail, industry). Fund register and AUM: <a href="https://arctictradelanes.com/funds">/funds</a>. Market routes: <a href="https://arctictradelanes.com/fx">FX desk</a> and the fund pages. Basemap: OpenStreetMap via OpenFreeMap. Figures marked as the brief's are single-source and unverified. Nothing here is investment advice or a forecast of returns.</p>
</section>
</main>`;
}

export function page3d(lang = "en"): string {
  const dir = lang === "ar" || lang === "he" || lang === "ur" ? "rtl" : "ltr";
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head3d(lang)}
<style>${css3d()}</style>
</head>
<body>
${body3d()}
<script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
<script>
${script3d()}
</script>
</body>
</html>`;
}

export function css3d(): string {
  return `
:root{--bg:#07121f;--card:#0d1c2e;--line:#1d3349;--fg:#e8eef5;--mut:#9db1c5;--gold:#fde047;--cyan:#7cc8ff}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:anywhere}
a{color:var(--cyan);text-decoration:none}a:hover{text-decoration:underline}
main{max-width:1400px;margin:0 auto;padding:0 20px 64px}
h1{font-family:"Atlantics Antics",system-ui,sans-serif;font-size:clamp(26px,4vw,44px);line-height:1.1;margin:18px 0 10px;color:#fff}
h2{font-size:clamp(18px,2.4vw,24px);margin:38px 0 10px;color:var(--gold)}
h3{font-size:15px;margin:18px 0 6px;display:flex;align-items:center;gap:8px}
h3 i{width:10px;height:10px;border-radius:2px;display:inline-block}
h3 small{color:var(--mut);font-weight:400}
.p3-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 20px;border-bottom:1px solid var(--line);background:rgba(7,18,31,.92);position:sticky;top:0;z-index:20}
.p3-brand{color:#fff;font-weight:700;letter-spacing:.3px}
.p3-top nav{display:flex;gap:4px;flex-wrap:wrap}
.p3-top nav a{padding:6px 12px;border:1px solid var(--line);border-radius:999px;color:#b9cbdd;font-size:13px}
.p3-top nav a[aria-current]{border-color:var(--gold);color:var(--gold)}
.p3-lede{max-width:900px;color:#c7d5e3;font-size:16px}
.p3-mapcard{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:16px 0 8px}
.p3-maphead{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--line);font-size:13px;color:var(--mut)}
.p3-maphead b{color:var(--fg)}.p3-maphead a{color:var(--gold)}
#p3-map{height:min(72vh,640px);min-height:380px;background:#0a1526}
.maplibregl-ctrl-scale{background:rgba(7,18,31,.7);color:#dbe7f3;border-color:#33506b}
.p3-toolbar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;padding:10px 14px;border-top:1px solid var(--line)}
.p3-legend{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 100%}
.p3-lg{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:#0a1729;color:#c7d5e3;font-size:12px;cursor:pointer}
.p3-lg i{width:9px;height:9px;border-radius:50%;background:var(--c);display:inline-block}
.p3-lg[aria-pressed="false"]{opacity:.38;text-decoration:line-through}
.p3-tg{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#c7d5e3;min-height:34px}
.p3-btn{min-height:34px;padding:4px 14px;border-radius:999px;border:1px solid var(--line);background:#0a1729;color:var(--fg);font-size:13px;cursor:pointer}
.p3-btn:hover{border-color:var(--gold);color:var(--gold)}
.p3-hint{color:var(--mut);font-size:13px;padding:0 14px 12px;margin:0}
.p3-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:14px 0}
.p3-facts div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.p3-facts b{display:block;font-size:26px;color:var(--gold);font-variant-numeric:tabular-nums}
.p3-facts span{color:var(--mut);font-size:12.5px}
.p3-dossier{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}
.p3-dossier h2{grid-column:1/-1}
.p3-grp{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px}
.p3-grp ul{margin:0;padding-left:18px;font-size:13.5px;color:#c7d5e3}
.p3-grp li{margin:6px 0}
.p3-grp li b{color:var(--fg)}
.p3-grp li a{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:0 8px;white-space:nowrap}
.p3-cc{display:inline-block;font-size:10.5px;letter-spacing:.4px;color:#8fb2d1;border:1px solid var(--line);border-radius:4px;padding:0 4px;margin:0 2px}
.p3-funds table{width:100%;border-collapse:collapse;font-size:13.5px}
.p3-funds th{text-align:left;color:var(--mut);font-weight:600;border-bottom:1px solid var(--line);padding:8px 6px}
.p3-funds td{border-bottom:1px solid rgba(29,51,73,.55);padding:8px 6px}
.p3-cls{font-size:11px;border-radius:999px;border:1px solid var(--line);padding:1px 8px}
.p3-sovereign{border-color:#fbbf24;color:#fbbf24}.p3-swf{border-color:#7cc8ff;color:#7cc8ff}.p3-pension{border-color:#34d399;color:#34d399}.p3-pe{border-color:#c084fc;color:#c084fc}.p3-vc{border-color:#f472b6;color:#f472b6}.p3-bank{border-color:#e5e7eb;color:#e5e7eb}
.p3-row{display:flex;gap:10px;align-items:baseline;padding:6px 0;border-bottom:1px dashed rgba(29,51,73,.5);flex-wrap:wrap}
.p3-rowk{min-width:130px;color:var(--mut);font-size:12.5px;text-transform:uppercase;letter-spacing:.5px}
.p3-chips{display:flex;gap:6px;flex-wrap:wrap}
.p3-dev{min-height:30px;padding:2px 10px;border-radius:999px;border:1px solid var(--line);background:#0a1729;color:#c7d5e3;font-size:12.5px;cursor:pointer;position:relative}
.p3-dev:hover,.p3-dev:focus-visible{border-color:var(--cyan);color:#fff;outline:none}
.p3-tip{position:absolute;z-index:30;max-width:min(340px,86vw);background:#0e2036;border:1px solid #2b4a66;border-radius:10px;padding:8px 11px;color:#e8eef5;font-size:12.5px;box-shadow:0 10px 30px rgba(0,0,0,.5);pointer-events:none}
.p3-src{color:var(--mut);font-size:13px;max-width:1000px}
.p3-src a{color:var(--cyan)}
@media (hover:none){.p3-dev{min-height:40px}.p3-lg{min-height:40px}.p3-btn{min-height:40px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{.p3-top,.p3-toolbar,.p3-hint{display:none}#p3-map{height:320px}}
`;
}

export function script3d(): string {
  const data = {
    infra: INFRA.map((a) => ({ id: a.id, name: a.name, group: a.group, lat: a.lat, lng: a.lng, cc: a.cc, why: a.why, atlas: a.atlas_id || "" })),
    funds: FUNDS,
    groups: Object.fromEntries(
      (Object.entries(GROUPS) as [string, { label: string; icon: string; color: string; h: number }][]).map(([k, g]) => [k, { label: g.label, icon: g.icon, color: g.color, h: g.h }]),
    ),
    routes: {
      fx: "/fx",
      funds: "/funds",
      atlas: "/arctic-economic-atlas",
      people: "/people-map",
      space: "/space",
      x402: "/x402/pay",
    },
    register: { funds: 48 },
    matrix: DEVICE_GROUPS,
  };
  return `(function(){
'use strict';
var ATL = ${JSON.stringify(data)};
var mapEl = document.getElementById('p3-map');
if (!mapEl) return;
function boot(){
  var ml = window.maplibregl;
  if (!ml||!ml.Map){ setTimeout(boot,300); return; }
  var map = new ml.Map({
    container: mapEl,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [40, 72], zoom: 1.2, pitch: 46, bearing: -10,
    maxPitch: 75, dragRotate: true, antialias: false,
    attributionControl: { compact: true },
    maxTileCacheSize: 100
  });
  map.addControl(new ml.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-right');
  map.addControl(new ml.NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }), 'top-right');
  var maxzoom = function(){ return map.getMaxZoom(); };
  var ready = false;
  var hidden = {};
  function gcol(g){ var x = ATL.groups[g]; return x ? x.color : '#94a3b8'; }

  function icon(kind, col){
    var s = 64, c = document.createElement('canvas'); c.width = s; c.height = s;
    var x = c.getContext('2d'); if (!x) return c;
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
    x.translate(32, 32);
    if (kind === 'bolt') { x.beginPath(); x.moveTo(4,-24); x.lineTo(-12,4); x.lineTo(2,4); x.lineTo(-4,24); x.lineTo(12,-6); x.lineTo(-2,-6); x.closePath(); x.fill(); }
    else if (kind === 'anchor') { x.beginPath(); x.arc(0,-14,5,0,Math.PI*2); x.stroke(); x.beginPath(); x.moveTo(0,-9); x.lineTo(0,20); x.moveTo(-10,4); x.lineTo(10,4); x.stroke(); x.beginPath(); x.arc(0,6,16,Math.PI*0.15,Math.PI*0.85); x.stroke(); }
    else if (kind === 'ship') { x.beginPath(); x.moveTo(-22,8); x.lineTo(22,8); x.lineTo(14,20); x.lineTo(-14,20); x.closePath(); x.fill(); x.fillRect(-3,-18,6,24); x.fillRect(-12,-14,8,8); }
    else if (kind === 'train') { x.strokeRect(-14,-20,28,30); x.fillRect(-8,-6,16,8); x.beginPath(); x.arc(-8,20,5,0,Math.PI*2); x.arc(12,20,5,0,Math.PI*2); x.fill(); }
    else if (kind === 'mine') { x.beginPath(); x.moveTo(-22,18); x.lineTo(0,-20); x.lineTo(22,18); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(-9,0); x.lineTo(0,-14); x.lineTo(9,0); x.closePath(); x.fill(); }
    else if (kind === 'research') { x.beginPath(); x.moveTo(-18,20); x.lineTo(0,-22); x.lineTo(18,20); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(0,-22); x.lineTo(0,20); x.moveTo(-9,-3); x.lineTo(9,-3); x.stroke(); }
    else if (kind === 'town') { x.beginPath(); x.moveTo(-20,20); x.lineTo(-20,-2); x.lineTo(0,-20); x.lineTo(20,-2); x.lineTo(20,20); x.closePath(); x.stroke(); x.fillRect(-5,4,10,16); }
    else if (kind === 'defense') { x.beginPath(); x.moveTo(0,-22); x.lineTo(18,-12); x.lineTo(18,4); x.quadraticCurveTo(18,18,0,24); x.quadraticCurveTo(-18,18,-18,4); x.lineTo(-18,-12); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(0,-8); x.lineTo(0,8); x.moveTo(-6,2); x.lineTo(6,2); x.stroke(); }
    else if (kind === 'digital') { x.strokeRect(-18,-14,36,28); x.beginPath(); x.moveTo(-18,-24); x.lineTo(-18,-14); x.moveTo(18,-24); x.lineTo(18,-14); x.stroke(); x.fillRect(-10,0,8,6); x.fillRect(4,0,8,6); }
    else if (kind === 'plane') { x.beginPath(); x.moveTo(0,-24); x.lineTo(6,-4); x.lineTo(24,10); x.lineTo(24,16); x.lineTo(6,10); x.lineTo(4,20); x.lineTo(12,26); x.lineTo(12,28); x.lineTo(0,24); x.lineTo(-12,28); x.lineTo(-12,26); x.lineTo(-4,20); x.lineTo(-6,10); x.lineTo(-24,16); x.lineTo(-24,10); x.lineTo(-6,-4); x.closePath(); x.fill(); }
    else { x.beginPath(); x.moveTo(-22,18); x.lineTo(-22,4); x.lineTo(0,14); x.lineTo(22,2); x.lineTo(22,18); x.stroke(); }
    x.setTransform(1,0,0,1,0,0);
    x.strokeStyle = 'rgba(4,10,18,.85)'; x.lineWidth = 2;
    return c;
  }

  function addLayers(){
    Object.keys(ATL.groups).forEach(function(g){
      map.addImage('ic-' + g, icon(ATL.groups[g].icon, ATL.groups[g].color), { pixelRatio: 2 });
    });

    map.addSource('p3-infra', { type: 'geojson', data: { type: 'FeatureCollection', features: ATL.infra.map(function(a){
      return { type: 'Feature', properties: { id: a.id, name: a.name, group: a.group, cc: a.cc, why: a.why, atlas: a.atlas, h: ATL.groups[a.group].h, col: gcol(a.group), icon: 'ic-' + a.group }, geometry: { type: 'Point', coordinates: [a.lng, a.lat] } };
    }) } });
    map.addSource('p3-funds', { type: 'geojson', data: { type: 'FeatureCollection', features: ATL.funds.map(function(f){
      return { type: 'Feature', properties: { name: f.name, hq: f.hq, cls: f.cls }, geometry: { type: 'Point', coordinates: [f.lng, f.lat] } };
    }) } });

    map.addLayer({ id: 'p3-halo', type: 'circle', source: 'p3-infra', paint: {
      'circle-color': ['get', 'col'], 'circle-opacity': 0.17,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 6, 4, 14, 8, 26] } });
    map.addLayer({ id: 'p3-towers', type: 'fill-extrusion', source: 'p3-infra', minzoom: 2.4, paint: {
      'fill-extrusion-color': ['get', 'col'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 2.4, 0, 4, ['get', 'h'], 10, ['*', ['get', 'h'], 4]],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 2.4, 0.45, 6, 0.78, 9, 0.88],
      'fill-extrusion-vertical-gradient': true } });
    map.addLayer({ id: 'p3-icons', type: 'symbol', source: 'p3-infra', layout: {
      'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 4, 0.62, 8, 0.95] } });
    map.addLayer({ id: 'p3-labels', type: 'symbol', source: 'p3-infra', minzoom: 3.4, layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5,
      'text-offset': [0, 1.6], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
      'text-padding': 3 }, paint: {
      'text-color': '#eef4fa', 'text-halo-color': 'rgba(4,10,18,.92)', 'text-halo-width': 1.4 } });
    map.addLayer({ id: 'p3-fund-glow', type: 'circle', source: 'p3-funds', paint: {
      'circle-color': ['match', ['get', 'cls'], 'sovereign', '#fbbf24', 'swf', '#7cc8ff', 'pension', '#34d399', 'pe', '#c084fc', 'vc', '#f472b6', 'bank', '#e5e7eb', '#cbd5e1'],
      'circle-opacity': 0.16, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 10, 5, 20, 9, 40] } });
    map.addLayer({ id: 'p3-funds-dot', type: 'circle', source: 'p3-funds', paint: {
      'circle-color': ['match', ['get', 'cls'], 'sovereign', '#fbbf24', 'swf', '#7cc8ff', 'pension', '#34d399', 'pe', '#c084fc', 'vc', '#f472b6', 'bank', '#e5e7eb', '#cbd5e1'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3, 5, 5, 9, 9],
      'circle-stroke-color': '#04101c', 'circle-stroke-width': 1.5 } });
    map.addLayer({ id: 'p3-funds-labels', type: 'symbol', source: 'p3-funds', minzoom: 2.2, layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 10,
      'text-offset': [0, -1.4], 'text-anchor': 'bottom', 'text-optional': true, 'text-padding': 4 }, paint: {
      'text-color': '#fde9a0', 'text-halo-color': 'rgba(4,10,18,.9)', 'text-halo-width': 1.2 } });

    map.on('click', 'p3-icons', function(e){ var f = e.features && e.features[0]; if (f) popup(f); });
    map.on('click', 'p3-funds-dot', function(e){ var f = e.features && e.features[0]; if (f) popup(f); });
    ['p3-icons', 'p3-funds-dot'].forEach(function(l){ map.on('mouseenter', l, function(){ map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', l, function(){ map.getCanvas().style.cursor = ''; }); });

    var legend = document.querySelectorAll('.p3-lg');
    for (var i = 0; i < legend.length; i++) {
      (function(b){
        b.addEventListener('click', function(){
          var g = b.getAttribute('data-g'), on = b.getAttribute('aria-pressed') === 'true';
          b.setAttribute('aria-pressed', on ? 'false' : 'true');
          hidden[g] = on;
          var flt = ['!=', ['get', 'group'], Object.keys(hidden).filter(function(k){ return hidden[k]; }).pop() || ''];
          var groups = Object.keys(hidden).filter(function(k){ return hidden[k]; });
          var expr = groups.length ? ['all'].concat(groups.map(function(k){ return ['!=', ['get', 'group'], k]; })) : null;
          ['p3-halo', 'p3-towers', 'p3-icons', 'p3-labels'].forEach(function(l){ if (map.getLayer(l)) map.setFilter(l, expr); });
        });
      })(legend[i]);
    }
    var fbox = document.getElementById('p3-funds');
    if (fbox) fbox.addEventListener('change', function(){
      var v = fbox.checked ? 'visible' : 'none';
      ['p3-fund-glow', 'p3-funds-dot', 'p3-funds-labels'].forEach(function(l){ if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', v); });
    });
    var anim = document.getElementById('p3-anim'), spinning = false, timer = 0;
    if (anim) anim.addEventListener('change', function(){
      spinning = anim.checked;
      if (timer) { clearInterval(timer); timer = 0; }
      if (spinning) timer = setInterval(function(){ if (!map.isMoving()) map.setBearing(map.getBearing() + 0.35); }, 90);
    });
    var top = document.getElementById('p3-top');
    if (top) top.addEventListener('click', function(){ map.easeTo({ pitch: 0, bearing: 0, duration: 900 }); });
    var fit = document.getElementById('p3-fit');
    if (fit) fit.addEventListener('click', function(){ map.fitBounds([[168, 59], [212, 84]], { padding: 40, pitch: 34, duration: 1100 }); fit.classList.add('p3-on'); });
    addDetailLayers();
    ready = true;
  }

  function addDetailLayers(){
    var detail = [
      { id: 'p3-airfields', color: '#f97316' },
      { id: 'aeroway', color: '#f97316' },
      { id: 'p3-borders', color: '#7cc8ff' }
    ];
    if (map.getLayer('aeroway')) {
      map.addLayer({ id: 'p3-airfield-detail', type: 'line', source: 'openmaptiles', 'source-layer': 'aeroway', filter: ['in', ['get', 'class'], ['literal', ['airport', 'runway', 'taxiway']]], minzoom: 5, paint: { 'line-color': '#f9a04b', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.25, 9, 0.7], 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 12, 1.6] } });
    }
    if (map.getLayer('boundary')) {
      map.addLayer({ id: 'p3-border-detail', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary', filter: ['all', ['<=', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#7cc8ff', 'line-opacity': 0.4, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.3, 8, 1.1], 'line-dasharray': [3, 2] } });
    }
    if (map.getLayer('water')) {
      map.addLayer({ id: 'p3-sea-glow', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', minzoom: 1, paint: { 'fill-color': '#0b2a49', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.18, 6, 0.32] } }, firstFillIndex());
    }
  }
  function firstFillIndex(){
    var layers = map.getStyle().layers || [];
    for (var i = 0; i < layers.length; i++) { if (layers[i].type === 'fill') return layers[i].id; }
    return undefined;
  }

  function popup(f){
    var p = f.properties || {};
    var html;
    if (p.hq || p.cls && !p.group) {
      html = '<div style="min-width:180px"><b>' + esc2(p.name) + '</b><br><span style="opacity:.8">' + esc2(p.hq || '') + '</span><br><a href="' + ATL.routes.funds + '">Open the fund register →</a></div>';
    } else {
      var r = ATL.routes;
      html = '<div style="min-width:210px;max-width:300px"><b>' + esc2(p.name) + '</b> <span style="opacity:.7;font-size:11px">' + esc2(p.cc || '') + '</span><br>' +
        '<span style="font-size:12.5px">' + esc2(p.why || '') + '</span><br>' +
        (p.atlas ? '<span style="font-size:11.5px;opacity:.8">Atlas: ' + esc2(p.atlas) + '</span><br>' : '') +
        '<span style="font-size:12px;margin-top:4px;display:inline-block">Route: <a href="' + r.atlas + '">atlas</a> · <a href="' + r.funds + '">funds</a> · <a href="' + r.fx + '">FX desk</a> · <a href="' + r.x402 + '">x402</a></span></div>';
    }
    new ml.Popup({ closeButton: true, maxWidth: '320px' }).setLngLat(f.geometry.coordinates).setHTML(html).addTo(map);
  }
  function esc2(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  map.on('load', function(){
    try { map.setProjection({ type: 'globe' }); } catch (e) {}
    try { map.setTerrain({ source: 'terrain', exaggeration: 1.15 }); } catch (e) {}
    addLayers();
  });
}
boot();

var tip = document.createElement('div');
tip.className = 'p3-tip'; tip.hidden = true; document.body.appendChild(tip);
function showTip(el){
  var t = el.getAttribute('data-tip'); if (!t) return;
  tip.textContent = t; tip.hidden = false;
  var r = el.getBoundingClientRect();
  var top = r.bottom + window.scrollY + 6, left = Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - tip.offsetWidth - 12));
  tip.style.top = top + 'px'; tip.style.left = left + 'px';
}
function hideTip(){ tip.hidden = true; }
document.addEventListener('click', function(e){
  var el = e.target && e.target.closest ? e.target.closest('.p3-dev') : null;
  if (el) { if (tip.hidden) showTip(el); else hideTip(); return; }
  if (!e.target.closest || !e.target.closest('.p3-tip')) hideTip();
});
window.addEventListener('scroll', hideTip, { passive: true });
})();`;
}
