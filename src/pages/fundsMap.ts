/**
 * /funds (2026-12-16) -- Arctic pension and sovereign wealth capital, published.
 *
 * Every row of dataset/arctic_pension_sovereign_funds.csv is rendered here with
 * its full record: manager, HQ, AUM in USD and local currency, asset mix,
 * verified Arctic holdings, confidence and the source links behind each figure.
 * The same rows are pins in the atlas "Capital" layer, so a figure on this page
 * can be inspected on the map and downloaded as GeoJSON/CSV.
 *
 * No estimate is shown as a fact: aum_usd_bn is an approximate conversion where
 * the source states local currency only, and each row carries its own label.
 */

import { readFileSync } from "node:fs";
import { HOME_LOCALES } from "../home/homeExtras";
import { FUNDS_EDGE_HEAD, edgeCss, fundsEdgeBoot } from "../funds/edgeUx";
import { fundsChromeCss, fundsFooter, fundsH2, fundsHero, fundsMapHead, fundsTopBar } from "../funds/fundsChrome";
import { countryAlphaCard, countryAlphaCss, countryAlphaFor, gisUsps } from "../funds/countryAlpha";
import { ARCTIC_CIRCLE_LAT, arcticDistanceKm, polarMapCss, polarMapSvg, type PolarPin } from "../funds/polarMap";
import { fundsLiveMapAssets, fundsLiveMapCss, fundsLiveMapHtml, shortFundName, type AssetKind, type LiveAsset, type LiveData, type LiveFund, type LivePerson } from "../funds/fundsLiveMap";
import { assetLegend, assetLook, assetLookOf } from "../funds/assetVisuals";
import { leadersAsOf, leadersFor } from "../funds/leaders";
import { horizonCountries, horizonFilterActive, horizonFiltered, horizonForFund, parseHorizonFilter } from "../horizon/horizon";
import { horizonCss, horizonRailHTML, horizonSectionAll, horizonSectionFund } from "../horizon/render";

const ORIGIN = "https://arctictradelanes.com";
const CSV_URL = new URL("../../dataset/arctic_pension_sovereign_funds.csv", import.meta.url);

const LOCALES = HOME_LOCALES;
const pre = (l: string) => (l === "en" ? "" : `/${l}`);

type Copy = { title: string; lede: string };

const EN: Copy = {
  title: "Arctic pension and sovereign wealth capital",
  lede: "Every pension and sovereign wealth fund we could place from public filings and official reports: Arctic-state funds, the funds that hold Arctic assets, and Arctic Council observer-state funds with global mandates. Each pin carries its HQ coordinates, assets under management, manager and verified Arctic holdings. Figures are as of the date shown on each row; USD is an approximate conversion where the source reports local currency only.",
};

