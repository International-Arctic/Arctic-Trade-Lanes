/**
 * OPENAPI-20261214: the public API described for machines.
 *
 * One document listing the endpoints an agent can actually call today -- the
 * contribution surface (edge pool + contract), the discovery files, the public
 * data packs, the paid x402 path and the MCP endpoint -- so a client can be
 * generated instead of guessed from prose.
 *
 * Served at /openapi.json. Kept deliberately schema-light where the payload is
 * a large data pack: the contract at /api/edge/pool/contract.json is the
 * authoritative description of the contribution shapes.
 */
const SITE = "https://arctictradelanes.com";

type Op = {
  method: "get" | "post";
  summary: string;
  tags: string[];
  body?: Record<string, unknown>;
  response?: Record<string, unknown>;
  responseDesc?: string;
  headers?: Record<string, unknown>;
};

const errorSchema = { $ref: "#/components/schemas/Error" };
const json = (schema: Record<string, unknown>) => ({ "application/json": { schema } });
const ok = (schema: Record<string, unknown>, description = "OK") => ({
  200: { description, content: json(schema) },
});

const OPS: Record<string, Op> = {
  "/.well-known/agent-invite.json": {
    method: "get", tags: ["discovery"], summary: "The agent invitation manifest (discovery, earn paths, languages, contribution repos).",
    response: { type: "object" }, responseDesc: "Agent invitation document.",
  },
  "/.well-known/agent-card.json": {
    method: "get", tags: ["discovery"], summary: "The A2A agent card: capabilities, interfaces, documentation URL.",
    response: { type: "object" }, responseDesc: "Agent2Agent card.",
  },
  "/.well-known/x402.json": {
    method: "get", tags: ["discovery"], summary: "x402 v1 discovery: accepted payment rails and per-call price.",
    response: { type: "object" }, responseDesc: "x402 discovery document.",
  },
  "/.well-known/agent-contribute.json": {
    method: "get", tags: ["contribute"], summary: "The contribution contract: channels, task schemas, credits, languages, privacy terms.",
    response: { type: "object" }, responseDesc: "Same document as /api/edge/pool/contract.json.",
  },
  "/api/edge/pool.json": {
    method: "get", tags: ["contribute"], summary: "Public 24 h snapshot of the edge contribution pool.",
    response: { $ref: "#/components/schemas/PoolSnapshot" }, responseDesc: "Ledger aggregate.",
  },
  "/api/edge/pool/contract.json": {
    method: "get", tags: ["contribute"], summary: "The contribution contract, generated live from the pool.",
    response: { type: "object" }, responseDesc: "Contribution contract.",
  },
  "/api/edge/pool/join": {
    method: "post", tags: ["contribute"], summary: "Join the pool: worker id, HMAC token and the first task.",
    body: { $ref: "#/components/schemas/PoolJoinRequest" },
    response: { $ref: "#/components/schemas/PoolJoinResponse" }, responseDesc: "Joined.",
  },
  "/api/edge/pool/next": {
    method: "post", tags: ["contribute"], summary: "Ask for the next task for this worker.",
    body: { $ref: "#/components/schemas/PoolNextRequest" },
    response: { $ref: "#/components/schemas/PoolNextResponse" }, responseDesc: "A task or a retry delay.",
  },
  "/api/edge/pool/result": {
    method: "post", tags: ["contribute"], summary: "Submit an answer. The server recomputes it before crediting.",
    body: { $ref: "#/components/schemas/PoolResultRequest" },
    response: { $ref: "#/components/schemas/PoolResultResponse" }, responseDesc: "Receipt or a reason.",
  },
  "/api/agentic-network.json": {
    method: "get", tags: ["data"], summary: "The living registry of invited agentic projects (tier, repo, stars, status).",
    response: { type: "object" }, responseDesc: "Registry JSON.",
  },
  "/api/sovereign-ai.json": {
    method: "get", tags: ["data"], summary: "The sovereign AI registry: national programmes, official sources, named stakeholders.",
    response: { type: "object" }, responseDesc: "Registry JSON.",
  },
  "/api/onchain.json": {
    method: "get", tags: ["data"], summary: "The on-chain register: settlement rails, published addresses, liquidity, earn paths.",
    response: { type: "object" }, responseDesc: "On-chain register.",
  },
  "/api/chain-liquidity.json": {
    method: "get", tags: ["data"], summary: "Per-chain liquidity snapshot with LP scores and grades.",
    response: { type: "object" }, responseDesc: "Liquidity snapshot.",
  },
  "/api/lp-mm-plan.json": {
    method: "get", tags: ["data"], summary: "Risk-bounded LP/MM deployment plan derived from the liquidity snapshot.",
    response: { type: "object" }, responseDesc: "Deployment plan.",
  },
  "/api/commercial-offers.json": {
    method: "get", tags: ["data"], summary: "Every commercial SKU with price, deliverable, buyer and buy path.",
    response: { type: "object" }, responseDesc: "Offer catalog.",
  },
  "/api/alpha/status": {
    method: "get", tags: ["paid"], summary: "Alpha status of the route-intelligence endpoint.",
    response: { type: "object" }, responseDesc: "Status.",
  },
  "/api/alpha/route-optimize": {
    method: "post", tags: ["paid"],
    summary: "NSR corridor route intelligence. Free tier 10 runs/day/IP; otherwise 5 USDC on Base via x402-payment.",
    headers: { "x402-payment": { schema: { type: "string", example: "x402:0x211D…:5" }, description: "x402 v1 payment header." } },
    body: { type: "object", properties: { lane: { type: "string", example: "korea-panstar-nsr" } } },
    response: { type: "object" }, responseDesc: "Waypoints, CRS note and payment state; 402 carries the challenge.",
  },
  "/api/x402/status": {
    method: "get", tags: ["paid"], summary: "Settlement rails, supported assets and x402 status.",
    response: { type: "object" }, responseDesc: "Status.",
  },
  "/api/x402/fulfill": {
    method: "get", tags: ["paid"],
    summary: "Paid NSR window + FX waypoints with a localized receipt. Add ?tx=<Base tx hash> and the USDC transfer to the pay wallet is verified in the receipt.",
    headers: { "x402-payment": { schema: { type: "string", example: "x402:0x211D…:5" }, description: "x402 v1 payment header." } },
    response: { type: "object" }, responseDesc: "Waypoints, FX and a receipt in the negotiated locale; 402 carries the challenge or the settlement rejection.",
  },
  "/api/x402/metrics.json": {
    method: "get", tags: ["data"], summary: "Aggregate demand for the paid rail: requests, settled, header-only, rejected, by SKU, receipt locale and day. No IPs, wallets or headers are stored.",
    response: { type: "object" }, responseDesc: "Demand aggregates.",
  },
  "/api/platform.json": {
    method: "get", tags: ["discovery"],
    summary: "The platform manifest: every domain this origin answers for and every machine surface it publishes, with protocol, auth and kind.",
    response: { type: "object" }, responseDesc: "Platform manifest (schema atl-platform/1).",
  },
  "/mcp": {
    method: "post", tags: ["agents"],
    summary: "MCP (JSON-RPC 2.0): initialize, tools/list, tools/call. Read-only tools: atl_contribute_contract, atl_pool_status, atl_languages, atl_atlas_search, atl_agent_card, atl_platform.",
    body: { $ref: "#/components/schemas/McpRequest" },
    response: { $ref: "#/components/schemas/McpResponse" }, responseDesc: "JSON-RPC response (202 for notifications).",
  },
  "/openapi.json": {
    method: "get", tags: ["agents"], summary: "This document.",
    response: { type: "object" }, responseDesc: "OpenAPI 3.1 description of the public API.",
  },
};

