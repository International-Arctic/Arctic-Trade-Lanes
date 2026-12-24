import { readFileSync } from "node:fs";
import { EDGE_HEAD, EDGE_BOOT } from "../components/edgeApp";

/**
 * /arctic-capital (2026-12-11) — Arctic shipping capital map: container lines,
 * Russian energy & infrastructure, finance, people, liquidity events, ports.
 * EN / RU / ZH / KO / JA / EL. Roster notes are source-derived and kept in English.
 * Additive-only; no attendance, AUM or deal is asserted. Every figure carries a
 * label (VERIFIED / LIKELY / UNVERIFIED) and a source list.
 */
type Person = { slug: string; name: string; native: Record<string, string>; role: string; org: string; country: string; label: string; confidence: number; sources: string[]; notes: string; um?: string };
type Org = { slug: string; name: string; type: string; country: string; hq_city: string; languages: string[]; currencies: string[]; label: string; confidence: number; sources: string[]; notes: string; um?: string };
type Event = { slug: string; name: string; date: string; label: string; confidence: number; figures: Record<string, number>; sources: string[]; notes: string };
type Port = { slug: string; name: string; atl_id: string; lat: number; lng: number; country: string; currency: string; native: Record<string, string> };
type Roster = { meta: Record<string, unknown>; people: Person[]; orgs: Org[]; liquidity_events: Event[]; ports: Port[] };

const roster: Roster = JSON.parse(readFileSync(new URL("../../data/arctic-capital-2026.json", import.meta.url), "utf8"));
const ORIGIN = "https://arctictradelanes.com";
const PATH = "/arctic-capital";
const LOCALES = ["en", "ru", "zh", "ko", "ja", "el"] as const;
type Lang = (typeof LOCALES)[number];

