import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.ATL_EDGE_POOL_DIR = mkdtempSync(join(tmpdir(), "atl-platform-"));
const {
  DOMAINS,
  SURFACES,
  DEFAULT_ORIGIN,
  MANIFEST_JSON,
  MANIFEST_ETAG,
  canonicalOrigin,
  platformManifest,
} = await import("../platform/registry");
const { mcpRoutes } = await import("./mcpRoutes");

const ROOT = new URL("../../", import.meta.url).pathname;
const serverSource = readFileSync(join(ROOT, "server.ts"), "utf8");

/**
 * A surface is honest only if the running server can actually answer it.
 *
 * Direct routes and static files are matched literally; a path served by a
 * mounted sub-router is resolved through server.ts's `app.route(prefix, name)`
 * plus the import that names that router, then matched inside that module.
 */
const MOUNTS = [...serverSource.matchAll(/app\.route\("([^"]+)",\s*([A-Za-z0-9_]+)\)/g)].map((m) => ({
  prefix: m[1] === "/" ? "" : m[1],
  router: m[2],
}));
const IMPORT_FILES = new Map();
for (const m of serverSource.matchAll(/import\s+(?:\{\s*([A-Za-z0-9_]+)\s*\}|([A-Za-z0-9_]+))\s+from\s+"([^"]+)"/g)) {
  IMPORT_FILES.set(m[1] || m[2], m[3]);
}

function subRouterAnswers(path) {
  for (const { prefix, router } of MOUNTS) {
    if (!path.startsWith(prefix) || path.length === prefix.length) continue;
    const rest = path.slice(prefix.length);
    const file = IMPORT_FILES.get(router);
    if (!file) continue;
    const abs = join(ROOT, file.endsWith(".ts") || file.endsWith(".mjs") ? file : `${file}.ts`);
    if (!existsSync(abs)) continue;
    const mod = readFileSync(abs, "utf8");
    if (mod.includes(`"${rest}"`) || mod.includes(`"${rest.replace(/^\//, "")}"`)) return true;
  }
  return false;
}

function reachable(surface) {
  if (surface.path === "/mcp") return serverSource.includes('app.route("/mcp"');
  if (/^\/rss\.xml$/.test(surface.path)) return /\(rss\|atom\|mrss\)/.test(serverSource);
  if (serverSource.includes(`"${surface.path}"`)) return true;
  if (subRouterAnswers(surface.path)) return true;
  return existsSync(join(ROOT, "public", surface.path));
}

describe("platform registry", () => {
  test("the manifest is a small, stable JSON document", () => {
    const doc = JSON.parse(MANIFEST_JSON);
    expect(doc.schema).toBe("atl-platform/1");
    expect(doc.origin).toBe(DEFAULT_ORIGIN);
    expect(doc.counts).toEqual({ domains: DOMAINS.length, surfaces: SURFACES.length });
    expect(doc.extend.system).toContain("SURFACES");
    expect(doc.extend.domain).toContain("canonicalOrigin");
    expect(Buffer.byteLength(MANIFEST_JSON)).toBeLessThan(32 * 1024);
    expect(MANIFEST_ETAG).toMatch(/^"[A-Za-z0-9_-]{27}"$/);
    expect(platformManifest().counts).toEqual(doc.counts);
  });

  test("ids are unique and paths are absolute", () => {
    const ids = [...DOMAINS.map((d) => `domain:${d.id}`), ...SURFACES.map((s) => `surface:${s.id}`)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SURFACES) expect(s.path.startsWith("/")).toBe(true);
  });

  test("every registered surface is routed or served", () => {
    const missing = SURFACES.filter((s) => !reachable(s)).map((s) => s.path);
    expect(missing).toEqual([]);
  });

  test("every mcp_tool is actually exposed by the MCP server", async () => {
    const res = await mcpRoutes.request("/", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const names = (await res.json()).result.tools.map((t) => t.name);
    const declared = SURFACES.filter((s) => s.mcp_tool).map((s) => s.mcp_tool);
    expect(declared.length).toBeGreaterThan(0);
    expect(declared.filter((n) => !names.includes(n))).toEqual([]);
  });

  test("the manifest is itself an MCP tool result", async () => {
    const res = await mcpRoutes.request("/", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "atl_platform", arguments: {} } }),
    });
    const out = await res.json();
    expect(out.result.isError).toBeFalsy();
    const text = out.result.content[0].text;
    expect(JSON.parse(text).counts).toEqual(platformManifest().counts);
  });

  test("the OpenAPI document describes the manifest and follows the request origin", async () => {
    const { openapiDocument } = await import("./openapi");
    const doc = openapiDocument("https://mirror.example");
    expect(doc.paths["/api/platform.json"].get).toBeDefined();
    expect(doc.servers[0].url).toBe("https://mirror.example");
    expect(openapiDocument().servers[0].url).toBe(DEFAULT_ORIGIN);
  });

  test("canonicalOrigin resolves the allowlist and never trusts an unknown host", () => {
    expect(canonicalOrigin("arctictradelanes.com")).toBe("https://arctictradelanes.com");
    expect(canonicalOrigin("www.arctictradelanes.com")).toBe("https://arctictradelanes.com");
    expect(canonicalOrigin("UNICORNSMAP.COM:443")).toBe("https://unicornsmap.com");
    expect(canonicalOrigin("arctictradelanes.com.")).toBe("https://arctictradelanes.com");
    expect(canonicalOrigin("evil.example")).toBe(DEFAULT_ORIGIN);
    expect(canonicalOrigin("")).toBe(DEFAULT_ORIGIN);
    expect(canonicalOrigin(null)).toBe(DEFAULT_ORIGIN);
    expect(canonicalOrigin(undefined)).toBe(DEFAULT_ORIGIN);
  });

  test("the MCP discovery document follows the request Host", async () => {
    const res = await mcpRoutes.request("/", { headers: { host: "unicornsmap.com" } });
    const doc = await res.json();
    expect(doc.transport.endpoint).toBe("https://unicornsmap.com/mcp");
    expect(res.headers.get("vary")).toBe("Host");
  });
});
