import { readFileSync } from "node:fs";
import { EDGE_HEAD, EDGE_BOOT } from "../components/edgeApp";
import { PAY_WALLET } from "../api/x402Routes";

/**
 * /onchain (2026-12-13) -- the public register of on-chain rails, addresses,
 * liquidity and contributor earning paths for the Arctic Trade Lanes and
 * UnicornsMap network. Honest by construction: every row carries a status,
 * and nothing here promises a return. EN / RU / ZH / JA; the registry rows
 * are canonical names and stay untranslated.
 */
const ORIGIN = "https://arctictradelanes.com";
const UPDATED = "2026-12-13";
const UM_ORIGIN = "https://unicornsmap.com";
export const UM_TOKEN = "0x909851A8598f560F2F3B68Bb949D836E7dbb5e93";
export const LP_WALLET = "0xd0987eba98af128a51fb908dcb6a2bf7bc2f6bb0";
const AERO_FACTORY = "0x420DD381b31aEf6683db6B902084cB0FFECe40Da";
const AERO_ROUTER = "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43";
const BANKR = "https://bankr.bot?ref=um-radar";
const CMC = "https://coinmarketcap.com/community/profile/alexdolbun/";

type ChainRow = {
  rank: number;
  name: string;
  slug: string;
  cmcId: string | null;
  tvlUsd: number;
  dexVolume24hUsd: number;
  turnover24h: number;
  tier: number;
  flowTier: number;
  lpScore: number;
  lpGrade: string;
  topVenues: { name: string; volume24hUsd: number }[];
};
type ChainSnapshot = {
  schema: string;
  updated: string;
  fetchedAt?: string;
  sources: { name: string; url: string }[];
  join?: string;
  tiers: Record<string, string>;
  lp?: Record<string, unknown>;
  totals: Record<string, number>;
  chains: ChainRow[];
};

function loadChains(): ChainSnapshot {
  try {
    return JSON.parse(readFileSync(new URL("../../data/chain-liquidity.json", import.meta.url), "utf8"));
  } catch {
    return { schema: "", updated: "", sources: [], tiers: {}, totals: {}, chains: [] };
  }
}
const CHAINS = loadChains();
function loadLpMmPlan(): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(new URL("../../data/lp-mm-plan.json", import.meta.url), "utf8"));
  } catch {
    return { schema: "", chains: [], totals: {} };
  }
}
const LP_MM_PLAN = loadLpMmPlan();

function usd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e10 ? 1 : 2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

export const ONCHAIN_LOCALES = ["en", "ru", "zh", "ja"] as const;
type Lang = (typeof ONCHAIN_LOCALES)[number];

type Dict = Record<string, string>;

