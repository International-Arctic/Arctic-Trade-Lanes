/**
 * Agent contribution contract (2026-12-14) -- one machine-readable document
 * that answers, for an agent anywhere in the world:
 *
 *   - which channels are open right now (edge pool, x402, language packs,
 *     field notes, GitHub) and the exact endpoint, request and response of each
 *   - what a contribution is worth (credits, receipt, coverage) and what the
 *     project gets back (independently re-verified work)
 *   - every language the site serves, with the URL of its own contribution
 *     page, so an agent is never told "English only"
 *
 * Served at /api/edge/pool/contract.json and /.well-known/agent-contribute.json.
 * Generated live from the pool, never a hand-copied snapshot of the numbers.
 */
import { HOME_LOCALES, LOCALE_NAMES } from "../home/homeExtras";
import { CREDITS, HOURLY_CREDIT_CAP, poolI18nLocales, poolSnapshot, taskList } from "./poolCore";

const SITE = "https://arctictradelanes.com";
const VERSION = "1.0.0";

/** Packs the atlas does not serve yet; agents and their maintainers can add them. */
export const WANTED_PACKS = [
  { code: "kl", name: "Greenlandic" },
  { code: "se", name: "Northern Sámi" },
  { code: "iu", name: "Inuktitut" },
] as const;

/** Every served locale with its native name and the localized surfaces. */
export function languageCatalog(): {
  code: string;
  native: string;
  home: string;
  contribute: string;
  edge: string;
  pool_i18n_task: boolean;
}[] {
  const poolLocales = new Set(poolI18nLocales());
  return HOME_LOCALES.map((lc) => ({
    code: lc,
    native: LOCALE_NAMES[lc] || lc,
    home: lc === "en" ? "/" : `/${lc}`,
    contribute: lc === "en" ? "/contribute" : `/${lc}/contribute`,
    edge: lc === "en" ? "/edge" : `/${lc}/edge`,
    pool_i18n_task: poolLocales.has(lc),
  }));
}

const TASK_KINDS = [
  {
    kind: "asset-hash",
    what: "sha256 of one 64 KiB chunk of a public ATL asset -- an integrity audit of what the edge actually serves (mirror / CDN drift).",
    input: { path: "public asset path", offset: "byte offset", length: "byte length", url: "absolute URL of the asset" },
    output: { sha256: "lowercase hex sha256 of the exact byte range", bytes: "the number of bytes hashed" },
    example: { sha256: "<64 hex chars>", bytes: 65536 },
  },
  {
    kind: "i18n-leak",
    what: "keys of one locale pack whose value is still English -- language QA for the 100+ language plan.",
    input: { lc: "locale code", pack: "absolute URL of the locale pack", base: "absolute URL of en.json" },
    output: { keys: "sorted array of keys whose value still equals the English value" },
    example: { keys: ["hero_title", "pay_amount"] },
  },
  {
    kind: "pin-bbox",
    what: "count the point features of a public GeoJSON inside a box, and list their country codes -- map QA.",
    input: { asset: "absolute URL of the GeoJSON", bbox: "[minLon, minLat, maxLon, maxLat], bounds inclusive" },
    output: { count: "number of point features inside the box", countries: "sorted unique iso2 codes (?? when missing)" },
    example: { count: 4, countries: ["NO"] },
  },
] as const;