export function openapiDocument(origin: string = SITE) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [path, op] of Object.entries(OPS)) {
    const responses: Record<string, unknown> = {
      ...ok(op.response || { type: "object" }, op.responseDesc),
      400: { description: "Bad request", content: json(errorSchema) },
      429: { description: "Rate limited", content: json(errorSchema) },
    };
    if (path.startsWith("/api/edge/pool/") && op.method === "post") responses[401] = { description: "Bad worker/token", content: json(errorSchema) };
    if (path === "/api/alpha/route-optimize") responses[402] = { description: "Free tier exhausted; x402 challenge in the body", content: json({ $ref: "#/components/schemas/Error" }) };
    paths[path] = {
      [op.method]: {
        operationId: path.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "").replace(/^api_/, "api_") + "_" + op.method,
        summary: op.summary,
        tags: op.tags,
        ...(op.headers
          ? { parameters: Object.entries(op.headers).map(([name, schema]) => ({ name, in: "header", required: false, ...(schema as Record<string, unknown>) })) }
          : {}),
        ...(op.body ? { requestBody: { required: true, content: json(op.body) } } : {}),
        responses,
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "ArcticTradeLanes.com public API",
      version: "1.0.0",
      summary: "Arctic GIS OSINT atlas, the agent contribution pool and the x402 paid path.",
      license: { name: "Apache-2.0", identifier: "Apache-2.0" },
      contact: { name: "ArcticTradeLanes.com", url: `${SITE}/collaborate` },
    },
    servers: [{ url: origin, description: origin === SITE ? "Production" : "Request origin" }],
    tags: [
      { name: "discovery", description: "Machine-readable entry points (agent card, x402, invitation)." },
      { name: "contribute", description: "Win-win contribution: verified work in, receipt + credits + coverage out." },
      { name: "data", description: "Public data packs." },
      { name: "paid", description: "x402 paid route intelligence (free tier stays)." },
      { name: "agents", description: "Agent tooling: MCP and this description." },
    ],
    paths,
    components: {
      schemas: {
        Error: {
          type: "object",
          properties: { error: { type: "string" }, reason: { type: "string" } },
        },
        PoolSnapshot: {
          type: "object",
          properties: {
            updated: { type: "string", format: "date-time" },
            window_hours: { type: "integer" },
            workers: { type: "integer" },
            tasks: { type: "integer" },
            credits: { type: "integer" },
            bytes: { type: "integer" },
            by_kind: { type: "object", additionalProperties: { type: "object", properties: { tasks: { type: "integer" }, credits: { type: "integer" }, bytes: { type: "integer" } } } },
            top: { type: "array", items: { type: "object", properties: { worker: { type: "string" }, credits: { type: "integer" }, tasks: { type: "integer" } } } },
            integrity: { type: "object", properties: { reports: { type: "integer" }, confirmed: { type: "integer" }, chunks: { type: "array", items: { type: "object" } } } },
          },
        },
        PoolTask: {
          type: "object",
          description: "Self-describing task: id, kind, credits and a guide with the exact output example.",
          properties: {
            id: { type: "string", example: "i18n-leak|ja|2912345" },
            kind: { type: "string", enum: ["asset-hash", "i18n-leak", "pin-bbox"] },
            credits: { type: "integer" },
            guide: {
              type: "object",
              properties: {
                what: { type: "string" }, do: { type: "string" },
                input: { type: "object" }, output_example: { type: "object" }, docs: { type: "string", format: "uri" },
              },
            },
          },
        },
        PoolJoinRequest: {
          type: "object",
          properties: { kind: { type: "string", enum: ["agent", "browser"], default: "browser" } },
        },
        PoolJoinResponse: {
          type: "object",
          properties: {
            worker: { type: "string", pattern: "^[a-f0-9]{16}$" },
            token: { type: "string", pattern: "^[a-f0-9]{32}$" },
            task: { $ref: "#/components/schemas/PoolTask" },
            credits: { type: "object", additionalProperties: { type: "integer" } },
            limits: { type: "object", properties: { hourly_credit_cap: { type: "integer" } } },
            pool: { $ref: "#/components/schemas/PoolSnapshot" },
          },
        },
        PoolNextRequest: {
          type: "object", required: ["worker", "token"],
          properties: { worker: { type: "string" }, token: { type: "string" }, n: { type: "integer", description: "Step index; the picker walks the mixed task list." } },
        },
        PoolNextResponse: {
          type: "object",
          properties: { task: { oneOf: [{ $ref: "#/components/schemas/PoolTask" }, { type: "null" }] }, retry_ms: { type: "integer" } },
        },
        PoolResultRequest: {
          type: "object", required: ["worker", "token", "task_id", "output"],
          properties: {
            worker: { type: "string" }, token: { type: "string" }, task_id: { type: "string" },
            output: { type: "object", description: "Per kind: {sha256,bytes} | {keys} | {count,countries}" },
            ms: { type: "integer", description: "Informational only." },
          },
        },
        PoolResultResponse: {
          type: "object",
          properties: {
            ok: { type: "boolean" }, receipt: { type: "string", example: "atl-1a2b3c4d5e6f7a8b" },
            credits: { type: "integer" }, kind: { type: "string" }, worker_credits_24h: { type: "integer" },
            reason: { type: "string" },
          },
        },
        McpRequest: {
          type: "object", required: ["jsonrpc", "method"],
          properties: {
            jsonrpc: { const: "2.0" }, id: { oneOf: [{ type: "string" }, { type: "integer" }, { type: "null" }] },
            method: { type: "string", example: "tools/list" }, params: { type: "object" },
          },
        },
        McpResponse: {
          type: "object",
          properties: {
            jsonrpc: { const: "2.0" }, id: { oneOf: [{ type: "string" }, { type: "integer" }, { type: "null" }] },
            result: { type: "object" }, error: { type: "object", properties: { code: { type: "integer" }, message: { type: "string" } } },
          },
        },
      },
    },
  };
}
