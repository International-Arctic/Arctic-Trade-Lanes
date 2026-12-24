/**
 * /join (2026-12-06) — commercial entry point for ArcticTradeLanes.com.
 *
 * Nine native-language editions (en, el, ru, zh, nb, fi, ja, ko, fr) so the
 * corridor intelligence is reachable from the countries that actually own the
 * tonnage, the shipyards and the freight: Greece, Russia, China, Norway,
 * Finland, Japan, Korea, Canada, USA — plus an "any country" lane.
 *
 * Every number on this page is either taken from a live layer (people map,
 * atlas counts) or labelled as an organiser/listing claim. No invented prices:
 * the x402 SKUs quoted here are the ones already sold on /pricing and in the
 * people-map gathering layer.
 */

import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";
export const JOIN_LOCALES = [
  "en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it",
  "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is",
  // ARCTIC-LANGS-20261218
  "nn", "se", "kl", "iu", "fo",
] as const;
type Lc = (typeof JOIN_LOCALES)[number];

const SITE = "https://arctictradelanes.com";

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type Copy = {
  title: string;
  lede: string;
  uspHead: string;
  usp: { h: string; p: string }[];
  geoHead: string;
  geoSub: string;
  ctaHead: string;
  ctaSub: string;
  intel: string;
  list: string;
  sponsor: string;
  partner: string;
  proof: string;
  navAtlas: string;
  navPeople: string;
  navJoin: string;
  navCollab: string;
  navPricing: string;
  ossHead: string;
  ossSub: string;
};

const EN: Copy = {
  title: "Join the Arctic trade intelligence network",
  lede:
    "ArcticTradeLanes.com maps the Northern Sea Route, the Northwest Passage and the Polar Silk Road as open, sourced, machine-payable intelligence — then puts the people who move that capital on the same map. Owners, charterers, yards, insurers, brokers, ports and the family offices behind them all read the same layers.",
  uspHead: "Why operators, owners and investors use this",
  usp: [
    {
      h: "People, not just polygons",
      p:
        "112 pinned people and 91 Greek maritime principals with role, organisation and city, each linked to a dossier that names its sources. The Greek cohort alone is the Capital Link Invest in Greece 2026 speaker list — owners of ice-class tonnage, shipyards, banks and the ministry that funds them.",
    },
    {
      h: "Ice-class capital, sourced",
      p:
        "Arctic-proven tonnage is named, not implied: Tsakos Energy Navigation ice-class 1A tankers, Dynagas Arc7/Arc4 LNG carriers. Each row carries the company filing it came from, so a charterer can check before a fixture and a fund can check before a ticket.",
    },
    {
      h: "Corridor layers you can cite",
      p:
        "27 lanes, 155 ports, 103 cities, 69 shipyards, 51 tankers, 55 icebreakers and 713 funding programmes on an EPSG:3996 polar atlas, published as GeoJSON. Every record has a public source; nothing classified, nothing scraped from credentials.",
    },
    {
      h: "Machine-payable, no sales call",
      p:
        "Corridor intelligence settles in USDC over x402 on Base. An agent can buy a route lookup for 5 USDC without an account, an RFP or a human on the phone — the same rail the $UM-Radar network uses.",
    },
    {
      h: "One map for finance and freight",
      p:
        "Family offices price the lane; operators run it. The same graph carries ports, programmes, tonnage and the principals behind them, so a diligence memo and a voyage plan read off one substrate.",
    },
    {
      h: "Updated like a feed, not a brochure",
      p:
        "Layers refresh on a monitored cycle and the daily share card carries the date. If a lane, a programme or a principal changes, the map changes — you are never reading last quarter's PDF.",
    },
  ],
  geoHead: "Where the demand is — pick your corridor",
  geoSub:
    "Native-language editions are live for each market below. Open the layer, then join from whichever country you operate in — there is no cap and no waiting list.",
  ctaHead: "Three ways in, all priced in the open",
  ctaSub: "Buy a single lookup, list what you operate, or sponsor a corridor dossier. Enterprise and dataset licensing run through the same desk.",
  intel: "Route intelligence — 5 USDC via x402",
  list: "List your company or asset — from the people map",
  sponsor: "Sponsor a corridor dossier — 149 USDC / 30d",
  partner: "Partnership, dataset licence, enterprise feed",
  proof: "Live layers, checked 2026-12-06",
  navAtlas: "Atlas",
  navPeople: "People map",
  navJoin: "Join",
  navCollab: "Collaborate",
  navPricing: "Pricing",
  ossHead: "Open source, open layers",
  ossSub:
    "The atlas, this site's code and the dataset are public on GitHub under the International-Arctic organisation. Open an issue with a corridor record and its source, or star the repos to follow the layers.",
};

