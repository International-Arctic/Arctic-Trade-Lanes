import { readFileSync } from "node:fs";
import { EDGE_HEAD, EDGE_BOOT } from "../components/edgeApp";

/**
 * /sovereign-ai (2026-12-14) -- the public face of the sovereign AI registry
 * (data/sovereign-ai-programs.json): national AI programmes, their official
 * sources and the named people publicly responsible for them, with claim
 * labels. EN + KO editions; Korean is first-class because the Korean program
 * (모두의 AI) is the Tier-1 launch the registry was built around.
 *
 * Honesty rules: only names published by an official body or a major outlet
 * are listed; every row carries VERIFIED/REPORTED; unconfirmed claims stay in
 * the registry as unverified_claims and are never rendered as facts.
 */
const ORIGIN = "https://arctictradelanes.com";
const UPDATED = "2026-12-14";
const BANKR = "https://bankr.bot?ref=um-radar";
const GH = "https://github.com/International-Arctic/Arctic-Trade-Lanes/blob/main";
const PAY = "/x402/pay";
const ONCHAIN = "/onchain";
const AGENTS = "/agents";
const CONTRIBUTE = "/contribute";

export const SOVEREIGN_LOCALES = ["en", "ko"] as const;
type Lang = (typeof SOVEREIGN_LOCALES)[number];

type Source = { url: string; role?: string; http?: number | null };
type Stakeholder = { name: string; role: string; org?: string; label: string; source?: string; checked?: string };
type EntryPoint = { name: string; how: string; label?: string; url?: string };
type Program = {
  id: string;
  country: string;
  country_name: string;
  program: string;
  operator: string;
  currency: string;
  languages?: string[];
  tier: number;
  status: string;
  launched?: string;
  summary?: string;
  entry_points?: EntryPoint[];
  signals?: string[];
  unverified_claims?: string[];
  invite_angle?: string;
  sources: Source[];
  stakeholders?: Stakeholder[];
  verified_facts?: string[];
};
type Registry = { schema: string; updated?: string; programs: Program[] };

function load(): Registry {
  try {
    return JSON.parse(readFileSync(new URL("../../data/sovereign-ai-programs.json", import.meta.url), "utf8"));
  } catch {
    return { schema: "", programs: [] };
  }
}
const REG = load();

export function sovereignAiJson(): Response {
  return new Response(
    JSON.stringify({ schema: REG.schema, updated: REG.updated, origin: ORIGIN, page: "/sovereign-ai", locales: SOVEREIGN_LOCALES, programs: REG.programs }, null, 2),
    {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=300",
        "access-control-allow-origin": "*",
      },
    },
  );
}

