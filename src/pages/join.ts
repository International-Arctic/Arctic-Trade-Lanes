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

export const JOIN_LOCALES = ["en", "el", "ru", "zh", "nb", "fi", "ja", "ko", "fr"] as const;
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
};

const COPY: Record<Exclude<Lc, "en">, Copy> = {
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
  const c: Copy = lang === "en" ? EN : COPY[lang as Exclude<Lc, "en">];
  const dir = "ltr";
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
<meta property="og:locale" content="${lang === "en" ? "en_US" : lang === "el" ? "el_GR" : lang === "ru" ? "ru_RU" : lang === "zh" ? "zh_CN" : lang === "ja" ? "ja_JP" : lang === "ko" ? "ko_KR" : lang === "nb" ? "nb_NO" : lang === "fi" ? "fi_FI" : "fr_FR"}" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>${CSS}</style>
</head><body>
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
  </div>

  <p class="proof"><b>${esc(c.proof)}</b> · 112 people pinned · 91 Greek maritime principals · 27 lanes · 155 ports · 69 shipyards · 713 funding programmes · Base USDC via x402 · GeoJSON on EPSG:3996. Sources: public filings, port authorities, programme pages — cited per record on every dossier.</p>
</main>
<footer>
  <span>ArcticTradeLanes.com — open Arctic corridor intelligence</span>
  <a href="https://github.com/International-Arctic/Arctic-Trade-Lanes">GitHub</a>
  <a href="/atlas.geojson">GeoJSON</a>
  <a href="/pricing">x402 / USDC</a>
  <a href="/companies">Companies</a>
  <a href="/advertise">Advertise</a>
</footer>
</body></html>`;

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
    return `<url><loc>${loc}</loc><lastmod>2026-12-06</lastmod><changefreq>weekly</changefreq><priority>0.9</priority>${alts}</url>`;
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
export function joinBand(lang: "en" | "el" = "en"): string {
  const L =
    lang === "el"
      ? {
          head: "Μπείτε στο δίκτυο αρκτικής εμπορικής πληροφόρησης",
          sub:
            "91 ελληνικά ναυτιλιακά ονόματα χαρτογραφημένα, 27 διάδρομοι, 155 λιμάνια — από δημόσια αρχεία. Πληρωμή σε USDC με x402.",
          join: "Συμμετοχή",
          people: "Χάρτης προσώπων",
          price: "Τιμοκατάλογος",
          joinHref: "/el/join",
        }
      : {
          head: "Join the Arctic trade intelligence network",
          sub:
            "91 Greek maritime names mapped, 27 corridors, 155 ports — all from public records. Settlement in USDC over x402.",
          join: "Join",
          people: "People map",
          price: "Price list",
          joinHref: "/join",
        };
  const b =
    "display:inline-block;padding:9px 15px;border-radius:9px;font-size:12.5px;font-weight:600;text-decoration:none;margin:0 8px 8px 0;";
  return [
    '<section style="border:1px solid #23445c;background:linear-gradient(135deg,#0c2231,#0a1a24);border-radius:14px;padding:18px 18px 12px;margin:26px 0;display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between">',
    '<div style="flex:1;min-width:260px">',
    `<h2 style="margin:0 0 6px;font-size:16px;color:#e6f6ff">${esc(L.head)}</h2>`,
    `<p style="margin:0;font-size:12.5px;color:#9fb6c4">${esc(L.sub)}</p>`,
    "</div>",
    '<div>',
    `<a href="${esc(L.joinHref)}" style="${b}background:#9fe8ff;color:#071018">${esc(L.join)} &rarr;</a>`,
    `<a href="/people-map?cls=greek_maritime" style="${b}border:1px solid #2a566f;color:#dbe9f2">${esc(L.people)} &rarr;</a>`,
    `<a href="/pricing" style="${b}border:1px solid #2a566f;color:#dbe9f2">${esc(L.price)} &rarr;</a>`,
    "</div>",
    "</section>",
  ].join("");
}