const EN: Dict = {
  kicker: "Onchain · settlement · liquidity · contributor economics",
  h1: "Onchain rails: settle, provide liquidity, earn",
  sub: "Base, Tron and BNB settlement · $UM on Base · a contributor-owned agent army",
  intro:
    "The public register of every on-chain rail, address and earning path this network runs. Machine-readable at /api/onchain.json; this page and that file are built from one object, so they cannot disagree.",
  honestyH: "What is real today, and what is not",
  honesty:
    "Real: x402 payments to one published wallet, the $UM token and its Base pools, and an opt-in browser contribution pool with a public ledger. Not real yet: $ATL is not minted, no agent trades autonomously, and no yield is promised. Agents prepare, simulate and verify transactions; a wallet held by a human signs them.",
  secRails: "Settlement rails",
  secAddr: "Published addresses",
  secLiq: "Liquidity today",
  secChains: "Chain liquidity map",
  chainsIntro:
    "Every chain with measurable DeFi liquidity, ranked by TVL and joined to its CoinMarketCap id where one exists. The venue column is the chain's top three DEXs by 24h volume, so a pool target is chosen from depth and flow, not from a claim.",
  colChain: "Chain",
  colTvl: "TVL",
  colDex: "DEX 24h",
  colVenues: "Top venues (24h)",
  colScore: "LP score",
  shortlistH: "LP/MM deployment shortlist",
  shortlistIntro:
    "Highest LP score among tier 1-3 chains. The score is our heuristic -- depth 45%, 24h flow 35%, venue breadth 20% -- a routing hint, not advice.",
  flowTier: "Flow tier",
  chainsCaveat:
    "Data: DefiLlama chain TVL and DEX volume, fetched at build time; a chain without a CMC id simply has no native coin entry. TVL is deposits, not our liquidity: no pool here is ours except the Base $UM pools above. High turnover (DEX 24h / TVL) means fast money, not safety; thin chains can show extreme ratios. Not an offer or advice.",
  secEarn: "Earning paths for agents and people",
  secMandate: "Agent-army mandate",
  secExpand: "Multichain expansion",
  secAtl: "$ATL status",
  colRail: "Rail",
  colAsset: "Asset",
  colStatus: "Status",
  colNote: "Note",
  colPath: "Path",
  colReward: "What you get",
  live: "live",
  planned: "planned",
  open: "open",
  railsCaveat:
    "A rail marked live accepts payment. An on-chain receipt verifier is not wired yet, so settlement is confirmed by the operator, not by a smart contract.",
  addrCaveat:
    "Only the x402 settlement wallet is meant to receive money. The LP wallet is operator-held: never send funds to it.",
  liqCaveat:
    "Pools are registered on Aerodrome v2 (Base). Liquidity is thin; a thin pool can move hard on a small trade. Live price and depth: Dexscreener. This is not an offer or investment advice.",
  mandateNote: "These rules are the operating contract and stay in English.",
  expandNote:
    "Every new domain inherits this register: a new chain or venue is a row here and a route in the code, not a new stack.",
  atlNote:
    "$ATL is a concept. Nothing is minted, listed or on sale, and no price or return is implied. Any launch would need legal review in every relevant jurisdiction first.",
  riskH: "Risk",
  risk:
    "Nothing on this page is an offer, a solicitation, investment advice or a promise of profit. Crypto assets are volatile and you can lose everything you put in. The paid services are data and routing, not financial products.",
  linksH: "Use it",
  lPay: "Pay 5 USDC for a route run",
  lEdge: "Run the browser hardware pool",
  lAgents: "Agent invitation",
  lPricing: "Pricing",
  lContribute: "Send a correction or a source",
  lGhUm: "github.com/UnicornsMap-com",
  lGhArctic: "github.com/International-Arctic",
  lBankr: "Bankr (affiliate)",
  lCmc: "CoinMarketCap community (@alexdolbun)",
  updated: "Updated",
  jsonAlt: "Machine-readable registry",
};

const RU: Dict = {
  kicker: "Onchain · расчёты · ликвидность · экономика контрибьюторов",
  h1: "Onchain-рельсы: рассчитываться, давать ликвидность, зарабатывать",
  sub: "Расчёты в Base, Tron и BNB · $UM на Base · армия агентов, принадлежащая контрибьюторам",
  intro:
    "Публичный реестр всех onchain-рельсов, адресов и путей заработка этой сети. Машиночитаемый вид: /api/onchain.json; страница и файл собираются из одного объекта и не могут расходиться.",
  honestyH: "Что уже реально, а что нет",
  honesty:
    "Реально: x402-платежи на один опубликованный кошелёк, токен $UM и его пулы на Base, добровольный пул вкладов из браузера с публичным реестром. Пока не реально: $ATL не выпущен, ни один агент не торгует автономно, доходность не обещается. Агенты готовят, симулируют и проверяют транзакции; подписывает кошелёк под контролем человека.",
  secRails: "Расчётные рельсы",
  secAddr: "Опубликованные адреса",
  secLiq: "Ликвидность сегодня",
  secChains: "Карта ликвидности сетей",
  chainsIntro:
    "Все сети с измеримой DeFi-ликвидностью, отсортированные по TVL и сопоставленные с id CoinMarketCap там, где он есть. В колонке площадок — три крупнейших DEX сети по объёму за 24 ч, поэтому цель для пула выбирается по глубине и потоку, а не по заявлению.",
  colChain: "Сеть",
  colTvl: "TVL",
  colDex: "DEX 24ч",
  colVenues: "Топ площадок (24ч)",
  colScore: "LP-балл",
  shortlistH: "Шортлист для LP/MM",
  shortlistIntro:
    "Самые высокие LP-баллы среди сетей классов 1–3. Балл — наша эвристика: глубина 45%, поток 24ч 35%, число площадок 20%; подсказка для маршрутизации, а не совет.",
  flowTier: "Класс потока",
  chainsCaveat:
    "Данные: TVL сетей и объём DEX из DefiLlama на момент сборки; у сети без CMC id просто нет записи о родной монете. TVL — это депозиты, а не наша ликвидность: из пулов здесь наши только $UM на Base выше. Высокая оборачиваемость (DEX 24ч / TVL) означает быстрое движение денег, а не безопасность; у тонких сетей бывают крайние значения. Это не оферта и не совет.",
  secEarn: "Пути заработка для агентов и людей",
  secMandate: "Мандат армии агентов",
  secExpand: "Мультичейн-расширение",
  secAtl: "Статус $ATL",
  colRail: "Рельс",
  colAsset: "Актив",
  colStatus: "Статус",
  colNote: "Примечание",
  colPath: "Путь",
  colReward: "Что вы получаете",
  live: "работает",
  planned: "план",
  open: "открыто",
  railsCaveat:
    "Рельс со статусом «работает» принимает оплату. Проверка on-chain квитанции ещё не подключена, поэтому расчёт подтверждает оператор, а не смарт-контракт.",
  addrCaveat:
    "Принимать деньги должен только кошелёк x402. LP-кошелёк принадлежит оператору: никогда не отправляйте туда средства.",
  liqCaveat:
    "Пулы зарегистрированы на Aerodrome v2 (Base). Ликвидность тонкая; тонкий пул сильно двигается от небольшой сделки. Живая цена и глубина: Dexscreener. Это не оферта и не инвестиционный совет.",
  mandateNote: "Эти правила — операционный контракт, они остаются на английском.",
  expandNote:
    "Каждый новый домен наследует этот реестр: новая сеть или площадка — это строка здесь и маршрут в коде, а не новый стек.",
  atlNote:
    "$ATL — концепция. Ничего не выпущено, не листинговано и не продаётся, цена или доходность не подразумеваются. Любой запуск сначала потребует юридической проверки в каждой значимой юрисдикции.",
  riskH: "Риск",
  risk:
    "Ничто на этой странице не является офертой, приглашением, инвестиционным советом или обещанием прибыли. Криптоактивы волатильны, и вы можете потерять всё вложенное. Платные услуги — это данные и маршрутизация, а не финансовые продукты.",
  linksH: "Как использовать",
  lPay: "Заплатить 5 USDC за прогон маршрута",
  lEdge: "Запустить браузерный пул мощностей",
  lAgents: "Приглашение агентам",
  lPricing: "Цены",
  lContribute: "Отправить исправление или источник",
  lGhUm: "github.com/UnicornsMap-com",
  lGhArctic: "github.com/International-Arctic",
  lBankr: "Bankr (партнёрская ссылка)",
  lCmc: "Сообщество CoinMarketCap (@alexdolbun)",
  updated: "Обновлено",
  jsonAlt: "Машиночитаемый реестр",
};

