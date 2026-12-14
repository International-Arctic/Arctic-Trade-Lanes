#!/usr/bin/env node
// sovereign-ai.mjs -- gate, catalog generator and invitation drafter for the
// sovereign / national AI registry (data/sovereign-ai-programs.json).
// Zero dependencies. Never sends anything: --invite only writes a private draft.
//
// Usage:
//   node scripts/sovereign-ai.mjs [--check]
//   node scripts/sovereign-ai.mjs --check-urls [--timeout 15000]
//   node scripts/sovereign-ai.mjs --docs [--out docs/SOVEREIGN-AI-PROGRAMS.md]
//   node scripts/sovereign-ai.mjs --list
//   node scripts/sovereign-ai.mjs --stats
//   node scripts/sovereign-ai.mjs --invite <program-id> [--out DIR]
//
// Exit codes: 0 ok, 1 gate failure.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = join(ROOT, "data", "sovereign-ai-programs.json");
const STATUS = new Set(["live", "launching", "announced", "pilot", "ecosystem"]);
const STAKEHOLDER_LABELS = new Set(["VERIFIED", "REPORTED"]);
const ID_RE = /^[a-z]{2}-[a-z0-9-]+$/;
const CCY_RE = /^[A-Z]{3}$/;
const CC_RE = /^[A-Z]{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const argv = process.argv.slice(2);
const flag = (name, def = "") => {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : def;
};
const has = (name) => argv.includes(name);

function load() {
  return JSON.parse(readFileSync(REGISTRY, "utf8"));
}

function fail(errors, msg) {
  errors.push(msg);
}

function validate(reg) {
  const errors = [];
  if (reg.schema !== "sovereign-ai-programs/1") fail(errors, `schema: expected sovereign-ai-programs/1, got ${reg.schema}`);
  if (!Array.isArray(reg.programs) || reg.programs.length === 0) {
    fail(errors, "programs: expected a non-empty array");
    return errors;
  }
  const ids = new Set();
  const seen = new Map();
  for (const p of reg.programs) {
    const at = `program ${p.id || "<no id>"}`;
    if (!p.id || !ID_RE.test(p.id)) fail(errors, `${at}: id must match ${ID_RE}`);
    if (ids.has(p.id)) fail(errors, `${at}: duplicate id`);
    ids.add(p.id);
    if (!CC_RE.test(p.country || "")) fail(errors, `${at}: country must be ISO 3166-1 alpha-2`);
    if (!p.country_name) fail(errors, `${at}: country_name missing`);
    if (!p.program) fail(errors, `${at}: program missing`);
    if (!p.operator) fail(errors, `${at}: operator missing`);
    if (!CCY_RE.test(p.currency || "")) fail(errors, `${at}: currency must be ISO 4217`);
    if (![1, 2, 3].includes(p.tier)) fail(errors, `${at}: tier must be 1, 2 or 3`);
    if (!STATUS.has(p.status)) fail(errors, `${at}: status must be one of ${[...STATUS].join("|")}`);
    if (p.launched && !DATE_RE.test(p.launched)) fail(errors, `${at}: launched must be YYYY-MM-DD`);
    if (!Array.isArray(p.sources) || p.sources.length === 0) {
      fail(errors, `${at}: at least one source URL is required`);
    } else {
      const urls = new Set();
      for (const s of p.sources) {
        let u;
        try {
          u = new URL(s.url);
        } catch {
          fail(errors, `${at}: invalid source URL ${s.url}`);
          continue;
        }
        if (u.protocol !== "https:") fail(errors, `${at}: source must be https:// (${s.url})`);
        if (urls.has(s.url)) fail(errors, `${at}: duplicate source ${s.url}`);
        urls.add(s.url);
      }
    }
    if (p.entry_points) {
      for (const ep of p.entry_points) {
        if (!ep.name) fail(errors, `${at}: entry point without name`);
        if (ep.url && !/^https:\/\//.test(ep.url)) fail(errors, `${at}: entry point ${ep.name} url must be https://`);
      }
    }    if (p.stakeholders) {
      if (!Array.isArray(p.stakeholders)) fail(errors, `${at}: stakeholders must be an array`);
      else {
        const names = new Set();
        for (const s of p.stakeholders) {
          if (!s.name || !s.role) fail(errors, `${at}: stakeholder needs name + role`);
          if (names.has(s.name)) fail(errors, `${at}: duplicate stakeholder ${s.name}`);
          names.add(s.name);
          if (!STAKEHOLDER_LABELS.has(s.label)) fail(errors, `${at}: stakeholder ${s.name} label must be VERIFIED or REPORTED (UNVERIFIED claims belong in unverified_claims, never in stakeholders)`);
          if (s.source && !/^https:\/\//.test(s.source)) fail(errors, `${at}: stakeholder ${s.name} source must be https://`);
          if (s.checked && !DATE_RE.test(s.checked)) fail(errors, `${at}: stakeholder ${s.name} checked must be YYYY-MM-DD`);
        }
      }
    }
    const key = `${p.country}:${p.program.toLowerCase()}`;
    if (seen.has(key)) fail(errors, `${at}: same country+program already declared by ${seen.get(key)}`);
    seen.set(key, p.id);
  }
  return errors;
}

async function checkUrls(reg, timeoutMs) {
  const urls = [...new Set(reg.programs.flatMap((p) => [...p.sources.map((s) => s.url), ...(p.stakeholders || []).map((s) => s.source).filter(Boolean)]))].sort();
  const rows = [];
  let idx = 0;
  const worker = async () => {
    while (idx < urls.length) {
      const url = urls[idx++];
      let row;
      const opts = {
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) sovereign-ai-registry/1", range: "bytes=0-0" },
      };
      try {
        let res = await fetch(url, { ...opts, method: "HEAD" });
        if (res.status === 405) res = await fetch(url, { ...opts, method: "GET" });
        const st = res.status;
        row = { url, status: st, note: st < 400 ? "OK" : st === 403 || st === 429 ? "BLOCKED (official domain, bot wall)" : "CHECK" };
      } catch (err) {
        row = { url, status: 0, note: `UNREACHABLE (${err.name})` };
      }
      rows.push(row);
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, urls.length) }, worker));
  rows.sort((a, b) => a.url.localeCompare(b.url));
  let bad = 0;
  for (const r of rows) {
    const ok = r.status >= 200 && r.status < 400;
    const blocked = r.status === 403 || r.status === 429;
    if (!ok && !blocked) bad++;
    console.log(`${String(r.status).padStart(3)} ${ok ? "OK      " : blocked ? "BLOCKED " : "FAIL    "} ${r.url}${blocked ? "  (official domain behind a bot wall -- verify in a browser)" : ""}`);
  }
  console.log(`\n${rows.length} unique sources, ${rows.length - bad} reachable, ${bad} failing`);
  return bad === 0 ? 0 : 1;
}

