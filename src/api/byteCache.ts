/**
 * BYTE-CACHE-20261213: precomputed bodies, strong ETags and 304s for the JSON
 * twins. A hit is a header write plus a Buffer slice -- no serialization, no
 * hashing, no feed fetch -- so the hot path stays in the microsecond range.
 * Bodies are gzipped once per refresh; clients that accept gzip get the
 * precompressed bytes instead of a per-request compression pass.
 */
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import type { Context } from "hono";

type Entry = {
  at: number;
  etag: string;
  raw: Uint8Array;
  gzip: Uint8Array;
  type: string;
  status: number;
};

const entries = new Map<string, Entry>();

function etagOf(raw: Uint8Array): string {
  const h = createHash("sha1").update(raw).digest("base64url").slice(0, 16);
  return `"${raw.length.toString(16)}-${h}"`;
}

export async function cachedJson(
  c: Context,
  key: string,
  producer: () => Response | Promise<Response>,
  opts: { maxAge?: number; ttlMs?: number } = {},
): Promise<Response> {
  const maxAge = opts.maxAge ?? 300;
  const ttlMs = opts.ttlMs ?? 60_000;
  const now = Date.now();
  let e = entries.get(key);
  if (!e || now - e.at >= ttlMs) {
    const res = await producer();
    const raw = new Uint8Array(await res.arrayBuffer());
    e = {
      at: now,
      etag: etagOf(raw),
      raw,
      gzip: gzipSync(raw, { level: 9 }),
      type: res.headers.get("content-type") || "application/json; charset=utf-8",
      status: res.status,
    };
    entries.set(key, e);
  }
  const headers: Record<string, string> = {
    "content-type": e.type,
    "cache-control": `public, max-age=${maxAge}, stale-while-revalidate=3600`,
    "access-control-allow-origin": "*",
    etag: e.etag,
    vary: "accept-encoding",
  };
  const inm = c.req.header("if-none-match");
  if (inm && inm.split(/\s*,\s*/).includes(e.etag)) {
    return new Response(null, { status: 304, headers });
  }
  if ((c.req.header("accept-encoding") || "").includes("gzip")) {
    headers["content-encoding"] = "gzip";
    return new Response(e.gzip, { status: e.status, headers });
  }
  return new Response(e.raw, { status: e.status, headers });
}