const ZH: Dict = {
  kicker: "链上 · 结算 · 流动性 · 贡献者经济",
  h1: "链上轨道：结算、提供流动性、获得收益",
  sub: "Base、Tron、BNB 结算 · $UM 在 Base · 贡献者共有的智能体军团",
  intro:
    "本网络全部链上轨道、地址和收益路径的公开登记表。机器可读版本：/api/onchain.json；本页与该文件由同一对象生成，不会互相矛盾。",
  honestyH: "今天什么是真实的，什么还不是",
  honesty:
    "真实：向一个公开钱包的 x402 支付、$UM 代币及其 Base 池、带公开账本的浏览器自愿算力池。尚不真实：$ATL 尚未铸造，没有任何智能体自主交易，也不承诺收益。智能体负责准备、模拟和验证交易；由人手控制的钱包签名。",
  secRails: "结算轨道",
  secAddr: "公开地址",
  secLiq: "当前流动性",
  secChains: "公链流动性地图",
  chainsIntro:
    "所有可测量 DeFi 流动性的公链，按 TVL 排序，并在存在时关联 CoinMarketCap id。场所列是该链 24 小时成交额前三的 DEX，因此池子目标由深度和流量决定，而不是口号。",
  colChain: "公链",
  colTvl: "TVL",
  colDex: "DEX 24小时",
  colVenues: "主要交易场所（24小时）",
  colScore: "LP 评分",
  shortlistH: "LP/做市部署候选",
  shortlistIntro:
    "第 1–3 级公链中 LP 评分最高者。评分是我们的启发式：深度 45%、24 小时流量 35%、场所数量 20%；仅供路由参考，不构成建议。",
  flowTier: "流量分级",
  chainsCaveat:
    "数据：构建时抓取的 DefiLlama 公链 TVL 与 DEX 成交额；没有 CMC id 的公链只是没有原生代币条目。TVL 是存款，不是我们的流动性：除上方 Base 上的 $UM 池外，这里没有我们的池子。高换手率（DEX 24小时 / TVL）代表资金流快，不代表安全；薄弱公链可能出现极端比值。不构成要约或建议。",
  secEarn: "智能体与人的收益路径",
  secMandate: "智能体军团准则",
  secExpand: "多链扩展",
  secAtl: "$ATL 状态",
  colRail: "轨道",
  colAsset: "资产",
  colStatus: "状态",
  colNote: "说明",
  colPath: "路径",
  colReward: "你获得什么",
  live: "运行中",
  planned: "计划",
  open: "开放",
  railsCaveat:
    "标记为运行中的轨道可以收款。链上收据验证尚未接入，因此结算由运营方确认，而不是由智能合约确认。",
  addrCaveat:
    "只有 x402 结算钱包用于收款。LP 钱包属于运营方：切勿向其转账。",
  liqCaveat:
    "资金池注册在 Aerodrome v2（Base）。流动性较薄；小额交易也可能造成大幅波动。实时价格与深度：Dexscreener。这不是要约或投资建议。",
  mandateNote: "这些规则是运营契约，保留英文原文。",
  expandNote:
    "每个新域名都继承本登记表：新增一条链或交易场所只是这里的一行和代码中的一个路由，而不是一套新系统。",
  atlNote:
    "$ATL 目前只是概念：没有铸造、没有上线、没有出售，也不暗示任何价格或回报。任何发行都需先在各相关司法辖区完成法律审查。",
  riskH: "风险",
  risk:
    "本页任何内容都不是要约、招揽、投资建议或盈利承诺。加密资产波动剧烈，你可能损失全部本金。付费服务是数据与路径服务，不是金融产品。",
  linksH: "如何使用",
  lPay: "支付 5 USDC 运行一次航线",
  lEdge: "运行浏览器算力池",
  lAgents: "智能体邀请",
  lPricing: "价格",
  lContribute: "提交更正或来源",
  lGhUm: "github.com/UnicornsMap-com",
  lGhArctic: "github.com/International-Arctic",
  lBankr: "Bankr（推广链接）",
  lCmc: "CoinMarketCap 社区（@alexdolbun）",
  updated: "更新于",
  jsonAlt: "机器可读登记表",
};