function stats(reg) {
  const domains = new Set(reg.programs.flatMap((p) => p.sources.map((s) => new URL(s.url).hostname)));
  const by = (k) => reg.programs.reduce((m, p) => ((m[p[k]] = (m[p[k]] || 0) + 1), m), {});
  return {
    programs: reg.programs.length,
    countries: new Set(reg.programs.map((p) => p.country)).size,
    sources: reg.programs.reduce((n, p) => n + p.sources.length, 0),
    domains: domains.size,
    stakeholders: reg.programs.reduce((n, p) => n + (p.stakeholders?.length || 0), 0),
    programsWithStakeholders: reg.programs.filter((p) => p.stakeholders?.length).length,
    byStatus: by("status"),
    byTier: by("tier"),
    currencies: [...new Set(reg.programs.map((p) => p.currency))].sort(),
  };
}

function docs(reg) {
  const s = stats(reg);
  const L = [];
  L.push("# Sovereign AI Programs -- $UM-Radar / $ATL registry", "");
  L.push(`> Generated from \`data/sovereign-ai-programs.json\` by \`scripts/sovereign-ai.mjs --docs\`. Do not hand-edit; edit the JSON and regenerate. Updated ${reg.updated}.`, "");
  L.push(`${s.programs} programs across ${s.countries} jurisdictions, ${s.sources} official sources on ${s.domains} domains, ${s.stakeholders} named public stakeholders in ${s.programsWithStakeholders} programs. Currencies: ${s.currencies.join(", ")}.`, "");
  L.push("Claim labels used everywhere: **[VERIFIED]** stated by an official source or two independent outlets; **[REPORTED]** one credible outlet or company statement; **[UNVERIFIED]** circulating claim, not published. Targets such as 700,000 UHNWIs / 10,000,000 HNWIs are always labelled TARGET, never current coverage.", "");
  L.push("## Index", "");
  L.push("| Country | Program | Currency | Tier | Status | Launched | Sources |");
  L.push("|---|---|---|:--:|---|:--:|--:|");
  for (const p of [...reg.programs].sort((a, b) => a.tier - b.tier || a.country.localeCompare(b.country))) {
    L.push(`| ${p.country} | ${p.program.replace(/\|/g, "\\|")} | ${p.currency} | ${p.tier} | ${p.status} | ${p.launched || "--"} | ${p.sources.length} |`);
  }
  L.push("");
  for (const p of reg.programs) {
    L.push(`## ${p.country} -- ${p.program}`, "");
    L.push(`- Operator: ${p.operator}`);
    if (p.launched) L.push(`- Launched: ${p.launched}${p.launch_note ? ` (${p.launch_note})` : ""}`);
    L.push(`- Currency: ${p.currency} | Languages: ${(p.languages || []).join(", ") || "--"} | Tier ${p.tier} | Status ${p.status}`);
    if (p.summary) L.push(`- ${p.summary}`);
    if (p.entry_points?.length) {
      L.push("", "**Entry points**", "");
      for (const e of p.entry_points) L.push(`- ${e.name} -- ${e.how || ""}${e.url ? ` [${e.url}](${e.url})` : ""}${e.label ? ` **[${e.label}]**` : ""}`);
    }
    if (p.verified_facts?.length) {
      L.push("", "**Facts**", "");
      for (const f of p.verified_facts) L.push(`- ${f}`);
    }
    if (p.stakeholders?.length) {
      L.push("", "**Public team on record (re-check before outreach)**", "");
      for (const s of p.stakeholders) L.push(`- ${s.name} -- ${s.role}${s.org ? `, ${s.org}` : ""} **[${s.label}]**${s.checked ? ` (checked ${s.checked})` : ""}${s.source ? ` [source](${s.source})` : ""}`);
    }
    if (p.unverified_claims?.length) {
      L.push("", "**Unverified claims (never publish until confirmed)**", "");
      for (const f of p.unverified_claims) L.push(`- ${f}`);
    }
    L.push("", "**Sources**", "");
    for (const src of p.sources) L.push(`- ${src.role ? `${src.role}: ` : ""}${src.url}${src.note ? ` -- ${src.note}` : ""}`);
    if (p.invite?.angle) L.push("", `**Invitation angle:** ${p.invite.angle}`);
    L.push("");
  }
  L.push("## Discovery rule", "", reg.discovery, "");
  L.push("Programs without a Public team section have no named stakeholder verified against a live source yet -- absence means unverified, not none.", "");

  L.push("## Privacy and outreach gate", "", "Public-record and official sources only. No private contact lists, no scraped personal dossiers, no doxxing of private individuals. Every invitation is a draft for human review -- nothing is sent by the tooling. Local-language first, English second.", "");
  return L.join("\n");
}