const L10N: Record<string, Partial<Copy>> = {
  nn: {
    title: "Arktisk pensjons- og statsfondskapital",
    lede: "Kvar pensjons- og statsfond vi kunne plassere ut frå offentlege innmeldingar og offisielle rapportar: fond i arktiske statar, fond som eig arktiske verdiar, og fond i observatørstatane i Arktisk råd med globale mandat. Kvar pin har hovudkontorkoordinatar, forvalta kapital, forvaltar og stadfeste arktiske eigarskap. Tala gjeld per datoen på kvar rad; USD er omrekna omtrentleg der kjelda berre oppgir lokal valuta.",
  },
  se: {
    title: "Árktalaš penšuvdna- ja stáhtafondakapitala",
    lede: "Penšuvdna- ja stáhtafonddat, maid sáhtit mearkut almmolaš raporttaid vuođul: árktalaš riikkaid fonddat, fonddat, main leat árktalaš opmodagat, ja Arktalaš ráđi geahččojeaddji riikkaid fonddat. Juohke mearkkas leat koordináhtat, kapitala, hálddašeaddji ja duođaštuvvon oamastusat. Láhkat leat beaivvi mielde; USD lea árvvaleamos molsašuddan.",
  },
  kl: {
    title: "Issittumi aningaasat",
  },
  iu: {
    title: "ᐅᑭᐅᖅᑕᖅᑐᒥ ᑮᓇᐅᔭᖅ",
  },
  fo: {
    title: "Arktiskur pensjóns- og ríkisognarkapitalur",
    lede: "Hvør pensjóns- og ríkisognarfondur, sum vit kundu staðseta út frá almennum frágreiðingum og skjølum: fondir í arktiskum londum, fondir sum eiga arktiskar ognir, og eygleiðaralond Arktiska ráðsins við heimsumfatandi mandati. Hvørt merki hevur hövuðssæti, kapital, stjóra og váttaðar arktiskar ognir. Tøl eru eftir dato á hvørjari rað; USD er umleið umrokning.",
  },
  ru: {
    title: "Пенсионный и суверенный капитал Арктики",
    lede: "Каждый пенсионный и суверенный фонд, который удалось нанести на карту по публичным отчётностям и официальным документам: фонды арктических государств, держатели арктических активов и фонды-наблюдатели Арктического совета с глобальными мандатами. У каждого пина координаты штаб-квартиры, активы под управлением, управляющий и подтверждённые арктические вложения. Цифры на дату каждой строки; USD — приблизительный пересчёт там, где источник даёт только местную валюту.",
  },
  zh: {
    title: "北极养老金与主权财富资本",
    lede: "凡能依据公开申报与官方报告定位的养老金与主权财富基金都收录于此：北极国家基金、持有北极资产的基金，以及拥有全球授权的北极理事会观察员国基金。每个标记都带总部坐标、管理资产规模、管理人及经核实的北极持仓。数字以各行为准；来源仅给出本币时，美元为近似换算。",
  },
  ja: {
    title: "北極の年金・政府系ファンド資本",
    lede: "公開資料と公式報告から位置を特定できた年金・政府系ファンドをすべて収録：北極諸国のファンド、北極資産を保有するファンド、世界的な運用権限を持つ北極評議会オブザーバー国のファンド。各ピンには本部座標、運用資産額、運用機関、検証済みの北極資産を表示。数値は各行の時点；原典が現地通貨のみの場合は米ドルは概算換算。",
  },
  ko: {
    title: "북극 연기금·국부펀드 자본",
    lede: "공개 자료와 공식 보고서로 위치를 확인할 수 있는 연기금·국부펀드를 모두 담았습니다: 북극권 국가 펀드, 북극 자산을 보유한 펀드, 글로벌 위임을 가진 북극이사회 옵서버 국가 펀드. 각 핀에는 본사 좌표, 운용자산, 운용사, 검증된 북극 투자 내역이 있습니다. 수치는 각 행 기준일 기준이며, 원출처가 현지 통화만 제공하는 경우 USD는 근사 환산입니다.",
  },
  el: {
    title: "Συνταξιοδοτικό και κρατικό κεφάλαιο της Αρκτικής",
    lede: "Κάθε συνταξιοδοτικό και κρατικό επενδυτικό ταμείο που μπορέσαμε να τοποθετήσουμε από δημόσιες καταθέσεις και επίσημες εκθέσεις: ταμεία αρκτικών κρατών, ταμεία που κατέχουν αρκτικά περιουσιακά στοιχεία και ταμεία κρατών-παρατηρητών του Αρκτικού Συμβουλίου με παγκόσμια εντολή. Κάθε καρφίτσα φέρει συντεταγμένες έδρας, υπό διαχείριση κεφάλαια, διαχειριστή και επιβεβαιωμένες αρκτικές συμμετοχές. Τα ποσά ισχύουν κατά την ημερομηνία κάθε γραμμής· το USD είναι κατά προσέγγιση μετατροπή όπου η πηγή δίνει μόνο εγχώριο νόμισμα.",
  },
  de: {
    title: "Arktisches Pensions- und Staatsfonds-Kapital",
    lede: "Jeder Pensions- und Staatsfonds, den wir anhand öffentlicher Meldungen und offizieller Berichte verorten konnten: Fonds der Arktis-Staaten, Fonds mit arktischen Vermögenswerten und Fonds von Beobachterstaaten des Arktischen Rates mit globalem Mandat. Jeder Pin trägt HQ-Koordinaten, verwaltetes Vermögen, Manager und belegte arktische Beteiligungen. Zahlen gelten zum Datum der jeweiligen Zeile; USD ist eine ungefähre Umrechnung, wo die Quelle nur die Landeswährung nennt.",
  },
  nl: {
    title: "Arctisch pensioen- en soeverein vermogen",
    lede: "Elk pensioen- en soeverein fonds dat we konden plaatsen op basis van openbare stukken en officiële rapporten: fondsen van Arctische staten, fondsen met Arctische bezittingen en fondsen van waarnemerstaten bij de Arctische Raad met een wereldwijd mandaat. Elke pin heeft hoofdkwartiercoördinaten, vermogen onder beheer, beheerder en geverifieerde Arctische belangen. Cijfers gelden per regel; USD is een benaderende omrekening waar de bron alleen lokale valuta noemt.",
  },
  fr: {
    title: "Capital de retraite et souverain de l'Arctique",
    lede: "Chaque fonds de pension et fonds souverain que nous avons pu situer à partir de déclarations publiques et de rapports officiels : fonds des États arctiques, fonds détenteurs d'actifs arctiques et fonds d'États observateurs du Conseil de l'Arctique à mandat mondial. Chaque épingle porte les coordonnées du siège, l'encours, le gestionnaire et les participations arctiques vérifiées. Les chiffres valent à la date de chaque ligne ; l'USD est une conversion approximative lorsque la source n'indique que la monnaie locale.",
  },
  es: {
    title: "Capital de pensiones y soberano del Ártico",
    lede: "Todos los fondos de pensiones y fondos soberanos que pudimos ubicar a partir de registros públicos e informes oficiales: fondos de los Estados árticos, fondos que poseen activos árticos y fondos de Estados observadores del Consejo Ártico con mandato global. Cada pin lleva coordenadas de sede, activos bajo gestión, gestor y participaciones árticas verificadas. Las cifras corresponden a la fecha de cada fila; el USD es una conversión aproximada cuando la fuente solo indica la moneda local.",
  },
  it: {
    title: "Capitale pensionistico e sovrano dell'Artico",
    lede: "Ogni fondo pensione e fondo sovrano che siamo riusciti a collocare da depositi pubblici e rapporti ufficiali: fondi degli Stati artici, fondi che detengono attività artiche e fondi di Stati osservatori del Consiglio Artico con mandato globale. Ogni pin riporta coordinate della sede, masse gestite, gestore e partecipazioni artiche verificate. I valori valgono alla data di ogni riga; l'USD è una conversione approssimativa dove la fonte indica solo la valuta locale.",
  },
  pt: {
    title: "Capital previdenciário e soberano do Ártico",
    lede: "Todo fundo de pensão e fundo soberano que conseguimos posicionar a partir de registros públicos e relatórios oficiais: fundos dos Estados árticos, fundos detentores de ativos árticos e fundos de Estados observadores do Conselho Ártico com mandato global. Cada pino traz coordenadas da sede, ativos sob gestão, gestor e participações árticas verificadas. Os números valem na data de cada linha; o USD é conversão aproximada quando a fonte informa apenas a moeda local.",
  },
  tr: {
    title: "Arktik emeklilik ve egemen varlık sermayesi",
    lede: "Kamu kayıtları ve resmî raporlardan konumlandırabildiğimiz her emeklilik ve egemen varlık fonu: Arktik devlet fonları, Arktik varlık tutan fonlar ve küresel yetkiyle çalışan Arktik Konseyi gözlemci devlet fonları. Her iğnede merkez koordinatları, yönetilen varlık, yönetici ve doğrulanmış Arktik yatırımları var. Rakamlar her satırın tarihi itibarıyladır; kaynak yalnızca yerel para birimi verdiyse USD yaklaşık çevrimdir.",
  },
  ar: {
    title: "رأس المال التقاعدي والسيادي للقطب الشمالي",
    lede: "كل صندوق تقاعدي أو سيادي أمكن تحديد موقعه من الإفصاحات العامة والتقارير الرسمية: صناديق دول القطب الشمالي، وصناديق تحوز أصولاً شمالية، وصناديق دول مراقبة في مجلس القطب الشمالي بولايات عالمية. كل علامة تحمل إحداثيات المقر وحجم الأصول المدارة والمدير والاستثمارات الشمالية الموثقة. الأرقام بتاريخ كل سطر؛ والدولار الأمريكي تحويل تقريبي حيث لا يذكر المصدر سوى العملة المحلية.",
  },
  hi: {
    title: "आर्कटिक पेंशन और संप्रभु संपत्ति पूंजी",
    lede: "सार्वजनिक फाइलिंग और आधिकारिक रिपोर्टों से हम जिन पेंशन और संप्रभु धन-कोषों को मानचित्र पर रख सके: आर्कटिक राज्यों के कोष, आर्कटिक परिसंपत्तियाँ रखने वाले कोष, और वैश्विक जनादेश वाले आर्कटिक परिषद पर्यवेक्षक देशों के कोष। हर पिन पर मुख्यालय के निर्देशांक, प्रबंधित परिसंपत्तियाँ, प्रबंधक और सत्यापित आर्कटिक निवेश हैं। आँकड़े हर पंक्ति की तिथि के अनुसार; जहाँ स्रोत केवल स्थानीय मुद्रा देता है वहाँ USD अनुमानित रूपांतरण है।",
  },
  vi: {
    title: "Vốn hưu trí và quỹ chủ quyền Bắc Cực",
    lede: "Mọi quỹ hưu trí và quỹ chủ quyền chúng tôi có thể định vị từ hồ sơ công khai và báo cáo chính thức: quỹ của các quốc gia Bắc Cực, quỹ nắm tài sản Bắc Cực và quỹ của các quốc gia quan sát Hội đồng Bắc Cực với ủy thác toàn cầu. Mỗi ghim mang tọa độ trụ sở, tài sản quản lý, người điều hành và các khoản đầu tư Bắc Cực đã kiểm chứng. Số liệu theo ngày của từng dòng; USD là quy đổi gần đúng khi nguồn chỉ nêu nội tệ.",
  },
  id: {
    title: "Modal pensiun dan dana kedaulatan Arktik",
    lede: "Setiap dana pensiun dan dana kedaulatan yang bisa kami petakan dari pengajuan publik dan laporan resmi: dana negara Arktik, dana pemegang aset Arktik, dan dana negara pengamat Dewan Arktik dengan mandat global. Setiap pin memuat koordinat kantor pusat, aset kelolaan, pengelola, dan kepemilikan Arktik terverifikasi. Angka sesuai tanggal tiap baris; USD adalah konversi perkiraan saat sumber hanya menyebut mata uang lokal.",
  },
  da: {
    title: "Arktisk pensions- og statsformue",
    lede: "Hver pensionskasse og statsfond, vi kunne placere ud fra offentlige indberetninger og officielle rapporter: fonde fra arktiske stater, fonde med arktiske aktiver og fonde fra observationslande i Arktisk Råd med globale mandater. Hver pin har hovedkontorkoordinater, formue under forvaltning, forvalter og dokumenterede arktiske investeringer. Tallene gælder per række; USD er en omtrentlig omregning, hvor kilden kun angiver lokal valuta.",
  },
  fi: {
    title: "Arktinen eläke- ja valtionvarallisuus",
    lede: "Jokainen eläke- ja valtionrahasto, jonka pystyimme sijoittamaan kartalle julkisista ilmoituksista ja virallisista raporteista: arktisten valtioiden rahastot, arktisia omistuksia pitävät rahastot ja Arktisen neuvoston tarkkailijavaltioiden rahastot globaaleilla toimeksiannoilla. Jokaisessa nastassa on pääkonttorin koordinaatit, hallinnoitavat varat, hoitaja ja vahvistetut arktiset sijoitukset. Luvut ovat kunkin rivin päivältä; USD on likimääräinen muunnos, kun lähde ilmoittaa vain paikallisen valuutan.",
  },
  sv: {
    title: "Arktiskt pensions- och statligt kapital",
    lede: "Varje pensionsfond och statlig värdepappersfond vi kunde placera utifrån offentliga inlämningar och officiella rapporter: fonder från arktiska stater, fonder som äger arktiska tillgångar och fonder från Arktiska rådets observatörsländer med globala mandat. Varje nål bär huvudkontorets koordinater, förvaltat kapital, förvaltare och verifierade arktiska innehav. Siffrorna gäller per rad; USD är en ungefärlig omräkning där källan bara anger lokal valuta.",
  },
  nb: {
    title: "Arktisk pensjons- og statlig kapital",
    lede: "Hver pensjonsfond og statsfond vi kunne plassere ut fra offentlige innrapporteringer og offisielle rapporter: fond fra arktiske stater, fond som eier arktiske verdier og fond fra observatørland i Arktisk råd med globale mandater. Hver pin har hovedkontorets koordinater, forvaltningskapital, forvalter og dokumenterte arktiske investeringer. Tallene gjelder per rad; USD er en omtrentlig omregning der kilden bare oppgir lokal valuta.",
  },
  is: {
    title: "Norðurslóða lífeyris- og ríkisauður",
    lede: "Hver lífeyrissjóður og ríkissjóður sem við gátum staðsett út frá opinberum skráningum og skýrslum: sjóðir norðurslóðaríkja, sjóðir sem eiga norðurslóðaeignir og sjóðir áhorfsríkja Norðurskautsráðsins með alþjóðlegt umboð. Hver pinna ber hnit höfuðstöðva, eignir í umsjón, stjórnanda og staðfestar norðurslóðafjárfestingar. Tölur gilda frá degi hverrar línu; USD er áætluð umreikning þar sem heimildin gefur aðeins staðbundinn gjaldmiðil.",
  },
  cs: {
    title: "Arktický penzijní a suverénní kapitál",
    lede: "Každý penzijní a suverénní fond, který jsme dokázali zmapovat z veřejných podání a oficiálních zpráv: fondy arktických států, fondy držící arktická aktiva a fondy pozorovatelských států Arktické rady s globálním mandátem. Každý pin nese souřadnice sídla, spravovaná aktiva, správce a ověřené arktické investice. Údaje platí k datu každého řádku; USD je přibližný přepočet tam, kde zdroj uvádí jen místní měnu.",
  },
};