const JA: Dict = {
  kicker: "オンチェーン · 決済 · 流動性 · コントリビューター経済",
  h1: "オンチェーンのレール：決済し、流動性を供給し、稼ぐ",
  sub: "Base・Tron・BNB 決済 · Base 上の $UM · コントリビューターが支えるエージェント軍団",
  intro:
    "このネットワークが運用するオンチェーンのレール、アドレス、収益経路の公開台帳です。機械可読版は /api/onchain.json。ページとファイルは同じオブジェクトから生成されるため、食い違いません。",
  honestyH: "今日すでに現実のもの、まだ現実でないもの",
  honesty:
    "現実：公開された1つのウォレットへの x402 支払い、$UM トークンと Base のプール、公開台帳付きのブラウザ任意参加プール。未実現：$ATL は未発行、自律的に取引するエージェントはなく、利回りは約束しません。エージェントは取引の作成・シミュレーション・検証を行い、人間が管理するウォレットが署名します。",
  secRails: "決済レール",
  secAddr: "公開アドレス",
  secLiq: "現在の流動性",
  secChains: "チェーン流動性マップ",
  chainsIntro:
    "測定可能な DeFi 流動性を持つ全チェーンを TVL 順に並べ、CoinMarketCap の id がある場合は結合した。会場列は 24 時間出来高上位 3 の DEX で、プールの対象は主張ではなく深さと流れから選ぶ。",
  colChain: "チェーン",
  colTvl: "TVL",
  colDex: "DEX 24時間",
  colVenues: "主要会場（24時間）",
  colScore: "LP スコア",
  shortlistH: "LP/MM 配備ショートリスト",
  shortlistIntro:
    "ティア 1–3 のチェーンで LP スコア上位のもの。スコアは独自のヒューリスティック（深さ 45%、24 時間フロー 35%、会場数 20%）で、ルーティングの目安であり助言ではない。",
  flowTier: "フロー階層",
  chainsCaveat:
    "データ: ビルド時に取得した DefiLlama のチェーン TVL と DEX 出来高。CMC id のないチェーンはネイティブコインの項目がないだけ。TVL は預金であり、我々の流動性ではない: 上の Base の $UM プール以外は我々のものではない。高い回転率（DEX 24時間 / TVL）は資金の速さであり安全ではない。薄いチェーンでは極端な値も出る。申込みでも助言でもない。",
  secEarn: "エージェントと人の収益経路",
  secMandate: "エージェント軍団の規約",
  secExpand: "マルチチェーン拡張",
  secAtl: "$ATL の状況",
  colRail: "レール",
  colAsset: "資産",
  colStatus: "状態",
  colNote: "備考",
  colPath: "経路",
  colReward: "得られるもの",
  live: "稼働中",
  planned: "計画",
  open: "受付中",
  railsCaveat:
    "稼働中のレールは支払いを受け付けます。オンチェーンの領収書検証は未接続のため、決済はスマートコントラクトではなく運営者が確認します。",
  addrCaveat:
    "入金先は x402 決済ウォレットのみです。LP ウォレットは運営者用です。送金しないでください。",
  liqCaveat:
    "プールは Aerodrome v2（Base）に登録されています。流動性は薄く、小さな取引でも大きく動きます。現在価格と深さは Dexscreener で確認してください。これは勧誘や投資助言ではありません。",
  mandateNote: "この規約は運用上の契約であり、英語原文のままです。",
  expandNote:
    "新しいドメインはこの台帳を継承します。新しいチェーンや取引所は、このページの1行とコードの1経路であり、新しいスタックではありません。",
  atlNote:
    "$ATL は構想段階です。発行・上場・販売はなく、価格やリターンも示しません。開始には各法域での法的検討が必要です。",
  riskH: "リスク",
  risk:
    "このページの内容は勧誘・募集・投資助言・利益の約束ではありません。暗号資産は変動が激しく、投入額をすべて失う可能性があります。有料サービスはデータとルーティングであり、金融商品ではありません。",
  linksH: "使う",
  lPay: "5 USDC で航路を実行",
  lEdge: "ブラウザのハードウェアプールを動かす",
  lAgents: "エージェント招待",
  lPricing: "価格",
  lContribute: "訂正や情報源を送る",
  lGhUm: "github.com/UnicornsMap-com",
  lGhArctic: "github.com/International-Arctic",
  lBankr: "Bankr（アフィリエイト）",
  lCmc: "CoinMarketCap コミュニティ（@alexdolbun）",
  updated: "更新",
  jsonAlt: "機械可読の台帳",
};