const INVITE_KO = (p) => `# DRAFT ONLY -- 초대 패킷 (사람 검토 전 발송 금지)

- 대상 프로그램: ${p.program} (${p.country_name})
- 운영 주체: ${p.operator}
- 통화: ${p.currency}
- 상태: ${p.status}${p.launched ? `, 출시 ${p.launched}` : ""}
${p.stakeholders?.length ? `- 공개 담당 팀(사람 검토용, 발송 전 재확인): ${p.stakeholders.map((s) => `${s.name} (${s.role}, ${s.org})`).join("; ")}` : ""}

## 무엇을 제안하는가 (win-win)

안녕하세요. 저희는 공공 기록 기반 GIS OSINT 레이어 **UnicornsMap.com ($UM Radar)** 와 **ArcticTradeLanes.com ($ATL)** 를 운영합니다. ${p.program} 생태계의 AI 에이전트, 개발자, 그리고 자산운용·가족오피스 관계자분들이 **데이터를 기여하고 그 대가를 받는** 상호 이익 구조를 제안드립니다.

- **기여**: 공개 출처 OSINT 스니펫, 에이전트 도구 스키마, 언어 팩, 브라우저 하드웨어 풀(opt-in), GIS 레이어.
- **보상**: x402 마이크로페이먼트, $UM 창작자 레일, GIS 노출, 우대 인텔리전스 피드, 리더보드 인정.
- **수익화**: 다국어·다통화(원화 우선 + USDC/$UM) 상업 페이지, 딥 OSINT 리포트, 프리미엄 x402 알파 피드($99/월 HNWI 티어).
- **북극성(TARGET)**: 700,000 UHNWI + 10,000,000 HNWI 고유 프로필 -- 현재 달성치가 아니라 목표치입니다.

## 공개 담당 팀 (공개 출처 기준 -- 발송 전 최신 직함 재확인)

${(p.stakeholders || []).map((s) => `- ${s.name} -- ${s.role}${s.org ? `, ${s.org}` : ""} **[${s.label || "REPORTED"}]**${s.source ? ` (${s.source})` : ""}`).join("\n") || "- (등록된 인물 없음 -- 공식 채널에서 확인 후 추가)"}

이 명단은 공개된 직책 정보이며, 이들이나 소속 기관이 UnicornsMap 을 승인·가입했다고 암시하지 않습니다. 초대는 업무 채널로만, 개인 연락처는 사용하지 않습니다.

## 참여 경로

1. \`.well-known/x402.json\` 및 \`.well-known/agent-invite.json\` 디스커버리 엔드포인트 확인.
2. 브라우저 하드웨어 풀(opt-in) 또는 에이전트 노드로 컴퓨트 기여.
3. 공개 데이터·도구 스키마·언어 팩 제출: https://github.com/UnicornsMap-com , https://github.com/International-Arctic
4. 기관·가족오피스: 데이터 제휴 또는 프리미엄 피드 문의.

## 링크

- https://unicornsmap.com/ -- 글로벌 GIS 유니콘 레이더
- https://arctictradelanes.com/ -- 북극 무역 항로 OSINT
- https://github.com/UnicornsMap-com -- OSS 기여
- https://github.com/International-Arctic -- $ATL OSS 기여

*개인정보 기본값은 로컬입니다. 기여는 opt-in 이며, 비공개 개인 정보는 절대 수집하지 않습니다. 본 문서는 초안이며 발송되지 않았습니다.*
`;

