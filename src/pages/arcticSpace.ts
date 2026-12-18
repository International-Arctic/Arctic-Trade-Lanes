/**
 * /space and /{lc}/space (2026-12-15) -- the Arctic space layer.
 *
 * Ground stations, launch sites and satellite networks that serve the Arctic,
 * pinned on one MapLibre canvas (OpenFreeMap dark, per the GIS mandate) with the
 * Arctic Circle drawn, plus the plain orbital geometry that explains why the
 * region needs polar infrastructure at all.
 *
 * Data and math live in src/space/space-core.ts (unit-tested); this module is
 * markup, copy and the map bootstrap. Every claim on the page is sourced in the
 * tables, and the confidence labels are explained, never decorative.
 */
import { FX_BOOT } from "../home/fxModule";import { HOME_LOCALES } from "../home/homeExtras";
import {
  SPACE_ASSETS,
  SPACE_NETWORKS,
  SPACE_UPDATED,
  SVALBARD_LAT,  TERMINAL_CLASSES,
  coverageRows,
  isArctic,
  orbitBandRows,
  spaceGeoJSON,
  spaceStats,
} from "../space/space-core";

const SITE = "https://arctictradelanes.com";
const LOCALES = HOME_LOCALES;
type Lc = (typeof LOCALES)[number];
const pre = (l: string) => (l === "en" ? "" : `/${l}`);
const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Copy = { title: string; lede: string };

const EN: Copy = {
  title: "Arctic space layer",
  lede: "Every satellite serving the Arctic touches the ground somewhere in it: a polar station on Svalbard, a dish at Inuvik, a launch pad at Andøya. Here are the nodes, the networks and the geometry, with sourced coordinates.",
};