const COPY: Record<string, Partial<Copy>> = {
  el: {
    ...EN,
    title: "Μπείτε στο δίκτυο αρκτικής εμπορικής πληροφόρησης",
    lede:
      "Το ArcticTradeLanes.com χαρτογραφεί τον Βόρειο Θαλάσσιο Δρόμο, το Βορειοδυτικό Πέρασμα και τον Δρόμο του Μεταξιού του Πάγου ως ανοιχτή, τεκμηριωμένη πληροφόρηση με πληρωμή μέσω μηχανής — και βάζει στο ίδιο χάρτη τους ανθρώπους που κινούν αυτό το κεφάλαιο. Πλοιοκτήτες, ναυλωτές, ναυπηγεία, ασφαλιστές, μεσίτες, λιμάνια και τα family offices πίσω τους διαβάζουν τα ίδια επίπεδα.",
    uspHead: "Γιατί το χρησιμοποιούν επιχειρήσεις, πλοιοκτήτες και επενδυτές",
    usp: [
      {
        h: "Άνθρωποι, όχι μόνο πολύγωνα",
        p:
          "112 καρφιτσωμένα πρόσωπα και 91 Έλληνες παράγοντες της ναυτιλίας με ρόλο, οργανισμό και πόλη, ο καθένας συνδεδεμένος με φάκελο που ονομάζει τις πηγές του. Η ελληνική ομάδα είναι η λίστα ομιλητών του Capital Link Invest in Greece 2026 — ιδιοκτήτες παγοκλασικού τονάζ, ναυπηγεία, τράπεζες και το υπουργείο που τα χρηματοδοτεί.",
      },
      {
        h: "Παγοκλασικό κεφάλαιο, τεκμηριωμένο",
        p:
          "Το αρκτικά αποδεδειγμένο τονάζ ονομάζεται, δεν υπονοείται: δεξαμενόπλοια κλάσης πάγου 1A της Tsakos Energy Navigation, πλοία LNG Arc7/Arc4 της Dynagas. Κάθε γραμμή φέρει την εταιρική πηγή της.",
      },
      {
        h: "Επίπεδα διαδρόμων που μπορείτε να επικαλεστείτε",
        p:
          "27 διάδρομοι, 155 λιμάνια, 103 πόλεις, 69 ναυπηγεία, 51 δεξαμενόπλοια, 55 παγοθραυστικά και 713 προγράμματα χρηματοδότησης σε πολικό άτλαντα EPSG:3996, δημοσιευμένα ως GeoJSON.",
      },
      {
        h: "Πληρωμή από μηχανή, χωρίς τηλεφωνήματα",
        p:
          "Η πληροφόρηση διαδρόμων διακανονίζεται σε USDC μέσω x402 στο Base. Ένας πράκτορας αγοράζει αναζήτηση διαδρομής για 5 USDC χωρίς λογαριασμό ή ανθρώπινη έγκριση.",
      },
      {
        h: "Ένας χάρτης για χρηματοδότηση και ναυτιλία",
        p:
          "Τα family offices κοστολογούν τον διάδρομο· οι επιχειρήσεις τον εκτελούν. Το ίδιο γράφημα φέρει λιμάνια, προγράμματα, τονάζ και τους ανθρώπους πίσω τους.",
      },
      {
        h: "Ενημέρωση σαν ροή, όχι σαν φυλλάδιο",
        p:
          "Τα επίπεδα ανανεώνονται σε εποπτευόμενο κύκλο και η καθημερινή κάρτα φέρει ημερομηνία. Αν αλλάξει διάδρομος ή πρόσωπο, αλλάζει ο χάρτης.",
      },
    ],
    geoHead: "Πού είναι η ζήτηση — διαλέξτε διάδρομο",
    geoSub:
      "Υπάρχουν εκδόσεις σε κάθε γλώσσα των αγορών παρακάτω. Ανοίξτε το επίπεδο και μπείτε από τη χώρα στην οποία δραστηριοποιείστε — χωρίς όριο συμμετοχών και χωρίς λίστα αναμονής.",
    ctaHead: "Τρεις τρόποι συμμετοχής, με ανοιχτές τιμές",
    ctaSub: "Αγοράστε μία αναζήτηση, καταχωρίστε ό,τι διαχειρίζεστε ή χορηγήστε φάκελο διαδρόμου. Οι επιχειρηματικές άδειες περνούν από το ίδιο γραφείο.",
    intel: "Πληροφόρηση διαδρομών — 5 USDC μέσω x402",
    list: "Καταχωρίστε την εταιρεία ή το περιουσιακό σας στοιχείο",
    sponsor: "Χορηγήστε φάκελο διαδρόμου — 149 USDC / 30 ημέρες",
    partner: "Συνεργασία, άδεια δεδομένων, εταιρική ροή",
    proof: "Ζωντανά επίπεδα, έλεγχος 2026-12-06",
    navAtlas: "Άτλας",
    navPeople: "Χάρτης προσώπων",
    navJoin: "Συμμετοχή",
    navCollab: "Συνεργασία",
    navPricing: "Τιμές",
  },
  ru: {
    ...EN,
    title: "Войдите в сеть арктической торговой аналитики",
    lede:
      "ArcticTradeLanes.com описывает Северный морской путь, Северо-Западный проход и Полярный шёлковый путь как открытые, документированные данные с машинной оплатой — и ставит на ту же карту людей, которые двигают этот капитал. Судовладельцы, фрахтователи, верфи, страховщики, брокеры, порты и family offices за ними читают одни и те же слои.",
    uspHead: "Зачем это операторам, судовладельцам и инвесторам",
    usp: [
      {
        h: "Люди, а не только полигоны",
        p:
          "112 человек на карте и 91 греческий руководитель судоходства с ролью, организацией и городом, у каждого — досье с указанием источников. Греческая когорта — это список спикеров Capital Link Invest in Greece 2026: владельцы ледового тоннажа, верфи, банки и министерство, которое их финансирует.",
      },
      {
        h: "Ледовый капитал — с источником",
        p:
          "Арктический тоннаж назван прямо: танкеры ледового класса 1A Tsakos Energy Navigation, газовозы Arc7/Arc4 Dynagas. За каждой строкой стоит корпоративный документ.",
      },
      {
        h: "Слои коридоров, на которые можно ссылаться",
        p:
          "27 маршрутов, 155 портов, 103 города, 69 верфей, 51 танкер, 55 ледоколов и 713 программ финансирования в полярном атласе EPSG:3996, опубликованные как GeoJSON.",
      },
      {
        h: "Машинная оплата без звонков",
        p:
          "Аналитика коридоров рассчитывается в USDC через x402 в Base. Агент покупает справку по маршруту за 5 USDC без аккаунта и без согласований.",
      },
      {
        h: "Одна карта для финансов и фрахта",
        p:
          "Family offices оценивают маршрут, операторы его выполняют. Один граф несёт порты, программы, тоннаж и людей за ними.",
      },
      {
        h: "Обновление как поток, а не как брошюра",
        p:
          "Слои обновляются в контролируемом цикле, а ежедневная карточка несёт дату. Изменился маршрут или человек — изменилась карта.",
      },
    ],
    geoHead: "Где спрос — выберите коридор",
    geoSub:
      "Ниже есть издания на языках этих рынков. Откройте слой и присоединяйтесь из страны, где вы работаете — без лимита участников и без листа ожидания.",
    ctaHead: "Три способа войти, все цены открыты",
    ctaSub: "Купите одну справку, разместите свой актив или спонсируйте досье коридора. Корпоративные лицензии — через тот же офис.",
    intel: "Аналитика маршрута — 5 USDC через x402",
    list: "Разместите компанию или актив — с карты людей",
    sponsor: "Спонсируйте досье коридора — 149 USDC / 30 дней",
    partner: "Партнёрство, лицензия на датасет, корпоративный поток",
    proof: "Живые слои, проверено 2026-12-06",
    navAtlas: "Атлас",
    navPeople: "Карта людей",
    navJoin: "Участие",
    navCollab: "Сотрудничество",
    navPricing: "Цены",
  },
  zh: {
    ...EN,
    title: "加入北极贸易情报网络",
    lede:
      "ArcticTradeLanes.com 把北方海航道、西北航道和冰上丝绸之路绘制成开放、可溯源、可由机器付费的情报层，并把推动这些资本的人放在同一张地图上。船东、租家、船厂、保险人、经纪人、港口以及其背后的家族办公室读取的是同一套图层。",
    uspHead: "为什么运营商、船东与投资者在用",
    usp: [
      {
        h: "是人，不只是多边形",
        p:
          "地图上 112 位人物与 91 位希腊航运负责人，含职务、机构与城市，每人链接到列明来源的档案。希腊组即 Capital Link Invest in Greece 2026 演讲名单——冰级吨位船东、船厂、银行与出资部门。",
      },
      {
        h: "冰级资本，有据可查",
        p:
          "北极验证吨位直接点名：Tsakos Energy Navigation 的 1A 冰级油轮、Dynagas 的 Arc7/Arc4 LNG 船。每行都标注其来源文件，租家在成交前、基金在下单前都能核验。",
      },
      {
        h: "可引用的通道图层",
        p:
          "EPSG:3996 极地地图集上的 27 条航线、155 个港口、103 座城市、69 家船厂、51 艘油轮、55 艘破冰船和 713 个融资计划，以 GeoJSON 发布，每条记录都有公开来源。",
      },
      {
        h: "机器付费，无需销售电话",
        p:
          "通道情报通过 Base 上的 x402 以 USDC 结算。代理可花 5 USDC 购买一次航线查询，无需账户、无需招标流程、无需人工批准。",
      },
      {
        h: "金融与货运共用一张图",
        p:
          "家族办公室为航线定价，运营商执行航线。同一张图承载港口、计划、吨位与其背后的人。",
      },
      {
        h: "像信息流一样更新，而不是宣传册",
        p:
          "图层按监控周期刷新，每日分享卡带日期。航线、计划或人物一变，地图就变。",
      },
    ],
    geoHead: "需求在哪里——选择你的通道",
    geoSub: "以下每个市场都有本地语言版本。打开图层，再从你经营所在的国家加入——不设名额，没有等候名单。",
    ctaHead: "三种加入方式，价格公开",
    ctaSub: "购买单次查询、登记你的资产，或赞助通道档案。企业授权与数据集许可走同一窗口。",
    intel: "航线情报 — 5 USDC（x402）",
    list: "登记你的公司或资产 — 从人物地图进入",
    sponsor: "赞助通道档案 — 149 USDC / 30 天",
    partner: "合作、数据许可、企业级数据流",
    proof: "实时图层，核验于 2026-12-06",
    navAtlas: "地图集",
    navPeople: "人物地图",
    navJoin: "加入",
    navCollab: "合作",
    navPricing: "价格",
  },
  nb: {
    ...EN,
    title: "Bli med i nettverket for arktisk handelsetterretning",
    lede:
      "ArcticTradeLanes.com kartlegger Nordøstpassasjen, Nordvestpassasjen og Polar Silkevei som åpne, kildesatte data med maskinbetaling — og setter menneskene som flytter kapitalen på samme kart. Redere, befraktere, verft, forsikrere, meglere, havner og familie kontorene bak dem leser de samme lagene.",
    uspHead: "Derfor bruker operatører, redere og investorer dette",
    usp: [
      {
        h: "Mennesker, ikke bare polygoner",
        p:
          "112 personer og 91 greske maritime ledere med rolle, organisasjon og by, hver lenket til en mappe som navngir kildene. Den greske gruppen er foredragsholderlisten til Capital Link Invest in Greece 2026.",
      },
      {
        h: "Isklasset kapital, dokumentert",
        p:
          "Arktisk dokumentert tonnasje navngis: Tsakos Energy Navigations isklasse 1A-tankere, Dynagas Arc7/Arc4 LNG-skip. Hver rad bærer kilden den kom fra.",
      },
      {
        h: "Korridorlag du kan vise til",
        p:
          "27 ruter, 155 havner, 103 byer, 69 verft, 51 tankskip, 55 isbrytere og 713 finansieringsprogrammer i et EPSG:3996-polaratlas, publisert som GeoJSON.",
      },
      {
        h: "Maskinbetaling, ingen telefonsamtale",
        p:
          "Korridorinformasjon gjøres opp i USDC via x402 på Base. En agent kan kjøpe ett ruteoppslag for 5 USDC uten konto eller anbudsrunde.",
      },
      {
        h: "Ett kart for finans og frakt",
        p:
          "Familiekontorer priser ruten, operatørene seiler den. Samme graf bærer havner, programmer, tonnasje og menneskene bak.",
      },
      {
        h: "Oppdatert som en feed, ikke en brosjyre",
        p:
          "Lagene oppdateres i en overvåket syklus og dagskortet bærer dato. Endres en rute eller en person, endres kartet.",
      },
    ],
    geoHead: "Der etterspørselen er — velg korridor",
    geoSub:
      "Det finnes utgaver på språket i hvert marked under. Åpne laget og bli med fra landet du opererer i — ingen tak og ingen venteliste.",
    ctaHead: "Tre veier inn, alle med åpen pris",
    ctaSub: "Kjøp ett oppslag, list det du drifter, eller spons en korridormappe. Enterprise og datasettlisens går via samme skranke.",
    intel: "Ruteinformasjon — 5 USDC via x402",
    list: "List selskapet eller aktivaen din — fra personkartet",
    sponsor: "Spons en korridormappe — 149 USDC / 30 d",
    partner: "Partnerskap, datasettlisens, enterprise-feed",
    proof: "Live lag, kontrollert 2026-12-06",
    navAtlas: "Atlas",
    navPeople: "Personkart",
    navJoin: "Bli med",
    navCollab: "Samarbeid",
    navPricing: "Priser",
  },
  fi: {
    ...EN,
    title: "Liity arktisen kaupankäynnin tietoverkkoon",
    lede:
      "ArcticTradeLanes.com kuvaa koillisväylän, luoteisväylän ja polaarisilkkitien avoimena, lähteistettynä tietona, josta voi maksaa koneellisesti — ja sijoittaa samaan karttaan ihmiset, jotka liikuttavat pääomaa. Varustamot, rahtaajat, telakat, vakuuttajat, välittäjät, satamat ja niiden takana olevat perhekonttorit lukevat samoja tasoja.",
    uspHead: "Miksi operaattorit, varustamot ja sijoittajat käyttävät tätä",
    usp: [
      {
        h: "Ihmisiä, ei vain monikulmioita",
        p:
          "112 kartoitettua henkilöä ja 91 kreikkalaista merenkulun päättäjää rooleineen, organisaatioineen ja kaupungeineen — jokainen linkittyy lähteet nimeävään kansioon. Kreikkalainen ryhmä on Capital Link Invest in Greece 2026 -puhujalista.",
      },
      {
        h: "Jääluokan pääoma, lähteistettynä",
        p:
          "Arktisesti todistettu tonnisto nimetään: Tsakos Energy Navigationin jääluokka 1A:n tankkerit, Dynagasin Arc7/Arc4 LNG-alukset. Jokainen rivi kantaa lähteensä.",
      },
      {
        h: "Käytäviin voi viitata",
        p:
          "27 reittiä, 155 satamaa, 103 kaupunkia, 69 telakkaa, 51 tankkeria, 55 jäänmurtajaa ja 713 rahoitusohjelmaa EPSG:3996-polaariatlaksessa, julkaistuna GeoJSONina.",
      },
      {
        h: "Koneellinen maksu, ei myyntipuhelua",
        p:
          "Käytävätieto maksetaan USDC:na x402:n kautta Basessa. Agentti voi ostaa reittihaut 5 USDC:lla ilman tiliä tai tarjouskierrosta.",
      },
      {
        h: "Yksi kartta rahoitukselle ja rahdille",
        p:
          "Perhekonttorit hinnoittelevat reitin, operaattorit ajavat sen. Sama graafi kantaa satamat, ohjelmat, tonniston ja niiden taustalla olevat ihmiset.",
      },
      {
        h: "Päivittyy kuin syöte, ei kuin esite",
        p:
          "Tasot päivittyvät valvotussa syklissä ja päiväkortti kantaa päivämäärän. Jos reitti tai henkilö muuttuu, kartta muuttuu.",
      },
    ],
    geoHead: "Missä kysyntä on — valitse käytävä",
    geoSub:
      "Alla olevilla markkinoilla on omakieliset versiot. Avaa taso ja liity maasta, jossa toimit — ei kiintiötä eikä jonotuslistaa.",
    ctaHead: "Kolme tapaa liittyä, hinnat avoimina",
    ctaSub: "Osta yksi haku, listaa omaisuutesi tai sponsoroi käytäväkansio. Yrityslisenssit samasta luukusta.",
    intel: "Reittitieto — 5 USDC x402:n kautta",
    list: "Listaa yrityksesi tai omaisuutesi — henkilökartalta",
    sponsor: "Sponsoroi käytäväkansio — 149 USDC / 30 pv",
    partner: "Kumppanuus, datalisenssi, yrityssyöte",
    proof: "Live-tasot, tarkistettu 2026-12-06",
    navAtlas: "Atlas",
    navPeople: "Henkilökartta",
    navJoin: "Liity",
    navCollab: "Yhteistyö",
    navPricing: "Hinnat",
  },
  ja: {
    ...EN,
    title: "北極貿易インテリジェンス・ネットワークに参加する",
    lede:
      "ArcticTradeLanes.com は北極海航路・北西航路・氷のシルクロードを、公開情報に基づく機械決済可能なインテリジェンスとして地図化し、その資本を動かす人々を同じ地図に載せます。船主、用船者、造船所、保険会社、仲介業者、港湾、そしてその背後のファミリーオフィスが同じレイヤーを読みます。",
    uspHead: "運航者・船主・投資家が使う理由",
    usp: [
      {
        h: "ポリゴンではなく人",
        p:
          "地図上の112名と、役職・所属・都市を持つ91名のギリシャ海運の責任者。各人は出典を明記したドシエに接続します。ギリシャ勢は Capital Link Invest in Greece 2026 の登壇者名簿です。",
      },
      {
        h: "氷級資本を出典付きで",
        p:
          "北極実績のある船腹を明示します。Tsakos Energy Navigation の氷級1Aタンカー、Dynagas の Arc7/Arc4 LNG船。各行に企業開示の出典が付きます。",
      },
      {
        h: "引用できる回廊レイヤー",
        p:
          "EPSG:3996 の極地アトラス上に27航路・155港・103都市・69造船所・51タンカー・55砕氷船・713の資金プログラムを収録し、GeoJSON で公開します。",
      },
      {
        h: "営業電話なしの機械決済",
        p:
          "回廊インテリジェンスは Base 上の x402 で USDC 決済。エージェントは口座も入札もなく5 USDCで航路照会を購入できます。",
      },
      {
        h: "金融と海運を一つの地図に",
        p:
          "ファミリーオフィスが航路を値付けし、運航者が実行します。港湾・プログラム・船腹・人々を同じグラフが持ちます。",
      },
      {
        h: "パンフレットではなくフィードとして更新",
        p:
          "レイヤーは監視サイクルで更新され、日次カードには日付が入ります。航路や人物が変われば地図も変わります。",
      },
    ],
    geoHead: "需要のある場所 — 回廊を選ぶ",
    geoSub:
      "以下の各市場には現地語版があります。レイヤーを開き、事業を行う国から参加してください。定員も順番待ちもありません。",
    ctaHead: "参加は3通り、価格は公開",
    ctaSub: "1回の照会を買う、資産を掲載する、回廊ドシエをスポンサーする。企業ライセンスも同じ窓口です。",
    intel: "航路インテリジェンス — 5 USDC（x402）",
    list: "企業・資産を掲載 — 人物マップから",
    sponsor: "回廊ドシエをスポンサー — 149 USDC / 30日",
    partner: "提携・データセット許諾・企業向けフィード",
    proof: "ライブレイヤー（2026-12-06 確認）",
    navAtlas: "アトラス",
    navPeople: "人物マップ",
    navJoin: "参加",
    navCollab: "協業",
    navPricing: "料金",
  },
  ko: {
    ...EN,
    title: "북극 무역 인텔리전스 네트워크에 참여하십시오",
    lede:
      "ArcticTradeLanes.com은 북극해 항로, 북서 항로, 빙상 실크로드를 공개 출처 기반의 기계 결제 가능한 인텔리전스로 지도화하고, 그 자본을 움직이는 사람들을 같은 지도에 올립니다. 선주, 용선자, 조선소, 보험사, 중개인, 항만, 그리고 그 배후의 패밀리오피스가 동일한 레이어를 읽습니다.",
    uspHead: "운영사·선주·투자자가 쓰는 이유",
    usp: [
      {
        h: "폴리곤이 아니라 사람",
        p:
          "지도 위 112명과 직함·소속·도시를 가진 91명의 그리스 해운 관계자. 각자는 출처를 명시한 도시에로 연결됩니다. 그리스 그룹은 Capital Link Invest in Greece 2026 연사 명단입니다.",
      },
      {
        h: "빙급 자본을 출처와 함께",
        p:
          "북극 검증 선복을 명시합니다. Tsakos Energy Navigation의 빙급 1A 탱커, Dynagas의 Arc7/Arc4 LNG선. 각 행에는 기업 공시 출처가 붙습니다.",
      },
      {
        h: "인용 가능한 회랑 레이어",
        p:
          "EPSG:3996 극지 아틀라스에 27개 항로, 155개 항만, 103개 도시, 69개 조선소, 51척 탱커, 55척 쇄빙선, 713개 지원 프로그램을 GeoJSON으로 공개합니다.",
      },
      {
        h: "영업 전화 없는 기계 결제",
        p:
          "회랑 인텔리전스는 Base의 x402로 USDC 결제. 에이전트가 계정이나 입찰 없이 5 USDC로 항로 조회를 구매합니다.",
      },
      {
        h: "금융과 화물을 한 지도에",
        p:
          "패밀리오피스는 항로를 가격 매기고 운영사는 실행합니다. 항만·프로그램·선복·사람을 하나의 그래프가 담습니다.",
      },
      {
        h: "브로슈어가 아니라 피드처럼 갱신",
        p:
          "레이어는 모니터링 주기로 갱신되고 일일 카드에는 날짜가 표기됩니다. 항로나 인물이 바뀌면 지도가 바뀝니다.",
      },
    ],
    geoHead: "수요가 있는 곳 — 회랑을 선택하십시오",
    geoSub:
      "아래 각 시장에는 현지어 판본이 있습니다. 레이어를 열고 사업하는 국가에서 참여하십시오. 정원도 대기 명단도 없습니다.",
    ctaHead: "세 가지 참여 방식, 가격은 공개",
    ctaSub: "조회 1회 구매, 자산 등록, 회랑 도시에 후원. 기업 라이선스도 같은 창구입니다.",
    intel: "항로 인텔리전스 — 5 USDC (x402)",
    list: "기업·자산 등록 — 인물 지도에서",
    sponsor: "회랑 도시에 후원 — 149 USDC / 30일",
    partner: "제휴, 데이터셋 라이선스, 기업 피드",
    proof: "실시간 레이어, 2026-12-06 확인",
    navAtlas: "아틀라스",
    navPeople: "인물 지도",
    navJoin: "참여",
    navCollab: "협업",
    navPricing: "가격",
  },
  fr: {
    ...EN,
    title: "Rejoindre le réseau de renseignement commercial arctique",
    lede:
      "ArcticTradeLanes.com cartographie la route maritime du Nord, le passage du Nord-Ouest et la route de la soie polaire comme un renseignement ouvert, sourcé et payable par machine — puis place sur la même carte les personnes qui font circuler ce capital. Armateurs, affréteurs, chantiers, assureurs, courtiers, ports et les family offices derrière eux lisent les mêmes couches.",
    uspHead: "Pourquoi les opérateurs, armateurs et investisseurs l'utilisent",
    usp: [
      {
        h: "Des personnes, pas seulement des polygones",
        p:
          "112 personnes épinglées et 91 dirigeants maritimes grecs avec fonction, organisation et ville, chacun relié à un dossier qui nomme ses sources. La cohorte grecque est la liste des intervenants du Capital Link Invest in Greece 2026.",
      },
      {
        h: "Du capital glace, sourcé",
        p:
          "Le tonnage éprouvé en Arctique est nommé : pétroliers classe glace 1A de Tsakos Energy Navigation, méthaniers Arc7/Arc4 de Dynagas. Chaque ligne porte le document d'entreprise d'origine.",
      },
      {
        h: "Des couches de corridor citables",
        p:
          "27 routes, 155 ports, 103 villes, 69 chantiers, 51 pétroliers, 55 brise-glaces et 713 programmes de financement sur un atlas polaire EPSG:3996, publiés en GeoJSON.",
      },
      {
        h: "Payable par machine, sans appel commercial",
        p:
          "Le renseignement de corridor se règle en USDC via x402 sur Base. Un agent achète une consultation d'itinéraire pour 5 USDC sans compte ni appel d'offres.",
      },
      {
        h: "Une carte pour la finance et le fret",
        p:
          "Les family offices évaluent la route, les opérateurs l'exécutent. Le même graphe porte ports, programmes, tonnage et les personnes derrière.",
      },
      {
        h: "Mis à jour comme un flux, pas une brochure",
        p:
          "Les couches se rafraîchissent selon un cycle surveillé et la carte du jour porte sa date. Si une route ou une personne change, la carte change.",
      },
    ],
    geoHead: "Où est la demande — choisissez votre corridor",
    geoSub:
      "Des éditions en langue locale existent pour chaque marché ci-dessous. Ouvrez la couche, puis rejoignez depuis le pays où vous opérez — sans plafond ni liste d'attente.",
    ctaHead: "Trois façons d'entrer, prix affichés",
    ctaSub: "Achetez une consultation, publiez ce que vous exploitez, ou parrainez un dossier de corridor. Licences et jeux de données passent par le même bureau.",
    intel: "Renseignement de route — 5 USDC via x402",
    list: "Publiez votre société ou votre actif — depuis la carte des personnes",
    sponsor: "Parrainez un dossier de corridor — 149 USDC / 30 j",
    partner: "Partenariat, licence de données, flux entreprise",
    proof: "Couches live, vérifiées le 2026-12-06",
    navAtlas: "Atlas",
    navPeople: "Carte des personnes",
    navJoin: "Rejoindre",
    navCollab: "Collaborer",
    navPricing: "Tarifs",
  },
  de: {
    ...EN,
    title: "Treten Sie dem Netzwerk für arktische Handelsinformationen bei",
    lede:
      "ArcticTradeLanes.com kartiert den Nordseeweg, die Nordwestpassage und die Polare Seidenstraße als offene, quellenbelegte, maschinenzahlbare Informationen – und setzt die Menschen, die dieses Kapital bewegen, auf dieselbe Karte. Reeder, Charterer, Werften, Versicherer, Makler, Häfen und die dahinterstehenden Family Offices lesen dieselben Layer.",
    uspHead: "Warum Betreiber, Reeder und Investoren das nutzen",
    usp: [
      {
        h: "Menschen, nicht nur Polygone",
        p:
          "112 auf der Karte verzeichnete Personen und 91 griechische maritime Entscheider mit Rolle, Organisation und Stadt, jeweils verknüpft mit einem Dossier, das seine Quellen nennt. Allein die griechische Kohorte ist die Sprecherliste des Capital Link Invest in Greece 2026 – Eigner eisklassiger Tonnage, Werften, Banken und das Ministerium, das sie finanziert.",
      },
      {
        h: "Eisklassiges Kapital, belegt",
        p:
          "Arktisch nachgewiesene Tonnage wird benannt, nicht angedeutet: Eisklasse-1A-Tanker von Tsakos Energy Navigation, Arc7/Arc4-LNG-Schiffe von Dynagas. Jede Zeile trägt die Unternehmensquelle, aus der sie stammt.",
      },
      {
        h: "Korridor-Layer, auf die Sie verweisen können",
        p:
          "27 Routen, 155 Häfen, 103 Städte, 69 Werften, 51 Tanker, 55 Eisbrecher und 713 Förderprogramme in einem Polaratlas auf EPSG:3996, veröffentlicht als GeoJSON. Jeder Datensatz hat eine öffentliche Quelle.",
      },
      {
        h: "Maschinenzahlbar, kein Vertriebsanruf",
        p:
          "Korridorinformationen werden in USDC über x402 auf Base abgerechnet. Ein Agent kauft eine Routenabfrage für 5 USDC – ohne Konto und ohne Ausschreibung.",
      },
      {
        h: "Eine Karte für Finanz und Fracht",
        p:
          "Family Offices bewerten den Korridor, Betreiber fahren ihn. Derselbe Graph trägt Häfen, Programme, Tonnage und die Menschen dahinter.",
      },
      {
        h: "Aktualisiert wie ein Feed, nicht wie eine Broschüre",
        p:
          "Die Layer werden in einem überwachten Zyklus erneuert, und die Tageskarte trägt das Datum. Ändert sich eine Route, ein Programm oder eine Person, ändert sich die Karte.",
      },
    ],
    geoHead: "Wo die Nachfrage ist – wählen Sie Ihren Korridor",
    geoSub:
      "Für jeden Markt unten gibt es eine Edition in der jeweiligen Sprache. Öffnen Sie den Layer und treten Sie aus dem Land bei, in dem Sie tätig sind – kein Limit, keine Warteliste.",
    ctaHead: "Drei Wege hinein, alle offen bepreist",
    ctaSub: "Kaufen Sie eine einzelne Abfrage, listen Sie, was Sie betreiben, oder sponsern Sie ein Korridor-Dossier. Enterprise- und Datensatzlizenzen laufen über dieselbe Stelle.",
    intel: "Routeninformation – 5 USDC via x402",
    list: "Unternehmen oder Anlage listen – über die Personen-Karte",
    sponsor: "Korridor-Dossier sponsern – 149 USDC / 30 Tage",
    partner: "Partnerschaft, Datensatzlizenz, Enterprise-Feed",
    proof: "Live-Layer, geprüft am 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "Personen-Karte",
    navJoin: "Beitreten",
    navCollab: "Zusammenarbeit",
    navPricing: "Preise",
    ossHead: "Open Source, offene Layer",
    ossSub:
      "Der Atlas, der Code dieser Seite und der Datensatz sind öffentlich auf GitHub in der Organisation International-Arctic. Öffnen Sie ein Issue mit einem Korridor-Datensatz und seiner Quelle, oder sternen Sie die Repos.",
  },
  nl: {
    ...EN,
    title: "Sluit je aan bij het netwerk voor Arctische handelsinformatie",
    lede:
      "ArcticTradeLanes.com brengt de Noordoostzeeroute, de Noordwestpassage en de Polaire Zijderoute in kaart als open, gedocumenteerde, machinaal betaalbare informatie – en zet de mensen die dat kapitaal verplaatsen op dezelfde kaart. Reders, bevrachters, werven, verzekeraars, makelaars, havens en de family offices daarachter lezen dezelfde lagen.",
    uspHead: "Waarom operators, reders en investeerders dit gebruiken",
    usp: [
      {
        h: "Mensen, niet alleen polygonen",
        p:
          "112 mensen op de kaart en 91 Griekse maritieme bestuurders met rol, organisatie en stad, elk gekoppeld aan een dossier dat zijn bronnen noemt. Alleen al het Griekse cohort is de sprekerslijst van Capital Link Invest in Greece 2026 – eigenaren van ijs-klasse tonnage, werven, banken en het ministerie dat hen financiert.",
      },
      {
        h: "IJsklasse kapitaal, gedocumenteerd",
        p:
          "Arctisch bewezen tonnage wordt genoemd, niet gesuggereerd: ijs-klasse 1A tankers van Tsakos Energy Navigation, Arc7/Arc4 LNG-schepen van Dynagas. Elke rij draagt de bedrijfsbron waaruit hij komt.",
      },
      {
        h: "Corridorlagen waar je naar kunt verwijzen",
        p:
          "27 routes, 155 havens, 103 steden, 69 werven, 51 tankers, 55 ijsbrekers en 713 financieringsprogramma's op een polaire atlas in EPSG:3996, gepubliceerd als GeoJSON. Elk record heeft een openbare bron.",
      },
      {
        h: "Machinaal betaalbaar, geen verkoopgesprek",
        p:
          "Corridorinformatie wordt afgerekend in USDC via x402 op Base. Een agent koopt een route-opzoeking voor 5 USDC zonder account of aanbesteding.",
      },
      {
        h: "Eén kaart voor financiering en vracht",
        p:
          "Family offices prijzen de route; operators varen hem. Dezelfde graaf draagt havens, programma's, tonnage en de mensen daarachter.",
      },
      {
        h: "Bijgewerkt als een feed, niet als een brochure",
        p:
          "Lagen verversen in een bewaakte cyclus en de dagkaart draagt de datum. Verandert een route, programma of persoon, dan verandert de kaart.",
      },
    ],
    geoHead: "Waar de vraag zit – kies je corridor",
    geoSub:
      "Voor elke markt hieronder is een editie in de eigen taal live. Open de laag en sluit je aan vanuit het land waar je opereert – geen limiet, geen wachtlijst.",
    ctaHead: "Drie manieren om binnen te komen, alle prijzen open",
    ctaSub: "Koop één opzoeking, list wat je exploiteert, of sponsor een corridordossier. Enterprise- en datasetlicenties lopen via dezelfde balie.",
    intel: "Route-informatie – 5 USDC via x402",
    list: "List je bedrijf of asset – vanaf de mensenkaart",
    sponsor: "Sponsor een corridordossier – 149 USDC / 30 dagen",
    partner: "Partnerschap, datasetlicentie, enterprise-feed",
    proof: "Live lagen, gecontroleerd 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "Mensenkaart",
    navJoin: "Meedoen",
    navCollab: "Samenwerken",
    navPricing: "Prijzen",
    ossHead: "Open source, open lagen",
    ossSub:
      "De atlas, de code van deze site en de dataset zijn openbaar op GitHub onder de International-Arctic-organisatie. Open een issue met een corridorrecord en zijn bron, of star de repo's.",
  },
  es: {
    ...EN,
    title: "Únete a la red de inteligencia comercial del Ártico",
    lede:
      "ArcticTradeLanes.com cartografía la Ruta del Mar del Norte, el Paso del Noroeste y la Ruta de la Seda Polar como inteligencia abierta, trazable y pagable por máquina, y pone en el mismo mapa a las personas que mueven ese capital. Armadores, fletadores, astilleros, aseguradoras, corredores, puertos y las family offices detrás de ellos leen las mismas capas.",
    uspHead: "Por qué lo usan operadores, armadores e inversores",
    usp: [
      {
        h: "Personas, no solo polígonos",
        p:
          "112 personas fijadas en el mapa y 91 directivos marítimos griegos con cargo, organización y ciudad, cada uno enlazado a un dosier que cita sus fuentes. La cohorte griega es la lista de ponentes de Capital Link Invest in Greece 2026: propietarios de tonelaje de clase hielo, astilleros, bancos y el ministerio que los financia.",
      },
      {
        h: "Capital de clase hielo, con fuente",
        p:
          "El tonelaje probado en el Ártico se nombra, no se insinúa: petroleros clase hielo 1A de Tsakos Energy Navigation, buques LNG Arc7/Arc4 de Dynagas. Cada fila lleva la fuente corporativa de la que procede.",
      },
      {
        h: "Capas de corredor citables",
        p:
          "27 rutas, 155 puertos, 103 ciudades, 69 astilleros, 51 petroleros, 55 rompehielos y 713 programas de financiación en un atlas polar EPSG:3996, publicado como GeoJSON. Cada registro tiene una fuente pública.",
      },
      {
        h: "Pago por máquina, sin llamada comercial",
        p:
          "La inteligencia de corredor liquida en USDC vía x402 en Base. Un agente compra una consulta de ruta por 5 USDC sin cuenta ni licitación.",
      },
      {
        h: "Un mapa para finanzas y flete",
        p:
          "Las family offices fijan el precio del corredor; los operadores lo navegan. El mismo grafo lleva puertos, programas, tonelaje y las personas detrás.",
      },
      {
        h: "Actualizado como un feed, no como un folleto",
        p:
          "Las capas se refrescan en un ciclo monitorizado y la tarjeta diaria lleva la fecha. Si cambia una ruta, un programa o una persona, cambia el mapa.",
      },
    ],
    geoHead: "Dónde está la demanda: elige tu corredor",
    geoSub:
      "Hay ediciones en lengua propia para cada mercado de abajo. Abre la capa y únete desde el país donde operas: sin cupo y sin lista de espera.",
    ctaHead: "Tres formas de entrar, todas con precio abierto",
    ctaSub: "Compra una consulta, publica lo que operas o patrocina un dosier de corredor. Las licencias corporativas y de datos pasan por el mismo escritorio.",
    intel: "Inteligencia de ruta: 5 USDC vía x402",
    list: "Publica tu empresa o activo: desde el mapa de personas",
    sponsor: "Patrocina un dosier de corredor: 149 USDC / 30 días",
    partner: "Alianza, licencia de datos, feed corporativo",
    proof: "Capas en vivo, verificadas 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "Mapa de personas",
    navJoin: "Únete",
    navCollab: "Colabora",
    navPricing: "Precios",
    ossHead: "Código abierto, capas abiertas",
    ossSub:
      "El atlas, el código de este sitio y el conjunto de datos son públicos en GitHub bajo la organización International-Arctic. Abre un issue con un registro de corredor y su fuente, o marca los repos con estrella.",
  },
  it: {
    ...EN,
    title: "Entra nella rete di intelligence commerciale artica",
    lede:
      "ArcticTradeLanes.com mappa la Rotta del Mare del Nord, il Passaggio a Nord-Ovest e la Via della Seta Polare come intelligence aperta, documentata e pagabile dalle macchine — e mette sulla stessa mappa le persone che muovono quel capitale. Armatori, noleggiatori, cantieri, assicuratori, broker, porti e i family office dietro di loro leggono gli stessi livelli.",
    uspHead: "Perché operatori, armatori e investitori lo usano",
    usp: [
      {
        h: "Persone, non solo poligoni",
        p:
          "112 persone sulla mappa e 91 dirigenti marittimi greci con ruolo, organizzazione e città, ognuno collegato a un dossier che cita le sue fonti. La coorte greca è la lista relatori di Capital Link Invest in Greece 2026: proprietari di tonnellaggio ice-class, cantieri, banche e il ministero che li finanzia.",
      },
      {
        h: "Capitale ice-class, documentato",
        p:
          "Il tonnellaggio provato nell'Artico è nominato, non implicato: petroliere ice-class 1A di Tsakos Energy Navigation, navi LNG Arc7/Arc4 di Dynagas. Ogni riga porta la fonte aziendale da cui proviene.",
      },
      {
        h: "Livelli di corridoio citabili",
        p:
          "27 rotte, 155 porti, 103 città, 69 cantieri, 51 petroliere, 55 rompighiaccio e 713 programmi di finanziamento su un atlante polare EPSG:3996, pubblicati come GeoJSON. Ogni record ha una fonte pubblica.",
      },
      {
        h: "Pagabile dalla macchina, senza chiamate commerciali",
        p:
          "L'intelligence di corridoio si regola in USDC via x402 su Base. Un agente acquista una ricerca di rotta per 5 USDC senza account né gara.",
      },
      {
        h: "Una mappa per finanza e merci",
        p:
          "I family office prezzano il corridoio; gli operatori lo navigano. Lo stesso grafo porta porti, programmi, tonnellaggio e le persone dietro.",
      },
      {
        h: "Aggiornato come un feed, non come un depliant",
        p:
          "I livelli si aggiornano in un ciclo monitorato e la scheda giornaliera porta la data. Se cambia una rotta, un programma o una persona, cambia la mappa.",
      },
    ],
    geoHead: "Dove è la domanda: scegli il tuo corridoio",
    geoSub:
      "Per ogni mercato qui sotto esiste un'edizione in lingua. Apri il livello e unisciti dal paese in cui operi: nessun limite, nessuna lista d'attesa.",
    ctaHead: "Tre modi per entrare, tutti a prezzo aperto",
    ctaSub: "Acquista una singola ricerca, pubblica ciò che gestisci o sponsorizza un dossier di corridoio. Licenze enterprise e dataset passano dallo stesso desk.",
    intel: "Intelligence di rotta: 5 USDC via x402",
    list: "Pubblica la tua azienda o asset: dalla mappa persone",
    sponsor: "Sponsorizza un dossier di corridoio: 149 USDC / 30 giorni",
    partner: "Partnership, licenza dataset, feed enterprise",
    proof: "Livelli live, verificati 2026-12-07",
    navAtlas: "Atlante",
    navPeople: "Mappa persone",
    navJoin: "Partecipa",
    navCollab: "Collabora",
    navPricing: "Prezzi",
    ossHead: "Open source, livelli aperti",
    ossSub:
      "L'atlante, il codice di questo sito e il dataset sono pubblici su GitHub nell'organizzazione International-Arctic. Apri una issue con un record di corridoio e la sua fonte, o metti una stella ai repo.",
  },
  pt: {
    ...EN,
    title: "Entre na rede de inteligência comercial do Ártico",
    lede:
      "O ArcticTradeLanes.com mapeia a Rota do Mar do Norte, a Passagem do Noroeste e a Rota da Seda Polar como inteligência aberta, com fontes e pagável por máquina — e coloca as pessoas que movem esse capital no mesmo mapa. Armadores, afretadores, estaleiros, seguradoras, corretores, portos e os family offices por trás deles leem as mesmas camadas.",
    uspHead: "Por que operadores, armadores e investidores usam isto",
    usp: [
      {
        h: "Pessoas, não apenas polígonos",
        p:
          "112 pessoas fixadas no mapa e 91 líderes marítimos gregos com função, organização e cidade, cada um ligado a um dossiê que nomeia as suas fontes. A coorte grega é a própria lista de oradores do Capital Link Invest in Greece 2026 — proprietários de tonelagem de classe gelo, estaleiros, bancos e o ministério que os financia.",
      },
      {
        h: "Capital de classe gelo, documentado",
        p:
          "A tonelagem comprovada no Ártico é nomeada, não implícita: navios-tanque classe gelo 1A da Tsakos Energy Navigation, metaneiros Arc7/Arc4 da Dynagas. Cada linha traz o documento da empresa de onde veio, para que um afretador verifique antes de um contrato e um fundo antes de uma posição.",
      },
      {
        h: "Camadas de corredor citáveis",
        p:
          "27 rotas, 155 portos, 103 cidades, 69 estaleiros, 51 navios-tanque, 55 quebra-gelos e 713 programas de financiamento num atlas polar EPSG:3996, publicados em GeoJSON. Cada registo tem fonte pública; nada classificado.",
      },
      {
        h: "Pagável por máquina, sem chamada de vendas",
        p:
          "A inteligência de corredor liquida em USDC via x402 na Base. Um agente compra uma consulta de rota por 5 USDC sem conta, sem concurso e sem telefonema.",
      },
      {
        h: "Um mapa para finanças e frete",
        p:
          "Os family offices avaliam a rota; os operadores percorrem-na. O mesmo grafo transporta portos, programas, tonelagem e as pessoas por trás: um memorando de diligência e um plano de viagem leem o mesmo substrato.",
      },
      {
        h: "Atualizado como um feed, não como um folheto",
        p:
          "As camadas renovam-se num ciclo monitorizado e o cartão diário leva a data. Se uma rota, um programa ou uma pessoa muda, o mapa muda.",
      },
    ],
    geoHead: "Onde está a procura — escolha o seu corredor",
    geoSub:
      "Existem edições em língua nativa para cada mercado abaixo. Abra a camada e junte-se a partir do país onde opera — sem limite e sem lista de espera.",
    ctaHead: "Três formas de entrar, todas com preço à vista",
    ctaSub: "Compre uma consulta, liste o que opera ou patrocine um dossiê de corredor. Licenças empresariais e de conjunto de dados passam pela mesma mesa.",
    intel: "Inteligência de rota — 5 USDC via x402",
    list: "Liste a sua empresa ou ativo — a partir do mapa de pessoas",
    sponsor: "Patrocine um dossiê de corredor — 149 USDC / 30 dias",
    partner: "Parceria, licença de dados, feed empresarial",
    proof: "Camadas ao vivo, verificadas em 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "Mapa de pessoas",
    navJoin: "Aderir",
    navCollab: "Colaborar",
    navPricing: "Preços",
    ossHead: "Código aberto, camadas abertas",
    ossSub:
      "O atlas, o código deste site e o conjunto de dados são públicos no GitHub, na organização International-Arctic. Abra uma issue com um registo de corredor e a sua fonte, ou dê uma estrela aos repositórios.",
  },
  tr: {
    ...EN,
    title: "Arktik ticaret istihbarat ağına katılın",
    lede:
      "ArcticTradeLanes.com; Kuzey Deniz Rotası, Kuzeybatı Geçidi ve Kutup İpek Yolu'nu açık, kaynaklı ve makineyle ödenebilir istihbarat olarak haritalar ve bu sermayeyi hareket ettiren insanları aynı haritaya koyar. Armatörler, kiracılar, tersaneler, sigortacılar, brokerler, limanlar ve arkalarındaki aile ofisleri aynı katmanları okur.",
    uspHead: "Operatörler, armatörler ve yatırımcılar bunu neden kullanıyor",
    usp: [
      {
        h: "Poligonlar değil, insanlar",
        p:
          "Haritada 112 kişi ve rolü, kurumu ve şehriyle 91 Yunan denizcilik yöneticisi; her biri kaynaklarını adlandıran bir dosyaya bağlı. Yunan grubu, Capital Link Invest in Greece 2026 konuşmacı listesidir — buz sınıfı tonaj sahipleri, tersaneler, bankalar ve onları finanse eden bakanlık.",
      },
      {
        h: "Buz sınıfı sermaye, kaynaklı",
        p:
          "Arktik'te kanıtlanmış tonaj açıkça adlandırılır: Tsakos Energy Navigation'ın 1A buz sınıfı tankerleri, Dynagas'ın Arc7/Arc4 LNG gemileri. Her satır geldiği kurumsal belgeyi taşır; kiracı bir anlaşmadan, fon bir pozisyondan önce kontrol edebilir.",
      },
      {
        h: "Atıf yapılabilir koridor katmanları",
        p:
          "EPSG:3996 kutup atlasında 27 rota, 155 liman, 103 şehir, 69 tersane, 51 tanker, 55 buz kırıcı ve 713 finansman programı; GeoJSON olarak yayımlandı. Her kaydın kamuya açık kaynağı var; sınıflandırılmış hiçbir şey yok.",
      },
      {
        h: "Makineyle ödeme, satış görüşmesi yok",
        p:
          "Koridor istihbaratı Base üzerinde x402 ile USDC olarak kapanır. Bir ajan, hesap, ihale süreci veya telefon görüşmesi olmadan 5 USDC'ye rota sorgusu satın alabilir.",
      },
      {
        h: "Finans ve navlun için tek harita",
        p:
          "Aile ofisleri rotayı fiyatlar, operatörler onu işletir. Aynı grafik limanları, programları, tonajı ve arkalarındaki insanları taşır; bir durum tespiti notu ile bir sefer planı aynı zeminden okur.",
      },
      {
        h: "Broşür gibi değil, akış gibi güncellenir",
        p:
          "Katmanlar izlenen bir döngüde yenilenir ve günlük paylaşım kartı tarihi taşır. Bir rota, program veya kişi değişirse harita değişir.",
      },
    ],
    geoHead: "Talep nerede — koridorunuzu seçin",
    geoSub: "Aşağıdaki her pazar için ana dil sürümleri mevcut. Katmanı açın ve faaliyet gösterdiğiniz ülkeden katılın — kota yok, bekleme listesi yok.",
    ctaHead: "Üç giriş yolu, hepsi açık fiyatlı",
    ctaSub: "Tek sorgu satın alın, işlettiğinizi listeleyin veya bir koridor dosyasına sponsor olun. Kurumsal ve veri seti lisansları aynı masadan geçer.",
    intel: "Rota istihbaratı — x402 ile 5 USDC",
    list: "Şirketinizi veya varlığınızı listeleyin — insan haritasından",
    sponsor: "Koridor dosyasına sponsor olun — 149 USDC / 30 gün",
    partner: "Ortaklık, veri seti lisansı, kurumsal akış",
    proof: "Canlı katmanlar, 2026-12-07 itibarıyla doğrulandı",
    navAtlas: "Atlas",
    navPeople: "İnsan haritası",
    navJoin: "Katıl",
    navCollab: "İşbirliği",
    navPricing: "Fiyatlar",
    ossHead: "Açık kaynak, açık katmanlar",
    ossSub:
      "Atlas, bu sitenin kodu ve veri seti GitHub'da International-Arctic organizasyonunda herkese açıktır. Kaynağıyla birlikte bir koridor kaydı için issue açın veya depolara yıldız verin.",
  },
  ar: {
    ...EN,
    title: "انضم إلى شبكة استخبارات التجارة القطبية",
    lede:
      "يرسم ArcticTradeLanes.com طريق البحر الشمالي والممر الشمالي الغربي وطريق الحرير القطبي كمعلومات مفتوحة وموثقة المصادر وقابلة للدفع الآلي، ويضع الأشخاص الذين يحركون هذا الرأسمال على الخريطة نفسها. مالكو السفن والمستأجرون وأحواض البناء والمؤمّنون والوسطاء والموانئ والمكاتب العائلية وراءهم يقرؤون الطبقات ذاتها.",
    uspHead: "لماذا يستخدمه المشغلون ومالكو السفن والمستثمرون",
    usp: [
      {
        h: "أشخاص، لا مضلعات فقط",
        p:
          "112 شخصًا مثبتين على الخريطة و91 قائدًا بحريًا يونانيًا مع الدور والمؤسسة والمدينة، كل منهم مرتبط بملف يسمّي مصادره. المجموعة اليونانية هي قائمة متحدثي Capital Link Invest in Greece 2026: مالكو حمولة من فئة الجليد، وأحواض بناء، وبنوك، والوزارة التي تمولها.",
      },
      {
        h: "رأسمال فئة الجليد، موثق",
        p:
          "الحمولة المثبتة في القطب الشمالي تُسمى صراحة: ناقلات Tsakos Energy Navigation من فئة الجليد 1A، وناقلات Dynagas للغاز المسال Arc7/Arc4. كل سطر يحمل المستند المؤسسي الذي جاء منه، فيتحقق المستأجر قبل العقد والصندوق قبل المركز.",
      },
      {
        h: "طبقات ممرات قابلة للاستشهاد",
        p:
          "27 ممرًا و155 ميناءً و103 مدن و69 حوضًا و51 ناقلة و55 كاسحة جليد و713 برنامج تمويل في أطلس قطبي EPSG:3996، منشورة بصيغة GeoJSON. لكل سجل مصدر عام؛ لا شيء مصنّف.",
      },
      {
        h: "الدفع الآلي، دون مكالمة بيع",
        p:
          "تسوّى معلومات الممرات بالدولار الأمريكي المستقر USDC عبر x402 على Base. يستطيع الوكيل شراء استعلام مسار بـ 5 USDC دون حساب أو مناقصة أو مكالمة هاتفية.",
      },
      {
        h: "خريطة واحدة للتمويل والشحن",
        p:
          "تسعّر المكاتب العائلية الممر، ويشغّله المشغلون. الرسم البياني نفسه يحمل الموانئ والبرامج والحمولة والأشخاص وراءها؛ مذكرة العناية الواجبة وخطة الرحلة يقرآن من الأرضية ذاتها.",
      },
      {
        h: "تحديث كتدفق، لا ككتيب",
        p:
          "تتجدد الطبقات في دورة مراقبة، وبطاقة المشاركة اليومية تحمل التاريخ. إذا تغير ممر أو برنامج أو شخص، تغيرت الخريطة.",
      },
    ],
    geoHead: "أين الطلب — اختر ممرك",
    geoSub: "توجد إصدارات باللغة الأم لكل سوق أدناه. افتح الطبقة ثم انضم من البلد الذي تعمل فيه — بلا سقف وبلا قائمة انتظار.",
    ctaHead: "ثلاث طرق للدخول، الأسعار معلنة",
    ctaSub: "اشترِ استعلامًا واحدًا، أو أدرج ما تشغّله، أو ارعَ ملف ممر. التراخيص المؤسسية وتراخيص البيانات تمر بالمكتب نفسه.",
    intel: "معلومات المسار — 5 USDC عبر x402",
    list: "أدرج شركتك أو أصلك — من خريطة الأشخاص",
    sponsor: "ارعَ ملف ممر — 149 USDC / 30 يومًا",
    partner: "شراكة، ترخيص بيانات، تدفق مؤسسي",
    proof: "طبقات حية، تحقق 2026-12-07",
    navAtlas: "الأطلس",
    navPeople: "خريطة الأشخاص",
    navJoin: "انضم",
    navCollab: "تعاون",
    navPricing: "الأسعار",
    ossHead: "مفتوح المصدر، طبقات مفتوحة",
    ossSub:
      "الأطلس وشيفرة هذا الموقع ومجموعة البيانات متاحة علنًا على GitHub في منظمة International-Arctic. افتح قضية بسجل ممر ومصدره، أو ضع نجمة على المستودعات.",
  },
  hi: {
    ...EN,
    title: "आर्कटिक व्यापार सूचना नेटवर्क से जुड़ें",
    lede:
      "ArcticTradeLanes.com उत्तरी समुद्री मार्ग, उत्तर-पश्चिमी मार्ग और ध्रुवीय रेशम मार्ग को खुले, स्रोत-सहित, मशीन-भुगतान योग्य सूचना के रूप में मानचित्रित करता है - और उस पूंजी को चलाने वाले लोगों को उसी नक्शे पर रखता है। मालिक, चार्टरर, जहाज़शाला, बीमाकर्ता, ब्रोकर, बंदरगाह और उनके पीछे की फैमिली ऑफिस एक ही परतें पढ़ते हैं।",
    uspHead: "ऑपरेटर, मालिक और निवेशक इसे क्यों उपयोग करते हैं",
    usp: [
      {
        h: "सिर्फ़ बहुभुज नहीं, लोग",
        p: "नक्शे पर 112 व्यक्ति और 91 यूनानी समुद्री प्रमुख, भूमिका, संगठन और शहर के साथ - हर एक ऐसी फ़ाइल से जुड़ा जिसमें उसके स्रोत लिखे हैं। यूनानी समूह Capital Link Invest in Greece 2026 के वक्ता हैं: हिम-वर्ग टनभार के मालिक, जहाज़शाला, बैंक और उन्हें वित्त देने वाला मंत्रालय।",
      },
      {
        h: "हिम-वर्ग पूंजी, स्रोत सहित",
        p: "आर्कटिक में सिद्ध टनभार नाम से आता है: Tsakos Energy Navigation के 1A हिम-वर्ग टैंकर, Dynagas के Arc7/Arc4 LNG जहाज़। हर पंक्ति के साथ वह कंपनी दस्तावेज़ है जहाँ से वह आई।",
      },
      {
        h: "उद्धरण योग्य कॉरिडोर परतें",
        p: "EPSG:3996 ध्रुवीय एटलस पर 27 लेन, 155 बंदरगाह, 103 शहर, 69 जहाज़शाला, 51 टैंकर, 55 हिमतोड़क और 713 वित्तपोषण कार्यक्रम - GeoJSON के रूप में प्रकाशित। हर रिकॉर्ड का सार्वजनिक स्रोत है।",
      },
      {
        h: "मशीन से भुगतान, कोई फ़ोन कॉल नहीं",
        p: "कॉरिडोर सूचना Base पर x402 के ज़रिए USDC में निपटती है। एक एजेंट बिना खाते या मानवीय स्वीकृति के 5 USDC में मार्ग खोज खरीद सकता है।",
      },
      {
        h: "वित्त और मालढुलाई के लिए एक नक्शा",
        p: "फैमिली ऑफिस लेन का मूल्य तय करते हैं; ऑपरेटर उसे चलाते हैं। एक ही ग्राफ़ बंदरगाह, कार्यक्रम, टनभार और उनके पीछे के लोगों को ढोता है।",
      },
      {
        h: "ब्रोशर नहीं, फ़ीड की तरह अपडेट",
        p: "परतें निगरानी चक्र में ताज़ा होती हैं और दैनिक शेयर कार्ड पर तारीख होती है। लेन, कार्यक्रम या व्यक्ति बदला तो नक्शा बदलता है।",
      },
    ],
    geoHead: "मांग कहाँ है - अपना कॉरिडोर चुनें",
    geoSub: "नीचे हर बाज़ार के लिए स्थानीय-भाषा संस्करण उपलब्ध हैं। परत खोलें और जिस देश से आप काम करते हैं वहीं से जुड़ें - कोई सीमा नहीं, कोई प्रतीक्षा सूची नहीं।",
    ctaHead: "जुड़ने के तीन रास्ते, सभी मूल्य खुले",
    ctaSub: "एक खोज खरीदें, जो आप चलाते हैं उसे सूचीबद्ध करें या कॉरिडोर फ़ाइल को प्रायोजित करें। एंटरप्राइज़ लाइसेंस उसी डेस्क से।",
    intel: "मार्ग सूचना - x402 से 5 USDC",
    list: "अपनी कंपनी या परिसंपत्ति सूचीबद्ध करें - people map से",
    sponsor: "कॉरिडोर फ़ाइल प्रायोजित करें - 149 USDC / 30 दिन",
    partner: "साझेदारी, डेटासेट लाइसेंस, एंटरप्राइज़ फ़ीड",
    proof: "जीवंत परतें, 2026-12-07 को जाँची गईं",
    navAtlas: "एटलस",
    navPeople: "लोगों का नक्शा",
    navJoin: "जुड़ें",
    navCollab: "सहयोग",
    navPricing: "मूल्य",
    ossHead: "खुला स्रोत, खुली परतें",
    ossSub: "एटलस, इस साइट का कोड और डेटासेट GitHub पर International-Arctic संगठन में सार्वजनिक हैं। कॉरिडोर रिकॉर्ड और उसके स्रोत के साथ issue खोलें, या repo को star करें।",
  },
  vi: {
    ...EN,
    title: "Tham gia mạng lưới thông tin thương mại Bắc Cực",
    lede:
      "ArcticTradeLanes.com lập bản đồ Tuyến biển phía Bắc, Hành lang Tây Bắc và Con đường Tơ lụa vùng Cực như thông tin mở, có nguồn dẫn, thanh toán bằng máy - và đặt những người vận hành dòng vốn đó lên cùng một bản đồ. Chủ tàu, người thuê tàu, nhà máy đóng tàu, bảo hiểm, môi giới, cảng và các family office phía sau họ đều đọc chung các lớp dữ liệu này.",
    uspHead: "Vì sao nhà vận hành, chủ tàu và nhà đầu tư dùng nó",
    usp: [
      {
        h: "Con người, không chỉ đa giác",
        p: "112 người trên bản đồ và 91 lãnh đạo hàng hải Hy Lạp với vai trò, tổ chức và thành phố, mỗi người liên kết tới hồ sơ ghi rõ nguồn. Nhóm Hy Lạp chính là danh sách diễn giả Capital Link Invest in Greece 2026 - chủ tàu hạng băng, nhà máy đóng tàu, ngân hàng và bộ cấp vốn cho họ.",
      },
      {
        h: "Vốn hạng băng, có nguồn",
        p: "Tonnage đã chứng minh ở Bắc Cực được nêu tên: tàu chở dầu hạng băng 1A của Tsakos Energy Navigation, tàu LNG Arc7/Arc4 của Dynagas. Mỗi dòng đều mang tài liệu công ty gốc để kiểm tra trước khi chốt.",
      },
      {
        h: "Các lớp hành lang có thể trích dẫn",
        p: "27 tuyến, 155 cảng, 103 thành phố, 69 nhà máy đóng tàu, 51 tàu chở dầu, 55 tàu phá băng và 713 chương trình tài trợ trên bản đồ cực EPSG:3996, công bố dưới dạng GeoJSON. Mỗi bản ghi có nguồn công khai.",
      },
      {
        h: "Thanh toán bằng máy, không gọi điện",
        p: "Thông tin hành lang thanh toán bằng USDC qua x402 trên Base. Một agent có thể mua một lần tra tuyến với 5 USDC mà không cần tài khoản hay phê duyệt của người.",
      },
      {
        h: "Một bản đồ cho tài chính và vận tải",
        p: "Family office định giá tuyến; nhà vận hành chạy tuyến. Cùng một đồ thị mang cảng, chương trình, tonnage và những người đứng sau.",
      },
      {
        h: "Cập nhật như feed, không như brochure",
        p: "Các lớp được làm mới theo chu kỳ giám sát và thẻ chia sẻ hằng ngày mang ngày tháng. Tuyến, chương trình hay một người thay đổi thì bản đồ thay đổi.",
      },
    ],
    geoHead: "Nhu cầu ở đâu - chọn hành lang của bạn",
    geoSub: "Bên dưới có bản ngôn ngữ bản địa cho từng thị trường. Mở lớp dữ liệu rồi tham gia từ quốc gia bạn hoạt động - không giới hạn, không danh sách chờ.",
    ctaHead: "Ba cách tham gia, giá công khai",
    ctaSub: "Mua một lần tra cứu, niêm yết thứ bạn vận hành hoặc tài trợ hồ sơ hành lang. Giấy phép doanh nghiệp qua cùng một bàn.",
    intel: "Thông tin tuyến - 5 USDC qua x402",
    list: "Niêm yết công ty hoặc tài sản - từ bản đồ con người",
    sponsor: "Tài trợ hồ sơ hành lang - 149 USDC / 30 ngày",
    partner: "Đối tác, giấy phép dữ liệu, feed doanh nghiệp",
    proof: "Các lớp trực tiếp, kiểm tra 2026-12-07",
    navAtlas: "Tập bản đồ",
    navPeople: "Bản đồ con người",
    navJoin: "Tham gia",
    navCollab: "Hợp tác",
    navPricing: "Giá",
    ossHead: "Mã nguồn mở, lớp mở",
    ossSub: "Tập bản đồ, mã của trang này và bộ dữ liệu đều công khai trên GitHub tại tổ chức International-Arctic. Mở issue kèm bản ghi hành lang và nguồn của nó, hoặc gắn sao cho repo.",
  },
  id: {
    ...EN,
    title: "Bergabung dengan jaringan intelijen perdagangan Arktik",
    lede:
      "ArcticTradeLanes.com memetakan Rute Laut Utara, Jalur Barat Laut dan Jalur Sutra Kutub sebagai intelijen terbuka, bersumber, dan dapat dibayar mesin - lalu menempatkan orang-orang yang menggerakkan modal itu pada peta yang sama. Pemilik, penyewa kapal, galangan, asuransi, broker, pelabuhan dan family office di belakang mereka membaca lapisan yang sama.",
    uspHead: "Mengapa operator, pemilik dan investor memakainya",
    usp: [
      {
        h: "Orang, bukan hanya poligon",
        p: "112 orang di peta dan 91 tokoh maritim Yunani dengan peran, organisasi dan kota, masing-masing tertaut ke berkas yang menyebut sumbernya. Kelompok Yunani adalah daftar pembicara Capital Link Invest in Greece 2026 - pemilik tonase kelas es, galangan, bank dan kementerian yang membiayainya.",
      },
      {
        h: "Modal kelas es, bersumber",
        p: "Tonase teruji Arktik disebut namanya: tanker kelas es 1A Tsakos Energy Navigation, kapal LNG Arc7/Arc4 Dynagas. Setiap baris membawa dokumen perusahaan asalnya, bisa dicek sebelum kontrak.",
      },
      {
        h: "Lapisan koridor yang bisa dikutip",
        p: "27 jalur, 155 pelabuhan, 103 kota, 69 galangan, 51 tanker, 55 kapal pemecah es dan 713 program pendanaan pada atlas kutub EPSG:3996, diterbitkan sebagai GeoJSON. Setiap catatan punya sumber publik.",
      },
      {
        h: "Dibayar mesin, tanpa telepon",
        p: "Intelijen koridor diselesaikan dalam USDC lewat x402 di Base. Agen bisa membeli satu pencarian rute seharga 5 USDC tanpa akun atau persetujuan manusia.",
      },
      {
        h: "Satu peta untuk keuangan dan kargo",
        p: "Family office menilai jalurnya; operator menjalankannya. Graf yang sama memuat pelabuhan, program, tonase dan orang-orang di belakangnya.",
      },
      {
        h: "Diperbarui seperti feed, bukan brosur",
        p: "Lapisan diperbarui dalam siklus terpantau dan kartu harian membawa tanggal. Jika jalur, program atau tokoh berubah, peta berubah.",
      },
    ],
    geoHead: "Di mana permintaan - pilih koridor Anda",
    geoSub: "Edisi bahasa lokal tersedia untuk tiap pasar di bawah. Buka lapisannya lalu bergabung dari negara tempat Anda beroperasi - tanpa batas, tanpa daftar tunggu.",
    ctaHead: "Tiga cara masuk, semua harga terbuka",
    ctaSub: "Beli satu pencarian, daftarkan yang Anda kelola, atau sponsori berkas koridor. Lisensi perusahaan lewat meja yang sama.",
    intel: "Intelijen rute - 5 USDC via x402",
    list: "Daftarkan perusahaan atau aset Anda - dari peta orang",
    sponsor: "Sponsori berkas koridor - 149 USDC / 30 hari",
    partner: "Kemitraan, lisensi dataset, feed perusahaan",
    proof: "Lapisan langsung, dicek 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "Peta orang",
    navJoin: "Bergabung",
    navCollab: "Kolaborasi",
    navPricing: "Harga",
    ossHead: "Sumber terbuka, lapisan terbuka",
    ossSub: "Atlas, kode situs ini dan datasetnya publik di GitHub pada organisasi International-Arctic. Buka issue dengan catatan koridor dan sumbernya, atau beri bintang pada repo.",
  },
  da: {
    ...EN,
    title: "Bliv en del af netværket for arktisk handelsinformation",
    lede:
      "ArcticTradeLanes.com kortlægger Nordøstpassagen, Nordvestpassagen og den Polare Silkevej som åben, kildedokumenteret og maskinbetalbar information - og sætter menneskerne, der flytter den kapital, på samme kort. Redere, befraktere, værfter, forsikrere, mæglere, havne og familie­kontorerne bag dem læser de samme lag.",
    uspHead: "Derfor bruger operatører, redere og investorer dette",
    usp: [
      {
        h: "Mennesker, ikke kun polygoner",
        p: "112 personer på kortet og 91 græske maritime nøglepersoner med rolle, organisation og by, hver knyttet til en dossier, der navngiver sine kilder. Den græske gruppe er talerlisten til Capital Link Invest in Greece 2026 - ejere af isklasse-tonnage, værfter, banker og det ministerium, der finansierer dem.",
      },
      {
        h: "Isklasse-kapital, dokumenteret",
        p: "Arktisk dokumenteret tonnage nævnes ved navn: Tsakos Energy Navigations isklasse 1A-tankskibe, Dynagas Arc7/Arc4 LNG-skibe. Hver række bærer det selskabsdokument, den kom fra.",
      },
      {
        h: "Korridorlag, du kan henvise til",
        p: "27 ruter, 155 havne, 103 byer, 69 værfter, 51 tankskibe, 55 isbrydere og 713 finansieringsprogrammer på et EPSG:3996-polaratlas, udgivet som GeoJSON. Hver post har en offentlig kilde.",
      },
      {
        h: "Maskinbetaling, ingen telefonsamtale",
        p: "Korridorinformation afregnes i USDC via x402 på Base. En agent kan købe ét ruteopslag for 5 USDC uden konto, udbud eller menneskelig godkendelse.",
      },
      {
        h: "Ét kort til finans og fragt",
        p: "Familiekontorer prissætter ruten; operatørerne sejler den. Samme graf bærer havne, programmer, tonnage og menneskerne bag.",
      },
      {
        h: "Opdateret som et feed, ikke en brochure",
        p: "Lagene opdateres i en overvåget cyklus, og det daglige kort bærer datoen. Ændres en rute, et program eller en person, ændres kortet.",
      },
    ],
    geoHead: "Hvor efterspørgslen er - vælg din korridor",
    geoSub: "Der findes lokale sprogudgaver for hvert marked nedenfor. Åbn laget, og tilmeld dig fra det land, du opererer i - intet loft, ingen venteliste.",
    ctaHead: "Tre måder at komme ind, alle priser åbne",
    ctaSub: "Køb ét opslag, list hvad du driver, eller sponsorér en korridordossier. Erhvervslicenser går gennem samme skrivebord.",
    intel: "Ruteinformation - 5 USDC via x402",
    list: "List dit selskab eller aktiv - fra people map",
    sponsor: "Sponsorér en korridordossier - 149 USDC / 30 dage",
    partner: "Partnerskab, datalicens, erhvervsfeed",
    proof: "Levende lag, kontrolleret 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "People map",
    navJoin: "Deltag",
    navCollab: "Samarbejde",
    navPricing: "Priser",
    ossHead: "Åben kildekode, åbne lag",
    ossSub: "Atlasset, denne sides kode og datasættet er offentlige på GitHub i organisationen International-Arctic. Åbn en issue med en korridorpost og dens kilde, eller giv repoerne en stjerne.",
  },
  sv: {
    ...EN,
    title: "Gå med i nätverket för arktisk handelsunderrättelse",
    lede:
      "ArcticTradeLanes.com kartlägger Nordostpassagen, Nordvästpassagen och den Polära sidenvägen som öppen, källbelagd och maskinbetalbar underrättelse - och sätter människorna som flyttar kapitalet på samma karta. Redare, befraktare, varv, försäkrare, mäklare, hamnar och familjekontoren bakom dem läser samma lager.",
    uspHead: "Därför använder operatörer, redare och investerare detta",
    usp: [
      {
        h: "Människor, inte bara polygoner",
        p: "112 personer på kartan och 91 grekiska sjöfartsprofiler med roll, organisation och stad, var och en länkad till en dossier som namnger sina källor. Den grekiska gruppen är talarlistan för Capital Link Invest in Greece 2026 - ägare av isklassat tonnage, varv, banker och ministeriet som finansierar dem.",
      },
      {
        h: "Isklassat kapital, belagt",
        p: "Arktiskt bevisat tonnage namnges: Tsakos Energy Navigations isklass 1A-tankers, Dynagas Arc7/Arc4 LNG-fartyg. Varje rad bär bolagsdokumentet den kom från.",
      },
      {
        h: "Korridorlager du kan hänvisa till",
        p: "27 rutter, 155 hamnar, 103 städer, 69 varv, 51 tankfartyg, 55 isbrytare och 713 finansieringsprogram på en EPSG:3996-polaratlas, publicerad som GeoJSON. Varje post har en offentlig källa.",
      },
      {
        h: "Maskinbetalning, inget säljsamtal",
        p: "Korridorunderrättelse görs upp i USDC via x402 på Base. En agent kan köpa en rutslagning för 5 USDC utan konto eller mänskligt godkännande.",
      },
      {
        h: "En karta för finans och frakt",
        p: "Familjekontor prissätter rutten; operatörerna seglar den. Samma graf bär hamnar, program, tonnage och människorna bakom.",
      },
      {
        h: "Uppdaterad som ett flöde, inte en broschyr",
        p: "Lagren uppdateras i en övervakad cykel och dagens delningskort bär datum. Ändras en rutt, ett program eller en person ändras kartan.",
      },
    ],
    geoHead: "Där efterfrågan finns - välj din korridor",
    geoSub: "Lokala språkutgåvor finns för varje marknad nedan. Öppna lagret och gå med från det land du verkar i - inget tak, ingen väntelista.",
    ctaHead: "Tre vägar in, alla priser öppna",
    ctaSub: "Köp en enskild slagning, lista det du driver eller sponsra en korridordossier. Företagslicenser går via samma desk.",
    intel: "Rutinformation - 5 USDC via x402",
    list: "Lista ditt bolag eller tillgång - från people map",
    sponsor: "Sponsra en korridordossier - 149 USDC / 30 dagar",
    partner: "Partnerskap, datasetlicens, företagsflöde",
    proof: "Levande lager, kontrollerade 2026-12-07",
    navAtlas: "Atlas",
    navPeople: "People map",
    navJoin: "Delta",
    navCollab: "Samarbete",
    navPricing: "Priser",
    ossHead: "Öppen källkod, öppna lager",
    ossSub: "Atlasen, den här sidans kod och datasetet är offentliga på GitHub i organisationen International-Arctic. Öppna en issue med en korridorpost och dess källa, eller stjärnmärk reporna.",
  },
  is: {
    ...EN,
    title: "Gakktu til liðs við upplýsinganet norðurslóðaviðskipta",
    lede:
      "ArcticTradeLanes.com kortleggur Norðurleiðina, Norðvesturleiðina og Pólsku silki leiðina sem opnar, heimildarstudda upplýsingar sem hægt er að greiða með vél - og setur fólkið sem hreyfir þetta fjármagn á sama kort. Skipaeigendur, leigutakar, skipasmiðjur, vátryggjendur, miðlarar, hafnir og fjölskylduskrifstofurnar að baki þeim lesa sömu lög.",
    uspHead: "Hvers vegna rekstraraðilar, skipaeigendur og fjárfestar nota þetta",
    usp: [
      {
        h: "Fólk, ekki bara marghyrningar",
        p: "112 manns á kortinu og 91 grískir sjávarútvegshöfuðingjar með hlutverk, stofnun og borg, hver tengdur skjali sem nefnir heimildir sínar. Gríski hópurinn er fyrirlesaralisti Capital Link Invest in Greece 2026 - eigendur ísflokksskipa, skipasmiðja, banka og ráðuneytisins sem fjármagnar þá.",
      },
      {
        h: "Ísflokks fjármagn, með heimildum",
        p: "Sannað barngeta á norðurslóðum er nefnd: ísflokkur 1A tankar Tsakos Energy Navigation, Arc7/Arc4 LNG-skip Dynagas. Hver röð ber fyrirtækjaskjalið sem hún kom úr.",
      },
      {
        h: "Korridorlög sem þú getur vitnað í",
        p: "27 leiðir, 155 hafnir, 103 borgir, 69 skipasmiðjur, 51 tankskip, 55 ísbrjótar og 713 styrktaráætlanir á EPSG:3996 pólkorti, birt sem GeoJSON. Hver færsla hefur opinbera heimild.",
      },
      {
        h: "Vélagreiðsla, ekkert símhringing",
        p: "Korridorupplýsingar eru gerðar upp í USDC í gegnum x402 á Base. Umboðsmaður getur keypt eina leiðaruppflettingu fyrir 5 USDC án reiknings eða mannlegrar samþykktar.",
      },
      {
        h: "Eitt kort fyrir fjármál og frakt",
        p: "Fjölskylduskrifstofur verðleggja leiðina; rekstraraðilar sigla hana. Sama net ber hafnir, áætlanir, skip og fólkið að baki.",
      },
      {
        h: "Uppfært eins og straumur, ekki kynningarbæklingur",
        p: "Lögin uppfærast í vöktuðum hring og dagkortið ber dagsetninguna. Ef leið, áætlun eða manneskja breytist breytist kortið.",
      },
    ],
    geoHead: "Hvar eftirspurnin er - veldu korridora þinn",
    geoSub: "Staðbundnar tungumálaútgáfur eru til fyrir hvern markað hér að neðan. Opnaðu lagið og gakktu til liðs frá því landi sem þú starfar í - ekkert hámark, enginn biðlisti.",
    ctaHead: "Þrjár leiðir inn, öll verð opin",
    ctaSub: "Keyptu eina uppflettingu, skráðu það sem þú rekur eða styrktu korridorskjal. Fyrirtækjaleyfi fara um sama borð.",
    intel: "Leiðarupplýsingar - 5 USDC í gegnum x402",
    list: "Skráðu fyrirtækið þitt eða eign - frá people map",
    sponsor: "Styrktu korridorskjal - 149 USDC / 30 dagar",
    partner: "Samstarf, gagnasettleyfi, fyrirtækjastraumur",
    proof: "Lifandi lög, yfirfarin 2026-12-07",
    navAtlas: "Kortasafn",
    navPeople: "Kort yfir fólk",
    navJoin: "Taka þátt",
    navCollab: "Samvinna",
    navPricing: "Verð",
    ossHead: "Opinn hugbúnaður, opin lög",
    ossSub: "Kortasafnið, kóði þessarar síðu og gagnasettið eru opin á GitHub í stofnuninni International-Arctic. Opnaðu issue með korridorfærslu og heimild hennar, eða merktu repo-in með stjörnu.",
  },
};

