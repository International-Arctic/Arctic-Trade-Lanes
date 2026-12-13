/**
 * ATL edge core (2026-12-12) -- the shared, dependency-free substrate for
 * local-first intelligence on ArcticTradeLanes.com and the other $ATL/$UM
 * properties.
 *
 * It runs unchanged in three places:
 *   - the browser (loaded as an ES module by /edge/edge-client.js)
 *   - Bun/Node (unit tests, scripts, server-side helpers)
 *   - any OpenAI-compatible local engine host (it only shapes requests)
 *
 * Design rules:
 *   - no network calls in this file; transports live in the caller
 *   - no model weights, no tokens, no secrets
 *   - every capability is optional and degrades to a smaller local path
 */

export const EDGE_CORE_VERSION = "edge-core/1";
/* ------------------------------------------------------------------ */
/* Contributor tiers -- recognition ladder over verified credits        */
/* ------------------------------------------------------------------ */

/**
 * Credits are recognition, not money; the ladder only names a level. The
 * browser totals are lifetime-per-browser, so a tier is always a floor.
 */
export const EDGE_TIERS = [
  { id: "explorer", min: 0, label: "Explorer" },
  { id: "navigator", min: 50, label: "Navigator" },
  { id: "quartermaster", min: 250, label: "Quartermaster" },
  { id: "icebreaker", min: 1000, label: "Icebreaker" },
  { id: "pole-star", min: 5000, label: "Pole Star" },
];

/** Current tier for a credit count plus the distance to the next one. */
export function edgeTier(credits) {
  const n = Math.max(0, Number(credits) || 0);
  let cur = EDGE_TIERS[0];
  for (const t of EDGE_TIERS) if (n >= t.min) cur = t;
  const next = EDGE_TIERS.find((t) => t.min > n) || null;
  return {
    ...cur,
    credits: n,
    next: next ? { id: next.id, label: next.label, min: next.min, need: next.min - n } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Capability detection                                                */
/* ------------------------------------------------------------------ */

/**
 * Probe the device. Never throws: an absent API is just a false flag.
 * `navigator.deviceMemory` is capped at 8 by browsers on purpose, so the
 * tier it produces is a floor, not the real RAM.
 */
export function detectCapabilities(env = globalThis) {
  const nav = env.navigator || {};
  const conn = nav.connection || {};
  const mem = typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : null;
  const webgpu = !!nav.gpu;
  const wasm = typeof env.WebAssembly === "object";
  const storageEstimate = typeof nav.storage?.estimate === "function";
  const saveData = !!conn.saveData;
  const online = nav.onLine !== false;
  const effectiveType = conn.effectiveType || null;

  const reasons = [];
  let tier = "phone";
  if (mem === null) reasons.push("device-memory-unavailable");
  if (saveData) reasons.push("save-data");
  if (mem !== null && mem <= 2) tier = "phone-lite", reasons.push("low-memory");
  if (mem === null || mem >= 4) tier = "phone";
  if (mem !== null && mem >= 8 && (cores === null || cores >= 6)) tier = "laptop";
  if (mem !== null && mem >= 8 && cores !== null && cores >= 8) tier = "hub";
  if (!webgpu) reasons.push("no-webgpu");
  if (!wasm) reasons.push("no-wasm");

  return {
    webgpu,
    wasm,
    memoryGB: mem,
    cores,
    saveData,
    online,
    effectiveType,
    storageEstimate,
    tier,
    reasons,
    probedAt: new Date().toISOString(),
  };
}

/**
 * Pick the largest model tier the device can plausibly run.
 * `ladder` is the manifest's array: [{ tier, minMemoryGB, model: {...} }].
 * Unknown memory -> the smallest tier (fail safe, never the largest).
 */
export function chooseModel(caps, ladder) {
  const rows = Array.isArray(ladder) ? [...ladder].sort((a, b) => (a.minMemoryGB || 0) - (b.minMemoryGB || 0)) : [];
  if (!rows.length) return { tier: "none", model: null, why: ["empty-ladder"] };
  const mem = typeof caps?.memoryGB === "number" ? caps.memoryGB : 0;
  const why = [];
  let idx = 0;
  rows.forEach((row, i) => { if (mem >= (row.minMemoryGB || 0)) idx = i; });
  if (caps?.saveData && idx > 0) {
    idx -= 1;
    why.push("save-data: one tier down to keep the download small");
  }
  const chosen = rows[idx];
  if (!caps?.webgpu) why.push("no-webgpu: cpu/gguf path only");
  why.push(`memory-floor ${mem || "unknown"}GB -> ${chosen.tier}`);
  return { tier: chosen.tier, model: chosen.model || null, why };
}

/* ------------------------------------------------------------------ */
/* Text processing                                                     */
/* ------------------------------------------------------------------ */

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu;
const NUMERIC_RE = /^\p{N}+([.,]\p{N}+)+$/u;

/** "5.00" -> "5","00" so a query for "5 USDC" still matches the price token. */
function pushToken(out, w) {
  if (NUMERIC_RE.test(w)) {
    for (const part of w.split(/[.,]/)) if (part) out.push(part);
  } else {
    out.push(w);
  }
}
const CJK_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

let segmenter = null;
function getSegmenter() {
  if (segmenter !== null) return segmenter;
  try {
    segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "word" }) : false;
  } catch {
    segmenter = false;
  }
  return segmenter;
}