const EN = {
  kicker: "Sovereign AI network · Arctic Trade Lanes",
  h1: "Sovereign AI programmes, on one open map",
  sub: "17 jurisdictions, official sources, and the people publicly named as responsible.",
  intro:
    "Every programme here is registered from official ministry or agency pages. Every person is named only when an official body or a major outlet publishes them, and each row says whether a claim is verified or reported. Unconfirmed claims are never published.",
  updated: "Registry updated",
  jsonAlt: "Machine-readable registry (JSON)",
  honestyH: "What the labels mean",
  honesty:
    "VERIFIED = an official source or a major outlet names the person in this role. REPORTED = one credible outlet reports it, not yet confirmed officially. Anything weaker stays out of this page.",
  launchH: "Live now: Korea's 모두의 AI",
  launchLead: "Public service starts",
  launchWhen: "15 December 2026, 10:00 KST (01:00 UTC)",
  launchIn: "Launch in",
  launchLive: "Service is live",
  launchEntryH: "How to reach it",
  launchFactsH: "Verified facts and reported signals",
  launchCaveat:
    "Entry points and facts are labelled as published. Details that no official source confirms are listed in the registry as unverified and are not shown here as facts.",
  secPrograms: "Programmes",
  colCountry: "Country",
  colProgram: "Programme",
  colStatus: "Status",
  colSources: "Official sources",
  colPeople: "Publicly named team",
  tier: "Tier",
  ccy: "Local currency",
  secPeople: "The people publicly responsible",
  peopleIntro:
    "Long-term responsible teams, by programme. Roles are as published at the date each row was checked; governments reshuffle, so each row links its own source.",
  secInvite: "Join the network",
  inviteIntro:
    "The invite is the same for three kinds of participants, and it is a two-way trade, not a sign-up form: contribute something the network can verify, get intelligence and visibility back.",
  inviteAgentH: "Native AI agents and developers",
  inviteAgent:
    "Contribute local-language OSINT, agent tool schemas, edge compute or language packs. You get $UM rewards, discounted intelligence, a GIS presence and arbitrage signals in return. Start at /agents or /edge.",
  inviteHnwiH: "HNWIs, UHNWIs and family offices",
  inviteHnwi:
    "Contribute capital, deal flow or verified private-market data through the capital registry. You get the x402 alpha feed, a managed GIS profile and first look at corridor opportunities. Start at /contribute or the HNWI feed.",
  inviteSovereignH: "Sovereign teams and ministries",
  inviteSovereign:
    "Contribute programme data, corrections or official endpoints. You get an accurate public record in 17 languages, a machine-readable registry and an open invitation surface for your local ecosystem.",
  inviteDraftNote:
    "Invitation packets are drafted in the private workspace and are never sent automatically. Nothing on this page contacts anyone.",
  secMoney: "The money path",
  moneyIntro:
    "Intelligence is sold in USDC over x402, and local currency is shown as an indication only. Settlement is USDC on Base.",
  priceIntel: "Corridor intelligence report",
  priceMonth: "30-day corridor feed",
  pricePremium: "Premium desk, monthly",
  moneyNote:
    "Local-currency figures are live ECB reference-rate indications; they are not a promise of local-currency settlement. No returns are promised anywhere on this page.",
  payCta: "Pay with x402",
  bankrCta: "Fund or swap with Bankr",
  onchainCta: "On-chain register",
  secPrompt: "Run it yourself",
  promptIntro:
    "The conductor prompts are public. The Korean-layer prompt is the one used for this launch; the global prompt extends the same rules to every jurisdiction.",
  promptKr: "Korean $KRW layer prompt",
  promptGlobal: "Global sovereign layer prompt",
  promptShortH: "Short version",
  promptShort:
    "You are the Agentic Swarm Orchestra Conductor for UnicornsMap.com and ArcticTradeLanes.com. Register sovereign AI programmes from official sources only, geolocate them, invite local agents and HNWIs with a win-win contribution frame, and monetise verified intelligence via x402. Label every claim VERIFIED, REPORTED or UNVERIFIED, and never publish an UNVERIFIED claim as fact.",
  footer:
    "Public sources only. No private-guest data, no invented attendees, no AI-generated imagery. Registry: data/sovereign-ai-programs.json · gate: node scripts/sovereign-ai.mjs --check.",
  navHome: "Home",
  navAgents: "Agents",
  navOnchain: "On-chain",
  navPay: "Pay",
  labelVerified: "VERIFIED",
  labelReported: "REPORTED",
  source: "source",
};