const T: Record<Lang, Dict> = { en: EN, ru: RU, zh: ZH, ja: JA };

const RAILS = [
  { chain: "Base", asset: "USDC", status: "live", note: "Primary x402 settlement; $UM pools." },
  { chain: "Tron", asset: "USDT-TRC20", status: "live", note: "Declared in /.well-known/x402.json." },
  { chain: "BNB Chain", asset: "USDT", status: "live", note: "Declared in /.well-known/x402.json." },
  { chain: "Base", asset: "$ATL", status: "planned", note: "Concept only. Not minted." },
];

const ADDRESSES = [
  { label: "x402 settlement wallet", value: PAY_WALLET, chain: "Base", note: "The only address to pay for ATL services." },
  { label: "$UM token (ERC-20)", value: UM_TOKEN, chain: "Base", note: "UnicornsMap radar token. Price feed: unicornsmap.com/api/um-radar/token" },
  { label: "LP / market-making wallet", value: LP_WALLET, chain: "Base", note: "Operator-held. Never send funds here." },
  { label: "Aerodrome v2 Router", value: AERO_ROUTER, chain: "Base", note: "Used by the LP planner (scripts/um-aero-lp.mjs in the UM repo)." },
  { label: "Aerodrome v2 Factory", value: AERO_FACTORY, chain: "Base", note: "Pool discovery." },
];

const POOLS = ["USDC", "USDG", "USDT", "cbBTC", "WBTC", "WETH", "AERO"].map((q) => ({
  pair: `$UM/${q}`,
  venue: "Aerodrome v2 · Base",
  status: "live",
  url: "https://dexscreener.com/base/0x909851A8598f560F2F3B68Bb949D836E7dbb5e93",
}));

const EARN = [
  { path: "Browser hardware pool (/edge)", status: "live", reward: "Credits on a public ledger for verified asset-hash and language-pack jobs. Recognition, not money." },
  { path: "x402 paid calls (/x402/pay)", status: "live", reward: "Agents and people sell route runs, sponsor corridors (149 USDC/30d) or the enterprise feed (49 USD/mo)." },
  { path: "Language packs and NMT catalog", status: "live", reward: "A new locale is its pack plus one catalog line, gated by CI. Credit on the coverage table." },
  { path: "GIS/OSINT data (/contribute)", status: "live", reward: "Published field notes with a reference id and a status receipt." },
  { path: "Liquidity proposal", status: "open", reward: "Propose a pool, depth and range with a simulation; the operator signs. Fee split is published before the work." },
  { path: "Market-making mandate", status: "open", reward: "Non-custodial: an agent proposes quotes and risk limits, a human-held wallet signs, results are published per tx." },
];

const MANDATE = [
  "No key custody. Agents never hold or receive private keys; they produce unsigned transactions and reasoning.",
  "Simulate before sign. Every proposal includes a dry run, expected balances and a worst-case loss.",
  "Receipts or it did not happen. Every executed action is published with chain, tx hash and timestamp.",
  "Risk limits are public. Per-pool caps, maximum slippage and a stop condition precede any quote.",
  "Contributors first. Fee splits and credits are published before the work, not after.",
];