/**
 * Unicode-aware tokenizer. Uses Intl.Segmenter when present (it segments
 * Chinese/Japanese without spaces); otherwise falls back to a regex and
 * adds CJK bigrams so a query still matches inside a run of ideographs.
 */
export function tokenize(text) {
  const s = String(text ?? "").normalize("NFKC").toLowerCase();
  const out = [];
  const seg = getSegmenter();
  if (seg) {
    for (const part of seg.segment(s)) {
      if (!part.isWordLike) continue;
      const w = part.segment.trim();
      if (w) pushToken(out, w);
    }
  } else {
    for (const m of s.matchAll(WORD_RE)) pushToken(out, m[0]);
  }
  // Dotted numerics ("5.00") split into their parts so prices match.
  for (let i = 0; i < out.length; i++) {
    const w = out[i];
    if (/^\p{N}+(?:\.\p{N}+)+$/u.test(w)) {
      out.splice(i, 1, ...w.split("."));
      i += w.split(".").length - 1;
    }
  }
  // CJK bigrams for recall when the segmenter is missing or returns long runs.
  for (const m of s.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu)) {
    const run = [...m[0]];
    if (run.length === 1) { if (CJK_RE.test(run[0])) out.push(run[0]); continue; }
    for (let i = 0; i < run.length - 1; i++) out.push(run[i] + run[i + 1]);
  }
  return out;
}

/**
 * Split text into overlapping chunks on paragraph, then sentence, then
 * hard boundaries. Returns [{ id, text, start }].
 */