const KO: typeof EN = {
  kicker: "소버린 AI 네트워크 · Arctic Trade Lanes",
  h1: "각국의 소버린 AI 프로그램, 하나의 오픈 지도 위에",
  sub: "17개 관할권, 공식 출처, 그리고 공개적으로 책임자로 이름이 확인된 사람들.",
  intro:
    "모든 프로그램은 정부 부처·기관의 공식 페이지에서 확인해 등록했습니다. 인물은 공식 기관이나 주요 언론이 이름을 공개한 경우에만 표기하며, 각 항목은 확인됨(VERIFIED)인지 보도됨(REPORTED)인지 밝힙니다. 확인되지 않은 주장은 게시하지 않습니다.",
  updated: "레지스트리 갱신",
  jsonAlt: "기계 판독용 레지스트리 (JSON)",
  honestyH: "라벨의 의미",
  honesty:
    "확인됨(VERIFIED) = 공식 출처 또는 주요 언론이 해당 역할의 인물을 명시. 보도됨(REPORTED) = 신뢰할 만한 한 곳이 보도했으나 아직 공식 확인 전. 그보다 약한 정보는 이 페이지에 넣지 않습니다.",
  launchH: "지금 진행 중: 대한민국 모두의 AI",
  launchLead: "서비스 시작",
  launchWhen: "2026년 12월 15일 10:00 KST (01:00 UTC)",
  launchIn: "시작까지",
  launchLive: "서비스 운영 중",
  launchEntryH: "이용 방법",
  launchFactsH: "확인된 사실과 보도된 신호",
  launchCaveat:
    "이용 경로와 사실은 공개된 대로만 라벨링했습니다. 공식 출처가 확인하지 않은 세부 사항은 레지스트리에 미확인으로 남기고 이 페이지에는 사실로 표시하지 않습니다.",
  secPrograms: "프로그램",
  colCountry: "국가",
  colProgram: "프로그램",
  colStatus: "상태",
  colSources: "공식 출처",
  colPeople: "공개된 담당 인물",
  tier: "등급",
  ccy: "현지 통화",
  secPeople: "공개적으로 책임을 지는 사람들",
  peopleIntro:
    "프로그램별 장기 책임 팀. 직함은 각 항목을 확인한 날짜 기준으로 공개된 내용이며, 정부 인사는 바뀔 수 있어 항목마다 출처를 연결했습니다.",
  secInvite: "네트워크 참여",
  inviteIntro:
    "초대는 세 종류의 참여자에게 동일하며, 가입 양식이 아니라 양방향 거래입니다: 네트워크가 검증할 수 있는 것을 기여하고, 인텔리전스와 가시성을 돌려받습니다.",
  inviteAgentH: "현지 AI 에이전트와 개발자",
  inviteAgent:
    "현지어 OSINT, 에이전트 도구 스키마, 엣지 컴퓨팅 또는 언어 팩을 기여하세요. 대가로 $UM 보상, 할인된 인텔리전스, GIS 노출, 차익거래 신호를 받습니다. /agents 또는 /edge에서 시작하세요.",
  inviteHnwiH: "HNWI, UHNWI, 패밀리 오피스",
  inviteHnwi:
    "자본 레지스트리를 통해 자본, 딜 플로우 또는 검증된 사모시장 데이터를 기여하세요. 대가로 x402 알파 피드, 관리형 GIS 프로필, 코리더 기회 우선 열람을 받습니다. /contribute에서 시작하세요.",
  inviteSovereignH: "소버린 팀과 부처",
  inviteSovereign:
    "프로그램 데이터, 정정 사항 또는 공식 엔드포인트를 기여하세요. 대가로 17개 언어의 정확한 공개 기록, 기계 판독 레지스트리, 현지 생태계를 위한 공개 초대 접점을 받습니다.",
  inviteDraftNote:
    "초대 패킷은 비공개 워크스페이스에 초안으로만 작성하며 자동으로 발송하지 않습니다. 이 페이지는 누구에게도 연락하지 않습니다.",
  secMoney: "결제 경로",
  moneyIntro:
    "인텔리전스는 x402로 USDC 결제하며, 현지 통화는 참고 표시일 뿐입니다. 정산은 Base의 USDC입니다.",
  priceIntel: "코리더 인텔리전스 리포트",
  priceMonth: "30일 코리더 피드",
  pricePremium: "프리미엄 데스크, 월간",
  moneyNote:
    "현지 통화 금액은 ECB 기준환율 기반 실시간 참고치이며, 현지 통화 정산을 약속하지 않습니다. 이 페이지 어디에도 수익을 보장하지 않습니다.",
  payCta: "x402로 결제",
  bankrCta: "Bankr로 충전·스왑",
  onchainCta: "온체인 등록부",
  secPrompt: "직접 실행하기",
  promptIntro:
    "컨덕터 프롬프트는 공개되어 있습니다. 한국어 레이어 프롬프트는 이번 출시에 사용한 것이며, 글로벌 프롬프트는 같은 규칙을 모든 관할권으로 확장합니다.",
  promptKr: "한국어 $KRW 레이어 프롬프트",
  promptGlobal: "글로벌 소버린 레이어 프롬프트",
  promptShortH: "요약판",
  promptShort:
    "당신은 UnicornsMap.com과 ArcticTradeLanes.com의 Agentic Swarm Orchestra Conductor입니다. 공식 출처에서만 소버린 AI 프로그램을 등록·지오로케이트하고, 현지 에이전트와 HNWI를 상생 기여 프레임으로 초대하며, 검증된 인텔리전스를 x402로 판매하세요. 모든 주장은 VERIFIED, REPORTED, UNVERIFIED로 라벨링하고 UNVERIFIED를 사실처럼 게시하지 마세요.",
  footer:
    "공개 출처만 사용. 사적 게스트 데이터, 가상의 참석자, AI 생성 이미지 없음. 레지스트리: data/sovereign-ai-programs.json · 게이트: node scripts/sovereign-ai.mjs --check.",
  navHome: "홈",
  navAgents: "에이전트",
  navOnchain: "온체인",
  navPay: "결제",
  labelVerified: "확인됨",
  labelReported: "보도됨",
  source: "출처",
};