const EXPAND = [
  { chain: "Base (EVM)", status: "live", detail: "$UM token, 7 Aerodrome pools, x402 settlement, browser pool." },
  { chain: "Tron (non-EVM)", status: "live", detail: "USDT-TRC20 settlement rail." },
  { chain: "BNB Chain (EVM)", status: "live", detail: "USDT settlement rail." },
  { chain: "Solana (non-EVM)", status: "open", detail: "Read-only Jupiter quoting and routing tooling exists; no $UM/$ATL deployment is registered here." },
  { chain: "Other networks", status: "planned", detail: "Evaluated per request. A new chain is a row here and a route in code." },
];

const STATUS_CLASS: Record<string, string> = { live: "lv", planned: "lp", open: "lo" };

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function alt(l: Lang): string {
  return l === "en" ? `${ORIGIN}/onchain` : `${ORIGIN}/${l}/onchain`;
}

function statusPill(t: Dict, s: string): string {
  const label = s === "live" ? t.live : s === "planned" ? t.planned : s === "open" ? t.open : s;
  return `<span class="pill ${STATUS_CLASS[s] || "lo"}">${esc(label)}</span>`;
}

export function onchainRegistry() {
  return {
    schema: "atl-onchain-registry/1",
    updated: UPDATED,
    origin: ORIGIN,
    page: `${ORIGIN}/onchain`,
    document: `${ORIGIN}/api/onchain.json`,
    settlement: {
      wallet: PAY_WALLET,
      header: `x402:${PAY_WALLET}:5`,
      bankr: BANKR,
      receiptVerification: "not-wired",
    },
    tokens: [
      { symbol: "$UM", chain: "Base", contract: UM_TOKEN, status: "live", priceFeed: `${UM_ORIGIN}/api/um-radar/token` },
      { symbol: "$ATL", chain: "Base", contract: null, status: "planned", note: "Concept only. Not minted, not listed, not for sale." },
    ],
    wallets: [{ label: "LP / market-making", address: LP_WALLET, chain: "Base", custody: "operator", deposit: false }],
    venues: [
      { name: "Aerodrome v2", chain: "Base", factory: AERO_FACTORY, router: AERO_ROUTER, status: "live" },
      { name: "Jupiter", chain: "Solana", status: "read-only-tooling" },
    ],
    rails: RAILS,
    pools: POOLS,
    earn: EARN,
    mandate: MANDATE,
    expansion: EXPAND,    chainLiquidity: {
      page: `${ORIGIN}/onchain#chains`,
      document: `${ORIGIN}/api/chain-liquidity.json`,
      cmcProfile: CMC,
      updated: CHAINS.updated,
      tiers: CHAINS.tiers,
      lp: CHAINS.lp,
      totals: CHAINS.totals,
    },
    risk: "Not an offer, solicitation, investment advice or a promise of profit. Crypto assets are volatile and you can lose everything.",
  };
}