function copyFor(l: string): Copy {
  return l === "en" ? EN : { ...EN, ...(L10N[l] || {}) };
}

type Fund = Record<string, string>;

function parseCsv(text: string): Fund[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.length)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some((c) => c.length)) rows.push(row); }
  const head = rows.shift() || [];
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

let memo: Fund[] | null = null;
function funds(): Fund[] {
  if (memo) return memo;
  try { memo = parseCsv(readFileSync(CSV_URL, "utf8")); } catch { memo = []; }
  return memo;
}

/* FUND-ASSETS-POLAR-20261218: the Arctic-projection map, the asset registry and the GitHub path. */
const GH = "https://github.com/International-Arctic/Arctic-Trade-Lanes";
const CLASS_COLOR = { sovereign: "#fde047", pension: "#7cc8ff", insurance: "#f472b6" } as const;

type FundAsset = { name: string; stake?: string; pin?: boolean; atlas_id?: string | null; lat?: number; lng?: number; relation?: string };
/** The register HQ point as published: coordinates, precision class and the source of the point. */
export type FundHq = { lat: number; lng: number; precision: string; source: string };
/** The closest fixed infrastructure node in the Arctic atlas, with its great-circle distance. */
export type FundNearest = { atlas_id: string; name: string; short: string; kind: string; country: string; km: number };
export type FundAssetEntry = { fund: string; kind: string; assets: FundAsset[]; evidence: string; sources: string[]; label: string; confidence?: number; hq?: FundHq | null; nearest?: FundNearest | null };

const ASSETS_URL = new URL("../../data/fund-arctic-assets.json", import.meta.url);
let assetMemo: FundAssetEntry[] | null = null;

/** The asset registry (data/fund-arctic-assets.json), memoized like the CSV. */
export function fundAssets(): FundAssetEntry[] {
  if (assetMemo) return assetMemo;
  try { assetMemo = (JSON.parse(readFileSync(ASSETS_URL, "utf8")).entries || []) as FundAssetEntry[]; } catch { assetMemo = []; }
  return assetMemo;
}

function assetsFor(id: string): FundAssetEntry[] {
  return fundAssets().filter((e) => e.fund === id);
}
/** The register HQ point for a fund (precision + source), or undefined. */
function hqFor(id: string): FundHq | null | undefined {
  return fundAssets().find((e) => e.fund === id)?.hq;
}

/** The nearest fixed atlas infrastructure node for a fund, or undefined. */
function nearestFor(id: string): FundNearest | null | undefined {
  return fundAssets().find((e) => e.fund === id)?.nearest;
}

