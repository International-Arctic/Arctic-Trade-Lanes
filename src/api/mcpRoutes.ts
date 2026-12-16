/**
 * MCP-20261214: a read-only Model Context Protocol server at /mcp.
 *
 * JSON-RPC 2.0 over HTTP (streamable-http style, single JSON response per
 * request). It exposes the atlas and the contribution surface to any agent
 * that speaks MCP -- no key, no account, CORS open:
 *
 *   atl_contribute_contract  the whole contribution contract (channels, task
 *                            schemas, credits, languages, privacy terms)
 *   atl_pool_status          the public 24 h edge-pool snapshot
 *   atl_languages            every served locale with its native name and URLs
 *   atl_atlas_search         search the public atlas GeoJSON by text/layer/country
 *   atl_agent_card           the A2A agent card
 *
 * Nothing here writes: contributing stays on the token flow in
 * src/edge/hardwarePool.ts. GET /mcp is a plain discovery document.
 */
import { Hono, type Context } from "hono";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { agentCardDocument } from "./discoveryRoutes";
import { contributeContract, languageCatalog } from "../edge/poolContract";
import { poolSnapshot } from "../edge/poolCore";
import { canonicalOrigin, platformManifest } from "../platform/registry";

const PROTOCOL = "2025-06-18";
const SUPPORTED_PROTOCOLS = [PROTOCOL, "2025-03-26", "2024-11-05"];
const MAX_BODY = 256 * 1024;
const ORIGIN = "https://arctictradelanes.com";

type JsonRpcId = string | number | null;
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: true; openWorldHint: false };
};