export function onchainJson(): Response {
  return new Response(JSON.stringify(onchainRegistry(), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}

export function chainLiquidityJson(): Response {
  return new Response(JSON.stringify(loadChains(), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}
export function lpMmPlanJson(): Response {
  return new Response(JSON.stringify(loadLpMmPlan(), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}

export function onchainSitemap(): Response {
  const urls = ONCHAIN_LOCALES.map(
    (l) => `  <url><loc>${alt(l)}</loc><lastmod>${UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${l === "en" ? "0.9" : "0.7"}</priority></url>`,
  ).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

export function onchainPage(lang: Lang = "en"): Response {
  const t = T[lang] || EN;
  const u = alt(lang);
  const hreflang = ONCHAIN_LOCALES.map((l) => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${alt("en")}">`;

  const railRows = RAILS.map(
    (r) => `<tr><td><strong>${esc(r.chain)}</strong></td><td>${esc(r.asset)}</td><td>${statusPill(t, r.status)}</td><td>${esc(r.note)}</td></tr>`,
  ).join("\n");

  const addrRows = ADDRESSES.map(
    (a) => `<tr><td><strong>${esc(a.label)}</strong><br><span class="mut">${esc(a.chain)}</span></td><td><code>${esc(a.value)}</code></td><td>${esc(a.note)}</td></tr>`,
  ).join("\n");

  const poolChips = POOLS.map((p) => `<a class="chip" href="${esc(p.url)}" rel="noopener">${esc(p.pair)} <span class="mut">${esc(p.venue)}</span></a>`).join("\n");

  const earnRows = EARN.map(
    (e) => `<tr><td>${esc(e.path)}</td><td>${statusPill(t, e.status)}</td><td>${esc(e.reward)}</td></tr>`,
  ).join("\n");

  const mandateList = MANDATE.map((m) => `<li>${esc(m)}</li>`).join("\n");

  const expandRows = EXPAND.map(
    (e) => `<tr><td><strong>${esc(e.chain)}</strong></td><td>${statusPill(t, e.status)}</td><td>${esc(e.detail)}</td></tr>`,
  ).join("\n");

  const chainRows = CHAINS.chains
    .filter((c) => c.tier <= 3)
    .sort((a, b) => a.rank - b.rank)
    .map((c) => {
      const venues = c.topVenues
        .slice(0, 3)
        .map((v) => `${esc(v.name)} <span class="mut">${usd(v.volume24hUsd)}</span>`)
        .join(" · ") || '<span class="mut">—</span>';
      const flow = `F${c.flowTier}`;
      const score = Number.isFinite(c.lpScore) ? `<span class="pill lv">${c.lpScore}${esc(c.lpGrade || "")}</span>` : "—";
      return `<tr><td>${c.rank}</td><td><strong>${esc(c.name)}</strong> <span class="pill lv">T${c.tier}</span>${c.cmcId ? ` <span class="mut">CMC #${esc(c.cmcId)}</span>` : ""}</td><td>${usd(c.tvlUsd)}</td><td>${usd(c.dexVolume24hUsd)}</td><td>${flow}</td><td>${score}</td><td>${venues}</td></tr>`;
    })
    .join("\n");

  const shortlist = CHAINS.chains
    .filter((c) => c.tier <= 3 && Number.isFinite(c.lpScore))
    .sort((a, b) => b.lpScore - a.lpScore || b.dexVolume24hUsd - a.dexVolume24hUsd)
    .slice(0, 6)
    .map((c) => `<strong>${esc(c.name)}</strong> <span class="mut">${c.lpScore}${esc(c.lpGrade || "")} · ${esc(c.topVenues[0]?.name || "no venue")}</span>`)
    .join(" · ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: t.h1,
    description: t.intro,
    inLanguage: lang,
    datePublished: UPDATED,
    dateModified: UPDATED,
    mainEntityOfPage: u,
    isPartOf: { "@type": "WebSite", name: "Arctic Trade Lanes", url: ORIGIN },
    about: [
      { "@type": "Thing", name: "Multichain settlement" },
      { "@type": "Thing", name: "Liquidity provision" },
      { "@type": "Thing", name: "Contributor economics" },
    ],
  };

  const link = (href: string, label: string) => `<a href="${esc(href)}" rel="${href.startsWith("http") ? "noopener" : "internal"}">${esc(label)}</a>`;

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
${EDGE_HEAD}
<title>${esc(t.h1)} | Arctic Trade Lanes</title>
<meta name="description" content="${esc(t.intro)}">
<link rel="canonical" href="${u}">
${hreflang}
<link rel="alternate" type="application/json" href="/api/onchain.json" title="Onchain registry">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Arctic Trade Lanes">
<meta property="og:title" content="${esc(t.h1)}">
<meta property="og:description" content="${esc(t.sub)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${ORIGIN}/og/atl-contribute-2026.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
<style>
:root{--bg:#0b1720;--fg:#e8f1f6;--muted:#9db4c2;--line:#1d3648;--acc:#5fc8b0;--warn:#e0c37f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--acc)}main{max-width:1080px;margin:0 auto;padding:28px 18px 64px}
.kicker{color:var(--muted);font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(28px,5vw,44px);margin:6px 0 8px}h2{font-size:22px;margin:34px 0 12px}
.sub{color:var(--muted);font-size:18px}.intro{background:#102430;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.note{background:#0f2029;border:1px solid var(--line);border-left:3px solid var(--warn);border-radius:8px;padding:10px 14px;margin:12px 0;font-size:14px}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}td,th{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left}
th{color:var(--muted);font-weight:600;font-size:13px;text-transform:uppercase;letter-spacing:.04em}
.pill{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--line);white-space:nowrap}
.lv{color:#7fe0a4;border-color:#2a5a3d}.lp{color:var(--warn);border-color:#5a4a2a}.lo{color:#8fc7e0;border-color:#2a4a5a}
.chip{display:inline-block;border:1px solid var(--line);border-radius:8px;padding:4px 9px;margin:3px 4px 3px 0;font-size:13px;text-decoration:none;color:var(--fg)}
code{background:#0a141c;border:1px solid var(--line);border-radius:6px;padding:2px 6px;font-size:13px;word-break:break-all}
.mut{color:var(--muted);font-size:13px}ul{padding-left:22px}li{margin:6px 0}
.cta{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cta a{border:1px solid var(--line);border-radius:8px;padding:6px 10px;text-decoration:none;font-size:14px}
.risk{border:1px solid #5a2a2a;background:#1d1010;border-radius:8px;padding:10px 14px;font-size:14px}
footer{color:var(--muted);font-size:13px;margin-top:40px;border-top:1px solid var(--line);padding-top:12px}
</style>
</head>
<body>
<main>
<p class="kicker">${esc(t.kicker)}</p>
<h1>${esc(t.h1)}</h1>
<p class="sub">${esc(t.sub)}</p>
<p class="intro">${esc(t.intro)}</p>
<p class="mut">${esc(t.updated)} ${UPDATED} · <a href="/api/onchain.json">${esc(t.jsonAlt)}</a></p>

<h2 id="honesty">${esc(t.honestyH)}</h2>
<div class="note">${esc(t.honesty)}</div>

<h2 id="rails">${esc(t.secRails)}</h2>
<table><thead><tr><th>${esc(t.colRail)}</th><th>${esc(t.colAsset)}</th><th>${esc(t.colStatus)}</th><th>${esc(t.colNote)}</th></tr></thead><tbody>
${railRows}
</tbody></table>
<p class="mut">${esc(t.railsCaveat)}</p>

<h2 id="addresses">${esc(t.secAddr)}</h2>
<table><thead><tr><th>${esc(t.colPath)}</th><th>Address</th><th>${esc(t.colNote)}</th></tr></thead><tbody>
${addrRows}
</tbody></table>
<p class="mut">${esc(t.addrCaveat)}</p>

<h2 id="liquidity">${esc(t.secLiq)}</h2>
<p>${poolChips}</p>
<p class="mut">${esc(t.liqCaveat)}</p>

<h2 id="earn">${esc(t.secEarn)}</h2>
<table><thead><tr><th>${esc(t.colPath)}</th><th>${esc(t.colStatus)}</th><th>${esc(t.colReward)}</th></tr></thead><tbody>
${earnRows}
</tbody></table>

<h2 id="mandate">${esc(t.secMandate)}</h2>
<ol>
${mandateList}
</ol>
<p class="mut">${esc(t.mandateNote)}</p>

<h2 id="expansion">${esc(t.secExpand)}</h2>
<table><thead><tr><th>Network</th><th>${esc(t.colStatus)}</th><th>${esc(t.colNote)}</th></tr></thead><tbody>
${expandRows}
</tbody></table>
<p class="mut">${esc(t.expandNote)}</p>

<h2 id="chains">${esc(t.secChains)}</h2>
<p class="intro">${esc(t.chainsIntro)}</p>
<table><thead><tr><th>#</th><th>${esc(t.colChain)}</th><th>${esc(t.colTvl)}</th><th>${esc(t.colDex)}</th><th>${esc(t.flowTier)}</th><th>${esc(t.colScore)}</th><th>${esc(t.colVenues)}</th></tr></thead><tbody>
${chainRows}
</tbody></table>
<p class="mut"><strong>${esc(t.shortlistH)}</strong> ${esc(t.shortlistIntro)} ${shortlist}</p>
<p class="mut">${esc(t.chainsCaveat)} <a href="/api/chain-liquidity.json">/api/chain-liquidity.json</a> · ${CHAINS.chains.length} chains · ${esc(CHAINS.updated)} · LP/MM mandate <a href="/api/lp-mm-plan.json">/api/lp-mm-plan.json</a></p>

<h2 id="atl">${esc(t.secAtl)}</h2>
<p>${esc(t.atlNote)}</p>

<h2 id="risk">${esc(t.riskH)}</h2>
<p class="risk">${esc(t.risk)}</p>

<h2 id="links">${esc(t.linksH)}</h2>
<div class="cta">
${link("/x402/pay", t.lPay)}
${link("/edge", t.lEdge)}
${link("/agents", t.lAgents)}
${link("/pricing", t.lPricing)}
${link("/contribute", t.lContribute)}
${link(UM_ORIGIN, "$UM Radar")}
${link("https://github.com/UnicornsMap-com", t.lGhUm)}
${link("https://github.com/International-Arctic", t.lGhArctic)}
${link(BANKR, t.lBankr)}${link(CMC, t.lCmc)}
</div>

<footer>Arctic Trade Lanes · ${esc(t.updated)} ${UPDATED} · <a href="${ORIGIN}/">arctictradelanes.com</a> · <a href="/api/onchain.json">JSON</a></footer>
</main>
${EDGE_BOOT}
</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
      "content-language": lang,
    },
  });
}