type Dict = Record<string, string>;
const EN: Dict = {
  kicker: "Arctic capital map · Q4 2026 / Q1 2027 · sourced OSINT",
  h1: "Arctic shipping capital: lines, energy, finance and people",
  sub: "Northern Sea Route 2026: 175 transit voyages · 6.29 Mt transit cargo · over 41 Mt total",
  intro: "A sourced map of the commercial players behind the 2026 Arctic shipping season: three container lines, Russian energy and icebreaking infrastructure, the banks that finance them, and the Korean state shipping lenders. Every entry carries a confidence label and its sources. Figures are reproduced as published; nothing is inferred.",
  scoreboard: "2026 season scoreboard",
  statVoyages: "transit voyages",
  statVessels: "vessels",
  statTransit: "Mt transit cargo",
  statTotal: "Mt total cargo (min.)",
  statLines: "container lines",
  statEntities: "mapped entities",
  vs2025: "2025 comparators: 3.03 Mt transit cargo, 10.25 Mt total. Source: CHNL / Rosatom.",
  secLines: "Container lines on the NSR",
  secEnergy: "Energy and icebreaking infrastructure",
  secFinance: "Capital and finance",
  secPeople: "People",
  secEvents: "Liquidity events",
  secPorts: "Ports on the map",
  colName: "Name",
  colRole: "Role",
  colOrg: "Organization",
  colCountry: "Country",
  colLabel: "Label",
  colDate: "Date",
  colFigures: "Published figures",
  notesLang: "Entity notes are source-derived and kept in English.",
  ctaTitle: "Work with this layer",
  ctaRoute: "Route intel run — 5 USDC via x402",
  ctaSponsor: "Corridor sponsorship, 30 days — 149 USDC",
  ctaFeed: "Enterprise data feed — 49 USD / month",
  ctaListing: "List your company on the people map",
  ctaContribute: "Send a correction or a source tip",
  ctaJoin: "Partner with Arctic Trade Lanes",
  method: "Method and confidence",
  methodText: "Public sources only: CHNL / Rosatom season figures, maritime trade media, company statements and official records. VERIFIED = 2+ independent sources or an official record; LIKELY = one solid source plus context; UNVERIFIED = single indirect source. Notes keep source-language text and flag name collisions. No private data, no guessed numbers: an unknown field stays empty.",
  sources: "Sources",
  portsNote: "Port coordinates are the ATL atlas rows; open the people map for the live pins.",
  back: "Arctic Trade Lanes",
  um: "UnicornsMap radar",
  atlas: "Arctic economic atlas",
  peopleMap: "People map",
  pricing: "Pricing",
  contribute: "Contribute",
  metaDesc: "Sourced map of 2026 Arctic shipping capital: Sea Legend, NewNew Shipping, PanStar, KOBC and KAMCO, China P&I Club, Russian energy and banks. Every entry is labelled and sourced.",
  umNode: "UM radar node",
  faqTitle: "Questions",
  faq1q: "Who moves containers on the Northern Sea Route in 2026?",
  faq1a: "Three container lines in this roster: Sea Legend Line (8 China-Europe Arctic sailings, about 14,000 TEU), NewNew Shipping Line (first Chinese container ship to reach Murmansk via the Arctic, 2026) and PanStar Group (first Korean Arctic container round trip, 2,758 TEU).",
  faq2q: "Who finances Arctic shipping?",
  faq2a: "Korean policy lenders KOBC and KAMCO set up a KRW 50bn ship-financing fund (KRW 30bn + 20bn). Russian energy shippers and banks (Novatek, Rosneft, Rosatom, VTB, Sber, Gazprombank) also appear, each with a confidence label.",
  faq3q: "How is Northern Sea Route cargo insured?",
  faq3a: "China P&I Club, a shipowners' mutual insurer rooted in Hongkou, Shanghai, is the Chinese mutual in this roster. In September 2026 seven Chinese agencies published shipping-insurance guidance that names ice-zone risks. Individual cover terms and premiums are not public.",
};
const T: Record<Lang, Dict> = {
  en: EN,
  ru: {
    kicker: "Карта арктического капитала · Q4 2026 / Q1 2027 · OSINT с источниками",
    h1: "Капитал арктического судоходства: линии, энергетика, финансы и люди",
    sub: "Северный морской путь 2026: 175 транзитных рейсов · 6,29 млн т транзита · более 41 млн т всего",
    intro: "Карта коммерческих игроков сезона 2026 года с источниками: три контейнерные линии, российская энергетика и ледокольная инфраструктура, финансирующие их банки и корейские государственные судоходные кредиторы. У каждой записи есть метка достоверности и источники. Цифры воспроизведены как опубликованы; ничего не домысливается.",
    scoreboard: "Итоги сезона 2026",
    statVoyages: "транзитных рейсов",
    statVessels: "судов",
    statTransit: "млн т транзита",
    statTotal: "млн т всего (мин.)",
    statLines: "контейнерные линии",
    statEntities: "сущностей на карте",
    vs2025: "Для сравнения 2025: 3,03 млн т транзита, 10,25 млн т всего. Источник: CHNL / Росатом.",
    secLines: "Контейнерные линии на СМП",
    secEnergy: "Энергетика и ледокольная инфраструктура",
    secFinance: "Капитал и финансы",
    secPeople: "Люди",
    secEvents: "События ликвидности",
    secPorts: "Порты на карте",
    colName: "Имя",
    colRole: "Роль",
    colOrg: "Организация",
    colCountry: "Страна",
    colLabel: "Метка",
    colDate: "Дата",
    colFigures: "Опубликованные цифры",
    notesLang: "Примечания к записям взяты из источников и оставлены на английском.",
    ctaTitle: "Работа с этим слоем",
    ctaRoute: "Разбор маршрута — 5 USDC через x402",
    ctaSponsor: "Спонсорство коридора, 30 дней — 149 USDC",
    ctaFeed: "Корпоративный поток данных — 49 USD / месяц",
    ctaListing: "Разместите компанию на карте людей",
    ctaContribute: "Пришлите исправление или источник",
    ctaJoin: "Партнёрство с Arctic Trade Lanes",
    method: "Метод и достоверность",
    methodText: "Только публичные источники: сезонные данные CHNL / Росатома, отраслевая пресса, заявления компаний и официальные записи. VERIFIED = 2+ независимых источника или официальная запись; LIKELY = один надёжный источник плюс контекст; UNVERIFIED = один косвенный источник. Примечания сохраняют язык источника и отмечают совпадения имён. Без приватных данных и придуманных цифр: неизвестное поле остаётся пустым.",
    sources: "Источники",
    portsNote: "Координаты портов взяты из атласа ATL; живые пины смотрите на карте людей.",
    back: "Arctic Trade Lanes",
    um: "Радар UnicornsMap",
    atlas: "Арктический экономический атлас",
    peopleMap: "Карта людей",
    pricing: "Цены",
    contribute: "Дополнить",
    metaDesc: "Карта капитала арктического судоходства 2026: Sea Legend, NewNew Shipping, PanStar, KOBC/KAMCO, China P&I Club, российская энергетика и банки. У каждой записи метка и источники.",
    umNode: "Узел в радаре UM",
    faqTitle: "Вопросы",
    faq1q: "Кто перевозит контейнеры по Северному морскому пути в 2026 году?",
    faq1a: "В реестре три контейнерные линии: Sea Legend Line (8 арктических рейсов Китай-Европа, около 14 000 TEU), NewNew Shipping Line (первое китайское контейнерное судно, дошедшее до Мурманска по Арктике, 2026) и PanStar Group (первый корейский арктический контейнерный круговой рейс, 2 758 TEU).",
    faq2q: "Кто финансирует арктическое судоходство?",
    faq2a: "Корейские государственные кредиторы KOBC и KAMCO создали фонд финансирования судов на 50 млрд вон (30 + 20 млрд). В реестре также российские энергетические грузоотправители и банки (НОВАТЭК, «Роснефть», «Росатом», ВТБ, Сбер, «Газпромбанк») с метками достоверности.",
    faq3q: "Как страхуются грузы на Северном морском пути?",
    faq3a: "China P&I Club, клуб взаимного страхования судовладельцев из шанхайского района Хункоу, - китайский взаимный страховщик в этом реестре. В сентябре 2026 года семь китайских ведомств опубликовали руководство по морскому страхованию, где отдельно упомянуты ледовые риски. Условия покрытия и премии отдельных судов не публичны.",
  },
  zh: {
    kicker: "北极资本地图 · 2026 年第四季度 / 2027 年第一季度 · 有来源的 OSINT",
    h1: "北极航运资本：航线、能源、金融与人",
    sub: "北方海航道 2026：175 次过境航行 · 629 万吨过境货量 · 总量超过 4100 万吨",
    intro: "2026 年北极航运季背后商业主体的来源地图：三家集装箱航线公司、俄罗斯能源与破冰基础设施、为其融资的银行，以及韩国国有航运金融机构。每条记录都带有可信度标签和来源。数字按已公布内容原样呈现，不作推断。",
    scoreboard: "2026 年季节数据",
    statVoyages: "次过境航行",
    statVessels: "艘船舶",
    statTransit: "万吨过境货量",
    statTotal: "万吨总货量（下限）",
    statLines: "集装箱航线",
    statEntities: "个已录入实体",
    vs2025: "2025 年对照：过境 303 万吨，总量 1025 万吨。来源：CHNL / 俄罗斯国家原子能公司。",
    secLines: "北方海航道上的集装箱航线",
    secEnergy: "能源与破冰基础设施",
    secFinance: "资本与金融",
    secPeople: "人物",
    secEvents: "流动性事件",
    secPorts: "地图上的港口",
    colName: "名称",
    colRole: "职位",
    colOrg: "组织",
    colCountry: "国家",
    colLabel: "标签",
    colDate: "日期",
    colFigures: "已公布数字",
    notesLang: "实体注释来自原始资料，保留英文。",
    ctaTitle: "使用这一数据层",
    ctaRoute: "航线情报报告 — 通过 x402 支付 5 USDC",
    ctaSponsor: "走廊赞助，30 天 — 149 USDC",
    ctaFeed: "企业数据流 — 每月 49 USD",
    ctaListing: "在人物地图上登记您的公司",
    ctaContribute: "提交更正或线索来源",
    ctaJoin: "与 Arctic Trade Lanes 合作",
    method: "方法与可信度",
    methodText: "仅使用公开来源：CHNL / 俄罗斯国家原子能公司的季节数据、航运媒体、公司声明和官方记录。VERIFIED = 两个以上独立来源或官方记录；LIKELY = 一个可靠来源加背景；UNVERIFIED = 单一间接来源。注释保留来源语言并标注重名情况。不使用私人数据，不猜测数字：未知字段保持为空。",
    sources: "来源",
    portsNote: "港口坐标来自 ATL 图集；实时标记请打开人物地图。",
    back: "Arctic Trade Lanes",
    um: "UnicornsMap 雷达",
    atlas: "北极经济图集",
    peopleMap: "人物地图",
    pricing: "价格",
    contribute: "投稿",
    metaDesc: "2026年北极航运资本地图：Sea Legend、新新航运、PanStar、KOBC/KAMCO、中国船东互保协会、俄罗斯能源与银行。每项均标注来源与置信度。",
    umNode: "UM 雷达节点",
    faqTitle: "常见问题",
    faq1q: "2026年谁在北方海路运输集装箱？",
    faq1a: "本名单收录三家集装箱班轮公司：Sea Legend Line（中欧北极航线8个航次，约14,000 TEU）、新新航运（2026年首艘经北极抵达摩尔曼斯克的中国集装箱船）和PanStar Group（韩国首个北极集装箱往返航次，2,758 TEU）。",
    faq2q: "谁为北极航运提供资金？",
    faq2a: "韩国政策性金融机构KOBC与KAMCO设立了500亿韩元（300亿+200亿）的船舶融资基金。名单中还有俄罗斯能源货主与银行（诺瓦泰克、俄罗斯石油、俄罗斯国家原子能公司、VTB、储蓄银行、俄罗斯天然气工业银行），均标注置信度。",
    faq3q: "北方海路的货运如何投保？",
    faq3a: "中国船东互保协会（China P&I Club）扎根上海虹口，是本名单中的中国船东互保机构。2026年9月，中国七部门发布航运保险指导意见，明确提到冰区风险。具体承保条件与保费并不公开。",
  },
  ko: {
    kicker: "북극 자본 지도 · 2026년 4분기 / 2027년 1분기 · 출처 기반 OSINT",
    h1: "북극 해운 자본: 선사, 에너지, 금융과 사람",
    sub: "북극해항로 2026: 통과 항해 175회 · 통과 화물 629만 톤 · 총 화물 4,100만 톤 이상",
    intro: "2026년 북극 해운 시즌을 이끈 상업 주체를 출처와 함께 정리한 지도입니다: 컨테이너 선사 3곳, 러시아 에너지·쇄빙 인프라, 이들을 지원하는 은행, 그리고 한국의 국책 해운 금융기관. 모든 항목에는 신뢰도 라벨과 출처가 붙습니다. 수치는 공개된 그대로이며 추정하지 않습니다.",
    scoreboard: "2026 시즌 현황",
    statVoyages: "통과 항해",
    statVessels: "척 선박",
    statTransit: "만 톤 통과 화물",
    statTotal: "만 톤 총 화물(최소)",
    statLines: "컨테이너 선사",
    statEntities: "지도에 등록된 주체",
    vs2025: "2025년 비교: 통과 화물 303만 톤, 총 화물 1,025만 톤. 출처: CHNL / Rosatom.",
    secLines: "북극해항로 컨테이너 선사",
    secEnergy: "에너지와 쇄빙 인프라",
    secFinance: "자본과 금융",
    secPeople: "인물",
    secEvents: "유동성 이벤트",
    secPorts: "지도 위의 항만",
    colName: "이름",
    colRole: "직책",
    colOrg: "기관",
    colCountry: "국가",
    colLabel: "라벨",
    colDate: "날짜",
    colFigures: "공개 수치",
    notesLang: "항목 설명은 원문 출처를 따르며 영어로 유지됩니다.",
    ctaTitle: "이 데이터 레이어 활용",
    ctaRoute: "항로 인텔리전스 — x402로 5 USDC",
    ctaSponsor: "코리더 스폰서십 30일 — 149 USDC",
    ctaFeed: "엔터프라이즈 데이터 피드 — 월 49 USD",
    ctaListing: "인물 지도에 회사를 등록하세요",
    ctaContribute: "정정 또는 출처 제보",
    ctaJoin: "Arctic Trade Lanes와 협력",
    method: "방법과 신뢰도",
    methodText: "공개 출처만 사용합니다: CHNL / Rosatom 시즌 데이터, 해운 매체, 회사 발표와 공식 기록. VERIFIED = 독립 출처 2곳 이상 또는 공식 기록; LIKELY = 신뢰할 수 있는 출처 1곳과 맥락; UNVERIFIED = 단일 간접 출처. 설명에는 출처 언어 원문과 동명이인 표시가 남습니다. 사적 데이터나 추정 수치는 쓰지 않으며, 알 수 없는 항목은 비워 둡니다.",
    sources: "출처",
    portsNote: "항만 좌표는 ATL 지도 데이터입니다. 실시간 핀은 인물 지도에서 확인하세요.",
    back: "Arctic Trade Lanes",
    um: "UnicornsMap 레이더",
    atlas: "북극 경제 지도",
    peopleMap: "인물 지도",
    pricing: "가격",
    contribute: "제보",
    metaDesc: "2026년 북극 해운 자본 지도: Sea Legend, NewNew Shipping, PanStar, KOBC/KAMCO, China P&I Club, 러시아 에너지와 은행. 각 항목에 출처와 신뢰도 표시.",
    umNode: "UM 레이더 노드",
    faqTitle: "자주 묻는 질문",
    faq1q: "2026년 북극해항로에서 컨테이너를 운송하는 곳은?",
    faq1a: "이 명단의 컨테이너선사는 3곳입니다: Sea Legend Line(중국-유럽 8항차, 약 14,000 TEU), NewNew Shipping Line(2026년 북극 항로로 무르만스크에 첫 중국 컨테이너선 입항), PanStar Group(한국 최초 북극 컨테이너 왕복 항차, 2,758 TEU).",
    faq2q: "북극 해운 자금은 누가 공급하나요?",
    faq2a: "한국 정책금융기관 KOBC와 KAMCO가 500억 원(300억+200억) 규모의 선박금융 기금을 조성했습니다. 러시아 에너지 화주와 은행(노바텍, 로스네프트, 로사톰, VTB, 스베르, 가즈프롬방크)도 신뢰도 라벨과 함께 실려 있습니다.",
    faq3q: "북극해항로 화물은 어떻게 보험되나요?",
    faq3a: "상하이 훙커우에 뿌리를 둔 선주 상호보험사 China P&I Club이 이 명단의 중국 상호보험 기관입니다. 2026년 9월 중국 7개 부처가 해운보험 지도의견을 발표하며 빙해 위험을 명시했습니다. 개별 인수 조건과 보험료는 공개되지 않습니다.",
  },
  ja: {
    kicker: "北極資本マップ · 2026年Q4 / 2027年Q1 · 出典付きOSINT",
    h1: "北極海運の資本：航路、エネルギー、金融と人",
    sub: "北方海路 2026年：通過航海175回 · 通過貨物629万トン · 総貨物4,100万トン超",
    intro: "2026年北極海運シーズンを支えた商業主体を出典付きで整理した地図です。コンテナ船社3社、ロシアのエネルギー・砕氷インフラ、それらを資金面で支える銀行、韓国の国策海運金融機関を収録しています。各項目には信頼度ラベルと出典があります。数値は公表どおりに示し、推測はしません。",
    scoreboard: "2026年シーズン指標",
    statVoyages: "通過航海",
    statVessels: "隻の船舶",
    statTransit: "万トン通過貨物",
    statTotal: "万トン総貨物（最小）",
    statLines: "コンテナ船社",
    statEntities: "登録主体",
    vs2025: "2025年比：通過貨物303万トン、総貨物1,025万トン。出典：CHNL / ロスアトム。",
    secLines: "北方海路のコンテナ船社",
    secEnergy: "エネルギーと砕氷インフラ",
    secFinance: "資本と金融",
    secPeople: "人物",
    secEvents: "流動性イベント",
    secPorts: "地図上の港",
    colName: "名称",
    colRole: "役職",
    colOrg: "組織",
    colCountry: "国",
    colLabel: "ラベル",
    colDate: "日付",
    colFigures: "公表数値",
    notesLang: "各項目の注記は出典に基づき英語のまま収録しています。",
    ctaTitle: "このデータ層を使う",
    ctaRoute: "航路インテル実行 — x402で5 USDC",
    ctaSponsor: "コリドースポンサー30日 — 149 USDC",
    ctaFeed: "エンタープライズ・データフィード — 月額49 USD",
    ctaListing: "人物マップに企業を掲載",
    ctaContribute: "訂正や情報提供を送る",
    ctaJoin: "Arctic Trade Lanesと連携",
    method: "方法と信頼度",
    methodText: "公開情報のみを使用：CHNL / ロスアトムの季節データ、海運メディア、企業発表、公式記録。VERIFIED = 独立した2以上の出典または公式記録、LIKELY = 確かな出典1つと文脈、UNVERIFIED = 間接的な単一出典。注記は出典言語を保ち、同名別人の注意を明記します。私的データや推測値は使わず、不明な項目は空欄のままにします。",
    sources: "出典",
    portsNote: "港湾座標はATLアトラスの行です。最新ピンは人物マップでご覧ください。",
    back: "Arctic Trade Lanes",
    um: "UnicornsMapレーダー",
    atlas: "北極経済アトラス",
    peopleMap: "人物マップ",
    pricing: "価格",
    contribute: "投稿",
    metaDesc: "2026年北極海運資本マップ：Sea Legend、NewNew Shipping、PanStar、KOBC/KAMCO、China P&I Club、ロシアのエネルギーと銀行。各項目に出典と信頼度を表示。",
    umNode: "UMレーダーノード",
    faqTitle: "よくある質問",
    faq1q: "2026年に北極海航路でコンテナを運ぶのは誰ですか？",
    faq1a: "この名簿のコンテナ船社は3社です。Sea Legend Line（中欧8航海、約14,000 TEU）、NewNew Shipping Line（2026年に北極航路でムルマンスクへ初の中国コンテナ船入港）、PanStar Group（韓国初の北極コンテナ往復航海、2,758 TEU）です。",
    faq2q: "北極海運の資金は誰が供給していますか？",
    faq2a: "韓国の政策金融機関KOBCとKAMCOが500億ウォン（300億＋200億）の船舶金融基金を設立しました。ロシアのエネルギー荷主と銀行（ノヴァテク、ロスネフチ、ロスアトム、VTB、ズベル、ガスプロムバンク）も信頼度ラベル付きで収録されています。",
    faq3q: "北極海航路の貨物はどのように保険されますか？",
    faq3a: "上海・虹口に拠点を置く船主相互保険者China P&I Clubが、この名簿の中国の相互保険者です。2026年9月、中国の7当局が海運保険の指導意見を公表し、氷海リスクに言及しました。個別の引受条件や保険料は公開されていません。",
  },
  el: {
    kicker: "Χάρτης αρκτικού κεφαλαίου · Q4 2026 / Q1 2027 · OSINT με πηγές",
    h1: "Κεφάλαιο αρκτικής ναυτιλίας: γραμμές, ενέργεια, χρηματοδότηση και άνθρωποι",
    sub: "Βόρεια Θαλάσσια Διαδρομή 2026: 175 διαμετακομιστικά ταξίδια · 6,29 εκατ. τόνοι διαμετακόμισης · πάνω από 41 εκατ. τόνοι συνολικά",
    intro: "Χάρτης με πηγές των εμπορικών παικτών πίσω από τη ναυτιλιακή περίοδο του Αρκτικού 2026: τρεις γραμμές εμπορευματοκιβωτίων, ρωσική ενέργεια και υποδομή παγοθραυστικών, οι τράπεζες που τις χρηματοδοτούν και οι κορεατικοί κρατικοί ναυτιλιακοί δανειστές. Κάθε εγγραφή φέρει ετικέτα αξιοπιστίας και τις πηγές της. Τα στοιχεία αναπαράγονται όπως δημοσιεύθηκαν· τίποτα δεν συνάγεται.",
    scoreboard: "Πίνακας περιόδου 2026",
    statVoyages: "διαμετακομιστικά ταξίδια",
    statVessels: "πλοία",
    statTransit: "εκατ. τόνοι διαμετακόμισης",
    statTotal: "εκατ. τόνοι σύνολο (ελάχ.)",
    statLines: "γραμμές εμπορευματοκιβωτίων",
    statEntities: "οντότητες στον χάρτη",
    vs2025: "Συγκριτικά 2025: 3,03 εκατ. τόνοι διαμετακόμισης, 10,25 εκατ. τόνοι σύνολο. Πηγή: CHNL / Rosatom.",
    secLines: "Γραμμές εμπορευματοκιβωτίων στη Βόρεια Θαλάσσια Διαδρομή",
    secEnergy: "Ενέργεια και υποδομή παγοθραυστικών",
    secFinance: "Κεφάλαιο και χρηματοδότηση",
    secPeople: "Άνθρωποι",
    secEvents: "Γεγονότα ρευστότητας",
    secPorts: "Λιμάνια στον χάρτη",
    colName: "Όνομα",
    colRole: "Ρόλος",
    colOrg: "Οργανισμός",
    colCountry: "Χώρα",
    colLabel: "Ετικέτα",
    colDate: "Ημερομηνία",
    colFigures: "Δημοσιευμένα στοιχεία",
    notesLang: "Οι σημειώσεις των οντοτήτων προέρχονται από πηγές και διατηρούνται στα αγγλικά.",
    ctaTitle: "Συνεργαστείτε με αυτό το επίπεδο",
    ctaRoute: "Εκτέλεση πληροφοριών διαδρομής — 5 USDC μέσω x402",
    ctaSponsor: "Χορηγία διαδρόμου, 30 ημέρες — 149 USDC",
    ctaFeed: "Εταιρική ροή δεδομένων — 49 USD / μήνα",
    ctaListing: "Καταχωρίστε την εταιρεία σας στον χάρτη ανθρώπων",
    ctaContribute: "Στείλτε διόρθωση ή πηγή",
    ctaJoin: "Συνεργαστείτε με το Arctic Trade Lanes",
    method: "Μεθοδολογία και αξιοπιστία",
    methodText: "Μόνο δημόσιες πηγές: στοιχεία περιόδου CHNL / Rosatom, ναυτιλιακά μέσα, δηλώσεις εταιρειών και επίσημα αρχεία. VERIFIED = 2+ ανεξάρτητες πηγές ή επίσημο αρχείο· LIKELY = μία στέρεη πηγή συν περιβάλλον· UNVERIFIED = μία έμμεση πηγή. Οι σημειώσεις διατηρούν το κείμενο στην αρχική γλώσσα και επισημαίνουν συγκρούσεις ονομάτων. Καμία ιδιωτική πληροφορία, κανένας εικαζόμενος αριθμός: ένα άγνωστο πεδίο μένει κενό.",
    sources: "Πηγές",
    portsNote: "Οι συντεταγμένες λιμανιών είναι οι εγγραφές του ATL atlas· ανοίξτε τον χάρτη ανθρώπων για τις ζωντανές καρφίτσες.",
    back: "Arctic Trade Lanes",
    um: "Ραντάρ UnicornsMap",
    atlas: "Αρκτικός οικονομικός άτλαντας",
    peopleMap: "Χάρτης ανθρώπων",
    pricing: "Τιμές",
    contribute: "Συνεισφορά",
    metaDesc: "Χάρτης με πηγές του αρκτικού ναυτιλιακού κεφαλαίου 2026: Sea Legend, NewNew Shipping, PanStar, KOBC και KAMCO, China P&I Club, ρωσική ενέργεια και τράπεζες. Κάθε εγγραφή με ετικέτα και πηγές.",
    umNode: "Κόμβος ραντάρ UM",
    faqTitle: "Ερωτήσεις",
    faq1q: "Ποιος μεταφέρει εμπορευματοκιβώτια στη Βόρεια Θαλάσσια Διαδρομή το 2026;",
    faq1a: "Τρεις γραμμές εμπορευματοκιβωτίων σε αυτή τη λίστα: Sea Legend Line (8 αρκτικά ταξίδια Κίνα-Ευρώπη, περίπου 14.000 TEU), NewNew Shipping Line (το πρώτο κινεζικό πλοίο εμπορευματοκιβωτίων που έφτασε στο Μουρμάνσκ μέσω του Αρκτικού, 2026) και PanStar Group (το πρώτο κορεατικό αρκτικό ταξίδι μετ' επιστροφής εμπορευματοκιβωτίων, 2.758 TEU).",
    faq2q: "Ποιος χρηματοδοτεί την αρκτική ναυτιλία;",
    faq2a: "Οι κορεατικοί κρατικοί δανειστές KOBC και KAMCO δημιούργησαν ταμείο ναυτιλιακής χρηματοδότησης 50 δισ. KRW (30 δισ. + 20 δισ.). Εμφανίζονται επίσης ρωσικοί ενεργειακοί φορείς και τράπεζες (Novatek, Rosneft, Rosatom, VTB, Sber, Gazprombank), καθένας με ετικέτα αξιοπιστίας.",
    faq3q: "Πώς ασφαλίζονται τα φορτία της Βόρειας Θαλάσσιας Διαδρομής;",
    faq3a: "Το China P&I Club, αλληλασφάλιση πλοιοκτητών με έδρα το Χονγκκόου της Σαγκάης, είναι ο κινεζικός αλληλασφαλιστικός φορέας σε αυτή τη λίστα. Τον Σεπτέμβριο του 2026 επτά κινεζικοί φορείς δημοσίευσαν οδηγίες ναυτιλιακής ασφάλισης που αναφέρουν κινδύνους παγοζώνης. Οι όροι κάλυψης και τα ασφάλιστρα δεν είναι δημόσια.",
  },
};