const TOOLS: Tool[] = [
  {
    name: "atl_contribute_contract",
    title: "ATL contribution contract",
    description:
      "Everything an agent needs to contribute to ArcticTradeLanes.com: every channel, the edge-pool task kinds with their exact outputs and credits, quickstart calls, the served languages and the privacy terms. Start here.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "atl_pool_status",
    title: "Edge pool status",
    description: "Public 24-hour snapshot of the edge contribution pool: workers, verified tasks, credits, bytes, per-kind totals and the integrity report.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "atl_languages",
    title: "Served languages",
    description: "Every locale the site serves, with its native name, home/contribute/edge URLs and whether the edge pool issues a translation-QA task for it.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "atl_atlas_search",
    title: "Search the Arctic atlas",
    description: "Search the public Arctic GIS atlas (ports, shipyards, programmes, industry, cities, tankers, icebreakers, rescue, rail, airports, lanes) by free text, layer and/or country. Returns compact records with coordinates for point features.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Free text matched against name, country and id (case-insensitive)." },
        layer: { type: "string", description: "Exact layer, e.g. ports, shipyards, programmes, industry, cities, tankers, icebreakers, rescue, rail, airports, lanes." },
        country: { type: "string", description: "Country name or ISO2 code, e.g. Norway or NO." },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "atl_agent_card",
    title: "A2A agent card",
    description: "The Agent2Agent card: what this agent does, its interfaces and its documentation URL.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "atl_platform",
    title: "Platform manifest",
    description: "The domains this platform answers for and every machine surface it publishes (MCP, OpenAPI, x402, data packs, feeds, health), so a client can map the API without crawling it.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

/* ---------------- atlas search ---------------- */

type AtlasFeature = {
  id?: string;
  properties?: Record<string, unknown>;
  geometry?: { type?: string; coordinates?: unknown };
};
let atlasCache: AtlasFeature[] | null = null;

function atlasFeatures(): AtlasFeature[] {
  if (atlasCache) return atlasCache;
  try {
    const path = fileURLToPath(new URL("../../public/atlas/atlas.geojson", import.meta.url));
    const doc = JSON.parse(readFileSync(path, "utf8")) as { features?: AtlasFeature[] };
    atlasCache = Array.isArray(doc.features) ? doc.features : [];
  } catch {
    atlasCache = [];
  }
  return atlasCache;
}

export function atlasSearch(args: Record<string, unknown>) {
  const q = String(args.query ?? "").trim().toLowerCase();
  const layer = String(args.layer ?? "").trim().toLowerCase();
  const country = String(args.country ?? "").trim().toLowerCase();
  const limit = Math.max(1, Math.min(50, Number.isFinite(Number(args.limit)) ? Number(args.limit) : 10));
  const hits: Record<string, unknown>[] = [];
  let total = 0;
  for (const f of atlasFeatures()) {
    const p = f.properties || {};
    const name = String(p.name ?? "");
    const lay = String(p.layer ?? "");
    const iso2 = String(p.iso2 ?? "");
    const ctry = String(p.country ?? "");
    if (layer && lay.toLowerCase() !== layer) continue;
    if (country && iso2.toLowerCase() !== country && !ctry.toLowerCase().includes(country)) continue;
    if (q) {
      const hay = `${name} ${ctry} ${iso2} ${f.id ?? p.id ?? ""}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    total += 1;
    if (hits.length >= limit) continue;
    const rec: Record<string, unknown> = { id: f.id ?? p.id ?? null, layer: lay, name, country: ctry || null, iso2: iso2 || null };
    const g = f.geometry;
    if (g?.type === "Point" && Array.isArray(g.coordinates)) rec.coordinates = g.coordinates;
    hits.push(rec);
  }
  return { total, returned: hits.length, limit, features: hits };
}

/* ---------------- JSON-RPC ---------------- */

function ok(id: JsonRpcId, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}
function fail(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function toolResult(data: unknown, isError = false) {
  return {
    content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
    isError,
  };
}

function callTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "atl_contribute_contract":
      return toolResult(contributeContract());
    case "atl_pool_status":
      return toolResult(poolSnapshot());
    case "atl_languages":
      return toolResult({ count: languageCatalog().length, languages: languageCatalog() });
    case "atl_atlas_search":
      return toolResult(atlasSearch(args));
    case "atl_agent_card":
      return toolResult(agentCardDocument());
    case "atl_platform":
      return toolResult(platformManifest());
    default:
      return toolResult(`Unknown tool: ${name}. See tools/list.`, true);
  }
}

/** One JSON-RPC message in, one JSON-RPC message (or null for a notification) out. */
export function handleRpc(msg: unknown): Record<string, unknown> | null {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return fail(null, -32600, "Invalid Request");
  const m = msg as Record<string, unknown>;
  const id = (m.id ?? null) as JsonRpcId;
  const method = String(m.method ?? "");
  const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;
  if (m.jsonrpc !== "2.0" || !method) return fail(id, -32600, "Invalid Request");
  if (id === null && method.startsWith("notifications/")) return null;

  switch (method) {
    case "initialize": {
      const asked = String(params.protocolVersion ?? "");
      return ok(id, {
        protocolVersion: SUPPORTED_PROTOCOLS.includes(asked) ? asked : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "arctictradelanes-atlas", title: "ArcticTradeLanes Atlas", version: "1.0.0" },
        instructions:
          "Read-only Arctic GIS and contribution surface. Call atl_contribute_contract first if you intend to contribute; contributing itself is HTTP (POST /api/edge/pool/join, /pool/next, /pool/result).",
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = String(params.name ?? "");
      const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;
      return ok(id, callTool(name, args));
    }
    default:
      return fail(id, -32601, `Method not found: ${method}`);
  }
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version",
} as const;

export const mcpRoutes = new Hono();

mcpRoutes.options("/", (c) => c.body(null, 204, CORS));

mcpRoutes.get("/", (c) => {
  const origin = canonicalOrigin(c.req.header("host"));
  return c.json(
    {
      name: "arctictradelanes-atlas",
      title: "ArcticTradeLanes Atlas MCP",
      description: "Read-only MCP over the Arctic GIS atlas and the agent contribution contract. No key required.",
      transport: { type: "streamable-http", endpoint: `${origin}/mcp`, methods: ["POST"] },
      protocol: SUPPORTED_PROTOCOLS,
      tools: TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description })),
      docs: { contract: `${origin}/api/edge/pool/contract.json`, openapi: `${origin}/openapi.json`, llms: `${origin}/llms.txt`, platform: `${origin}/api/platform.json` },
    },
    200,
    { ...CORS, "cache-control": "public, max-age=300", vary: "Host" },
  );
});

mcpRoutes.post("/", async (c: Context) => {
  if (Number(c.req.header("content-length") || "0") > MAX_BODY) return c.json(fail(null, -32600, "Body too large"), 413, CORS);
  const raw = await c.req.text();
  if (raw.length > MAX_BODY) return c.json(fail(null, -32600, "Body too large"), 413, CORS);
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return c.json(fail(null, -32700, "Parse error"), 400, CORS);
  }
  const out = handleRpc(msg);
  if (!out) return c.body(null, 202, CORS);
  return c.json(out, 200, CORS);
});
