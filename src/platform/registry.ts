/**
 * PLATFORM-20261216: one registry for the domains this origin answers for and
 * the machine surfaces it publishes.
 *
 * Why a registry instead of prose: connecting a new system or domain used to
 * mean editing the MCP tool list, the OpenAPI document, the /agents cards and
 * llms.txt by hand, each with its own chance of drifting. Now the facts live
 * here once and are read by /api/platform.json, the MCP tool `atl_platform`,
 * the OpenAPI server list and the /agents page. Adding a surface is one entry
 * plus its route; adding a domain is one entry plus DNS.
 *
 * Nothing here performs I/O. The manifest is serialised once at module load,
 * so serving it is a string write plus a precomputed ETag comparison.
 */
import { createHash } from "node:crypto";

export type DomainRole = "canonical" | "alias" | "peer";
export type SurfaceProtocol = "https-json" | "https-geojson" | "mcp-jsonrpc" | "rss" | "text";
export type SurfaceAuth = "none" | "token" | "x402";
export type SurfaceKind = "self" | "mcp" | "discovery" | "data" | "contribute" | "paid" | "syndication";

export type Domain = {
  id: string;
  host: string;
  role: DomainRole;
  origin: string;
  status: "live";
  redirect?: string;
  note: string;
};

export type Surface = {
  id: string;
  path: string;
  title: string;
  protocol: SurfaceProtocol;
  auth: SurfaceAuth;
  kind: SurfaceKind;
  mcp_tool?: string;
  note?: string;
};

export const DEFAULT_ORIGIN = "https://arctictradelanes.com";
export const MANIFEST_UPDATED = "2026-12-16";

export const DOMAINS: readonly Domain[] = Object.freeze([
  {
    id: "atl",
    host: "arctictradelanes.com",
    role: "canonical",
    origin: "https://arctictradelanes.com",
    status: "live",
    note: "The Arctic GIS OSINT atlas. Every canonical URL on the site uses this origin.",
  },
  {
    id: "atl-www",
    host: "www.arctictradelanes.com",
    role: "alias",
    origin: "https://arctictradelanes.com",
    status: "live",
    redirect: "https://arctictradelanes.com",
    note: "301 to the apex. Never canonical, never a separate indexable copy.",
  },
  {
    id: "um",
    host: "unicornsmap.com",
    role: "peer",
    origin: "https://unicornsmap.com",
    status: "live",
    note: "UnicornsMap $UM-Radar, the people-and-events network ATLAS pages link to do-follow.",
  },
]);