function esc(s: string): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
const labelClass = (l: string) => (l === "VERIFIED" ? "lv" : l === "LIKELY" ? "ll" : "lu");
const alt = (l: Lang) => (l === "en" ? `${ORIGIN}${PATH}` : `${ORIGIN}/${l}${PATH}`);
const nativeName = (n: Record<string, string>, lang: Lang) => (n && n[lang] ? ` <span class="nat">${esc(n[lang])}</span>` : "");
const host = (s: string) => { try { return new URL(s).host; } catch { return s; } };

function orgCard(o: Org, t: Dict): string {
  return `<article class="card" id="${esc(o.slug)}">
  <h3><a href="#${esc(o.slug)}">${esc(o.name)}</a> <span class="tag">${esc(o.type)}</span> <span class="lab ${labelClass(o.label)}">${esc(o.label)} · ${o.confidence}</span></h3>
  <p class="meta">${esc(o.hq_city)} · ${esc(o.country)} · ${esc(o.languages.join("/"))} · ${esc(o.currencies.join("/"))}</p>
  <p>${esc(o.notes)}</p>
  ${o.sources.length ? `<p class="src">${esc(t.sources)}: ${o.sources.map((s) => `<a href="${esc(s)}" rel="noopener">${esc(host(s))}</a>`).join(" · ")}</p>` : ""}
  ${o.um ? `<p class="meta"><a href="https://unicornsmap.com/radar/${esc(o.um)}" rel="noopener">${esc(t.umNode)} →</a></p>` : ""}
</article>`;
}