export function chunkText(text, { maxChars = 900, overlap = 120 } = {}) {
  const src = String(text ?? "");
  const chunks = [];
  let start = 0;
  let i = 0;
  while (start < src.length) {
    let end = Math.min(start + maxChars, src.length);
    if (end < src.length) {
      const window = src.slice(start, end);
      const cut = Math.max(window.lastIndexOf("\n\n"), window.lastIndexOf(". "), window.lastIndexOf("。"), window.lastIndexOf("！"), window.lastIndexOf("？"));
      if (cut > maxChars * 0.4) end = start + cut + 1;
    }
    const piece = src.slice(start, end).trim();
    if (piece) chunks.push({ id: `c${i++}`, text: piece, start });
    if (end >= src.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

/* ------------------------------------------------------------------ */
/* Local retrieval (BM25)                                              */
/* ------------------------------------------------------------------ */

/**
 * Okapi BM25 over in-memory documents. Serialisable, so a browser can
 * persist the built index in IndexedDB and skip re-tokenising on reload.
 */
export class BM25Index {
  constructor({ k1 = 1.2, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.docs = []; // { id, text, meta, len, tf: Map }
    this.df = new Map();
    this.totalLen = 0;
  }

  add(docs) {
    for (const doc of docs) {
      const toks = tokenize(`${doc.title || ""} ${doc.text || ""}`);
      if (!toks.length) continue;
      const tf = new Map();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
      this.docs.push({ id: String(doc.id), text: doc.text || "", meta: doc.meta || null, len: toks.length, tf });
      this.totalLen += toks.length;
    }
    return this;
  }

  get size() {
    return this.docs.length;
  }

  get avgdl() {
    return this.docs.length ? this.totalLen / this.docs.length : 0;
  }

  search(query, { k = 8 } = {}) {
    const q = [...new Set(tokenize(query))];
    if (!q.length || !this.docs.length) return [];
    const n = this.docs.length;
    const avg = this.avgdl || 1;
    const scored = [];
    for (const doc of this.docs) {
      let score = 0;
      for (const term of q) {
        const tf = doc.tf.get(term) || 0;
        if (!tf) continue;
        const df = this.df.get(term) || 0;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        score += idf * ((tf * (this.k1 + 1)) / (tf + this.k1 * (1 - this.b + this.b * (doc.len / avg))));
      }
      if (score > 0) scored.push({ id: doc.id, score, text: doc.text, meta: doc.meta });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, k);
  }

  toJSON() {
    return {
      v: 1,
      k1: this.k1,
      b: this.b,
      totalLen: this.totalLen,
      docs: this.docs.map((d) => ({ id: d.id, text: d.text, meta: d.meta, len: d.len, tf: [...d.tf] })),
    };
  }

  static fromJSON(json) {
    const idx = new BM25Index({ k1: json.k1, b: json.b });
    idx.totalLen = json.totalLen || 0;
    for (const d of json.docs || []) {
      idx.docs.push({ id: d.id, text: d.text, meta: d.meta, len: d.len, tf: new Map(d.tf) });
      for (const t of d.tf) idx.df.set(t[0], (idx.df.get(t[0]) || 0) + 1);
    }
    return idx;
  }
}

/* ------------------------------------------------------------------ */
/* OpenAI-compatible request shaping                                   */
/* ------------------------------------------------------------------ */

export function chatRequest({ model = "local", messages, tools, temperature = 0.2, stream = false, maxTokens } = {}) {
  const body = { model, messages: Array.isArray(messages) ? messages : [], temperature, stream };
  if (tools?.length) body.tools = tools;
  if (maxTokens) body.max_tokens = maxTokens;
  return body;
}

export function chatText(json) {
  const choice = json?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => p?.text || "").join("");
  return "";
}

export function toolCalls(json) {
  const calls = json?.choices?.[0]?.message?.tool_calls;
  return Array.isArray(calls) ? calls : [];
}

/* ------------------------------------------------------------------ */
/* x402 header helpers (format only -- settlement stays on the rail)    */
/* ------------------------------------------------------------------ */

export function x402Header({ payTo, amount }) {
  if (!payTo || !/^0x[0-9a-fA-F]{40}$/.test(payTo)) throw new Error("x402: payTo must be a 0x address");
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) throw new Error("x402: amount must be a positive number");
  return `x402:${payTo}:${n}`;
}

export function parseX402Header(value) {
  const m = /^x402:(0x[0-9a-fA-F]{40}):([0-9]+(?:\.[0-9]+)?)$/.exec(String(value || "").trim());
  return m ? { scheme: "x402", payTo: m[1], amount: Number(m[2]) } : null;
}

/* ------------------------------------------------------------------ */
/* Capability-aware router                                             */
/* ------------------------------------------------------------------ */

/**
 * Routes one request across the edge ladder:
 *   local (this device) -> household (LAN peer) -> swarm (browser peers)
 *   -> depin (Bittensor/Depined-style) -> provider (OpenAI-compatible API)
 *
 * Policy:
 *   - privacy "local-only": only locality "device"
 *   - privacy "private": device + household
 *   - privacy "balanced": the full ladder
 *   - a paid provider is only called when the request sets allowPaid
 *   - a provider that throws is skipped; the next one is tried
 */
export class EdgeRouter {
  constructor({ order = ["local", "household", "swarm", "depin", "provider"], privacy = "balanced", onEvent } = {}) {
    this.order = order;
    this.privacy = privacy;
    this.onEvent = onEvent || (() => {});
    this.providers = new Map();
  }

  /** register(name, provider) or register({ name, locality, call, ... }). */
  register(nameOrProvider, maybeProvider = {}) {
    const provider = typeof nameOrProvider === "string" ? { ...maybeProvider, name: nameOrProvider } : { ...nameOrProvider };
    if (!provider.name || typeof provider.call !== "function") throw new Error("provider needs a name and a call()");
    const available = provider.isAvailable || provider.available || (() => true);
    this.providers.set(provider.name, { locality: "device", paid: false, ...provider, isAvailable: available });
    return this;
  }

  allowed(provider, { privacy, allowPaid }) {
    const p = privacy || this.privacy;
    if (p === "local-only" && provider.locality !== "device") return false;
    if (p === "private" && provider.locality === "swarm") return false;
    if (provider.paid && !allowPaid) return false;
    return provider.isAvailable() !== false;
  }

  async route(request, { privacy, allowPaid = false } = {}) {
    const attempts = [];
    allowPaid = allowPaid || request?.allowPaid === true;
    const ALIAS = { device: "local", lan: "household", browser: "swarm", cloud: "provider" };
    const rank = (locality) => {
      const key = ALIAS[locality] || locality;
      const i = this.order.indexOf(key);
      return i === -1 ? this.order.length : i;
    };
    const queue = [...this.providers.values()].sort((a, b) => rank(a.locality) - rank(b.locality));
    for (const provider of queue) {
      const name = provider.name;
      if (!this.allowed(provider, { privacy, allowPaid })) continue;
      try {
        const response = await provider.call(request);
        attempts.push({ name, ok: true });
        this.onEvent({ type: "route", provider: name, ok: true });
        return { provider: name, response, attempts };
      } catch (err) {
        attempts.push({ name, ok: false, error: String(err?.message || err) });
        this.onEvent({ type: "route", provider: name, ok: false, error: String(err?.message || err) });
      }
    }
    return { provider: null, response: null, attempts, error: "no available provider" };
  }
}

/* ------------------------------------------------------------------ */
/* Tool registry                                                       */
/* ------------------------------------------------------------------ */

/**
 * Reusable tool definitions with an OpenAI-compatible schema surface.
 * `parameters` is the JSON-schema subset {type:"object", properties, required}.
 * Traces stay in memory (bounded) so an orchestrator can replay them.
 */
export class ToolRegistry {
  constructor({ maxTraces = 100 } = {}) {
    this.tools = new Map();
    this.traceLog = [];
    this.maxTraces = maxTraces;
  }

  register({ name, description, parameters = { type: "object", properties: {} }, handler }) {
    if (!name || typeof handler !== "function") throw new Error("tool needs a name and a handler");
    this.tools.set(name, { name, description: description || "", parameters, handler });
    return this;
  }

  get(name) {
    return this.tools.get(name) || null;
  }

  list() {
    return [...this.tools.values()].map(({ name, description }) => ({ name, description }));
  }

  schemas() {
    return [...this.tools.values()].map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
  }

  traces() {
    return [...this.traceLog];
  }

  /** LLM tool calls often send numbers as strings; coerce before validating. */
  coerce(name, args = {}) {
    const tool = this.tools.get(name);
    const out = { ...args };
    for (const [key, schema] of Object.entries(tool?.parameters?.properties || {})) {
      const v = out[key];
      if (typeof v !== "string" || v.trim() === "") continue;
      if (schema?.type === "number" && Number.isFinite(Number(v))) out[key] = Number(v);
      if (schema?.type === "integer" && Number.isInteger(Number(v))) out[key] = Number(v);
      if (schema?.type === "boolean" && (v === "true" || v === "false")) out[key] = v === "true";
    }
    return out;
  }

  validate(name, args = {}) {
    const tool = this.tools.get(name);
    if (!tool) return `unknown tool: ${name}`;
    const required = tool.parameters?.required || [];
    for (const key of required) if (args[key] === undefined || args[key] === null) return `missing required argument: ${key}`;
    for (const [key, schema] of Object.entries(tool.parameters?.properties || {})) {
      if (args[key] === undefined || args[key] === null) continue;
      const type = schema?.type;
      const ok = type === "string" ? typeof args[key] === "string"
        : type === "number" ? typeof args[key] === "number" && Number.isFinite(args[key])
        : type === "integer" ? Number.isInteger(args[key])
        : type === "boolean" ? typeof args[key] === "boolean"
        : type === "array" ? Array.isArray(args[key])
        : type === "object" ? typeof args[key] === "object" && !Array.isArray(args[key])
        : true;
      if (!ok) return `argument ${key} must be ${type}`;
    }
    return null;
  }

  async call(name, args = {}, ctx = {}) {
    const started = Date.now();
    const tool = this.tools.get(name);
    if (tool) {
      for (const [key, schema] of Object.entries(tool.parameters?.properties || {})) {
        const v = args[key];
        if (typeof v !== "string" || !v.trim()) continue;
        if (schema?.type === "number" && Number.isFinite(Number(v))) args[key] = Number(v);
        if (schema?.type === "integer" && Number.isInteger(Number(v))) args[key] = Number(v);
      }
    }
    const invalid = this.validate(name, args);
    if (invalid) {
      this.trace({ name, args, ok: false, error: invalid, ms: 0 });
      throw new Error(invalid);
    }
    try {
      const result = await this.tools.get(name).handler(args, ctx);
      this.trace({ name, args, ok: true, ms: Date.now() - started });
      return result;
    } catch (err) {
      this.trace({ name, args, ok: false, error: String(err?.message || err), ms: Date.now() - started });
      throw err;
    }
  }

  trace(entry) {
    this.traceLog.push({ ...entry, at: new Date().toISOString() });
    if (this.traceLog.length > this.maxTraces) this.traceLog.splice(0, this.traceLog.length - this.maxTraces);
  }

  traces() {
    return [...this.traceLog];
  }
}

/* ------------------------------------------------------------------ */
/* Tiny on-device benchmark (honest, no model needed)                  */
/* ------------------------------------------------------------------ */

/**
 * Measures a small float32 matmul so the page can show real device
 * throughput instead of guessing from the user agent. ~4 MFLOP per run.
 */
export function benchMatmul(size = 48, rounds = 12) {
  const n = size;
  const a = new Float32Array(n * n);
  const b = new Float32Array(n * n);
  const c = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { a[i] = (i % 7) / 7; b[i] = (i % 5) / 5; }
  const t0 = (globalThis.performance || Date).now();
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        const aik = a[i * n + k];
        for (let j = 0; j < n; j++) c[i * n + j] += aik * b[k * n + j];
      }
    }
  }
  const ms = (globalThis.performance || Date).now() - t0;
  const flops = 2 * n * n * n * rounds;
  return { size: n, rounds, ms: Math.round(ms * 10) / 10, gflops: Math.round((flops / (ms || 1)) / 1e6 * 100) / 100 };
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