type Country = {
  cc: string;
  flag: string;
  name: string;
  native: string;
  hook: string;
  href: string;
  cta: string;
};

const COUNTRIES: Country[] = [
  {
    cc: "GR",
    flag: "🇬🇷",
    name: "Greece",
    native: "Η ελληνική ναυτιλία κινεί τον αρκτικό στόλο",
    hook:
      "91 Greek maritime principals already mapped — ice-class 1A tankers, Arc7 LNG, yards, banks and the ministry funding them. Capital Link Invest in Greece 2026, New York, 7 Dec.",
    href: "/people-map?cls=greek_maritime",
    cta: "Open the Greek maritime cohort",
  },
  {
    cc: "RU",
    flag: "🇷🇺",
    name: "Russia",
    native: "Северный морской путь",
    hook:
      "NSR lanes with Murmansk, Sabetta, Dudinka and Pevek, plus AZRF/KRDV programmes and icebreaker capacity in the same atlas.",
    href: "/ru/arctic-economic-atlas",
    cta: "Open the NSR layer",
  },
  {
    cc: "CN",
    flag: "🇨🇳",
    name: "China",
    native: "冰上丝绸之路",
    hook:
      "Polar Silk Road legs out of Ningbo and Tianjin, the Busan–Yokohama link, and the ice-class newbuild demand behind them.",
    href: "/zh/china-polar-silk-road",
    cta: "Open the Polar Silk Road layer",
  },
  {
    cc: "NO",
    flag: "🇳🇴",
    name: "Norway",
    native: "Nordområdene",
    hook:
      "Kirkenes, Narvik and Tromsø port projects, Norwegian funding programmes and the northern yards — the corridor's operational base.",
    href: "/nb/arctic-economic-atlas",
    cta: "Open the Norwegian layer",
  },
  {
    cc: "FI",
    flag: "🇫🇮",
    name: "Finland",
    native: "Arktinen osaaminen",
    hook:
      "Icebreaker design, winter navigation and Arctic shipbuilding — the Finnish capability layer with the programmes that pay for it.",
    href: "/fi/arctic-economic-atlas",
    cta: "Open the Finnish layer",
  },
  {
    cc: "JP",
    flag: "🇯🇵",
    name: "Japan",
    native: "北極海航路",
    hook:
      "Yokohama and the Japan–Arctic LNG and insurance interests, with the corridor legs and the counterparties on one map.",
    href: "/ja/arctic-economic-atlas",
    cta: "Open the Japan corridor",
  },
  {
    cc: "KR",
    flag: "🇰🇷",
    name: "Korea",
    native: "북극 항로",
    hook:
      "Busan as the Polar Silk Road gateway plus Korean ice-class newbuild capacity — the shipbuilding side of the same corridor.",
    href: "/ko/arctic-economic-atlas",
    cta: "Open the Korea corridor",
  },
  {
    cc: "CA",
    flag: "🇨🇦",
    name: "Canada",
    native: "Northwest Passage",
    hook:
      "NWP legs, the Canada–Alaska corridor including the Bering Strait, and the northern port and rail projects behind them.",
    href: "/arctic-economic-atlas",
    cta: "Open the Northwest Passage layer",
  },
  {
    cc: "US",
    flag: "🇺🇸",
    name: "United States",
    native: "Bering Strait & Alaska ports",
    hook:
      "Alaska port and rail projects, Nome and the Bering Strait approach, with the FAST-41 and funding trail attached.",
    href: "/arctic-economic-atlas",
    cta: "Open the Alaska layer",
  },
  {
    cc: "XX",
    flag: "🌍",
    name: "Every other country",
    native: "Join from anywhere",
    hook:
      "Charterers, insurers, brokers, analysts and family offices outside the Arctic states are the demand side. No cap, no waiting list — list what you operate or buy a lookup.",
    href: "/pricing",
    cta: "See the open price list",
  },
];