const L10N: Record<string, Partial<Copy>> = {
  nn: {
    title: "Arktisk romlag",
    lede: "Kvar satellitt som tjenar Arktis møter bakken ein stad i Arktis: ein polarstasjon på Svalbard, ei antenne i Inuvik, ein startrampe på Andøya. Her er nodane, netta og geometrien, med kjeldefeste koordinatar.",
  },
  se: {
    title: "Árktalaš gomuvuođa geardi",
    lede: "Juohke satellihtta, mii bálvala Árktisa, deaivvada eatnama Árktisis: Svalbard, Inuvik dahje Andøya. Dás leat noddat, fierpmádagat ja geometriija, gáldojuvvon koordináhtaidin.",
  },
  kl: {
    title: "Issittumi qilak",
  },
  iu: {
    title: "ᐅᑭᐅᖅᑕᖅᑐᒥ ᕿᓚᒃ",
  },
  fo: {
    title: "Arktiskur rúmdarlag",
    lede: "Hvør satelliittur, sum tænir Arktis, hittir jørðina eisini har: ein polarstøð á Svalbard, ein antinna í Inuvik, ein uppskotseind á Andøya. Her eru knútarnir, netini og geometriin, við keldufestaðum koordinatum.",
  },
  ru: {
    title: "Космический слой Арктики",
    lede: "Каждый спутник, работающий в Арктике, где-то в ней встречается с землёй: полярная станция на Шпицбергене, антенна в Инувике, стартовая площадка на Андёйе. Здесь узлы, сети и геометрия орбит с координатами из источников.",
  },
  zh: {
    title: "北极太空层",
    lede: "服务北极的每颗卫星都要在北极某处与地面相联：斯瓦尔巴的极地站、伊努维克的接收天线、安岛发射场。本页列出节点、网络与轨道几何，坐标均有来源。",
  },
  ja: {
    title: "北極の宇宙レイヤー",
    lede: "北極圏にサービスする衛星はすべて、北極のどこかで地上とつながります。スヴァールバル極域局、イヌヴィクのアンテナ、アンデーヤ射場。拠点・ネットワーク・軌道の幾何を出典付きの座標でまとめます。",
  },
  ko: {
    title: "북극 우주 계층",
    lede: "북극에 서비스를 제공하는 모든 위성은 북극 어딘가에서 지상과 연결됩니다. 스발바르 극지국, 이누빅 안테나, 안되야 발사장. 거점과 네트워크, 궤도 기하를 출처가 있는 좌표로 정리했습니다.",
  },
  el: {
    title: "Διαστημικό επίπεδο της Αρκτικής",
    lede: "Κάθε δορυφόρος που υπηρετεί την Αρκτική συνδέεται κάπου εκεί με το έδαφος: ένας πολικός σταθμός στη Σβάλμπαρντ, μια κεραία στο Ινούβικ, μια εξέδρα εκτόξευσης στο Άντεγια. Οι κόμβοι, τα δίκτυα και η γεωμετρία των τροχιών με συντεταγμένες από πηγές.",
  },
  de: {
    title: "Arktische Raumfahrtschicht",
    lede: "Jeder Satellit, der die Arktis versorgt, trifft dort irgendwo auf den Boden: eine Polarstation auf Spitzbergen, eine Antenne in Inuvik, eine Startrampe in Andøya. Hier sind die Knoten, Netze und die Orbitgeometrie, mit belegten Koordinaten.",
  },
  nl: {
    title: "Arctische ruimtelaag",
    lede: "Elke satelliet die het Arctisch gebied bedient, heeft daar ergens contact met de grond: een poolstation op Spitsbergen, een schotel in Inuvik, een lanceerplatform bij Andøya. Hier staan de knooppunten, netwerken en de baangeometrie, met onderbouwde coördinaten.",
  },
  fr: {
    title: "Couche spatiale arctique",
    lede: "Chaque satellite qui sert l'Arctique touche le sol quelque part là-haut : une station polaire au Svalbard, une antenne à Inuvik, un pas de tir à Andøya. Voici les nœuds, les réseaux et la géométrie orbitale, avec des coordonnées sourcées.",
  },
  es: {
    title: "Capa espacial del Ártico",
    lede: "Cada satélite que sirve al Ártico conecta con el suelo en algún punto: una estación polar en Svalbard, una antena en Inuvik, una plataforma de lanzamiento en Andøya. Aquí están los nodos, las redes y la geometría orbital, con coordenadas documentadas.",
  },
  it: {
    title: "Strato spaziale artico",
    lede: "Ogni satellite che serve l'Artico tocca terra da qualche parte: una stazione polare a Svalbard, un'antenna a Inuvik, una rampa di lancio ad Andøya. Qui ci sono i nodi, le reti e la geometria orbitale, con coordinate documentate.",
  },
  pt: {
    title: "Camada espacial do Ártico",
    lede: "Todo satélite que serve o Ártico se liga ao solo em algum ponto: uma estação polar em Svalbard, uma antena em Inuvik, uma plataforma de lançamento em Andøya. Aqui estão os nós, as redes e a geometria orbital, com coordenadas documentadas.",
  },
  tr: {
    title: "Arktik uzay katmanı",
    lede: "Arktik'e hizmet eden her uydu orada bir noktada yere bağlanır: Svalbard'da bir kutup istasyonu, Inuvik'te bir anten, Andøya'da bir fırlatma rampası. Düğümler, ağlar ve yörünge geometrisi, kaynaklı koordinatlarla burada.",
  },
  ar: {
    title: "الطبقة الفضائية للقطب الشمالي",
    lede: "كل قمر يخدم القطب الشمالي يتصل بالأرض في مكان ما هناك: محطة قطبية في سفالبارد، طبق في إينوفيك، منصة إطلاق في أندويا. هنا العقد والشبكات وهندسة المدارات بإحداثيات موثقة.",
  },
  hi: {
    title: "आर्कटिक अंतरिक्ष परत",
    lede: "आर्कटिक की सेवा करने वाला हर उपग्रह वहाँ कहीं धरती से जुड़ता है: स्वालबार्ड में एक ध्रुवीय स्टेशन, इनुविक में एक डिश, एंडोया में एक लॉन्च पैड। यहाँ केंद्र, नेटवर्क और कक्षा की ज्यामिति स्रोत-सहित निर्देशांकों के साथ हैं।",
  },
  vi: {
    title: "Lớp không gian Bắc Cực",
    lede: "Mỗi vệ tinh phục vụ Bắc Cực đều kết nối với mặt đất ở đâu đó: một trạm cực ở Svalbard, một ăng-ten ở Inuvik, một bệ phóng ở Andøya. Đây là các nút, mạng lưới và hình học quỹ đạo với tọa độ có nguồn.",
  },
  id: {
    title: "Lapisan antariksa Arktik",
    lede: "Setiap satelit yang melayani Arktik terhubung ke bumi di suatu titik: stasiun kutub di Svalbard, antena di Inuvik, landasan peluncuran di Andøya. Berikut simpul, jaringan, dan geometri orbitnya dengan koordinat bersumber.",
  },
  da: {
    title: "Arktisk rumlag",
    lede: "Hver satellit, der betjener Arktis, har forbindelse til jorden et sted deroppe: en polarstation på Svalbard, en antenne i Inuvik, en opsendelsesrampe på Andøya. Her er knudepunkterne, netværkene og omløbsgeometrien med dokumenterede koordinater.",
  },
  fi: {
    title: "Arktinen avaruuskerros",
    lede: "Jokainen Arktista palveleva satelliitti ottaa yhteyden maahan jossakin siellä: napainen asema Huippuvuorilla, antenni Inuvikissa, laukaisualusta Andøyalla. Tässä ovat solmukohdat, verkot ja kiertoratojen geometria lähteistetyillä koordinaateilla.",
  },
  sv: {
    title: "Arktiskt rymdlager",
    lede: "Varje satellit som betjänar Arktis har kontakt med marken någonstans där: en polarstation på Svalbard, en antenn i Inuvik, en uppskjutningsramp på Andøya. Här är noderna, näten och omloppsgeometrin med källbelagda koordinater.",
  },
  nb: {
    title: "Arktisk romlag",
    lede: "Hver satellitt som betjener Arktis har kontakt med bakken et sted der: en polarstasjon på Svalbard, en antenne i Inuvik, en oppskytingsrampe på Andøya. Her er knutepunktene, nettverkene og banegeometrien med kildefestede koordinater.",
  },
  is: {
    title: "Geimlag Norðurskautsins",
    lede: "Sérhver gervihnöttur sem þjónar Norðurskautinu tengist jörðinni einhvers staðar þar: pólarstöð á Svalbarða, diskur í Inuvik, skotpallur á Andøya. Hér eru hnútarnir, netin og sporbrautarfræðin með heimildarýmdum hnitum.",
  },
  cs: {
    title: "Arktická vesmírná vrstva",
    lede: "Každý satelit, který slouží Arktidě, se tam někde spojuje se zemí: polární stanice na Špicberkách, anténa v Inuviku, startovní rampa na Andøyi. Zde jsou uzly, sítě a geometrie oběžných drah s doloženými souřadnicemi.",
  },
};