export const SURFACES: readonly Surface[] = Object.freeze([
  {
    id: "platform",
    path: "/api/platform.json",
    title: "Platform manifest",
    protocol: "https-json",
    auth: "none",
    kind: "self",
    mcp_tool: "atl_platform",
    note: "This document: domains, surfaces, counts and how to register a new one.",
  },
  {
    id: "mcp",
    path: "/mcp",
    title: "MCP server (JSON-RPC 2.0 over HTTP)",
    protocol: "mcp-jsonrpc",
    auth: "none",
    kind: "mcp",
    note: "Read-only tools. POST for JSON-RPC, GET for the discovery document.",
  },
  {
    id: "openapi",
    path: "/openapi.json",
    title: "OpenAPI 3.1 description",
    protocol: "https-json",
    auth: "none",
    kind: "discovery",
    note: "The public API as one document, so a client can be generated instead of guessed.",
  },
  {
    id: "agent-card",
    path: "/.well-known/agent-card.json",
    title: "A2A agent card",
    protocol: "https-json",
    auth: "none",
    kind: "discovery",
    mcp_tool: "atl_agent_card",
  },
  {
    id: "agent-invite",
    path: "/.well-known/agent-invite.json",
    title: "Agent invitation manifest",
    protocol: "https-json",
    auth: "none",
    kind: "discovery",
  },
  {
    id: "agent-contribute",
    path: "/.well-known/agent-contribute.json",
    title: "Contribution contract (well-known copy)",
    protocol: "https-json",
    auth: "none",
    kind: "contribute",
    mcp_tool: "atl_contribute_contract",
  },
  {
    id: "x402",
    path: "/.well-known/x402.json",
    title: "x402 discovery (payment rails and per-call price)",
    protocol: "https-json",
    auth: "none",
    kind: "paid",
  },
  {
    id: "pool",
    path: "/api/edge/pool.json",
    title: "Edge contribution pool, public 24 h snapshot",
    protocol: "https-json",
    auth: "none",
    kind: "contribute",
    mcp_tool: "atl_pool_status",
  },
  {
    id: "pool-contract",
    path: "/api/edge/pool/contract.json",
    title: "Contribution contract, generated live from the pool",
    protocol: "https-json",
    auth: "none",
    kind: "contribute",
    mcp_tool: "atl_contribute_contract",
  },
  {
    id: "atlas",
    path: "/atlas/atlas.geojson",
    title: "Arctic atlas GeoJSON",
    protocol: "https-geojson",
    auth: "none",
    kind: "data",
    mcp_tool: "atl_atlas_search",
    note: "Also served as .4326, .3996 and .wgs84; the manifest at /atlas/atlas.manifest.json.",
  },
  {
    id: "gis-sources",
    path: "/api/gis-sources.json",
    title: "Arctic GIS source registry",
    protocol: "https-json",
    auth: "none",
    kind: "data",
    note: "49 free Arctic spatial-data sources with access tier, licence class and Russia-coverage semantics.",
  },
  {
    id: "sovereign-ai",
    path: "/api/sovereign-ai.json",
    title: "Sovereign AI programme registry",
    protocol: "https-json",
    auth: "none",
    kind: "data",
  },
  {
    id: "space",
    path: "/api/arctic-space.json",
    title: "Arctic space layer (assets, networks, geometry)",
    protocol: "https-json",
    auth: "none",
    kind: "data",
  },
  {
    id: "space-geo",
    path: "/api/arctic-space.geojson",
    title: "Arctic space layer as GeoJSON",
    protocol: "https-geojson",
    auth: "none",
    kind: "data",
  },
  {
    id: "onchain",
    path: "/api/onchain.json",
    title: "Public on-chain register",
    protocol: "https-json",
    auth: "none",
    kind: "data",
  },
  {
    id: "agentic-network",
    path: "/api/agentic-network.json",
    title: "Invited agentic OSS project registry",
    protocol: "https-json",
    auth: "none",
    kind: "data",
  },
  {
    id: "llms",
    path: "/llms.txt",
    title: "llms.txt site guide",
    protocol: "text",
    auth: "none",
    kind: "discovery",
  },
  {
    id: "rss",
    path: "/rss.xml",
    title: "RSS feed (also /atom.xml, /mrss.xml and per-locale editions)",
    protocol: "rss",
    auth: "none",
    kind: "syndication",
  },
  {
    id: "alpha-status",
    path: "/api/alpha/status",
    title: "Route-optimize alpha status",
    protocol: "https-json",
    auth: "none",
    kind: "paid",
    note: "The paid route is POST /api/alpha/route-optimize: x402 or 10 free runs per day per IP.",
  },
  {
    id: "health",
    path: "/api/health",
    title: "Health check",
    protocol: "https-json",
    auth: "none",
    kind: "self",
  },
]);

const ORIGIN_BY_HOST = new Map(DOMAINS.map((d) => [d.host, d.origin] as const));

/**
 * Resolve the canonical origin for a request Host, from the allowlist above.
 *
 * An unknown or absent Host always falls back to the production apex, so a
 * spoofed header can never inject an origin into a canonical URL, the OpenAPI
 * server list or the MCP discovery document.
 */
export function canonicalOrigin(host?: string | null): string {
  if (!host) return DEFAULT_ORIGIN;
  const h = host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return ORIGIN_BY_HOST.get(h) ?? DEFAULT_ORIGIN;
}

export function platformManifest() {
  return {
    schema: "atl-platform/1",
    updated: MANIFEST_UPDATED,
    origin: DEFAULT_ORIGIN,
    domains: DOMAINS,
    surfaces: SURFACES,
    counts: { domains: DOMAINS.length, surfaces: SURFACES.length },
    extend: {
      system:
        "Add the route in server.ts, then one SURFACES entry here (with mcp_tool if the MCP server should expose it). /api/platform.json, /mcp tools/list and /openapi.json read this module, so the new surface is discoverable everywhere at once.",
      domain:
        "Point DNS at the service, then add one DOMAINS entry (role alias + redirect for a www-style host). canonicalOrigin() picks it up for the machine documents without a code change elsewhere.",
      rule: "An entry is only added after the URL answers 200 in production; the registry never lists a planned surface as live.",
    },
  };
}

const MANIFEST = platformManifest();
export const MANIFEST_JSON = JSON.stringify(MANIFEST);
export const MANIFEST_ETAG = `"${createHash("sha1").update(MANIFEST_JSON).digest("base64url").slice(0, 27)}"`;