const OG_LOCALE: Record<Lc, string> = {
  en: "en_US", ru: "ru_RU", zh: "zh_CN", ja: "ja_JP", ko: "ko_KR", el: "el_GR",
  de: "de_DE", nl: "nl_NL", fr: "fr_FR", es: "es_ES", it: "it_IT", pt: "pt_PT",
  tr: "tr_TR", ar: "ar", hi: "hi_IN", vi: "vi_VN", id: "id_ID", da: "da_DK",
  fi: "fi_FI", sv: "sv_SE", nb: "nb_NO", is: "is_IS",
  nn: "nn_NO", se: "se_NO", kl: "kl_GL", iu: "iu_CA", fo: "fo_FO",
};

function hreflang(lang: Lc): string {
  const rows = JOIN_LOCALES.map((l) => {
    const href = l === "en" ? `${SITE}/join` : `${SITE}/${l}/join`;
    return `<link rel="alternate" hreflang="${l}" href="${esc(href)}" />`;
  });
  rows.push(`<link rel="alternate" hreflang="x-default" href="${SITE}/join" />`);
  const canon = lang === "en" ? `${SITE}/join` : `${SITE}/${lang}/join`;
  rows.unshift(`<link rel="canonical" href="${esc(canon)}" />`);
  return rows.join("");
}