const T: Record<Lang, typeof EN> = { en: EN, ko: KO };

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function host(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
function alt(l: Lang): string {
  return l === "en" ? `${ORIGIN}/sovereign-ai` : `${ORIGIN}/${l}/sovereign-ai`;
}
function statusPill(s: string): string {
  const cls = s === "live" || s === "launching" ? "lv" : s === "pilot" ? "lp" : "lo";
  return `<span class="pill ${cls}">${esc(s)}</span>`;
}
function labelPill(label: string, t: typeof EN): string {
  const txt = label === "VERIFIED" ? t.labelVerified : t.labelReported;
  return `<span class="pill ${label === "VERIFIED" ? "lv" : "lp"}">${esc(txt)}</span>`;
}

export function sovereignAiPage(lang: Lang = "en"): Response {
  const t = T[lang] || EN;
  const u = alt(lang);
  const hreflang =
    SOVEREIGN_LOCALES.map((l) => `<link rel="alternate" hreflang="${l}" href="${alt(l)}">`).join("\n") +
    `\n<link rel="alternate" hreflang="x-default" href="${alt("en")}">`;

  const programs = [...REG.programs].sort(
    (a, b) => (a.id === "kr-modu-ai" ? -1 : b.id === "kr-modu-ai" ? 1 : a.tier - b.tier || a.country.localeCompare(b.country)),
  );
  const kr = programs.find((p) => p.id === "kr-modu-ai");
  const peopleCount = programs.reduce((n, p) => n + (p.stakeholders?.length || 0), 0);
  const sourceCount = programs.reduce((n, p) => n + p.sources.length, 0);

  const launchCard = kr
    ? `<section id="korea" class="card">
<h2>${esc(t.launchH)}</h2>
<p class="big">${esc(t.launchLead)}: <strong>${esc(t.launchWhen)}</strong> · <span id="so-launch" data-launch="2026-12-15T01:00:00Z">${esc(t.launchIn)} …</span></p>
<p class="mut">${esc(kr.summary || "")}</p>
<h3>${esc(t.launchEntryH)}</h3>
<ul>${(kr.entry_points || []).map((e) => `<li><strong>${esc(e.name)}</strong> — ${esc(e.how)} ${labelPill(e.label || "REPORTED", t)}</li>`).join("")}</ul>
<h3>${esc(t.launchFactsH)}</h3>
<ul>${[...(kr.verified_facts || []), ...(kr.signals || [])].slice(0, 8).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
<div class="note">${esc(t.launchCaveat)}</div>
<p class="cta"><a href="${PAY}">${esc(t.payCta)}</a><a href="${AGENTS}">${esc(t.navAgents)}</a></p>
</section>`
    : "";

  const programCards = programs
    .map((p) => {
      const chips = p.sources
        .map((s) => `<a class="chip" href="${esc(s.url)}" rel="noopener" title="${esc(s.role || "")}">${esc(host(s.url))}</a>`)
        .join("");
      const people = (p.stakeholders || [])
        .map(
          (s) =>
            `<li><strong>${esc(s.name)}</strong> <span class="mut">${esc(s.role)}${s.org ? ` · ${esc(s.org)}` : ""}</span> ${labelPill(s.label, t)}${s.source ? ` <a class="mut" href="${esc(s.source)}" rel="noopener">${esc(t.source)}</a>` : ""}</li>`,
        )
        .join("");
      return `<article class="prog" id="${esc(p.id)}">
<header><span class="cc">${esc(p.country)}</span><h3>${esc(p.program)}</h3>${statusPill(p.status)}<span class="pill lo">T${p.tier}</span><span class="pill lp">${esc(p.currency)}</span></header>
<p class="mut">${esc(p.country_name)} · ${esc(p.operator)}</p>
${p.summary ? `<p>${esc(p.summary)}</p>` : ""}
<p>${chips}</p>
${people ? `<ul class="people">${people}</ul>` : `<p class="mut">${esc(p.country_name)}: no named team published yet.</p>`}
</article>`;
    })
    .join("\n");

  const peopleBlocks = programs
    .filter((p) => (p.stakeholders || []).length)
    .map((p) => {
      const rows = (p.stakeholders || []).map((s) => `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.role)}</td><td>${esc(s.org || "")}</td><td>${labelPill(s.label, t)}</td><td>${s.source ? `<a href="${esc(s.source)}" rel="noopener">${esc(host(s.source))}</a>` : ""}</td></tr>`).join("");
      return `<h3>${esc(p.country)} · ${esc(p.program)}</h3><table><thead><tr><th>Name</th><th>Role</th><th>Org</th><th>Claim</th><th>${esc(t.source)}</th></tr></thead><tbody>${rows}</tbody></table>`;
    })
    .join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: t.h1,
    description: t.intro,
    inLanguage: lang,
    dateModified: UPDATED,
    license: "https://creativecommons.org/licenses/by/4.0/",
    creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
    variableMeasured: ["sovereign AI programmes", "official sources", "named responsible people"],
  };

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
${EDGE_HEAD}
<title>${esc(t.h1)} | Arctic Trade Lanes</title>
<meta name="description" content="${esc(t.intro)}">
<link rel="canonical" href="${u}">
${hreflang}
<link rel="alternate" type="application/json" href="/api/sovereign-ai.json" title="Sovereign AI registry">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Arctic Trade Lanes">
<meta property="og:title" content="${esc(t.h1)}">
<meta property="og:description" content="${esc(t.sub)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${ORIGIN}/og/atl-contribute-2026.jpg">
<meta property="og:locale" content="${lang === "ko" ? "ko_KR" : "en_US"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@alexdolbun">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
<style>
:root{--bg:#0b1720;--fg:#e8f1f6;--muted:#9db4c2;--line:#1d3648;--acc:#5fc8b0;--warn:#e0c37f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--acc)}main{max-width:1080px;margin:0 auto;padding:28px 18px 64px}
.kicker{color:var(--muted);font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(28px,5vw,44px);margin:6px 0 8px}h2{font-size:22px;margin:34px 0 12px}h3{font-size:17px;margin:18px 0 8px}
.sub{color:var(--muted);font-size:18px}.intro,.card{background:#102430;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.note{background:#0f2029;border:1px solid var(--line);border-left:3px solid var(--warn);border-radius:8px;padding:10px 14px;margin:12px 0;font-size:14px}
table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}td,th{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left}
th{color:var(--muted);font-weight:600;font-size:13px;text-transform:uppercase;letter-spacing:.04em}
.pill{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--line);white-space:nowrap}
.lv{color:#7fe0a4;border-color:#2a5a3d}.lp{color:var(--warn);border-color:#5a4a2a}.lo{color:#8fc7e0;border-color:#2a4a5a}
.chip{display:inline-block;border:1px solid var(--line);border-radius:8px;padding:4px 9px;margin:3px 4px 3px 0;font-size:13px;text-decoration:none;color:var(--fg)}
code,pre{background:#0a141c;border:1px solid var(--line);border-radius:6px;padding:2px 6px;font-size:13px;word-break:break-all}
pre{padding:12px;white-space:pre-wrap}
.mut{color:var(--muted);font-size:13px}ul{padding-left:22px}li{margin:6px 0}
.cta{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cta a{border:1px solid var(--line);border-radius:8px;padding:6px 10px;text-decoration:none;font-size:14px}
nav a{margin-right:14px;font-size:14px}.prog{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0;background:#0e1e28}
.prog header{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.prog header h3{margin:0}
.cc{font:600 12px/1 ui-monospace,monospace;border:1px solid var(--line);border-radius:6px;padding:5px 6px;color:var(--muted)}
.big{font-size:18px}.people li{font-size:14px}
footer{color:var(--muted);font-size:13px;margin-top:40px;border-top:1px solid var(--line);padding-top:12px}
</style>
</head>
<body>
<main>
<nav><a href="/">${esc(t.navHome)}</a><a href="${AGENTS}">${esc(t.navAgents)}</a><a href="${ONCHAIN}">${esc(t.navOnchain)}</a><a href="${PAY}">${esc(t.navPay)}</a><a href="${lang === "en" ? "/ko/sovereign-ai" : "/sovereign-ai"}">${lang === "en" ? "한국어" : "English"}</a></nav>
<p class="kicker">${esc(t.kicker)}</p>
<h1>${esc(t.h1)}</h1>
<p class="sub">${esc(t.sub)}</p>
<p class="intro">${esc(t.intro)}</p>
<p class="mut">${esc(t.updated)} ${UPDATED} · ${programs.length} programmes · ${sourceCount} official sources · ${peopleCount} named people · <a href="/api/sovereign-ai.json">${esc(t.jsonAlt)}</a></p>

${launchCard}

<h2 id="labels">${esc(t.honestyH)}</h2>
<div class="note">${esc(t.honesty)}</div>

<h2 id="programs">${esc(t.secPrograms)}</h2>
${programCards}

<h2 id="people">${esc(t.secPeople)}</h2>
<p class="mut">${esc(t.peopleIntro)}</p>
${peopleBlocks}

<h2 id="invite">${esc(t.secInvite)}</h2>
<p>${esc(t.inviteIntro)}</p>
<h3>${esc(t.inviteAgentH)}</h3><p>${esc(t.inviteAgent)}</p>
<h3>${esc(t.inviteHnwiH)}</h3><p>${esc(t.inviteHnwi)}</p>
<h3>${esc(t.inviteSovereignH)}</h3><p>${esc(t.inviteSovereign)}</p>
<div class="note">${esc(t.inviteDraftNote)}</div>

<h2 id="money">${esc(t.secMoney)}</h2>
<p>${esc(t.moneyIntro)}</p>
<table><tbody>
<tr><td>${esc(t.priceIntel)}</td><td><strong>5 USDC</strong> <span class="mut" data-usdc="5"></span></td><td><a href="${PAY}">${esc(t.payCta)}</a></td></tr>
<tr><td>${esc(t.priceMonth)}</td><td><strong>149 USDC / 30d</strong> <span class="mut" data-usdc="149"></span></td><td><a href="${PAY}">${esc(t.payCta)}</a></td></tr>
<tr><td>${esc(t.pricePremium)}</td><td><strong>49 USD / mo</strong> <span class="mut" data-usdc="49"></span></td><td><a href="${PAY}">${esc(t.payCta)}</a></td></tr>
</tbody></table>
<p class="cta"><a href="${PAY}">${esc(t.payCta)}</a><a href="${BANKR}" rel="noopener">${esc(t.bankrCta)}</a><a href="${ONCHAIN}">${esc(t.onchainCta)}</a></p>
<p class="mut">${esc(t.moneyNote)}</p>

<h2 id="prompt">${esc(t.secPrompt)}</h2>
<p>${esc(t.promptIntro)}</p>
<p class="cta"><a href="${GH}/docs/prompts/KR-MODU-AI.prompt.md" rel="noopener">${esc(t.promptKr)}</a><a href="${GH}/docs/prompts/SOVEREIGN-AI-CONDUCTOR.prompt.md" rel="noopener">${esc(t.promptGlobal)}</a><a href="${GH}/data/sovereign-ai-programs.json" rel="noopener">JSON</a></p>
<h3>${esc(t.promptShortH)}</h3>
<pre>${esc(t.promptShort)}</pre>

<footer>${esc(t.footer)}</footer>
</main>
<script>(function(){var el=document.getElementById("so-launch");if(!el)return;var at=new Date(el.getAttribute("data-launch")).getTime();function tick(){var d=at-Date.now();if(d<=0){el.textContent=${JSON.stringify(KO.launchLive)};return}var h=Math.floor(d/36e5),m=Math.floor(d%36e5/6e4);el.textContent=${JSON.stringify(KO.launchIn)}+" "+h+"h "+m+"m"}tick();setInterval(tick,60000)})();
(function(){var slots=document.querySelectorAll("[data-usdc]");if(!slots.length)return;var cur="USD";try{cur=(new URLSearchParams(location.search).get("cur")||localStorage.getItem("atlx-cur")||${JSON.stringify(lang === "ko" ? "KRW" : "USD")}).toUpperCase()}catch(e){cur=${JSON.stringify(lang === "ko" ? "KRW" : "USD")}}
fetch("/api/atl-fx").then(function(r){return r.ok?r.json():null}).then(function(fx){if(!fx||!fx.rates||!fx.rates.USD||!fx.rates[cur])return;for(var i=0;i<slots.length;i++){var el=slots[i],usd=+el.getAttribute("data-usdc");if(!usd)continue;var v=usd*fx.rates[cur]/fx.rates.USD;try{el.textContent="≈ "+new Intl.NumberFormat(${JSON.stringify(lang)},{style:"currency",currency:cur,maximumFractionDigits:0}).format(v)}catch(e){el.textContent="≈ "+Math.round(v)+" "+cur}}}).catch(function(){})})();</script>
${EDGE_BOOT}</body></html>`;

  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=900" },
  });
}

export function sovereignSitemap(): Response {
  const urls = SOVEREIGN_LOCALES.map(
    (l) => `  <url><loc>${alt(l)}</loc><lastmod>${UPDATED}</lastmod><changefreq>weekly</changefreq><priority>${l === "en" ? "0.9" : "0.8"}</priority></url>`,
  ).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