const t = (l: string): Copy => ({ ...EN, ...(L10N[l] || {}) });

const CSS = `
:root{--bg:#04121c;--bg2:#071c2b;--ink:#e7f2f8;--mut:#9fb6c4;--line:rgba(120,170,200,.22);--acc:#64b5f6;--ok:#81c784;--warn:#ffb74d;--gs:#38bdf8;--ls:#fb923c}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:linear-gradient(160deg,var(--bg) 0%,var(--bg2) 45%,var(--bg) 100%);color:var(--ink);min-height:100vh;line-height:1.6}
a{color:var(--acc)}
.wrap{max-width:980px;margin:0 auto;padding:26px 18px 64px}
header.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:24px}
.brand{font-weight:700;font-size:1.05rem;color:var(--ink);text-decoration:none}
nav{display:flex;gap:14px;font-size:.88rem;flex-wrap:wrap}
h1{font-size:clamp(1.55rem,4vw,2.15rem);line-height:1.25;margin-bottom:10px;background:linear-gradient(90deg,#64b5f6,#81c784);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.lede{color:var(--mut);max-width:72ch;margin-bottom:22px}
.card{background:rgba(12,28,44,.72);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:18px;overflow-x:auto}
.card h2{font-size:1.02rem;margin-bottom:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.card p{color:var(--mut);font-size:.9rem;margin-bottom:8px}
#map{height:420px;border-radius:12px;border:1px solid var(--line);overflow:hidden;background:#0b1622}
@media(max-width:640px){#map{height:64vh}}
.legend{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.chip{border:1px solid var(--line);border-radius:999px;padding:5px 11px;font-size:.8rem;background:rgba(4,18,28,.6);display:inline-flex;gap:6px;align-items:center}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block}
.dot.gs{background:var(--gs)}.dot.ls{background:var(--ls)}.dot.ac{background:transparent;border:1px dashed #94a3b8}
.mut{color:var(--mut)}
.small{font-size:.8rem}
table.grid{width:100%;border-collapse:collapse;font-size:.84rem;margin-top:8px}
table.grid th,table.grid td{text-align:left;padding:8px 9px;border-bottom:1px solid var(--line);vertical-align:top}
table.grid td,table.grid th{overflow-wrap:anywhere}
table.grid th{color:var(--mut);font-weight:600;font-size:.78rem;text-transform:uppercase;letter-spacing:.03em}
table.grid td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.conf{font-size:.7rem;border:1px solid var(--line);border-radius:999px;padding:1px 7px;white-space:nowrap}
.conf.VERIFIED{color:var(--ok);border-color:rgba(129,199,132,.45)}
.conf.REPORTED{color:var(--warn);border-color:rgba(255,183,77,.45)}
.conf.TARGET{color:#c4b5fd;border-color:rgba(196,181,253,.45)}
.src a{font-size:.76rem;margin-right:8px;word-break:break-all}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(4,18,28,.7);border:1px solid var(--line);border-radius:6px;padding:1px 5px;font-size:.82em}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
a.chip{text-decoration:none;color:var(--ink)}
.foot{margin-top:30px;padding-top:16px;border-top:1px solid var(--line);color:var(--mut);font-size:.8rem;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
.langs{display:flex;flex-wrap:wrap;gap:6px 10px;font-size:.78rem;margin-top:14px}
.langs a{color:var(--mut);text-decoration:none}
.langs a[aria-current]{color:var(--ink);font-weight:700}
:focus-visible{outline:3px solid #81c784;outline-offset:2px}
@media(max-width:640px){header.top nav a{min-height:44px;display:inline-flex;align-items:center}}
`;