const CSS = `
:root{color-scheme:dark;--ink:#e8eef4;--mut:#90a4ae;--line:rgba(100,181,246,.22);--ice:#9fe8ff}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:linear-gradient(160deg,#071018 0%,#0f2740 45%,#071018 100%);color:var(--ink);line-height:1.55}
a{color:#90caf9;text-decoration:none}
header{padding:1rem 1.5rem;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
header .brand{font-weight:700;letter-spacing:.02em;color:#fff}
header nav{display:flex;gap:.9rem;flex-wrap:wrap;font-size:13px}
header nav a[aria-current]{color:#fff;border-bottom:1px solid var(--ice)}
main{max-width:1120px;margin:0 auto;padding:2.2rem 1.5rem 3rem}
h1{font-size:clamp(1.6rem,3.4vw,2.5rem);line-height:1.15;letter-spacing:-.02em}
.lede{margin-top:.9rem;color:#b9cbd7;font-size:1rem;max-width:80ch}
h2{margin:2.4rem 0 .4rem;font-size:1.15rem;letter-spacing:.01em}
.sub{color:var(--mut);font-size:13px;margin-bottom:1rem}
.usps{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-top:1rem}
.usp{border:1px solid #23445c;background:#0a1a24;border-radius:12px;padding:14px 15px}
.usp h3{font-size:14px;margin-bottom:6px;color:#dff3ff}
.usp p{font-size:12.5px;color:#a9bfcd}
.geo{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-top:1rem}
.geo article{border:1px solid #23445c;background:#091822;border-radius:12px;padding:13px 14px;display:flex;flex-direction:column;gap:6px}
.geo .top{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#fff}
.geo .native{font-size:13.5px;color:var(--ice)}
.geo p{font-size:12px;color:#a9bfcd;flex:1}
.geo a.go{font-size:12px;color:#9fe8ff;border:1px solid #2a566f;border-radius:8px;padding:6px 9px;align-self:flex-start}
.ctas{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:1rem}
.cta{border:1px solid #2a566f;background:linear-gradient(180deg,#0d2434,#0a1a24);border-radius:12px;padding:14px}
.cta b{display:block;font-size:13px;color:#e6f6ff;margin-bottom:6px}
.cta a{font-size:12.5px}
.proof{margin-top:2.2rem;border-top:1px solid var(--line);padding-top:1rem;font-size:11.5px;color:#5d7b8d}
.proof b{color:#9fb6c4}
footer{margin-top:2rem;padding:1.2rem 1.5rem;border-top:1px solid var(--line);font-size:11.5px;color:#5d7b8d;display:flex;gap:14px;flex-wrap:wrap}
`;