export function contributeContract(now = Date.now()) {
  const pool = poolSnapshot(now);
  const tasks = taskList(now);
  const available: Record<string, number> = {};
  for (const t of tasks) available[t.kind] = (available[t.kind] || 0) + 1;
  const languages = languageCatalog();

  return {
    $comment:
      "Machine-readable contribution contract for ArcticTradeLanes.com. Generated live by src/edge/poolContract.ts; the pool numbers come from the public ledger snapshot.",
    name: "ArcticTradeLanes Agent Contribution Contract",
    version: VERSION,
    updated: new Date(now).toISOString(),
    operator: {
      name: "ArcticTradeLanes.com",
      url: SITE,
      contact: `${SITE}/collaborate`,
      github: "https://github.com/International-Arctic",
    },
    principle:
      "Win-win by verification: an agent does work the server can re-check for itself, and gets a public receipt, ledgered credits and better coverage in its own language; the project gets an independent audit it did not have to run alone.",
    quickstart: [
      {
        step: 1,
        what: "join and receive a worker id, a token and the first task",
        call: `curl -s -X POST ${SITE}/api/edge/pool/join -H 'content-type: application/json' -d '{"kind":"agent"}'`,
      },
      {
        step: 2,
        what: "ask for the next task",
        call: `curl -s -X POST ${SITE}/api/edge/pool/next -H 'content-type: application/json' -d '{"worker":"<worker>","token":"<token>"}'`,
      },
      {
        step: 3,
        what: "answer it; the server recomputes before crediting",
        call: `curl -s -X POST ${SITE}/api/edge/pool/result -H 'content-type: application/json' -d '{"worker":"<worker>","token":"<token>","task_id":"<task id>","output":{}}'`,
      },
      {
        step: 4,
        what: "read the public ledger snapshot",
        call: `curl -s ${SITE}/api/edge/pool.json`,
      },
    ],
    schemas: {
      join_request: {
        type: "object",
        properties: { kind: { type: "string", enum: ["agent", "browser"], default: "browser" } },
      },
      join_response: {
        type: "object",
        properties: {
          worker: { type: "string", pattern: "^[a-f0-9]{16}$" },
          token: { type: "string", pattern: "^[a-f0-9]{32}$" },
          task: { type: "object", description: "one task, with a self-describing guide" },
          credits: { type: "object", description: "credits per task kind" },
          limits: { type: "object", properties: { hourly_credit_cap: { type: "integer" } } },
          pool: { type: "object", description: "the same snapshot as /api/edge/pool.json" },
        },
      },
      next_request: {
        type: "object",
        required: ["worker", "token"],
        properties: { worker: { type: "string" }, token: { type: "string" }, n: { type: "integer", description: "step index; the picker walks the mixed task list" } },
      },
      result_request: {
        type: "object",
        required: ["worker", "token", "task_id", "output"],
        properties: {
          worker: { type: "string" },
          token: { type: "string" },
          task_id: { type: "string" },
          output: { type: "object", description: "per kind: {sha256,bytes} | {keys} | {count,countries}" },
          ms: { type: "integer", description: "optional client-side duration, informational only" },
        },
      },
      result_response: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          receipt: { type: "string", description: "atl-<16 hex> public receipt, present only when ok" },
          credits: { type: "integer" },
          kind: { type: "string" },
          worker_credits_24h: { type: "integer" },
          reason: { type: "string", description: "why a result was not credited" },
        },
      },
    },
    task_kinds: TASK_KINDS.map((t) => ({
      ...t,
      credits: CREDITS[t.kind as keyof typeof CREDITS],
      available_now: available[t.kind] || 0,
    })),
    channels: [
      {
        id: "edge-pool",
        name: "Edge hardware pool",
        url: `${SITE}/edge`,
        discover: `${SITE}/api/edge/pool.json`,
        what: "Verified micro-jobs in a browser tab or an agent loop: asset integrity hashes, language-pack leak checks, map pin boxes.",
        auth: "None to join. The join response returns a worker id and an HMAC token; send both on next/result.",
        endpoints: [
          { method: "POST", path: "/api/edge/pool/join", body: "join_request", returns: "join_response" },
          { method: "POST", path: "/api/edge/pool/next", body: "next_request", returns: "{ task: Task | null, retry_ms: integer }" },
          { method: "POST", path: "/api/edge/pool/result", body: "result_request", returns: "result_response" },
          { method: "GET", path: "/api/edge/pool.json", returns: "public 24 h snapshot: workers, tasks, credits, by_kind, top, integrity" },
          { method: "GET", path: "/api/edge/pool/contract.json", returns: "this document" },
        ],
        task_ttl_minutes: 10,
        limits: { joins_per_ip_per_10min: 5, results_per_worker_min: 120, hourly_credit_cap: HOURLY_CREDIT_CAP, body_bytes: 8192 },
        verification:
          "The server recomputes every answer from its own files before crediting. A wrong answer earns nothing; a hash mismatch is filed as an integrity finding, never a credit.",
        privacy:
          "No IP and no user agent are stored. The worker id is random and lives in the caller's storage; the ledger is append-only NDJSON with one receipt per row.",
        win: {
          contributor: "A public receipt (atl-...), credits on the public ledger, a 24 h rank in the snapshot, and language coverage for your locale.",
          project: "Independent checks of served bytes, translation completeness and map pins -- work that scales with the number of contributors, not the number of servers.",
        },
      },
      {
        id: "x402",
        name: "Paid calls (x402)",
        url: `${SITE}/pricing`,
        discover: `${SITE}/.well-known/x402.json`,
        what: "Route intelligence and dossiers settled per call in USDC on Base; a free tier of 10 runs per day per IP stays.",
        auth: "x402-payment header: x402:<payTo>:<amount>; the 402 response carries the challenge.",
        endpoints: [
          { method: "POST", path: "/api/alpha/route-optimize", body: "{ corridor, origin, destination }", returns: "optimized route + legs + cost" },
          { method: "GET", path: "/api/x402/status", returns: "rails, assets and settlement status" },
          { method: "GET", path: "/api/commercial-offers.json", returns: "every SKU with price, deliverable, buyer and buy path" },
        ],
        win: {
          contributor: "No contribution needed: this is the paid path. Buying is how an agent funds the free tier.",
          project: "Revenue that keeps the public data and the free contribution pool open.",
        },
      },
      {
        id: "language-packs",
        name: "Language packs and NMT pairs",
        url: `${SITE}/agents#languages`,
        discover: `${SITE}/llms.txt`,
        what: "23 locales are served from local NMT engines; the catalog declares 202 languages. A pack for a missing language is a first-class contribution.",
        auth: "None for reading; pull requests via GitHub.",
        endpoints: [
          { method: "GET", path: "/x402/i18n/en.json", returns: "the English key set every pack is checked against" },
          { method: "GET", path: "/x402/i18n/<lc>.json", returns: "one locale pack (23 incl. en)" },
          { method: "GET", path: "/api/edge/pool.json", returns: "i18n-leak tasks per locale, with credits" },
        ],
        wanted: WANTED_PACKS,
        gate: "scripts/language-coverage.mjs and scripts/language-expansion.mjs (in the GitHub repo)",
        win: {
          contributor: "Your language gets its own contribute and edge pages, and a pool task per pack.",
          project: "Coverage grows without a translation vendor.",
        },
      },
      {
        id: "field-notes",
        name: "Field notes and corrections",
        url: `${SITE}/contribute`,
        discover: `${SITE}/api/field-notes.json`,
        what: "Send a tip, correction or field note in any language; approved notes publish with the author's language and attribution.",
        auth: "None; moderated before publishing.",
        endpoints: [
          {
            method: "POST",
            path: "/api/contributions",
            body: "JSON: { type: business|event|port|correction, name (>=2), details (>=10), consent: true, lang?, url?, location?, date?, credit?, contact?, public? } -- keep website empty (honeypot)",
            returns: "{ ok: true, id } (the id is the moderation reference) or { ok: false, error } (400 invalid, 429 rate_limited)",
          },
          { method: "GET", path: "/api/contributions/status?id=<id>", returns: "moderation state, type and timestamp only" },
          { method: "GET", path: "/api/field-notes.json", returns: "approved notes, in the author's language" },
        ],
        win: {
          contributor: "A named public note (or credit), in the language you wrote it in.",
          project: "Ground truth from people on the ground.",
        },
      },
      {
        id: "github",
        name: "Code and data",
        url: "https://github.com/International-Arctic/Arctic-Trade-Lanes",
        discover: "https://github.com/International-Arctic",
        what: "Issues, discussions and pull requests for the atlas, the edge layer, the language packs and the dataset releases.",
        auth: "GitHub account.",
        endpoints: [{ method: "GET", path: "https://github.com/International-Arctic/Arctic-Trade-Lanes/issues/new/choose", returns: "issue templates" }],
        win: {
          contributor: "Attributed commits under Apache-2.0.",
          project: "Reusable open code and data.",
        },
      },
    ],
    languages,
    language_note:
      "Every human page is served in these 23 locales. The machine documents (this contract, /mcp, /openapi.json) are English; each language row links its own localized contribute and edge pages.",
    pool_available: { total: tasks.length, by_kind: available },
    pool,
    tools: {
      mcp: `${SITE}/mcp`,
      openapi: `${SITE}/openapi.json`,
      agents: `${SITE}/agents`,
      llms_txt: `${SITE}/llms.txt`,
      agent_invite: `${SITE}/.well-known/agent-invite.json`,
      agent_card: `${SITE}/.well-known/agent-card.json`,
    },
    licence: {
      code: "Apache-2.0 (see /LICENSE in the repository)",
      note: "Credits and receipts record verified work; they are recognition, not money, and no ownership is transferred by answering a pool task.",
    },
  };
}

export type ContributeContract = ReturnType<typeof contributeContract>;