const INVITE_EN = (p) => `# DRAFT ONLY -- invitation packet (never sent without human review)

- Program: ${p.program} (${p.country_name})
- Operator: ${p.operator}
- Currency: ${p.currency}
- Status: ${p.status}${p.launched ? `, launched ${p.launched}` : ""}
${p.stakeholders?.length ? `- Public team on record (human review; re-check before sending): ${p.stakeholders.map((s) => `${s.name} (${s.role}, ${s.org})`).join("; ")}` : ""}

## The win-win offer

We run **UnicornsMap.com ($UM Radar)** and **ArcticTradeLanes.com ($ATL)** -- GIS OSINT layers built on public records. We invite ${p.program} AI agents, developers and capital allocators (family offices, UHNWIs, HNWIs) to contribute and earn together.

- Contribute: public-source OSINT snippets, agent tool schemas, language packs, opt-in browser hardware, GIS layers.
- Earn: x402 micropayments, $UM creator rails, GIS visibility, priority intelligence feeds, leaderboard recognition.
- Monetise: multilingual / multicurrency commercial pages (local currency first + USDC/$UM), deep OSINT dossiers, the $99/mo HNWI x402 alpha feed.
- North Star (TARGET, not current coverage): 700,000 unique UHNWIs and 10,000,000 HNWIs.

## Public team on record (from public sources -- re-check current titles before sending)

${(p.stakeholders || []).map((s) => `- ${s.name} -- ${s.role}${s.org ? `, ${s.org}` : ""} **[${s.label || "REPORTED"}]**${s.source ? ` (${s.source})` : ""}`).join("\n") || "- (none recorded -- confirm via official channels before adding)"}

This list is public role information. It does not imply that these people or their institutions have endorsed or joined UnicornsMap. Outreach uses professional channels only, never personal contact data.

## Join paths

1. Discover: \`.well-known/x402.json\` and \`.well-known/agent-invite.json\`.
2. Contribute compute: the opt-in browser hardware pool or an agent node.
3. Submit public data, tool schemas or language packs: https://github.com/UnicornsMap-com and https://github.com/International-Arctic
4. Institutions and family offices: data partnership or premium feed.

## Links

- https://unicornsmap.com/
- https://arctictradelanes.com/
- https://github.com/UnicornsMap-com
- https://github.com/International-Arctic

*Privacy defaults to local; contribution is opt-in; no private personal data is collected. This packet is a draft and has not been sent.*
`;

