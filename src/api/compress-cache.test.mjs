import { describe, expect, test } from "bun:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { Hono } from "hono";
import { atlCompress } from "./perfMiddleware";

const big = (ch) => `<p>${ch.repeat(4096)}</p>`;

function makeApp() {
  const app = new Hono();
  app.use("*", atlCompress());
  app.get("/doc/:id", (c) =>
    c.html(c.req.param("id") === "a" ? big("alpha ") : big("beta ")),
  );
  return app;
}

async function get(app, path, acceptEncoding) {
  const res = await app.request(path, { headers: { "accept-encoding": acceptEncoding } });
  const bytes = new Uint8Array(await res.arrayBuffer());
  return { res, bytes };
}

describe("atlCompress encoded-body cache", () => {
  test("repeat requests are br-compressed and byte-identical", async () => {
    const app = makeApp();
    const first = await get(app, "/doc/a", "br");
    const second = await get(app, "/doc/a", "br");
    expect(first.res.headers.get("content-encoding")).toBe("br");
    expect(second.res.headers.get("content-encoding")).toBe("br");
    expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true);
    expect(brotliDecompressSync(second.bytes).toString()).toBe(big("alpha "));
    expect(Number(second.res.headers.get("content-length"))).toBe(second.bytes.byteLength);
  });

  test("a different body never gets the cached bytes", async () => {
    const app = makeApp();
    await get(app, "/doc/a", "br");
    const other = await get(app, "/doc/b", "br");
    expect(brotliDecompressSync(other.bytes).toString()).toBe(big("beta "));
  });

  test("gzip-only clients get valid gzip of the same body", async () => {
    const app = makeApp();
    await get(app, "/doc/a", "br");
    const gz = await get(app, "/doc/a", "gzip");
    expect(gz.res.headers.get("content-encoding")).toBe("gzip");
    expect(gunzipSync(gz.bytes).toString()).toBe(big("alpha "));
  });

  test("no accept-encoding means identity, untouched", async () => {
    const app = makeApp();
    const plain = await get(app, "/doc/a", "");
    expect(plain.res.headers.get("content-encoding")).toBeNull();
    expect(new TextDecoder().decode(plain.bytes)).toBe(big("alpha "));
  });
});