export function joinPage(lang: Lc = "en"): Response {
  const c: Copy = lang === "en" ? EN : { ...EN, ...(COPY[lang] || {}) };
  const dir = lang === "ar" ? "rtl" : "ltr";
  const langSwitch = JOIN_LOCALES.map((l) => {
    const href = l === "en" ? "/join" : `/${l}/join`;
    return `<a href="${href}" hreflang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`;
  }).join("");

  const usps = c.usp.map((u) => `<div class="usp"><h3>${esc(u.h)}</h3><p>${esc(u.p)}</p></div>`).join("");
  const geo = COUNTRIES.map(
    (k) => `<article>
  <div class="top"><span>${k.flag}</span><span>${esc(k.name)}</span><span style="color:#5d7b8d;font-weight:400;font-size:11px">${k.cc}</span></div>
  <div class="native" lang="${k.cc === "GR" ? "el" : k.cc === "RU" ? "ru" : k.cc === "CN" ? "zh" : k.cc === "NO" ? "nb" : k.cc === "FI" ? "fi" : k.cc === "JP" ? "ja" : k.cc === "KR" ? "ko" : k.cc === "CA" ? "fr" : "en"}">${esc(k.native)}</div>
  <p>${esc(k.hook)}</p>
  <a class="go" href="${esc(k.href)}">${esc(k.cta)} &rarr;</a>
</article>`,
  ).join("");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE}/#organization`,
        name: "ArcticTradeLanes.com",
        url: SITE,
        sameAs: [
          "https://github.com/International-Arctic/Arctic-Trade-Lanes",
          "https://github.com/International-Arctic/ArcticTradeLanes-Dataset",
        ],
      },
      {
        "@type": "WebPage",
        "@id": `${SITE}${lang === "en" ? "/join" : `/${lang}/join`}#page`,
        name: c.title,
        inLanguage: lang,
        isPartOf: { "@id": `${SITE}/#organization` },
      },
      {
        "@type": "OfferCatalog",
        name: "Arctic corridor intelligence — open price list",
        itemListElement: [
          { "@type": "Offer", name: "Route intelligence lookup", price: "5", priceCurrency: "USDC" },
          { "@type": "Offer", name: "Corridor dossier sponsorship (30 days)", price: "149", priceCurrency: "USDC" },
        ],
      },
    ],
  };

  const html = `<!doctype html><html lang="${lang}" dir="${dir}"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(c.title)} · ArcticTradeLanes.com</title>
<meta name="description" content="${esc(c.lede.slice(0, 300))}" />
${hreflang(lang)}
<meta property="og:type" content="website" />
<meta property="og:site_name" content="ArcticTradeLanes.com" />
<meta property="og:title" content="${esc(c.title)}" />
<meta property="og:description" content="${esc(c.lede.slice(0, 300))}" />
<meta property="og:url" content="${esc(lang === "en" ? `${SITE}/join` : `${SITE}/${lang}/join`)}" />
<meta property="og:locale" content="${OG_LOCALE[lang]}" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>${CSS}</style>
${EDGE_HEAD}</head><body>
<header>
  <a class="brand" href="/">Arctic Trade Lanes</a>
  <nav>
    <a href="/arctic-economic-atlas">${esc(c.navAtlas)}</a>
    <a href="/people-map">${esc(c.navPeople)}</a>
    <a href="/collaborate">${esc(c.navCollab)}</a>
    <a href="/pricing">${esc(c.navPricing)}</a>
    <a href="${lang === "en" ? "/join" : `/${lang}/join`}" aria-current="page">${esc(c.navJoin)}</a>
    <span style="opacity:.75">${langSwitch}</span>
  </nav>
</header>
<main>
  <h1>${esc(c.title)}</h1>
  <p class="lede">${esc(c.lede)}</p>

  <h2>${esc(c.uspHead)}</h2>
  <div class="usps">${usps}</div>

  <h2>${esc(c.geoHead)}</h2>
  <p class="sub">${esc(c.geoSub)}</p>
  <div class="geo">${geo}</div>

  <h2>${esc(c.ctaHead)}</h2>
  <p class="sub">${esc(c.ctaSub)}</p>
  <div class="ctas">
    <div class="cta"><b>${esc(c.intel)}</b><a href="/pricing">/pricing &rarr;</a></div>
    <div class="cta"><b>${esc(c.list)}</b><a href="/people-map">/people-map &rarr;</a></div>
    <div class="cta"><b>${esc(c.sponsor)}</b><a href="/collaborate">/collaborate &rarr;</a></div>
    <div class="cta"><b>${esc(c.partner)}</b><a href="mailto:partners@unicornsmap.com?subject=ArcticTradeLanes%20partnership">partners@unicornsmap.com &rarr;</a></div>
    <div class="cta"><b>${esc(c.ossHead)}</b><a href="https://github.com/International-Arctic" rel="noopener">github.com/International-Arctic &rarr;</a><p style="font-size:11.5px;color:#8aa3b2;margin-top:6px">${esc(c.ossSub)}</p><p style="font-size:11.5px;margin-top:4px"><a href="https://github.com/International-Arctic/Arctic-Trade-Lanes/issues/new/choose" rel="noopener">Issues</a> · <a href="https://github.com/International-Arctic/Arctic-Trade-Lanes/discussions" rel="noopener">Discussions</a></p></div>
  </div>

  <p class="proof"><b>${esc(c.proof)}</b> · 112 people pinned · 91 Greek maritime principals · 27 lanes · 155 ports · 69 shipyards · 713 funding programmes · Base USDC via x402 · GeoJSON on EPSG:3996. Sources: public filings, port authorities, programme pages — cited per record on every dossier.</p>
</main>
<footer>
  <span>ArcticTradeLanes.com — open Arctic corridor intelligence</span>
  <a href="https://github.com/International-Arctic">International-Arctic</a>
  <a href="https://github.com/International-Arctic/Arctic-Trade-Lanes">GitHub</a>
  <a href="/atlas.geojson">GeoJSON</a>
  <a href="/pricing">x402 / USDC</a>
  <a href="/companies">Companies</a>
  <a href="/advertise">Advertise</a>
</footer>
${EDGE_BOOT}</body></html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "public, max-age=120, s-maxage=600" },
  });
}

export function joinSitemap(): Response {
  const rows = JOIN_LOCALES.map((l) => {
    const loc = l === "en" ? `${SITE}/join` : `${SITE}/${l}/join`;
    const alts = JOIN_LOCALES.map(
      (a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${a === "en" ? `${SITE}/join` : `${SITE}/${a}/join`}"/>`,
    ).join("");
    return `<url><loc>${loc}</loc><lastmod>2026-12-07</lastmod><changefreq>weekly</changefreq><priority>0.9</priority>${alts}</url>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${rows}</urlset>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=UTF-8", "Cache-Control": "public, max-age=3600" },
  });
}

/**
 * Compact join band — dropped into the corridor dossier pages (Greece event,
 * people map) so every deep entry point carries the same three commercial calls
 * without duplicating the full /join page.
 */
const BAND_L10N: Record<string, { head: string; sub: string; join: string; people: string; price: string }> = {
  en: { head: "Join the Arctic trade intelligence network", sub: "91 Greek maritime names mapped, 27 corridors, 155 ports — all from public records. Settlement in USDC over x402.", join: "Join", people: "People map", price: "Price list" },
  ru: { head: "Войдите в сеть арктической торговой аналитики", sub: "91 греческое имя в судоходстве, 27 маршрутов, 155 портов — всё из открытых источников. Расчёты в USDC через x402.", join: "Участие", people: "Карта людей", price: "Цены" },
  zh: { head: "加入北极贸易情报网络", sub: "91 位希腊航运人物、27 条航线、155 个港口——全部来自公开记录。通过 x402 以 USDC 结算。", join: "加入", people: "人物地图", price: "价格" },
  ja: { head: "北極貿易インテリジェンス・ネットワークに参加", sub: "ギリシャ海運の91名、27航路、155港――すべて公開記録から。x402経由でUSDC決済。", join: "参加", people: "人物マップ", price: "料金" },
  ko: { head: "북극 무역 인텔리전스 네트워크에 참여하세요", sub: "그리스 해운 인물 91명, 27개 항로, 155개 항구 — 모두 공개 기록에서. x402를 통해 USDC로 정산.", join: "참여", people: "인물 지도", price: "가격" },
  el: { head: "Μπείτε στο δίκτυο αρκτικής εμπορικής πληροφόρησης", sub: "91 ελληνικά ναυτιλιακά ονόματα χαρτογραφημένα, 27 διάδρομοι, 155 λιμάνια — από δημόσια αρχεία. Πληρωμή σε USDC με x402.", join: "Συμμετοχή", people: "Χάρτης προσώπων", price: "Τιμοκατάλογος" },
  de: { head: "Dem arktischen Handelsinformationsnetz beitreten", sub: "91 griechische Maritime-Namen kartiert, 27 Korridore, 155 Häfen – alle aus öffentlichen Quellen. Abrechnung in USDC über x402.", join: "Beitreten", people: "Personenkarte", price: "Preisliste" },
  nl: { head: "Sluit u aan bij het Arctische handelsinformatienetwerk", sub: "91 Griekse maritieme namen in kaart, 27 corridors, 155 havens — alles uit openbare bronnen. Afwikkeling in USDC via x402.", join: "Deelnemen", people: "Personenkaart", price: "Prijslijst" },
  fr: { head: "Rejoignez le réseau d'intelligence commerciale arctique", sub: "91 noms maritimes grecs cartographiés, 27 corridors, 155 ports — tous issus de sources publiques. Règlement en USDC via x402.", join: "Rejoindre", people: "Carte des personnes", price: "Tarifs" },
  es: { head: "Únete a la red de inteligencia comercial ártica", sub: "91 nombres marítimos griegos mapeados, 27 corredores, 155 puertos: todo de registros públicos. Liquidación en USDC vía x402.", join: "Unirse", people: "Mapa de personas", price: "Precios" },
  it: { head: "Entra nella rete di intelligence commerciale artica", sub: "91 nomi marittimi greci mappati, 27 corridoi, 155 porti — tutti da fonti pubbliche. Regolamento in USDC via x402.", join: "Partecipa", people: "Mappa persone", price: "Listino" },
  pt: { head: "Junte-se à rede de inteligência comercial ártica", sub: "91 nomes marítimos gregos mapeados, 27 corredores, 155 portos — todos de registos públicos. Liquidação em USDC via x402.", join: "Aderir", people: "Mapa de pessoas", price: "Preçário" },
  tr: { head: "Arktik ticaret istihbarat ağına katılın", sub: "91 Yunan denizcilik ismi haritalandı, 27 koridor, 155 liman — tümü kamu kayıtlarından. x402 ile USDC mutabakatı.", join: "Katıl", people: "Kişi haritası", price: "Fiyat listesi" },
  ar: { head: "انضم إلى شبكة استخبارات التجارة القطبية الشمالية", sub: "91 اسمًا بحريًا يونانيًا على الخريطة، 27 ممرًا، 155 ميناءً — كلها من سجلات عامة. التسوية بالـ USDC عبر x402.", join: "انضم", people: "خريطة الأشخاص", price: "قائمة الأسعار" },
  hi: { head: "आर्कटिक व्यापार इंटेलिजेंस नेटवर्क से जुड़ें", sub: "91 यूनानी समुद्री नाम मैप किए गए, 27 कॉरिडोर, 155 बंदरगाह — सभी सार्वजनिक रिकॉर्ड से। x402 के ज़रिए USDC में भुगतान।", join: "जुड़ें", people: "व्यक्ति मानचित्र", price: "मूल्य सूची" },
  vi: { head: "Tham gia mạng lưới thông tin thương mại Bắc Cực", sub: "91 tên hàng hải Hy Lạp trên bản đồ, 27 hành lang, 155 cảng — tất cả từ hồ sơ công khai. Thanh toán bằng USDC qua x402.", join: "Tham gia", people: "Bản đồ nhân sự", price: "Bảng giá" },
  id: { head: "Bergabung dengan jaringan intelijen perdagangan Arktik", sub: "91 nama maritim Yunani dipetakan, 27 koridor, 155 pelabuhan — semua dari catatan publik. Penyelesaian dalam USDC via x402.", join: "Gabung", people: "Peta orang", price: "Daftar harga" },
  da: { head: "Tilmeld dig netværket for arktisk handelsetterretning", sub: "91 græske maritime navne kortlagt, 27 korridorer, 155 havne — alt fra offentlige kilder. Afregning i USDC via x402.", join: "Tilmeld", people: "Personkort", price: "Prisliste" },
  fi: { head: "Liity arktisen kaupankäynnin tietoverkkoon", sub: "91 kreikkalaista merenkulkunimeä kartalla, 27 reittiä, 155 satamaa — kaikki julkisista lähteistä. Maksut USDC:nä x402:n kautta.", join: "Liity", people: "Henkilökartta", price: "Hinnasto" },
  sv: { head: "Gå med i nätverket för arktisk handelsefterretning", sub: "91 grekiska maritima namn kartlagda, 27 korridorer, 155 hamnar – allt från offentliga källor. Avräkning i USDC via x402.", join: "Gå med", people: "Personkarta", price: "Prislista" },
  nb: { head: "Bli med i nettverket for arktisk handelsetterretning", sub: "91 greske maritime navn kartlagt, 27 korridorer, 155 havner — alt fra offentlige kilder. Oppgjør i USDC via x402.", join: "Bli med", people: "Personkart", price: "Prisliste" },
  is: { head: "Gakktu til liðs við net norðurslóðaviðskiptaupplýsinga", sub: "91 grískt sjávarútvegsnafn á kortinu, 27 leiðir, 155 hafnir — allt úr opinberum heimildum. Uppgjör í USDC gegnum x402.", join: "Taka þátt", people: "Kort yfir fólk", price: "Verðskrá" },
};

export function joinBand(lang: string = "en"): string {
  const known = lang in BAND_L10N;
  const L = BAND_L10N[lang] ?? BAND_L10N.en;
  const joinHref = !known || lang === "en" ? "/join" : `/${lang}/join`;
  const peopleHref = lang === "el" || lang === "en" ? "/people-map?cls=greek_maritime" : "/people-map";
  const dir = lang === "ar" ? "rtl" : "ltr";
  const b =
    "display:inline-block;padding:9px 15px;border-radius:9px;font-size:12.5px;font-weight:600;text-decoration:none;margin:0 8px 8px 0;";
  return [
    `<section dir="${dir}" style="border:1px solid #23445c;background:linear-gradient(135deg,#0c2231,#0a1a24);border-radius:14px;padding:18px 18px 12px;margin:26px 0;display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between">`,
    '<div style="flex:1;min-width:260px">',
    `<h2 style="margin:0 0 6px;font-size:16px;color:#e6f6ff">${esc(L.head)}</h2>`,
    `<p style="margin:0;font-size:12.5px;color:#9fb6c4">${esc(L.sub)}</p>`,
    "</div>",
    "<div>",
    `<a href="${esc(joinHref)}" style="${b}background:#9fe8ff;color:#071018">${esc(L.join)} &rarr;</a>`,
    `<a href="${esc(peopleHref)}" style="${b}border:1px solid #2a566f;color:#dbe9f2">${esc(L.people)} &rarr;</a>`,
    `<a href="/pricing" style="${b}border:1px solid #2a566f;color:#dbe9f2">${esc(L.price)} &rarr;</a>`,
    "</div>",
    "</section>",
  ].join("");
}
