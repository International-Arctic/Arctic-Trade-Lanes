import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.ATL_EDGE_POOL_DIR = mkdtempSync(join(tmpdir(), "atl-mcp-"));
const { mcpRoutes } = await import("./mcpRoutes");
const { HOME_LOCALES } = await import("../home/homeExtras");

async function rpc(body) {
  const res = await mcpRoutes.request("/", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe("MCP server at /mcp", () => {
  test("GET is a discovery document with the transport and the tools", async () => {
    const res = await mcpRoutes.request("/");
    expect(res.status).toBe(200);
    const doc = await res.json();
    expect(doc.transport.endpoint).toBe("https://arctictradelanes.com/mcp");
    expect(doc.tools.map((t) => t.name)).toContain("atl_contribute_contract");
    expect(doc.tools.map((t) => t.name)).toContain("atl_atlas_search");
  });

  test("initialize negotiates a known protocol and a notification gets 202", async () => {
    const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });
    expect(init.status).toBe(200);
    expect(init.body.result.protocolVersion).toBe("2025-06-18");
    expect(init.body.result.capabilities.tools).toBeTruthy();
    const old = await rpc({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } });
    expect(old.body.result.protocolVersion).toBe("2025-06-18");
    const note = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(note.status).toBe(202);
    expect(note.body).toBeNull();
  });

  test("tools/list exposes exactly the read-only tools", async () => {
    const { body } = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/list" });
    const names = body.result.tools.map((t) => t.name).sort();
    expect(names).toEqual(["atl_agent_card", "atl_atlas_search", "atl_contribute_contract", "atl_languages", "atl_platform", "atl_pool_status"]);
    for (const t of body.result.tools) {
      expect(t.annotations.readOnlyHint).toBe(true);
      expect(t.inputSchema.type).toBe("object");
    }
  });

  test("atl_languages answers with every served locale", async () => {
    const { body } = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "atl_languages", arguments: {} } });
    const payload = JSON.parse(body.result.content[0].text);
    expect(payload.count).toBe(HOME_LOCALES.length);
    expect(payload.languages.find((l) => l.code === "ar").native).toBe("العربية");
  });

  test("atl_atlas_search filters by layer and caps the limit", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0", id: 5, method: "tools/call",
      params: { name: "atl_atlas_search", arguments: { layer: "ports", limit: 3 } },
    });
    const payload = JSON.parse(body.result.content[0].text);
    expect(payload.returned).toBe(3);
    expect(payload.total).toBeGreaterThan(3);
    for (const f of payload.features) expect(f.layer).toBe("ports");
    const none = await rpc({
      jsonrpc: "2.0", id: 6, method: "tools/call",
      params: { name: "atl_atlas_search", arguments: { query: "zzz-no-such-place-zzz" } },
    });
    expect(JSON.parse(none.body.result.content[0].text).total).toBe(0);
  });

  test("an unknown method and an unknown tool are reported, not thrown", async () => {
    const bad = await rpc({ jsonrpc: "2.0", id: 7, method: "does/not/exist" });
    expect(bad.body.error.code).toBe(-32601);
    const tool = await rpc({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "nope", arguments: {} } });
    expect(tool.body.result.isError).toBe(true);
    const parse = await mcpRoutes.request("/", { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
    expect(parse.status).toBe(400);
    expect((await parse.json()).error.code).toBe(-32700);
  });
});
