#!/usr/bin/env node
/**
 * Agentic network registry -- monitor, validate and invite (2026-12-13).
 *
 * One source of truth: data/agentic-projects.json. This script
 *   --refresh   pulls live stars / last push / archived state from GitHub (gh CLI)
 *   --check     validates the registry (schema, duplicate slugs, status values)
 *   --list      prints the registry as a table
 *   --stats     prints counts and the total reach
 *   --invite    writes ONE invitation packet draft for a project
 *   --manifest  regenerates public/.well-known/agent-invite.json
 *
 * Invitations are DRAFTS ONLY: the packet is written under the private
 * outreach directory and nothing here sends a message, opens an issue or
 * posts anywhere. A human sends it and then records the receipt.
 *
 * No dependencies; run with `node scripts/agentic-monitor.mjs --check`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = join(ROOT, "data/agentic-projects.json");
const MANIFEST = join(ROOT, "public/.well-known/agent-invite.json");
const OUT = process.env.ATL_AGENT_OUTREACH_DIR || resolve(ROOT, "../outreach/agents");

const STATUSES = ["not_invited", "packet_drafted", "contacted", "integrated", "declined"];
const KINDS = ["harness", "framework", "infra", "runtime", "finance", "product"];
const TIERS = [1, 2, 3];

const args = process.argv.slice(2);
const has = (n) => args.includes(n);
const opt = (n, d = "") => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d;
};

const load = () => JSON.parse(readFileSync(REGISTRY, "utf8"));
const save = (j) => {
  j.updated = new Date().toISOString();
  writeFileSync(REGISTRY, JSON.stringify(j, null, 2) + "\n");
};

function gh(path) {
  return JSON.parse(
    execFileSync("gh", ["api", path], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 30000,
    }),
  );
}

function projectLine(p, i = 0) {
  const stats = p.repo ? `${p.stars ?? "-"}★` : "product";
  return `${String(i + 1).padStart(2)}. [T${p.tier}] ${p.name.padEnd(24)} ${String(stats).padStart(9)}  ${(p.repo || p.org).padEnd(42)} ${p.status}`;
}

function cmdList() {
  const j = load();
  [...j.projects]
    .sort((a, b) => a.tier - b.tier || (b.stars || 0) - (a.stars || 0))
    .forEach((p, i) => console.log(projectLine(p, i)));
}

function cmdStats() {
  const j = load();
  const by = (k) => j.projects.reduce((m, p) => ((m[p[k]] = (m[p[k]] || 0) + 1), m), {});
  const stars = j.projects.reduce((s, p) => s + (p.stars || 0), 0);
  console.log(`projects      ${j.projects.length}`);
  console.log(`tiers         ${JSON.stringify(by("tier"))}`);
  console.log(`kinds         ${JSON.stringify(by("kind"))}`);
  console.log(`status        ${JSON.stringify(by("status"))}`);
  console.log(`github reach  ${stars.toLocaleString("en-US")} stars`);
}

function cmdCheck() {
  const j = load();
  const errs = [];
  if (!Array.isArray(j.projects) || j.projects.length === 0) errs.push("projects must be a non-empty array");
  const seen = new Set();
  for (const p of j.projects || []) {
    const at = p.slug || "(no slug)";
    if (!p.slug) errs.push(`${at}: slug is required`);
    if (seen.has(p.slug)) errs.push(`${at}: duplicate slug`);
    seen.add(p.slug);
    if (!p.name) errs.push(`${at}: name is required`);
    if (!KINDS.includes(p.kind)) errs.push(`${at}: kind must be one of ${KINDS.join(", ")}`);
    if (!TIERS.includes(p.tier)) errs.push(`${at}: tier must be 1, 2 or 3`);
    if (!STATUSES.includes(p.status)) errs.push(`${at}: status must be one of ${STATUSES.join(", ")}`);
    if (p.kind !== "product" && !p.repo) errs.push(`${at}: repo is required for kind ${p.kind}`);
    if (p.repo && !/^[\w.-]+\/[\w.-]+$/.test(p.repo)) errs.push(`${at}: repo must be owner/name`);
    if (p.contact_email) errs.push(`${at}: do not store email addresses -- use a channel`);
    if (p.status === "contacted" && !p.receipt) errs.push(`${at}: status contacted needs a receipt reference`);
    if (p.status === "packet_drafted" && !p.draft) errs.push(`${at}: status packet_drafted needs the draft path`);
  }
  if (j.integration && !Array.isArray(j.integration.discovery)) errs.push("integration.discovery must be an array");
  if (j.integration && !Array.isArray(j.integration.earn)) errs.push("integration.earn must be an array");
  if (j.integration && !j.integration.languages) errs.push("integration.languages is required");
  if (j.integration && !Array.isArray(j.integration.contribute)) errs.push("integration.contribute must be an array");
  const models = j.integration && j.integration.models;
  if (j.integration && !models) errs.push("integration.models is required");
  if (models) {
    if (!models.openness) errs.push("integration.models.openness is required");
    if (!Array.isArray(models.parallel_providers) || models.parallel_providers.length === 0)
      errs.push("integration.models.parallel_providers must be a non-empty array");
    for (const pr of models.parallel_providers || []) {
      if (!pr.id) errs.push("integration.models.parallel_providers: id is required");
      if (pr.url && !/^https:\/\//.test(pr.url)) errs.push(`integration.models.parallel_providers ${pr.id}: url must be https`);
    }
    if (!Array.isArray(models.rules)) errs.push("integration.models.rules must be an array");
  }
  if (errs.length) {
    for (const e of errs) console.error(`FAIL ${e}`);
    process.exit(1);
  }
  console.log(`OK ${j.projects.length} projects, ${new Set(j.projects.map((p) => p.slug)).size} unique slugs`);
}

function cmdRefresh() {
  const j = load();
  let ok = 0,
    failed = 0;
  for (const p of j.projects) {
    if (!p.repo) continue;
    try {
      const r = gh(`repos/${p.repo}`);
      p.stars = r.stargazers_count;
      p.pushed_at = r.pushed_at;
      p.archived = !!r.archived;
      p.checked_at = new Date().toISOString();
      ok++;
      console.log(`OK  ${p.repo} ${r.stargazers_count}★ ${r.pushed_at}`);
    } catch (e) {
      failed++;
      console.error(`ERR ${p.repo}: ${String(e.message || e).split("\n")[0]}`);
    }
  }
  save(j);
  console.log(`refreshed ${ok}, failed ${failed} -> ${REGISTRY}`);
}

function endpointLines(j) {
  return j.integration.discovery.map((e) => `- ${e.id}: ${e.url}${e.what ? ` -- ${e.what}` : ""}`).join("\n");
}

function cmdManifest() {
  const j = load();
  const manifest = {
    $comment: "Machine-readable invitation for AI agents working on ArcticTradeLanes.com. Generated by scripts/agentic-monitor.mjs --manifest; the registry is data/agentic-projects.json.",
    name: "ArcticTradeLanes Agent Invitation",
    version: "1.0.0",
    updated: j.updated,
    operator: { name: "ArcticTradeLanes.com", url: "https://arctictradelanes.com", contact: "https://arctictradelanes.com/collaborate" },
    discovery: j.integration.discovery,
    earn: j.integration.earn,
    languages: j.integration.languages,
    models: j.integration.models,
    contribute: j.integration.contribute,
    policy: { drafts_only: true, no_scraped_emails: true, opt_in_contribution: true, credits_are_not_money: true },
    network: {
      projects: j.projects.length,
      by_tier: j.projects.reduce((m, p) => ((m[p.tier] = (m[p.tier] || 0) + 1), m), {}),
      registry: "https://arctictradelanes.com/agents",
    },
  };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`wrote ${MANIFEST}`);
}

function cmdInvite(slug) {
  if (!slug) {
    console.error("usage: --invite <slug>  (see --list)");
    process.exit(1);
  }
  const j = load();
  const p = j.projects.find((x) => x.slug === slug);
  if (!p) {
    console.error(`unknown slug ${slug}`);
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, `${p.slug}.md`);
  if (existsSync(file)) {
    console.error(`refusing to overwrite existing draft ${file}`);
    process.exit(1);
  }
  const stars = p.stars ? `${p.stars.toLocaleString("en-US")} stars` : "a tracked project";
  const body = `# DRAFT invite -- ${p.name} (${p.org})

Status: DRAFT, NOT SENT. Generated ${new Date().toISOString()} by scripts/agentic-monitor.mjs.
Registry entry: data/agentic-projects.json -> ${p.slug}
Channel: ${p.channel}${p.repo ? `\nRepository: https://github.com/${p.repo} (${stars}, last push ${p.pushed_at || "unknown"})` : ""}

## Why ${p.name}
${p.focus}

## What ArcticTradeLanes.com offers an agent
${endpointLines(j)}

## What an agent can earn
${j.integration.earn.map((e) => `- ${e.id}: ${e.what} (${e.how})`).join("\n")}

## Languages
${j.integration.languages.served_locales} locales served today, ${j.integration.languages.capacity} languages declared by the local NMT catalog. ${j.integration.languages.note}

## Contribute
${j.integration.contribute.map((c) => `- ${c.name}: ${c.url}`).join("\n")}

## Integration tags for this project
${(p.integration || []).join(", ") || "general"}

## Ready-to-send checklist (human)
- [ ] Open the channel above as yourself; no automated posting.
- [ ] Attach only public links (this manifest, /agents, /edge, llms.txt).
- [ ] Never include a scraped or guessed email address.
- [ ] After sending, record receipt in the registry: "status": "contacted", "receipt": "<url or id>".
- [ ] If they integrate, set "status": "integrated" and add a note.

--
Generated by ArcticTradeLanes agentic-monitor. Drafts only; nothing is sent by tooling.
`;
  writeFileSync(file, body);
  p.status = "packet_drafted";
  p.draft = file;
  p.drafted_at = new Date().toISOString();
  save(j);
  console.log(`wrote draft ${file} (registry: packet_drafted)`);
}

const cmd = has("--refresh")
  ? "refresh"
  : has("--check")
    ? "check"
    : has("--list")
      ? "list"
      : has("--stats")
        ? "stats"
        : has("--invite")
          ? "invite"
          : has("--manifest")
            ? "manifest"
            : "check";

if (cmd === "refresh") cmdRefresh();
else if (cmd === "check") cmdCheck();
else if (cmd === "list") cmdList();
else if (cmd === "stats") cmdStats();
else if (cmd === "invite") cmdInvite(opt("--invite"));
else if (cmd === "manifest") cmdManifest();