export function arcticCapitalSitemap(): Response {
  const urls = LOCALES.map((l) => `  <url><loc>${alt(l)}</loc><lastmod>2026-12-11</lastmod><changefreq>weekly</changefreq><priority>${l === "en" ? "0.9" : "0.7"}</priority></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

export function arcticCapitalPage(lang: Lang = "en"): Response {
  const t = T[lang] || EN;
  const u = alt(lang);
  const LINES = ["sea-legend-line", "newnew-shipping-line", "panstar-group"];
  const ENERGY = ["novatek", "rosneft", "rosatom", "atomflot", "sibirskiy-okean"];
  const pick = (slugs: string[]) => roster.orgs.filter((o) => slugs.includes(o.slug));
  const lineOrgs = pick(LINES);
  const energyOrgs = pick(ENERGY);
  const financeOrgs = roster.orgs.filter((o) => !LINES.includes(o.slug) && !ENERGY.includes(o.slug));
  const section = (title: string, orgs: Org[]) => `<h2>${esc(title)}</h2>\n${orgs.map((o) => orgCard(o, t)).join("\n")}`;
  const eventRows = roster.liquidity_events.map((e) => `<tr>
    <td><strong>${esc(e.name)}</strong><br><span class="meta">${esc(e.notes)}</span></td>
    <td class="nw">${esc(e.date)}</td>
    <td><span class="lab ${labelClass(e.label)}">${esc(e.label)} · ${e.confidence}</span></td>
    <td>${Object.entries(e.figures || {}).map(([k, v]) => `<span class="fig"><b>${esc(k.replace(/_/g, " "))}</b> ${esc(String(v))}</span>`).join("<br>")}</td>
  </tr>`).join("");
  const peopleRows = roster.people.map((p) => `<tr>
    <td><a href="#${esc(p.slug)}" id="${esc(p.slug)}">${esc(p.name)}</a>${nativeName(p.native, lang)}${p.um ? ` · <a href="https://unicornsmap.com/radar/${esc(p.um)}" rel="noopener">UM</a>` : ""}</td>
    <td>${esc(p.role)}</td>
    <td>${esc(p.org)}</td>
    <td>${esc(p.country)}</td>
    <td><span class="lab ${labelClass(p.label)}">${esc(p.label)} · ${p.confidence}</span></td>
  </tr>`).join("");
  const portRows = roster.ports.map((p) => `<tr>
    <td><a href="/people-map">${esc(p.name)}</a>${nativeName(p.native, lang)}</td>
    <td>${esc(p.country)}</td>
    <td class="nw">${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}</td>
    <td>${esc(p.currency)}</td>
    <td class="nw">${esc(p.atl_id)}</td>
  </tr>`).join("");
  const allSources = [...new Set([...roster.people.flatMap((p) => p.sources), ...roster.orgs.flatMap((o) => o.sources), ...roster.liquidity_events.flatMap((e) => e.sources)])].sort();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: t.h1,
    description: t.intro,
    inLanguage: lang,
    datePublished: "2026-12-11",
    dateModified: "2026-12-11",
    mainEntityOfPage: u,
    author: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    publisher: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    about: { "@type": "Thing", name: "Arctic shipping capital 2026" },
    mentions: [
      ...roster.orgs.map((o) => ({ "@type": "Organization", name: o.name, ...(o.um ? { sameAs: [`https://unicornsmap.com/radar/${o.um}`] } : {}) })),
      ...roster.people.map((p) => ({ "@type": "Person", name: p.name, jobTitle: `${p.role}, ${p.org}`, ...(p.um ? { sameAs: [`https://unicornsmap.com/radar/${p.um}`] } : {}) })),
    ],
  };
  const faq = [[t.faq1q, t.faq1a], [t.faq2q, t.faq2a], [t.faq3q, t.faq3a]];
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
${EDGE_HEAD}
<title>${esc(t.h1)} · 2026 | Arctic Trade Lanes</title>
<meta name="description" content="${esc(t.metaDesc)}">
<link rel="canonical" href="${u}">
${LOCALES.map((l) => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${alt("en")}">
<link rel="alternate" type="application/json" href="/api/arctic-capital-2026.geojson" title="GeoJSON">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Arctic Trade Lanes">
<meta property="og:title" content="${esc(t.h1)}">
<meta property="og:description" content="${esc(t.sub)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${ORIGIN}/og/atl-arctic-capital-2026.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ORIGIN}/og/atl-arctic-capital-2026.jpg">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, "\\u003c")}</script>
<style>
:root{--bg:#0b1720;--fg:#e8f1f6;--muted:#9db4c2;--line:#1d3648;--acc:#5fc8b0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--acc)}main{max-width:1080px;margin:0 auto;padding:28px 18px 64px}
.kicker{color:var(--muted);font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(28px,5vw,44px);margin:6px 0 8px}h2{font-size:22px;margin:34px 0 12px}
.sub{color:var(--muted);font-size:18px}.intro{background:#102430;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.score{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:18px 0}
.score div{background:#0f2029;border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.score b{display:block;font-size:22px}.score span{color:var(--muted);font-size:13px}
.card{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:12px 0;background:#0f2029}
.card h3{margin:0 0 6px;font-size:17px}.tag{font-size:12px;color:var(--muted);font-weight:400}
.lab{font-size:12px;padding:1px 6px;border-radius:6px;border:1px solid var(--line);white-space:nowrap}
.lv{color:#7fe0a4;border-color:#2a5a3d}.ll{color:#e0c37f;border-color:#5a4a2a}.lu{color:#e09a9a;border-color:#5a2a2a}
.meta{color:var(--muted);font-size:13px;margin:4px 0}.src{font-size:12px;color:var(--muted)}
.nat{color:var(--muted);font-size:13px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600}.nw{white-space:nowrap}.fig b{color:var(--muted);font-weight:500}
.cta{border:1px solid var(--line);border-radius:12px;padding:16px;margin-top:30px;background:#102430}
.cta ul{margin:8px 0 0;padding-left:18px}.cta li{margin:6px 0}
.cta a{font-weight:600}
.note{border-left:3px solid var(--acc);padding:6px 12px;color:var(--muted);margin:18px 0}.faq details{border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin:8px 0;background:#0f2029}
.faq summary{cursor:pointer;font-weight:600}
.faq p{color:var(--muted);margin:6px 0 0}
footer{margin-top:34px;color:var(--muted);font-size:13px}nav a{margin-right:14px}
</style>
</head>
<body>
<main>
<nav><a href="/">${esc(t.back)}</a><a href="https://unicornsmap.com/radar">${esc(t.um)}</a><a href="/arctic-economic-atlas">${esc(t.atlas)}</a><a href="/people-map">${esc(t.peopleMap)}</a><a href="/pricing">${esc(t.pricing)}</a></nav>
<p class="kicker">${esc(t.kicker)}</p>
<h1>${esc(t.h1)}</h1>
<p class="sub">${esc(t.sub)}</p>
<p class="intro">${esc(t.intro)}</p>
<h2>${esc(t.scoreboard)}</h2>
<div class="score">
  <div><b>175</b><span>${esc(t.statVoyages)}</span></div>
  <div><b>126</b><span>${esc(t.statVessels)}</span></div>
  <div><b>6.29</b><span>${esc(t.statTransit)}</span></div>
  <div><b>41+</b><span>${esc(t.statTotal)}</span></div>
  <div><b>${lineOrgs.length}</b><span>${esc(t.statLines)}</span></div>
  <div><b>${roster.people.length + roster.orgs.length + roster.liquidity_events.length + roster.ports.length}</b><span>${esc(t.statEntities)}</span></div>
</div>
<p class="meta">${esc(t.vs2025)}</p>
${section(t.secLines, lineOrgs)}
${section(t.secEnergy, energyOrgs)}
${section(t.secFinance, financeOrgs)}
<h2>${esc(t.secPeople)}</h2>
<p class="meta">${esc(t.notesLang)}</p>
<table><thead><tr><th>${esc(t.colName)}</th><th>${esc(t.colRole)}</th><th>${esc(t.colOrg)}</th><th>${esc(t.colCountry)}</th><th>${esc(t.colLabel)}</th></tr></thead><tbody>${peopleRows}</tbody></table>
<h2>${esc(t.secEvents)}</h2>
<table><thead><tr><th>${esc(t.colName)}</th><th>${esc(t.colDate)}</th><th>${esc(t.colLabel)}</th><th>${esc(t.colFigures)}</th></tr></thead><tbody>${eventRows}</tbody></table>
<h2>${esc(t.secPorts)}</h2>
<p class="meta">${esc(t.portsNote)}</p>
<table><thead><tr><th>${esc(t.colName)}</th><th>${esc(t.colCountry)}</th><th>lat, lng</th><th>CCY</th><th>ATL ID</th></tr></thead><tbody>${portRows}</tbody></table>
<h2>${esc(t.faqTitle)}</h2>
<div class="faq">
${faq.map(([q, a]) => `  <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("\n")}
</div><div class="cta">
  <h2 style="margin:0">${esc(t.ctaTitle)}</h2>
  <ul>
    <li><a href="/x402/pay">${esc(t.ctaRoute)}</a></li>
    <li><a href="/pricing">${esc(t.ctaSponsor)}</a></li>
    <li><a href="/pricing">${esc(t.ctaFeed)}</a></li>
    <li><a href="/people-map">${esc(t.ctaListing)}</a></li>
    <li><a href="/contribute">${esc(t.ctaContribute)}</a></li>
    <li><a href="/join">${esc(t.ctaJoin)}</a></li>
  </ul>
</div>
<h2>${esc(t.method)}</h2>
<p class="note">${esc(t.methodText)}</p>
<h2>${esc(t.sources)}</h2>
<ul>${allSources.map((s) => `<li><a href="${esc(s)}" rel="noopener">${esc(s)}</a></li>`).join("")}</ul>
<footer>Arctic Trade Lanes · ${new Date().getUTCFullYear()} · Data checked 2026-12-11 · Public sources only · No AUM or deal asserted.</footer>
</main>
${EDGE_BOOT}
</body></html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-atl-page": "arctic-capital-2026",
    },
  });
}

export function arcticCapitalGeoJSON(): Response {
  const features = roster.ports.map((p) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    properties: { slug: p.slug, name: p.name, country: p.country, currency: p.currency, atl_id: p.atl_id, precision: "port", source: "Arctic Trade Lanes atlas" },
  }));
  return new Response(JSON.stringify({ type: "FeatureCollection", name: "arctic-capital-2026", updated: "2026-12-11", note: "Port pins only; company and person rows are city-level and not plotted.", features }), {
    headers: { "content-type": "application/geo+json; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