function head(l: Lc, c: Copy): string {
  const canonical = `${SITE}${pre(l)}/space`;
  const alts = LOCALES.map((x) => `<link rel="alternate" hreflang="${x}" href="${SITE}${pre(x)}/space">`).join("\n");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: c.title,
    url: canonical,
    inLanguage: l,
    isPartOf: { "@type": "WebSite", name: "ArcticTradeLanes.com", url: SITE },
    description: c.lede,
    about: { "@type": "Place", name: "Arctic", geo: { "@type": "GeoShape", box: "60 -180 90 180" } },
    dateModified: SPACE_UPDATED,
  };
  return `<!DOCTYPE html>
<html lang="${l}"${l === "ar" ? ' dir="rtl"' : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.title)} · ArcticTradeLanes.com</title>
<meta name="description" content="${esc(c.lede)}">
<link rel="canonical" href="${canonical}">
${alts}
<link rel="alternate" hreflang="x-default" href="${SITE}/space">
<link rel="alternate" type="application/json" href="/api/arctic-space.json" title="Arctic space layer data">
<link rel="alternate" type="application/geo+json" href="/api/arctic-space.geojson" title="Arctic space layer GeoJSON">
<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.lede)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${l}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(c.title)}">
<meta name="twitter:description" content="${esc(c.lede)}">
<meta name="twitter:site" content="@alexdolbun">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>`;
}