/** A distance as a reader sees it: metres under a kilometre, one decimal above. */
export function fmtKm(km: number): string {
  if (!Number.isFinite(km)) return "-";
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString("en-US", { maximumFractionDigits: 1 })} km`;
}

const INFRASTRUCTURE_URL = new URL("../../data/arctic-infrastructure.json", import.meta.url);
let infrastructureMemo: any = null;

/** The Arctic infrastructure document (data/arctic-infrastructure.json) behind the funds map icons. */
export function arcticInfrastructureJson(): any {
  if (infrastructureMemo) return infrastructureMemo;
  try { infrastructureMemo = JSON.parse(readFileSync(INFRASTRUCTURE_URL, "utf8")); }
  catch { infrastructureMemo = { schema: "atl-arctic-infrastructure/1", entries: [], lanes: [], ice: { parts: [] } }; }
  return infrastructureMemo;
}

let infraCatMemo: Map<string, string> | null = null;
/** atlas id -> infrastructure category, so an asset can borrow its map icon. */
function infraCategory(id?: string): string | undefined {
  if (!id) return undefined;
  if (!infraCatMemo) {
    infraCatMemo = new Map();
    for (const e of arcticInfrastructureJson().entries || []) if (e.id && e.cat) infraCatMemo.set(e.id, e.cat);
  }
  return infraCatMemo.get(id);
}
/** atlas id -> the infrastructure document's own deep link, so a proximity row lands on the node. */
function infraHref(id?: string): string | undefined {
  if (!id) return undefined;
  const e = (arcticInfrastructureJson().entries || []).find((x: any) => x.id === id);
  return e?.href;
}

const BRANDS_URL = new URL("../../public/assets/brands/brands.json", import.meta.url);
type Brand = { brand: string; file: string; license: string; source: string };
let brandsMemo: Map<string, Brand> | null = null;
/** Self-hosted brand logo already licensed for an atlas object, keyed by atlas id. */
export function brandFor(id?: string): Brand | undefined {
  if (!id) return undefined;
  if (!brandsMemo) {
    brandsMemo = new Map();
    try {
      for (const b of JSON.parse(readFileSync(BRANDS_URL, "utf8"))) {
        if (b.atlas_id && b.file) brandsMemo.set(b.atlas_id, { brand: b.brand, file: b.file, license: b.license || "", source: b.source || "" });
      }
    } catch { /* the strip is optional: the map still works without a logo */ }
  }
  return brandsMemo.get(id);
}

/** One named asset as a visual chip: kind colour + label, the stake, and the
 *  fund's brand logo when a licensed one already exists for the atlas object. */
function assetTag(a: FundAsset): string {
  const look = assetLook(a.name, a.atlas_id, infraCategory(a.atlas_id));
  const brand = brandFor(a.atlas_id);
  return `<span class="asset-tag" style="--ac:${look.color}" title="${esc(look.label)}"><i aria-hidden="true"></i>${esc(a.name)} <em>${esc(look.label)}</em></span>${a.stake ? ` · ${esc(a.stake)}` : ""}${brand ? ` <img class="brand-mini" src="${esc(brand.file)}" alt="${esc(brand.brand)}" title="${esc(brand.brand)} logo" loading="lazy">` : ""}`;
}

function polarPins(list: Fund[], horizon?: Map<string, number>, people = true): PolarPin[] {
  const funds: PolarPin[] = list.map((f) => {
    const n = horizon?.get(f.country);
    return {
      id: f.program_id,
      name: f.program_name,
      sub: `${usd(f.aum_usd_bn)} · ${f.city}, ${f.country}`,
      lat: Number(f.latitude),
      lng: Number(f.longitude),
      radius: Math.round((3.5 + (Math.sqrt(Number(f.aum_usd_bn) || 0) / Math.sqrt(2270)) * 8) * 10) / 10,
      color: CLASS_COLOR[fundClass(f)],
      href: `/funds/${f.program_id}`,
      halo: n ? `${n} Arctic horizon event${n === 1 ? "" : "s"} in ${f.country}` : undefined,
      dimmed: horizon && !n ? true : undefined,
    };
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const assets: PolarPin[] = list.flatMap((f) => assetsFor(f.program_id).flatMap((e) => e.assets
    .filter((a) => a.pin && Number.isFinite(a.lat) && Number.isFinite(a.lng))
    .map((a) => ({ id: `${f.program_id}:${a.atlas_id}`, name: `${a.name} · ${f.program_name}`, sub: a.atlas_id || "", lat: Number(a.lat), lng: Number(a.lng), kind: "asset" as const, assetKind: assetLook(a.name, a.atlas_id, infraCategory(a.atlas_id)).kind, linkedTo: f.program_id, href: `/funds/${f.program_id}#assets`, dimmed: horizon && !horizon.has(f.country) ? true : undefined }))));
  const peoplePins: PolarPin[] = !people ? [] : list.flatMap((f) => {
    const ls = leadersFor(f.program_id);
    return ls.map((l, i) => ({
      id: `${f.program_id}:person:${i}`,
      name: l.name,
      sub: `${l.title} · ${l.fund_name}`,
      lat: Number(l.lat),
      lng: Number(l.lng),
      kind: "person" as const,
      linkedTo: f.program_id,
      ringIndex: i,
      ringCount: ls.length,
      href: `/funds/${f.program_id}#people`,
      dimmed: horizon && !horizon.has(f.country) ? true : undefined,
    }));
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  return [...funds, ...assets, ...peoplePins];
}
/**
 * LIVE-MAP-20261218: the same records as the polar pins, reshaped for the
 * interactive OpenFreeMap/MapLibre map. One row per fund, per named leader and
 * per mapped asset; a leader sits at the fund's published HQ, never at a
 * personal address.
 */
function liveMapData(list: Fund[], opts: { focus?: string; mode?: "register" | "fund"; peopleOn?: boolean } = {}): LiveData {
  const funds: LiveFund[] = list.map((f) => ({
    id: f.program_id,
    n: f.program_name,
    s: shortFundName(f.program_name),
    c: fundClass(f),
    a: Number(f.aum_usd_bn) || 0,
    ci: f.city,
    co: f.country,
    la: Number(f.latitude),
    lo: Number(f.longitude),
    h: `/funds/${f.program_id}`,
  })).filter((f) => Number.isFinite(f.la) && Number.isFinite(f.lo));
  const people: LivePerson[] = list.flatMap((f) => leadersFor(f.program_id).map((l, i, arr) => ({
    f: f.program_id, n: l.name, t: l.title, i, c: arr.length, la: Number(l.lat), lo: Number(l.lng), p: l.portrait,
  }))).filter((p) => Number.isFinite(p.la) && Number.isFinite(p.lo));
  const assets: LiveAsset[] = list.flatMap((f) => assetsFor(f.program_id).flatMap((e) => e.assets
    .filter((a) => a.pin && Number.isFinite(a.lat) && Number.isFinite(a.lng))
    .map((a) => {
      const look = assetLook(a.name, a.atlas_id, infraCategory(a.atlas_id));
      return { f: f.program_id, n: a.name, la: Number(a.lat), lo: Number(a.lng), id: a.atlas_id || undefined, k: look.kind, lab: look.label, col: look.color, ik: `fm-i-a:${look.kind}`, b: brandFor(a.atlas_id)?.file };
    })));
  const counts = new Map<string, number>();
  for (const a of assets) counts.set(a.k || "industry", (counts.get(a.k || "industry") || 0) + 1);
  const assetKinds = [...counts.entries()].map(([k, count]) => { const l = assetLook("", undefined, k); return { k, label: l.label, color: l.color, count }; })
    .sort((x, y) => y.count - x.count || x.label.localeCompare(y.label));
  return { funds, people, assets, assetKinds, focus: opts.focus ?? null, mode: opts.mode || "register", peopleOn: opts.peopleOn };
}

const POLAR_CSS = `
.map-card{margin:18px 0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--card)}
.pm-figure{margin:0}
.pm-figure figcaption{padding:10px 14px;color:var(--mut);font-size:13px;border-top:1px solid var(--line)}
.tbl-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
table.asset-tbl{border-collapse:collapse;width:100%;min-width:880px;font-size:14px}
.asset-tbl th,.asset-tbl td{text-align:left;vertical-align:top;padding:9px 12px;border-bottom:1px solid var(--line)}
.asset-tbl th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);background:#0a1826}
.asset-tbl tr:last-child td{border-bottom:0}
.asset-tbl td.ev{max-width:340px;color:#c9d8e6}
.chip{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:2px 9px;color:var(--mut)}
ul.mini{margin:0;padding-left:16px}
.contribute{border:1px solid var(--line);border-radius:14px;padding:18px;margin:22px 0;background:linear-gradient(180deg,#0b1a2b,#081522)}
.contribute h2{margin:0 0 8px;font-size:19px}
.contribute code{background:#0f2236;border:1px solid var(--line);border-radius:5px;padding:1px 6px;font-size:13px}
.assets h2{font-size:20px;margin:26px 0 8px}
.asset-key{display:flex;flex-wrap:wrap;gap:6px 12px;margin:6px 0 12px;font-size:12.5px;color:var(--mut)}
.asset-key span{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:999px;padding:2px 9px;color:var(--ac,#38bdf8)}
.asset-key svg{color:var(--ac,#38bdf8)}
.asset-key b{color:#e6eef7;font-weight:600}
.asset-tag{display:inline-flex;align-items:center;gap:5px;line-height:1.5}
.asset-tag i{flex:0 0 auto;width:8px;height:8px;transform:rotate(45deg);background:var(--ac,#38bdf8);border:1px solid #04121c;box-shadow:0 0 6px var(--ac,#38bdf8)}
.asset-tag em{font-style:normal;font-size:11px;letter-spacing:.03em;text-transform:uppercase;color:var(--ac,#38bdf8);opacity:.9}
.brand-mini{width:16px;height:16px;object-fit:contain;vertical-align:-3px;background:#0b1a2b;border:1px solid var(--line);border-radius:3px;padding:1px}
@media (max-width:520px){.asset-tag em{display:none}}
`;

function contributeBlock(): string {
  return `
  <section class="contribute" id="contribute" aria-label="Contribute on GitHub">
    <h2>Contribute on GitHub</h2>
    <p>This register is open source. Add a fund, correct a figure, pin an Arctic asset or translate an edition: edit the dataset or the asset registry, run <code>bun qa:funds</code>, and open a pull request. Every row is validated against its own sources before it can merge.</p>
    <div class="row">
      <a class="btn" href="${GH}" rel="noopener" target="_blank">Repository</a>
      <a class="btn" href="${GH}/issues/new?template=fund-data.yml" rel="noopener" target="_blank">Add or correct a fund</a>
      <a class="btn" href="${GH}/blob/main/dataset/arctic_pension_sovereign_funds.csv" rel="noopener" target="_blank">Fund dataset (CSV)</a>
      <a class="btn" href="${GH}/blob/main/data/fund-arctic-assets.json" rel="noopener" target="_blank">Asset registry (JSON)</a>
      <a class="btn" href="/contribute">All contribution paths</a>
      <a class="btn" href="/partners">Partner with ATL</a>
      <a class="btn" href="/fx">FX desk · 28 editions</a>
    </div>
    <h3 style="margin:16px 0 6px;font-size:16px">Funds, family offices and partners</h3>
    <p>Institutional licensing, co-published dossiers and the x402 rail for funds, family offices and Arctic operators: the partner sprint runs 2026-2036 with do-follow interlinks, reviews, traffic and joint pages. Reads in your own currency on the <a href="/fx">FX desk</a>, and the same capital in 3D on the <a href="/funds-3d">Arctic infrastructure globe</a>.</p>
    <div class="row">
      <a class="btn" href="/partners">Partner sprint 2026-2036</a>
      <a class="btn" href="/x402/pay">x402 route intel</a>
      <a class="btn" href="/fx">FX desk</a>
      <a class="btn" href="/funds-3d">3D Arctic globe</a>
    </div>
  </section>`;
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function usd(v: string): string {
  const n = Number(v);
  if (!v || !Number.isFinite(n)) return "not disclosed in this scan";
  if (n >= 1000) return `$${(n / 1000).toFixed(2)} trillion`;
  return `$${n.toFixed(1)} bn`;
}
/** The same disclosed AUM as a machine-marked figure, painted in the visitor's
 *  currency by public/atl-fx.js. Empty when the scan disclosed nothing -- no
 *  invented zero. */
function fxAum(v: string): string {
  const n = Number(v);
  if (!v || !Number.isFinite(n) || n <= 0) return "";
  return `<data class="fxlocal" data-usd="${Math.round(n * 1e9)}" data-fx-compact="1"></data>`;
}
function links(src: string): string {
  const urls = String(src || "").split(/[\s,;]+/).filter((u) => /^https?:\/\//.test(u));
  return urls.slice(0, 3).map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">source ${i + 1}</a>`).join(" ");
}
function tone(label: string): string {
  if (label === "VERIFIED") return "ok";
  if (label === "LIKELY") return "mid";
  return "low";
}
/** One macro-class per fund for map colour and filtering; a display grouping only. */
export function fundClass(f: Fund): "sovereign" | "pension" | "insurance" {
  const t = String(f.program_type || "");
  if (/sovereign|state investment|state-backed|reserve investment/i.test(t)) return "sovereign";
  if (/insurance|manager/i.test(t)) return "insurance";
  return "pension";
}

export function fundsJson() {
  return funds().map((f) => ({
    id: f.program_id,
    name: f.program_name,
    type: f.program_type,
    country: f.country,
    city: f.city,
    lat: Number(f.latitude),
    lon: Number(f.longitude),
    aum_usd_bn: f.aum_usd_bn ? Number(f.aum_usd_bn) : null,
    aum_local: f.aum_local,
    aum_as_of: f.aum_as_of,
    manager: f.operator,
    founded: f.founded,
    assets: f.key_benefits,
    arctic_assets: f.arctic_assets,
    arctic_relevance: f.arctic_relevance,
    confidence: f.confidence,
    label: f.label,
    url: f.official_url,
    sources: f.sources,
    verified: f.last_verified,
  }));
}

/** Named leaders of one fund, from the UnicornsMap.com register. Public figures, official titles. */
function leadersCard(fundId: string, fundName: string, city: string, country: string): string {
  const ls = leadersFor(fundId);
  return `<div class="card" id="people">
    <h2>Key people · ${ls.length}</h2>
    <p class="sub">Named leaders of ${esc(fundName)}, from the UnicornsMap.com Arctic fund register (as of ${esc(leadersAsOf())}). Public figures with their official titles; the pin on the polar map is the fund's published ${esc(city)}, ${esc(country)} headquarters, not a personal address.</p>
    ${ls.length ? `<ul class="peers">${ls.map((l) => `<li><b>${esc(l.name)}</b> -- ${esc(l.title)}${l.note && l.note !== l.title ? ` · ${esc(l.note)}` : ""}</li>`).join("")}</ul>` : `<p class="sub">No named leader is recorded for this fund yet.</p>`}
    <p class="sub">Machine-readable: <a href="/api/fund-leaders.json">/api/fund-leaders.json</a></p>
  </div>`;
}

export function fundsPage(lang = "en", filterRaw: { year?: string; cat?: string; aud?: string } = {}, people = true): string {
  const l = (LOCALES as readonly string[]).includes(lang) ? lang : "en";
  const copy = copyFor(l);
  const p = pre(l);
  const filter = parseHorizonFilter(filterRaw);
  const hzActive = horizonFilterActive(filter);
  const hzEntries = horizonFiltered(filter);
  const hzCountries = horizonCountries(hzEntries);
  const canonical = `${ORIGIN}${p}/funds`;
  const alts = LOCALES.map((x) => `<link rel="alternate" hreflang="${x}" href="${ORIGIN}${pre(x)}/funds">`).join("\n");
  const list = funds();
  const fundsMatched = list.filter((f) => hzCountries.has(f.country)).length;
  const total = list.reduce((s, f) => s + (Number(f.aum_usd_bn) || 0), 0);
  const countries = [...new Set(list.map((f) => f.country))].sort();
  const types = [...new Set(list.map((f) => f.program_type))].sort();
  const arcticLinked = list.filter((f) => /rosneft|yamal|arctic lng|polar seafood|alaska|svalbard|equinor|mowi|lerøy|lofotkraft|theil|greenland/i.test(f.arctic_assets || "")).length;
  const mPins = polarPins(list, hzActive ? hzCountries : undefined, people);
  const personCount = mPins.filter((p) => p.kind === "person").length;
  const leaderCount = list.reduce((n, f) => n + leadersFor(f.program_id).length, 0);  const maxAum = Math.max(...list.map((f) => Number(f.aum_usd_bn) || 0), 1);
  const assetPinCount = mPins.filter((p) => p.kind === "asset").length;
  const polar = polarMapSvg({
    pins: mPins,
    ariaLabel: `Arctic projection map: ${list.length} fund headquarters and ${assetPinCount} mapped Arctic asset pins; every pin links to its fund page`,
    title: "Arctic funds on a polar projection",
  });
  const assetRows = list.filter((f) => assetsFor(f.program_id).some((e) => e.assets.length));
  const assetLegendChips = assetLegend(mPins.filter((p) => p.kind === "asset").map((p) => p.assetKind || "industry"));
  const assetRow = (f: Fund) => assetsFor(f.program_id).filter((e) => e.assets.length).map((e) => `
    <tr>
      <td><a href="/funds/${esc(f.program_id)}">${esc(f.program_name)}</a><br><span class="sub">${esc(f.city)}, ${esc(f.country)}</span></td>
      <td><span class="chip">${esc(e.kind)}</span></td>
      <td><ul class="mini">${e.assets.map((a) => `<li>${assetTag(a)}</li>`).join("")}</ul></td>
      <td>${e.assets.filter((a) => a.pin).map((a) => `<a href="/arctic-economic-atlas?layer=funds">${esc(a.atlas_id)}</a>`).join("<br>") || `<span class="sub">no atlas record</span>`}</td>
      <td class="ev">${esc(e.evidence)}</td>
      <td>${e.sources.map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">${i + 1}</a>`).join(" ")}</td>
    </tr>`).join("");
  const assetTable = assetRows.length ? `
  <section class="assets" id="fund-assets" aria-label="Arctic assets of mapped funds">
    ${fundsH2("Arctic assets of mapped funds", `${assetRows.length} funds with a named asset`)}
    <p class="lede">One row per fund disclosure that names an asset, a mandate or a region. A polar pin means the asset or anchor also exists in the Arctic atlas, so it wears its category badge (port, LNG, oil, city anchor…) on the maps above at the atlas coordinates. Machine-readable registry: <a href="/api/fund-arctic-assets.json">/api/fund-arctic-assets.json</a>.</p>
    ${assetLegendChips.length ? `<div class="asset-key" aria-label="Asset kinds on the map">${assetLegendChips.map((k) => `<span style="--ac:${k.color}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${assetLookOf(k.kind).glyph}</svg>${esc(k.label)} <b>${k.count}</b></span>`).join("")}</div>` : ""}
    <div class="tbl-wrap"><table class="asset-tbl">
      <thead><tr><th>Fund</th><th>Kind</th><th>Named assets</th><th>Polar pin</th><th>Evidence</th><th>Sources</th></tr></thead>
      <tbody>${assetRows.map(assetRow).join("")}</tbody>
    </table></div>
  </section>` : "";
  const stackRows = [...list].sort((a, b) => (Number(b.aum_usd_bn) || 0) - (Number(a.aum_usd_bn) || 0));
  const stackTxt = total >= 1000 ? `$${(total / 1000).toFixed(1)}T` : `$${Math.round(total)}B`;
  const stackNode = (f: Fund) => {
    const n = nearestFor(f.program_id);
    if (!n) return `<span class="sub">no atlas node</span>`;
    const href = infraHref(n.atlas_id) || `/arctic-economic-atlas?sel=${encodeURIComponent(n.atlas_id)}`;
    return `<a href="${esc(href)}">${esc(n.short)}</a><br><span class="sub">${esc(n.atlas_id)} · ${esc(n.country)}</span>`;
  };
  const stackSection = stackRows.length ? `
  <section class="assets" id="fund-stack" aria-label="The disclosed stack mapped fund by fund">
    ${fundsH2("The disclosed stack, mapped", `${stackRows.length} funds · ${stackTxt} disclosed AUM · mixed dates`)}
    <p class="lede">Every institution in the register, largest disclosed AUM first: its HQ point at its published precision, and the nearest fixed infrastructure node in the Arctic atlas measured great-circle from that point. This is a geographic proximity read, never a holding claim -- named holdings stay in the asset ledger above. Machine-readable: <a href="/api/fund-arctic-assets.json">/api/fund-arctic-assets.json</a>.</p>
    <div class="tbl-wrap"><table class="asset-tbl stack-tbl">
      <thead><tr><th>Fund</th><th>Class</th><th>HQ point</th><th>Disclosed AUM</th><th>Nearest atlas node</th><th>Distance</th></tr></thead>
      <tbody>${stackRows.map((f) => {
        const hq = hqFor(f.program_id);
        const n = nearestFor(f.program_id);
        return `<tr>
        <td><a href="/funds/${esc(f.program_id)}">${esc(f.program_name)}</a><br><span class="sub">${esc(f.program_id)}</span></td>
        <td><span class="chip">${esc(fundClass(f))}</span></td>
        <td>${esc(f.city)}, ${esc(f.country)}${hq ? `<br><span class="sub">${esc(hq.precision)} point</span>` : ""}</td>
        <td>${esc(usd(f.aum_usd_bn))}</td>
        <td>${stackNode(f)}</td>
        <td>${n ? esc(fmtKm(n.km)) : "-"}</td>
      </tr>`;
      }).join("")}</tbody>
      <tfoot><tr><td colspan="3"><b>${stackRows.length} institutions</b></td><td><b>${stackTxt}</b> disclosed</td><td colspan="2"><span class="sub">nearest node is proximity, not ownership</span></td></tr></tfoot>
    </table></div>
  </section>` : "";

  const ld = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Arctic pension and sovereign wealth funds",
    description: "Headquarters, assets under management, managers and verified Arctic holdings for 48 pension and sovereign wealth funds across Arctic states and Arctic Council observer states.",
    url: canonical,
    inLanguage: l,
    creator: { "@type": "Organization", name: "ArcticTradeLanes.com", url: ORIGIN },
    license: `${ORIGIN}/atlas/atlas.geojson`,
    temporalCoverage: "2025/2026",
    spatialCoverage: "Arctic and Arctic-interested capital",
    distribution: [{ "@type": "DataDownload", contentUrl: `${ORIGIN}/data/arctic_pension_sovereign_funds.csv`, encodingFormat: "text/csv" }],
  };

  const card = (f: Fund) => `
<article class="card" id="${esc(f.program_id.toLowerCase())}" data-cls="${fundClass(f)}" data-country="${esc(f.country)}">
  <header>
    <div>
      <h3><a href="${esc(f.official_url)}" rel="noopener" target="_blank">${esc(f.program_name)}</a></h3>
      <p class="sub">${esc(f.program_type)} · ${esc(f.city)}, ${esc(f.country)} · founded ${esc(f.founded || "n/d")}</p>
    </div>
    <div class="aum"><b>${esc(usd(f.aum_usd_bn))}</b>${fxAum(f.aum_usd_bn)}<span class="aul" aria-hidden="true"><span style="width:${Math.round(Math.sqrt((Number(f.aum_usd_bn) || 0) / maxAum) * 100)}%"></span></span><span>${esc(f.aum_local || "")}${f.aum_local && f.aum_as_of ? " · " : ""}${esc(f.aum_as_of || "")}</span></div>
  </header>
  <dl>
    <div><dt>Manager</dt><dd>${esc(f.operator)}</dd></div>
    <div><dt>Assets</dt><dd>${esc(f.key_benefits)}</dd></div>
    <div><dt>Arctic assets</dt><dd>${esc(f.arctic_assets)}</dd></div>
    <div><dt>Arctic relevance</dt><dd>${esc(f.arctic_relevance)}</dd></div>
    <div><dt>HQ coordinates</dt><dd>${esc(f.latitude)}, ${esc(f.longitude)}</dd></div>
    <div><dt>Last verified</dt><dd>${esc(f.last_verified)}</dd></div>
    <div id="people-${esc(f.program_id.toLowerCase())}"><dt>Key people (${leadersFor(f.program_id).length})</dt><dd>${leadersFor(f.program_id).map((l) => `<b>${esc(l.name)}</b> -- ${esc(l.title)}${l.note && l.note !== l.title ? ` <span class="sub">(${esc(l.note)})</span>` : ""}`).join("<br>") || `<span class="sub">no named leader recorded yet</span>`} <span class="sub">· from the UnicornsMap.com fund register, as of ${esc(leadersAsOf())}</span></dd></div>
  </dl>
  <footer>
    <span class="badge ${tone(f.label)}">${esc(f.label || "UNRATED")} · confidence ${esc(f.confidence)}/100</span>
    <a class="btn" href="/arctic-economic-atlas?focus=${encodeURIComponent(f.program_id)}&amp;layer=funds#z=4">Show on map →</a>
    ${links(f.sources)}
  </footer>
</article>`;

  return `<!doctype html>
<html lang="${l}"${l === "ar" ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${FUNDS_EDGE_HEAD}
${fundsLiveMapAssets()}
<title>${esc(copy.title)} · ArcticTradeLanes</title>
<meta name="description" content="${esc(copy.lede)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(copy.title)}">
<meta property="og:description" content="${esc(copy.lede)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${l}">
<meta property="og:image" content="${ORIGIN}/og/funds/index.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="Arctic pension and sovereign wealth capital: 48 funds, disclosed AUM, 19 countries on the Arctic Trade Lanes register">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@alexdolbun">
<meta name="twitter:image" content="${ORIGIN}/og/funds/index.png">
<meta name="twitter:image:alt" content="Arctic pension and sovereign wealth capital: 48 funds, disclosed AUM, 19 countries on the Arctic Trade Lanes register">
<link rel="canonical" href="${canonical}">
${hzActive ? '<meta name="robots" content="noindex, follow">' : ""}
${alts}
<link rel="alternate" hreflang="x-default" href="${ORIGIN}/funds">
<link rel="alternate" type="application/geo+json" href="/atlas/atlas.geojson" title="Atlas GeoJSON">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
header.top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;border-bottom:1px solid var(--line)}
header.top .brand{font-weight:700;color:var(--fg);text-decoration:none}nav a{margin-right:14px;text-decoration:none;font-size:15px}
h1{font-size:clamp(24px,3.6vw,36px);line-height:1.2;margin:22px 0 8px;text-wrap:balance}
.lede{color:#c9d8e6;max-width:760px}.stats{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 8px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px;min-width:150px}
.stat b{display:block;font-size:20px;color:var(--gold)}.stat span{font-size:13px;color:var(--mut)}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0}
.controls input,.controls select{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:9px 12px;font:inherit}
.controls input{flex:1;min-width:220px}
.map-card{margin:18px 0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--card)}
#capital-map{height:min(58vh,470px);width:100%;background:#04101c}
.map-legend{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px;border-top:1px solid var(--line);align-items:center}
.map-legend button{background:transparent;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.map-legend button.on{color:var(--fg);border-color:var(--acc);background:#0d2438}
.map-legend .key{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mut)}
.map-legend .key i{width:9px;height:9px;border-radius:50%;display:inline-block}
.map-legend a{margin-left:auto;font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0}
.card header{display:flex;flex-wrap:wrap;gap:10px 20px;justify-content:space-between;align-items:flex-start}
.card h3{margin:0;font-size:20px}.card h3 a{color:var(--fg);text-decoration:none}.card h3 a:hover{text-decoration:underline}
.sub{margin:2px 0 0;color:var(--mut);font-size:14px}
.aum{text-align:right}.aum b{display:block;font-size:19px;color:var(--gold)}.aum span{font-size:12px;color:var(--mut)}.aum .fxlocal,.hero .fxlocal{display:block;font-size:12.5px;color:var(--acc);font-variant-numeric:tabular-nums}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px 22px;margin:14px 0 0}
dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}dd{margin:0}
.card footer{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:14px}
.badge{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid}
.badge.ok{color:#86efac;border-color:#14532d;background:#052e16}.badge.mid{color:#fde047;border-color:#713f12;background:#1c1917}.badge.low{color:#fca5a5;border-color:#7f1d1d;background:#1f1315}
.btn{color:var(--fg);background:#173550;border:1px solid var(--line);border-radius:8px;padding:6px 11px;text-decoration:none;font-size:14px}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
.langs{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:10px;font-size:12.5px}
.langs a{color:var(--mut);text-decoration:none}.langs a:hover{color:var(--fg)}.langs a[aria-current]{color:var(--fg);font-weight:700}
${POLAR_CSS}${polarMapCss()}${fundsLiveMapCss()}${horizonCss()}${edgeCss()}${fundsChromeCss()}
</style>
</head>
<body>
  ${fundsTopBar({ current: "funds" })}
<main>
  ${fundsHero({
    eyebrow: ["Arctic capital", "GIS OSINT register", "horizon 2026-2036"],
    title: copy.title,
    lede: copy.lede,
    facts: [
      { v: String(list.length), k: "funds mapped" },
      { v: total >= 1000 ? `$${(total / 1000).toFixed(1)}T` : `$${Math.round(total)}B`, k: "disclosed AUM · mixed dates" },
      { v: String(countries.length), k: "HQ countries" },
      { v: String(leaderCount), k: "named leaders" },
      { v: String(horizonFiltered({}).length), k: "horizon events" },
      { v: String(assetPinCount), k: "asset pins" },
    ],
    chips: [
      `${arcticLinked} funds with a verified Arctic asset note`,
      hzActive ? `${hzEntries.length} horizon events in this filter` : "Retail · B2B · B2G access lines on every horizon entry",
    ],
  })}
  <section class="map-card" id="polar-map" aria-label="Arctic capital map: fund headquarters, named leaders and mapped Arctic assets">  <nav class="atl-jump" aria-label="On this page">
    <a href="#polar-map">Fund map</a>
    <a href="#countries">Countries · ${countries.length}</a>
    <a href="#fund-stack">Stack · ${list.length}</a>    <a href="#fund-assets">Assets · ${assetRows.length}</a>
    <a href="#horizon">Horizon · ${horizonFiltered({}).length}</a>
    <a href="#list">Fund records · ${list.length}</a>
    <a href="#contribute">GitHub</a>
  </nav>
    ${fundsMapHead({ title: "Arctic capital map", sub: "OpenFreeMap · live pins · funds, named leaders, mapped assets", href: "/arctic-economic-atlas?layer=funds", label: "Open the Capital layer" })}
    ${fundsLiveMapHtml(liveMapData(list, { peopleOn: people }))}
    <details class="pm-details">
    <summary>Static polar projection · no-JS · crawler-safe · ${personCount} people pins</summary>
    <figure class="pm-figure">
      ${polar}
      <figcaption>North-polar stereographic projection, EPSG:3996 parameters (lat_0 90, lat_ts 71, lon_0 0) · Arctic Circle dashed · cyan dotted line is the September median sea-ice edge, 1981-2010 (NSIDC Sea Ice Index v4.0) · circles are fund headquarters, sized by disclosed AUM · diamond badges are mapped Arctic assets or regional anchors, each with its category glyph and colour · <a href="/api/fund-arctic-assets.json">asset registry JSON</a> · drawn as inline SVG with no tile server, so it survives crawlers and offline reads.${hzActive ? " Gold dashed rings mark headquarters countries with a matching 2026-2036 horizon event; they are country-level context, not event locations." : ""}</figcaption>
    </figure>
    </details>
    <div class="map-legend" id="map-legend">
      <button type="button" data-cls="" class="on">All ${list.length}</button>
      <button type="button" data-cls="sovereign"><span class="key"><i style="background:#fde047"></i>Sovereign &amp; state</span></button>
      <button type="button" data-cls="pension"><span class="key"><i style="background:#7cc8ff"></i>Pension</span></button>
      <button type="button" data-cls="insurance"><span class="key"><i style="background:#f472b6"></i>Insurance &amp; managers</span></button>
      <a href="/api/funds.geojson">GeoJSON</a>
      <a href="/atlas/atlas.3996.geojson">EPSG:3996</a>
      ${people
        ? `<a href="?${[filter.year !== undefined ? `hz_year=${filter.year}` : "", filter.cat ? `hz_cat=${filter.cat}` : "", filter.aud ? `hz_aud=${filter.aud}` : "", "people=0"].filter(Boolean).join("&")}#polar-map" aria-label="Hide the ${personCount} key-people pins">People ${personCount} · on</a>`
        : `<a href="?${[filter.year !== undefined ? `hz_year=${filter.year}` : "", filter.cat ? `hz_cat=${filter.cat}` : "", filter.aud ? `hz_aud=${filter.aud}` : ""].filter(Boolean).join("&")}#polar-map" aria-label="Show the key-people pins">People · off</a>`}
    </div>
    ${horizonRailHTML({ filter, clearHref: `${p}/funds#horizon-map`, fundsMatched, totalFunds: list.length })}
  </section>
  <div class="controls atl-toolbar" role="search">
    <input id="q" type="search" placeholder="Filter by fund, country, city, manager…" aria-label="Filter funds">
    <select id="t" aria-label="Filter by type"><option value="">All types</option>${types.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
    <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>Download CSV</a>
    <a class="btn" href="/arctic-economic-atlas?layer=funds">Open Capital layer on map →</a>
    <span class="atl-count" id="shown" aria-live="polite">${list.length} of ${list.length} funds</span>
  </div>
  <section class="countries" id="countries" aria-label="Country briefings">
    ${fundsH2("Country briefings", "languages · currencies · key managers · plans 2026-2036")}
    <p class="lede">Every country that hosts a mapped fund, with its languages in their own names, its currency, the key manager in office and the long-term plans that run into 2026-2036. Every item links its public source. Machine-readable: <a href="/api/fund-country-alpha.json">/api/fund-country-alpha.json</a>.</p>
    <style>${countryAlphaCss()}</style>
    ${countries.map((c) => { const a = countryAlphaFor(c); return a ? countryAlphaCard(a, { funds: list.filter((x) => x.country === c).map((x) => ({ id: x.program_id, name: x.program_name })) }) : ""; }).join("")}
    <h3>GIS OSINT USPs on this register</h3>
    ${gisUsps()}
  </section>
  ${assetTable}  ${stackSection}
  ${horizonSectionAll(filter, `${p}/funds#horizon`)}
  ${fundsH2("Fund records", `${list.length} rows · filter by text, type or map class`)}
  <div id="list">${list.map(card).join("")}</div>
  <p class="sub" id="none" hidden>No fund matches this filter yet. Clear the search text or pick another type.</p>
  ${contributeBlock()}
  <p class="lede" style="margin-top:22px">Method: publicly reported AUM only; a fund is never given an invented figure. Confidence follows the ATL scale (90-100 multi-source/official, 70-89 two sources, 40-69 single source, 0-39 speculative). Arctic assets list a holding only where a filing, project shareholder list or fund disclosure names it.</p>
</main>
${fundsFooter({ current: "funds", lang: l, extra: `<nav class="langs" aria-label="Languages">${LOCALES.map((x) => `<a href="${pre(x)}/funds" hreflang="${x}" lang="${x}"${x === l ? ' aria-current="page"' : ""}>${x.toUpperCase()}</a>`).join("")}</nav>` })}
<script>
(function(){
  var q=document.getElementById('q'),t=document.getElementById('t'),cls='',cards=[].slice.call(document.querySelectorAll('#list .card'));
  var btns=[].slice.call(document.querySelectorAll('#map-legend [data-cls]'));
  function f(){var s=(q.value||'').toLowerCase(),ty=t.value,n=0;
    cards.forEach(function(c){var ok=(!s||c.textContent.toLowerCase().indexOf(s)>-1)&&(!ty||c.textContent.indexOf(ty)>-1)&&(!cls||c.getAttribute('data-cls')===cls);c.style.display=ok?'':'none';if(ok)n++;});
    var o=document.getElementById('shown');if(o)o.textContent=n+' of '+cards.length+' funds';
    var z=document.getElementById('none');if(z)z.hidden=n>0;}
  q.addEventListener('input',f);t.addEventListener('change',f);
  btns.forEach(function(b){b.addEventListener('click',function(){cls=b.getAttribute('data-cls')||'';btns.forEach(function(x){x.classList.toggle('on',x===b);});f();});});
})();
</script>
${fundsEdgeBoot()}
</body>
</html>`;
}

export function fundsSitemap(): string {
  const alts = [
    ...LOCALES.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${ORIGIN}${pre(x)}/funds"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/funds"/>`,
  ].join("\n");
  const localeRows = LOCALES.map(
    (x) => `  <url>\n    <loc>${ORIGIN}${pre(x)}/funds</loc>\n    <lastmod>2026-12-18</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${x === "en" ? "0.9" : "0.8"}</priority>\n${alts}\n  </url>`,
  ).join("\n");
  const fundRows = funds()
    .map((f) => `  <url><loc>${ORIGIN}/funds/${f.program_id}</loc><lastmod>2026-12-18</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${localeRows}\n${fundRows}\n</urlset>`;
}

/**
 * /funds/<PROGRAM_ID> (2026-12-17) -- one permanent URL per mapped fund.
 * Additive: the list page above is untouched. Each page carries its own
 * canonical, title, description and JSON-LD so the 48 records are indexable
 * individually, and links the fund's official website plus its ATL peers.
 */
const FUND_PAGE_CSS = `
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}
header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
header.top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;border-bottom:1px solid var(--line)}
header.top .brand{font-weight:700;color:var(--fg);text-decoration:none}
nav a{margin-right:14px;text-decoration:none;font-size:15px}
.crumbs{font-size:13px;color:var(--mut);margin:18px 0 0}.crumbs a{color:var(--mut)}
h1{font-size:clamp(26px,3.6vw,38px);line-height:1.15;margin:10px 0 6px;text-wrap:balance}
.sub{color:var(--mut);margin:0}
.hero{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between;margin:20px 0;padding:18px;background:var(--card);border:1px solid var(--line);border-radius:12px}
.hero .big{font-size:34px;color:var(--gold);font-weight:600;line-height:1.1}
.hero .loc{color:var(--mut);font-size:14px;margin-top:4px}
.badge{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid}
.badge.ok{color:#86efac;border-color:#14532d;background:#052e16}.badge.mid{color:#fde047;border-color:#713f12;background:#1c1917}.badge.low{color:#fca5a5;border-color:#7f1d1d;background:#1f1315}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px 22px;margin:18px 0}
dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}dd{margin:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0}
.card h2{font-size:17px;margin:0 0 8px}
.row{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}
.btn{color:var(--fg);background:#173550;border:1px solid var(--line);border-radius:8px;padding:6px 11px;text-decoration:none;font-size:14px}
ul.peers{margin:6px 0 0;padding-left:18px}ul.peers li{margin:4px 0}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
` + POLAR_CSS + polarMapCss();

export function fundPage(idRaw: string): string | null {
  const id = String(idRaw || "").trim().toUpperCase();
  const all = funds();
  const f = all.find((x) => String(x.program_id || "").toUpperCase() === id);
  if (!f) return null;
  const peers = all.filter((x) => x.country === f.country && x.program_id !== f.program_id);
  const url = `${ORIGIN}/funds/${f.program_id}`;
  const aumTxt = usd(f.aum_usd_bn);
  const desc = `${f.program_name}: ${f.program_type} headquartered in ${f.city}, ${f.country}; ${aumTxt} disclosed AUM${f.aum_local ? ` (${f.aum_local})` : ""}. Manager ${f.operator}. Arctic holdings and relevance, sourced from public filings.`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${f.program_name} · Arctic capital`,
    url,
    description: desc,
    isPartOf: { "@type": "Dataset", name: "Arctic pension and sovereign wealth funds", url: `${ORIGIN}/funds` },
    mainEntity: {
      "@type": "InvestmentFund",
      name: f.program_name,
      url: f.official_url,
      sameAs: f.official_url,
      fundManager: { "@type": "Organization", name: f.operator },
      location: { "@type": "Place", name: `${f.city}, ${f.country}`, geo: { "@type": "GeoCoordinates", latitude: Number(f.latitude), longitude: Number(f.longitude) } },
      foundingDate: f.founded,
    },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "ArcticTradeLanes", item: ORIGIN },
        { "@type": "ListItem", position: 2, name: "Funds", item: `${ORIGIN}/funds` },
        { "@type": "ListItem", position: 3, name: f.program_name, item: url },
      ],
    },
  };

  const peerLis = peers.length
    ? peers.map((p) => `<li><a href="/funds/${esc(p.program_id)}">${esc(p.program_name)}</a> <span style="color:var(--mut)">· ${esc(usd(p.aum_usd_bn))}</span></li>`).join("")
    : `<li style="color:var(--mut)">No other mapped fund is headquartered in ${esc(f.country)}.</li>`;

  const polar = polarMapSvg({
    pins: polarPins(all),
    focus: f.program_id,
    ariaLabel: `${f.program_name} on the Arctic projection, ringed, with its mapped Arctic assets tethered`,
    title: `${f.program_name} -- Arctic polar map`,
  });
  const mine = assetsFor(f.program_id);
  const near = nearestFor(f.program_id);
  const hq = hqFor(f.program_id);
  const assetsSection = mine.length ? `
  <div class="card" id="assets">
    <h2>Arctic assets and exposures</h2>
    <p class="sub">Each line is a disclosure in the fund's own row, kept verbatim as evidence. A pin means the asset or anchor also exists in the Arctic atlas; the category badge on the polar map carries the atlas coordinates.</p>
    <ul class="peers asset-list">
      ${mine.map((e) => `<li><span class="chip">${esc(e.kind)}</span> ${e.assets.map((a) => `${assetTag(a)}${a.pin && a.atlas_id ? ` · <a href="/arctic-economic-atlas?layer=funds">${esc(a.atlas_id)}</a>` : ""}`).join("; ")}<br><span class="sub">${esc(e.evidence)}</span><br>${e.sources.map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">source ${i + 1}</a>`).join(" ")}</li>`).join("")}
    </ul>
  </div>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${FUNDS_EDGE_HEAD}
${fundsLiveMapAssets()}
<title>${esc(f.program_name)} · ${esc(f.country)} · Arctic capital</title>
<meta name="description" content="${esc(desc.slice(0, 300))}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(f.program_name)} · Arctic capital">
<meta property="og:description" content="${esc(desc.slice(0, 300))}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="en">
<meta property="og:image" content="${ORIGIN}/og/funds/${esc(f.program_id)}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="${esc(f.program_name)}, ${esc(f.city)}, ${esc(f.country)}: ${esc(aumTxt)} disclosed AUM, Arctic capital dossier">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@alexdolbun">
<meta name="twitter:image" content="${ORIGIN}/og/funds/${esc(f.program_id)}.png">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${FUND_PAGE_CSS}${fundsLiveMapCss()}${horizonCss()}${edgeCss()}${fundsChromeCss()}</style>
</head>
<body>
  ${fundsTopBar({ current: "fund", trail: [f.program_id] })}
<main>
  <section class="atl-hero atl-hero-fund" style="--c:${CLASS_COLOR[fundClass(f)]}">
  <p class="atl-eyebrow"><span><a href="/funds">Arctic capital</a></span><i aria-hidden="true"></i><span>fund dossier</span><i aria-hidden="true"></i><span>${esc(f.program_id)}</span></p>
  <h1>${esc(f.program_name)}</h1>
  <p class="sub">${esc(f.program_type)} · ${esc(f.city)}, ${esc(f.country)} · founded ${esc(f.founded || "n/d")} · mapped as ${esc(f.program_id)}</p>
  <div class="hero">
    <div>
      <div class="big">${esc(aumTxt)}</div>
      ${fxAum(f.aum_usd_bn)}
      <div class="loc">${esc(f.aum_local || "")}${f.aum_local && f.aum_as_of ? " · " : ""}${esc(f.aum_as_of || "")} · disclosed AUM, as of the date shown</div>
    </div>
    <span class="badge ${tone(f.label)}">${esc(f.label || "UNRATED")} · confidence ${esc(f.confidence)}/100</span>
  </div>
  <ul class="atl-kpis">
    <li><b>${assetsFor(f.program_id).length}</b> registry ${assetsFor(f.program_id).length === 1 ? "entry" : "entries"}</li>
    <li><b>${leadersFor(f.program_id).length}</b> named ${leadersFor(f.program_id).length === 1 ? "leader" : "leaders"}</li>
    <li><b>${horizonForFund(f.country, f.program_id).length}</b> horizon ${horizonForFund(f.country, f.program_id).length === 1 ? "event" : "events"}</li>
    <li><b>${peers.length + 1}</b> ${peers.length ? "funds" : "fund"} in ${esc(f.country)}</li>
    <li><b>${Math.round(Math.abs(arcticDistanceKm(Number(f.latitude)))).toLocaleString("en-US")} km</b> ${arcticDistanceKm(Number(f.latitude)) >= 0 ? "north of" : "south of"} the Arctic Circle</li>
  </ul>
  </section>
  <section class="map-card" id="polar-map" aria-label="Arctic capital map for ${esc(f.program_name)}">
    ${fundsMapHead({ title: "Focus map", sub: "OpenFreeMap · this fund · its named leaders · mapped assets", href: "/arctic-economic-atlas?focus=" + encodeURIComponent(f.program_id) + "&layer=funds#z=4", label: "Open on the atlas" })}
    ${fundsLiveMapHtml(liveMapData(all, { focus: f.program_id, mode: "fund" }))}
    <details class="pm-details">
    <summary>Static polar projection · no-JS · crawler-safe</summary>
    <figure class="pm-figure">
      ${polar}
      <figcaption>North-polar stereographic projection, EPSG:3996 parameters · Arctic Circle dashed · cyan dotted line is the September median sea-ice edge, 1981-2010 (NSIDC) · this fund is ringed and its mapped Arctic assets are category badges tethered to it · every circle links to its fund page.</figcaption>
    </figure>
    </details>
  </section>
  <dl>
    <div><dt>Manager</dt><dd>${esc(f.operator)}</dd></div>
    <div><dt>Headquarters</dt><dd>${esc(f.city)}, ${esc(f.country)} · ${esc(f.latitude)}, ${esc(f.longitude)}</dd></div>
    <div><dt>HQ point precision</dt><dd>${esc(f.geo_precision || "city")}${hq ? "" : " (no registry entry)"} · <a href="${esc(f.geo_source)}" rel="noopener" target="_blank">coordinate source</a></dd></div>
    <div><dt>Nearest atlas infrastructure</dt><dd>${near ? `${esc(near.short)} (${esc(near.atlas_id)}) · ${esc(fmtKm(near.km))} · <a href="${esc(infraHref(near.atlas_id) || `/arctic-economic-atlas?sel=${encodeURIComponent(near.atlas_id)}`)}">open on the atlas</a>` : "no atlas node"}</dd></div>
    <div><dt>Polar position</dt><dd>${(() => { const d = arcticDistanceKm(Number(f.latitude)); return d >= 0 ? `${Math.round(d).toLocaleString("en-US")} km north of the Arctic Circle` : `${Math.round(-d).toLocaleString("en-US")} km south of the Arctic Circle`; })()}</dd></div>
    <div><dt>Assets</dt><dd>${esc(f.key_benefits)}</dd></div>
    <div><dt>Arctic assets</dt><dd>${esc(f.arctic_assets)}</dd></div>
    <div><dt>Arctic relevance</dt><dd>${esc(f.arctic_relevance)}</dd></div>
    <div><dt>Last verified</dt><dd>${esc(f.last_verified)}</dd></div>
  </dl>
  <style>${countryAlphaCss()}</style>
  ${(() => { const a = countryAlphaFor(f.country); return a ? countryAlphaCard(a) : ""; })()}
  ${assetsSection}
  ${leadersCard(f.program_id, f.program_name, f.city, f.country)}
  ${horizonSectionFund(f)}
  <div class="card">
    <h2>Official website and sources</h2>
    <div class="row">
      <a class="btn" href="${esc(f.official_url)}" rel="noopener" target="_blank">${esc(f.official_url)} →</a>
      <a class="btn" href="/arctic-economic-atlas?focus=${encodeURIComponent(f.program_id)}&amp;layer=funds#z=4">Show on the Arctic atlas →</a>
      <a class="btn" href="/data/arctic_pension_sovereign_funds.csv" download>Download the dataset (CSV)</a>
    </div>
    <p>${links(f.sources)}</p>
  </div>
  <div class="card">
    <h2>Other mapped funds in ${esc(f.country)}</h2>
    <ul class="peers">${peerLis}</ul>
  </div>
  ${contributeBlock()}
</main>
${fundsFooter({ current: "fund", extra: `<nav class="langs" aria-label="Languages"><a href="/funds">all 48 funds</a></nav>` })}
${fundsEdgeBoot()}
</body>
</html>`;
}