/** FNV-1a 32-bit hash -- cache keys, never security. */
export function hash32(text) {
  let h = 0x811c9dc5;
  const s = String(text ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

/* ---------------- hardware pool task contract (2026-12-12) ----------------
 * Small, deterministic jobs a browser tab can finish and the server can
 * re-compute before crediting. The id is self-describing: kind|payload|bucket,
 * where the bucket rotates every TTL so an old answer cannot be replayed.
 * Shared by the edge client and the platform server so both compute the exact
 * same thing -- see src/edge/poolCore.ts and docs/EDGE-HARDWARE-POOL-2026.md. */

export const EDGE_TASK_TTL_MS = 10 * 60 * 1000;

export function edgeTaskBucket(nowMs = Date.now()) {
  return Math.floor(nowMs / EDGE_TASK_TTL_MS);
}

/** A task is fresh for its own bucket plus one on either side (clock skew). */
export function edgeTaskFresh(bucket, nowMs = Date.now()) {
  const cur = edgeTaskBucket(nowMs);
  return Number.isInteger(bucket) && Math.abs(cur - bucket) <= 1;
}

export function assetTaskId(path, offset, length, bucket) {
  return `asset-hash|${path}|${offset}|${length}|${bucket}`;
}

export function i18nTaskId(lc, bucket) {
  return `i18n-leak|${lc}|${bucket}`;
}

/* pin-bbox: count the point features of a public GeoJSON inside a box.
 * bbox = [minLon, minLat, maxLon, maxLat]; bounds are inclusive. */
export function pinTaskId(bbox, bucket) {
  return `pin-bbox|${bbox.join(",")}|${bucket}`;
}

export function parsePinBbox(text) {
  const parts = String(text ?? "").split(",");
  if (parts.length !== 4) return null;
  const n = parts.map(Number);
  if (!n.every(Number.isFinite)) return null;
  const [a, b, c, d] = n;
  if (a < -180 || c > 180 || b < -90 || d > 90 || !(a < c) || !(b < d)) return null;
  return n.map((v) => Math.round(v * 1e4) / 1e4);
}

/** Deterministic answer: how many point features fall in the box, and which
 *  countries (iso2) they belong to. Both sides compute this identically. */
export function pinBboxAnswer(features, bbox) {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const countries = new Set();
  let count = 0;
  for (const f of Array.isArray(features) ? features : []) {
    const g = f && f.geometry;
    if (!g || g.type !== "Point" || !Array.isArray(g.coordinates)) continue;
    const [lon, lat] = g.coordinates;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue;
    count += 1;
    const p = f.properties || {};
    countries.add(String(p.iso2 || p.country || "??").toUpperCase().slice(0, 3));
  }
  return { count, countries: [...countries].sort() };
}

export function parseEdgeTaskId(id) {
  if (typeof id !== "string" || id.length > 200) return null;
  const parts = id.split("|");
  if (parts[0] === "asset-hash" && parts.length === 5) {
    const offset = Number(parts[2]);
    const length = Number(parts[3]);
    const bucket = Number(parts[4]);
    if (!/^\/[\w./-]{1,120}$/.test(parts[1]) || parts[1].split("/").includes("..")) return null;
    if (!Number.isInteger(offset) || offset < 0) return null;
    if (!Number.isInteger(length) || length <= 0 || length > 1 << 20) return null;
    if (!Number.isInteger(bucket)) return null;
    return { kind: "asset-hash", path: parts[1], offset, length, bucket };
  }
  if (parts[0] === "i18n-leak" && parts.length === 3) {
    const bucket = Number(parts[2]);
    if (!/^[a-z]{2,3}$/.test(parts[1])) return null;
    if (!Number.isInteger(bucket)) return null;
    return { kind: "i18n-leak", lc: parts[1], bucket };
  }
  if (parts[0] === "pin-bbox" && parts.length === 3) {
    const bbox = parsePinBbox(parts[1]);
    const bucket = Number(parts[2]);
    if (!bbox || !Number.isInteger(bucket)) return null;
    return { kind: "pin-bbox", bbox, bucket };
  }
  return null;
}

/** True when a string carries translatable prose: placeholders ({n}) and
 *  product/currency tokens (USDC, ATL, 5.00, x402) are stripped first. */
export function i18nProse(value) {
  const rest = String(value ?? "")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\b[A-Z0-9]{2,8}\b/g, " ");
  return /[a-z]{3}/i.test(rest);
}

/** Keys whose localized value is identical to English while the English value
 *  is real prose. Tokens such as "x402", "USDC" or "{n} USDC" are not leaks. */
export function i18nLeakKeys(enPack, lcPack) {
  if (!enPack || typeof enPack !== "object" || !lcPack || typeof lcPack !== "object") return [];
  const out = [];
  for (const key of Object.keys(enPack)) {
    const a = enPack[key];
    const b = lcPack[key];
    if (typeof a !== "string" || typeof b !== "string") continue;
    if (a.trim() !== b.trim()) continue;
    if (!i18nProse(a)) continue;
    out.push(key);
  }
  return out.sort();
}