export function arcticSpacePage(lang = "en"): Response {
  const l = (LOCALES as readonly string[]).includes(lang) ? (lang as Lc) : "en";
  const c = t(l);
  const p = pre(l);
  const stats = spaceStats();
  const stations = SPACE_ASSETS.filter((a) => a.kind === "ground-station");
  const sites = SPACE_ASSETS.filter((a) => a.kind === "launch-site");

  const assetRows = (list: typeof SPACE_ASSETS) =>
    list
      .map(
        (a) => `<tr>
<td><strong>${esc(a.name)}</strong><br><span class="small mut">${esc(a.operator)}</span></td>
<td class="num">${a.lat.toFixed(2)}, ${a.lng.toFixed(2)}<br><span class="small mut">${esc(a.country)} · ${esc(a.since)}</span></td>
<td>${esc(a.notes)}<div class="src">${a.sources.map((s) => `<a href="${esc(s)}" rel="noopener">source</a>`).join("")}</div></td>
<td><span class="conf ${a.confidence}">${a.confidence}</span>${isArctic(a.lat) ? '<br><span class="small mut">Arctic Circle</span>' : '<br><span class="small mut">sub-Arctic</span>'}</td>
</tr>`,
      )
      .join("");

  const netRows = SPACE_NETWORKS.map(
    (n) => `<tr>
<td><strong>${esc(n.name)}</strong><br><span class="small mut">${esc(n.operator)}</span></td>
<td>${esc(n.orbit)}</td>
<td>${esc(n.arcticRole)}<div class="src">${n.sources.map((s) => `<a href="${esc(s)}" rel="noopener">source</a>`).join("")}</div></td>
<td><span class="conf ${n.confidence}">${n.confidence}</span></td>
</tr>`,
  ).join("");

  const bandRows = orbitBandRows()
    .map(
      (b) => `<tr><td>${esc(b.label)}</td>
<td class="num">${b.maxVisibleLatDeg}°</td>
<td class="num">${b.horizonGroundArcKm.toLocaleString("en-US")} km</td>
<td class="num">${b.elevationAtSvalbardDeg}°</td></tr>`,
    )
    .join("");
  const covRows = coverageRows()
    .map((b) => {
      const s = b.passSec === null ? null : Math.round(b.passSec);
      const pass = s === null ? "—" : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
      return `<tr><td>${esc(b.label)}</td>
<td class="num">${b.footprintKm.toLocaleString("en-US")} km</td>
<td class="num">${b.visibleEarthPct}%</td>
<td class="num">${b.maxLatitudeAt10Deg}°</td>
<td class="num">${pass}</td>
<td class="num">${b.satsForPole ?? "—"}</td>
<td class="num">${b.angularRateDegS === null ? "—" : `${b.angularRateDegS}°/s`}</td>
<td class="num">${b.dopplerKhz === null ? "—" : `${b.dopplerKhz} kHz`}</td></tr>`;
    })
    .join("");

  const termRows = TERMINAL_CLASSES.map(
    (t) => `<tr><td><strong>${esc(t.name)}</strong></td>
<td>${esc(t.link)}</td>
<td>${esc(t.tracking)}</td>
<td>${esc(t.arcticNote)}</td></tr>`,
  ).join("");

  const pinData = SPACE_ASSETS.map((a) => ({ id: a.id, n: a.name, k: a.kind, la: a.lat, lo: a.lng, o: a.operator, cf: a.confidence }));
  const pinJson = JSON.stringify(pinData).replace(/</g, "\\u003c");
  const arcticCircle = 66.5622;
  const circleLine = JSON.stringify({
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, arcticCircle]) },
  }).replace(/</g, "\\u003c");

  const langNav = LOCALES.map(
    (x) => `<a href="${pre(x)}/space" hreflang="${x}" lang="${x}"${x === l ? ' aria-current="page"' : ""}>${x.toUpperCase()}</a>`,
  ).join("");

  const body = `
<body>
<div class="wrap">
<header class="top">
  <a class="brand" href="${p || "/"}">ArcticTradeLanes.com</a>
  <nav aria-label="Site">
    <a href="${p || "/"}">Atlas</a>
    <a href="${p}/people-map">People</a>
    <a href="${p}/arctic-capital">Capital</a>
    <a href="${p}/sovereign-ai">Sovereign AI</a>
    <a href="${p}/pricing">Pricing</a>
    <a href="${p}/x402/pay">x402</a>
    <a href="https://github.com/International-Arctic" rel="noopener">GitHub</a>
  </nav>
</header>

<main>
<h1>${esc(c.title)}</h1>
<p class="lede">${esc(c.lede)}</p>

<section class="card" aria-labelledby="h-map">
  <h2 id="h-map">Map <span class="small mut">WGS84 · OpenFreeMap / OpenStreetMap</span></h2>
  <div id="map" role="img" aria-label="Arctic map with ground stations and launch sites"></div>
  <div class="legend">
    <span class="chip"><span class="dot gs"></span>Ground station</span>
    <span class="chip"><span class="dot ls"></span>Launch site</span>
    <span class="chip"><span class="dot ac"></span>Arctic Circle (66.56° N)</span>
    <span class="chip">${stats.assets} nodes · ${stats.networks} networks · ${stats.arctic} above the Circle</span>
  </div>
  <p class="small mut" style="margin-top:8px">Pins are the sourced nodes listed below. The map is the same on every language edition; the tables are in English.</p>
</section>

<section class="card" aria-labelledby="h-geo">
  <h2 id="h-geo">Orbital geometry <span class="small mut">computed, not claimed</span></h2>
  <p>A satellite in an equatorial-plane orbit is below the horizon beyond a latitude that depends only on its altitude. That is why the Arctic is served by polar LEO and highly elliptical systems rather than by ordinary geostationary broadband: at Svalbard (${SVALBARD_LAT}° N) a GEO satellite on the same meridian sits about 3° above the horizon, and at the pole it never rises.</p>
  <table class="grid">
    <thead><tr><th>Orbit band</th><th>Max visible latitude</th><th>Horizon ground arc</th><th>Elevation at Svalbard</th></tr></thead>
    <tbody>${bandRows}</tbody>
  </table>
  <p class="small mut" style="margin-top:8px">Equatorial-plane geometry: the numbers are limits, not coverage promises. A polar orbit passes overhead at any latitude, which is exactly why SvalSat can see every daily pass of a polar LEO satellite. Negative elevation means below the horizon.</p>
</section>
<section class="card" aria-labelledby="h-cov">
  <h2 id="h-cov">Links, coverage and terminals <span class="small mut">computed at a 10° mask</span></h2>
  <p>A terminal only sees a satellite while it sits above its masking angle. 10° is the usual planning floor, and in the Arctic terrain, buildings and ship superstructure cut the horizon further. Footprint and visible share are exact for a circular orbit; pass time, pole continuity and angular rate assume a meridional track, which is exact at the pole.</p>
  <table class="grid">
    <thead><tr><th>Orbit band</th><th>Footprint Ø</th><th>Earth in view</th><th>Max latitude at 10°</th><th>Time in view per pass</th><th>Sats for a continuous pole link</th><th>Peak angular rate</th><th>Peak Doppler (L1)</th></tr></thead>
    <tbody>${covRows}</tbody>
  </table>
  <p class="small mut" style="margin-top:8px">GEO and HEO keep only the static columns: a geostationary sub-point does not move, and a highly elliptical satellite changes speed over the ellipse, so one pass figure would be dishonest. At Svalbard a geostationary satellite stands about 3° above the horizon, below a 10° mask, so it cannot serve the station. Inclination caps latitude just as hard: at 550 km even a zero-elevation horizon ends at 76°N for a 53°-inclination plane, so only polar shells reach the pole.</p>
</section>

<section class="card" aria-labelledby="h-term">
  <h2 id="h-term">Terminals <span class="small mut">what the geometry does to each class</span></h2>
  <table class="grid">
    <thead><tr><th>Terminal</th><th>Link</th><th>Tracking</th><th>Arctic consequence</th></tr></thead>
    <tbody>${termRows}</tbody>
  </table>
  <p class="small mut" style="margin-top:8px">6G is a target label, not a service: IMT-2030 is the ITU framework for it, and what exists in the Arctic today is 5G non-terrestrial networks and direct-to-device trials. All of them obey the geometry above: a handset's omnidirectional antenna only closes near zenith, a flat panel tracks a LEO pass in milliseconds, and a polar station dish can take every pass of a polar orbit because the orbit comes to it.</p>
</section>


<section class="card" aria-labelledby="h-gs">
  <h2 id="h-gs">Ground stations <span class="small mut">${stations.length}</span></h2>
  <table class="grid">
    <thead><tr><th>Station</th><th>Coordinates</th><th>What it does</th><th>Label</th></tr></thead>
    <tbody>${assetRows(stations)}</tbody>
  </table>
</section>

<section class="card" aria-labelledby="h-ls">
  <h2 id="h-ls">Launch sites <span class="small mut">${sites.length}</span></h2>
  <table class="grid">
    <thead><tr><th>Site</th><th>Coordinates</th><th>What it does</th><th>Label</th></tr></thead>
    <tbody>${assetRows(sites)}</tbody>
  </table>
</section>

<section class="card" aria-labelledby="h-net">
  <h2 id="h-net">Satellite networks serving the North <span class="small mut">${SPACE_NETWORKS.length}</span></h2>
  <table class="grid">
    <thead><tr><th>Network</th><th>Orbit</th><th>Arctic role</th><th>Label</th></tr></thead>
    <tbody>${netRows}</tbody>
  </table>
  <p class="small mut" style="margin-top:8px">Labels: <span class="conf VERIFIED">VERIFIED</span> 2+ independent sources · <span class="conf REPORTED">REPORTED</span> one credible source or industry press · <span class="conf TARGET">TARGET</span> planned or contracted, not yet operating.</p>
</section>

<section class="card" aria-labelledby="h-data">
  <h2 id="h-data">Open data and next steps</h2>
  <p>Updated ${SPACE_UPDATED}. The tables on this page are the same records the machine files carry.</p>
  <div class="row">
    <a class="chip" href="/api/arctic-space.json">/api/arctic-space.json</a>
    <a class="chip" href="/api/arctic-space.geojson">/api/arctic-space.geojson</a>
    <a class="chip" href="/sitemap-space.xml">sitemap</a>
    <a class="chip" href="${p}/pricing">Commercial offers</a>
    <a class="chip" href="${p}/contribute">Contribute a source</a>
    <a class="chip" href="${p}/edge">Edge compute</a>
  </div>
  <p class="small mut" style="margin-top:10px">Corrections are welcome through the contribution form; a record changes only when a public source supports it.</p>
  <nav class="langs" aria-label="Languages">${langNav}</nav>
</section>
</main>

<footer class="foot">
  <span>ArcticTradeLanes.com · Arctic space layer</span>
  <span><a href="${p || "/"}">Atlas</a> · <a href="/sitemap-space.xml">Sitemap</a> · <a href="https://github.com/International-Arctic" rel="noopener">GitHub</a></span>
</footer>
</div>
<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script type="application/json" id="space-data">${pinJson}</script>
<script type="application/json" id="space-circle">${circleLine}</script>
<script>
(function(){
  var el = document.getElementById('map');
  if (!el || !window.maplibregl) return;
  var COARSE = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  var assets = JSON.parse(document.getElementById('space-data').textContent || '[]');
  var circle = JSON.parse(document.getElementById('space-circle').textContent || 'null');
  var map = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/dark',
    center: [12, 68], zoom: 2.2,
    antialias: false, fadeDuration: 120,
    attributionControl: { compact: false },
    maxTileCacheSize: COARSE ? 50 : 120
  });
  if (!COARSE) map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
  map.on('load', function(){
    if (circle) map.addSource('arctic-circle', { type: 'geojson', data: circle });
    if (circle) map.addLayer({ id: 'arctic-circle', type: 'line', source: 'arctic-circle', paint: { 'line-color': '#94a3b8', 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0.85 } });
  });
  var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); };
  assets.forEach(function(a){
    var d = document.createElement('div');
    d.className = 'space-pin ' + (a.k === 'launch-site' ? 'ls' : 'gs');
    d.style.cssText = 'width:14px;height:14px;border-radius:50%;border:2px solid #04121c;box-shadow:0 0 0 1px rgba(231,242,248,.55);background:' + (a.k === 'launch-site' ? '#fb923c' : '#38bdf8');
    d.title = a.n;
    var popup = new maplibregl.Popup({ offset: 12 }).setHTML('<strong>' + esc(a.n) + '</strong><br><span style="font-size:12px;opacity:.8">' + esc(a.o) + ' · ' + esc(a.cf) + '</span>');
    new maplibregl.Marker({ element: d, anchor: 'center' }).setLngLat([a.lo, a.la]).setPopup(popup).addTo(map);
  });
})();
</script>
${FX_BOOT}
</body>
</html>`;

  return new Response(`${head(l, c)}${body}`, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=600" },
  });
}

export function arcticSpaceSitemap(): Response {
  const urls = LOCALES.map((l) => {
    const alts = [
      ...LOCALES.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${SITE}${pre(x)}/space"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/space"/>`,
    ].join("\n");
    return `  <url>\n    <loc>${SITE}${pre(l)}/space</loc>\n    <lastmod>${SPACE_UPDATED}</lastmod>\n${alts}\n  </url>`;
  }).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
    { status: 200, headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } },
  );
}

export function arcticSpaceJson() {
  return {
    schema: "arctic-space/1",
    updated: SPACE_UPDATED,
    origin: SITE,
    docs: `${SITE}/space`,
    stats: spaceStats(),
    orbitBands: orbitBandRows(),    coverage: coverageRows(),
    terminals: TERMINAL_CLASSES,
    assets: SPACE_ASSETS,
    networks: SPACE_NETWORKS,
  };
}

export const arcticSpaceGeoJSON = () => spaceGeoJSON();