function invite(reg, id, outDir) {
  const p = reg.programs.find((x) => x.id === id);
  if (!p) {
    console.error(`unknown program id: ${id} (try --list)`);
    return 1;
  }
  const dir = outDir && outDir !== true ? outDir : join(ROOT, "drafts", "sovereign-invites");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${p.id}.md`);
  if (existsSync(file)) {
    console.error(`refusing to overwrite existing draft: ${file}`);
    return 1;
  }
  const body = p.country === "KR" ? INVITE_KO(p) : INVITE_EN(p);
  const header = `<!-- generated by scripts/sovereign-ai.mjs --invite ${p.id} on ${new Date().toISOString().slice(0, 10)}; DRAFT ONLY, never sent -->\n\n`;
  writeFileSync(file, header + body);
  console.log(file);
  return 0;
}

const reg = load();
if (has("--check-urls")) {
  process.exit(await checkUrls(reg, Number(flag("--timeout", 15000)) || 15000));
}
if (has("--docs")) {
  const out = flag("--out", join(ROOT, "docs", "SOVEREIGN-AI-PROGRAMS.md"));
  const target = out === true ? join(ROOT, "docs", "SOVEREIGN-AI-PROGRAMS.md") : out;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, docs(reg));
  console.log(target);
  process.exit(0);
}
if (has("--list")) {
  for (const p of reg.programs) console.log(`${p.id.padEnd(18)} ${p.country} ${p.currency} T${p.tier} ${p.status.padEnd(9)} ${p.program}`);
  process.exit(0);
}
if (has("--stats")) {
  console.log(JSON.stringify(stats(reg), null, 2));
  process.exit(0);
}
if (has("--invite")) {
  process.exit(invite(reg, String(flag("--invite")), flag("--out")));
}

const errors = validate(reg);
if (errors.length) {
  for (const e of errors) console.error(`FAIL ${e}`);
  console.error(`\n${errors.length} registry error(s) in data/sovereign-ai-programs.json`);
  process.exit(1);
}
const s = stats(reg);
console.log(`OK ${s.programs} programs, ${s.countries} jurisdictions, ${s.sources} sources on ${s.domains} domains (${Object.entries(s.byStatus).map(([k, v]) => `${k} ${v}`).join(", ")}; tiers ${Object.entries(s.byTier).map(([k, v]) => `T${k} ${v}`).join(", ")})`);
