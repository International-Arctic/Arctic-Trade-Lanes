import { describe, expect, test } from "bun:test";
import {
  BM25Index,
  EdgeRouter,
  QueryCache,
  RagPipeline,
  RagSyncLog,
  ToolRegistry,
  VectorIndex,
  chooseModel,
  chunkText,
  cosine,
  detectCapabilities,
  fuseRanked,
  guessFormFactor,
  hashEmbedding,
  mergeShardResults,
  mmrSelect,
  packContext,
  parseX402Header,
  ragProfileFor,
  linkBudgetRows,
  LINK_ROWS,
  EXTENDED_LINK_ROWS,
  LINK_META,
  linkHint,
  terminalBudget,
  HARDWARE_PROFILES,
  extractAnswer,
  expandQuery,
  mcpToolManifest,
  snippet,
  shardDocs,
  tokenize,
  withTimeout,
  x402Header,
} from "../../public/edge/edge-core.mjs";

const LADDER = [
  { tier: "phone-lite", minMemoryGB: 0, model: { family: "Gemma 4 QAT", size: "E2B" } },
  { tier: "phone", minMemoryGB: 4, model: { family: "Gemma 4 QAT", size: "E2B" } },
  { tier: "laptop", minMemoryGB: 8, model: { family: "Gemma 4 QAT", size: "E4B" } },
  { tier: "hub", minMemoryGB: 16, model: { family: "Gemma 4 QAT", size: "E4B-large" } },
];

describe("tokenize", () => {
  test("lowercases, keeps unicode words, adds CJK bigrams", () => {
    expect(tokenize("Arctic Route")).toEqual(["arctic", "route"]);
    const ja = tokenize("北極海航路");
    expect(ja).toContain("北極");
    expect(ja).toContain("極海");
  });
  test("splits numbers and punctuation out", () => {
    expect(tokenize("x402: 5.00 USDC")).toEqual(["x402", "5", "00", "usdc"]);
  });
});

describe("chunkText", () => {
  test("splits long text with overlap, keeps short text whole", () => {
    expect(chunkText("short")).toHaveLength(1);
    const text = Array.from({ length: 200 }, (_, i) => `Sentence number ${i} about Arctic ports.`).join(" ");
    const chunks = chunkText(text, { maxChars: 400, overlap: 80 });
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((c) => c.text.length <= 400)).toBe(true);
    expect(chunks[0].id).toBe("c0");
  });
});

describe("BM25Index", () => {
  const docs = [
    { id: "nsr", title: "Northern Sea Route", text: "Ice-class vessels transit the Northern Sea Route between Asia and Europe." },
    { id: "panstar", title: "Panstar Korea", text: "Korean container line serving the Korea-Northern Sea Route lane with ice-class tonnage." },
    { id: "greek", title: "Greek maritime capital", text: "Greek shipowners control the largest privately held fleet in the world." },
  ];
  test("ranks the most relevant document first", () => {
    const idx = new BM25Index();
    idx.add(docs);
    const hits = idx.search("ice class Northern Sea Route Korea", { k: 2 });
    expect(hits[0].id).toBe("panstar");
    expect(hits.map((h) => h.id)).not.toContain("greek");
  });
  test("round-trips through JSON", () => {
    const idx = new BM25Index();
    idx.add(docs);
    const restored = BM25Index.fromJSON(JSON.parse(JSON.stringify(idx.toJSON())));
    expect(restored.search("greek fleet", { k: 1 })[0].id).toBe("greek");
  });
  test("returns nothing for an empty query", () => {
    const idx = new BM25Index();
    idx.add(docs);
    expect(idx.search("   ")).toEqual([]);
  });  test("serialises compactly with a shared vocabulary and still reads the v2 format", () => {
    const idx = new BM25Index();
    idx.add(docs);
    const json = idx.toJSON();
    expect(json.v).toBe(3);
    expect(Array.isArray(json.vocab)).toBe(true);
    expect(json.vocab).toContain("route");
    const restored = BM25Index.fromJSON(JSON.parse(JSON.stringify(json)));
    expect(restored.search("greek fleet", { k: 3 })).toEqual(idx.search("greek fleet", { k: 3 }));
    const legacy = { v: 2, k1: idx.k1, b: idx.b, titleBoost: idx.titleBoost, totalLen: idx.totalLen, tombstones: [], docs: idx.docs.map((d) => ({ id: d.id, text: d.text, meta: d.meta, len: d.len, tf: [...d.tf], titleTf: [...d.titleTf] })) };
    const fromV2 = BM25Index.fromJSON(legacy);
    expect(fromV2.search("ice class Northern Sea Route Korea", { k: 2 })).toEqual(idx.search("ice class Northern Sea Route Korea", { k: 2 }));
  });
  test("a restored index still deletes by id", () => {
    const idx = new BM25Index();
    idx.add(docs);
    const restored = BM25Index.fromJSON(JSON.parse(JSON.stringify(idx.toJSON())));
    expect(restored.delete("greek")).toBe(1);
    expect(restored.search("greek fleet", { k: 3 }).some((h) => h.id === "greek")).toBe(false);
  });

});

describe("detectCapabilities + chooseModel", () => {
  test("uses navigator hints and never claims WebGPU without navigator.gpu", () => {
    const caps = detectCapabilities({ navigator: { deviceMemory: 8, hardwareConcurrency: 8, onLine: false } });
    expect(caps.webgpu).toBe(false);
    expect(caps.memoryGB).toBe(8);
    expect(caps.online).toBe(false);
  });
  test("picks the largest model that fits and degrades with save-data", () => {
    expect(chooseModel({ memoryGB: 16, cores: 10, saveData: false }, LADDER).tier).toBe("hub");
    expect(chooseModel({ memoryGB: 8, cores: 8, saveData: false }, LADDER).tier).toBe("laptop");
    expect(chooseModel({ memoryGB: 8, cores: 8, saveData: true }, LADDER).tier).toBe("phone");
    expect(chooseModel({ memoryGB: null, cores: null, saveData: false }, LADDER).tier).toBe("phone-lite");
  });
});

describe("EdgeRouter", () => {
  const mk = (name, locality, extra = {}) => ({
    name,
    locality,
    available: () => extra.available ?? true,
    async call(req) {
      if (extra.fail) throw new Error("down");
      return `${name}:${req.prompt}`;
    },
  });

  test("follows the policy ladder and reports the provider used", async () => {
    const r = new EdgeRouter();
    r.register(mk("device", "device"));
    r.register(mk("provider", "cloud"));
    expect((await r.route({ prompt: "hi" })).provider).toBe("device");
  });

  test("local-only privacy never reaches the cloud", async () => {
    const r = new EdgeRouter();
    r.register(mk("device", "device", { available: false }));
    r.register(mk("provider", "cloud"));
    const out = await r.route({ prompt: "hi" }, { privacy: "local-only" });
    expect(out.provider).toBe(null);
    expect(out.error).toMatch(/no available provider/);
  });

  test("fails over a dead provider and never calls a paid one without allowPaid", async () => {
    const r = new EdgeRouter();
    r.register(mk("device", "device", { fail: true }));
    r.register({ ...mk("paid", "cloud"), paid: true });
    const blocked = await r.route({ prompt: "hi" });
    expect(blocked.provider).toBe(null);
    expect(blocked.attempts.map((a) => a.name)).toEqual(["device"]);
    const paid = await r.route({ prompt: "hi", allowPaid: true });
    expect(paid.provider).toBe("paid");
    expect(paid.attempts.map((a) => a.name)).toEqual(["device", "paid"]);
  });
});

describe("ToolRegistry", () => {
  test("validates required args, records traces and exports OpenAI schemas", async () => {
    const reg = new ToolRegistry();
    reg.register({
      name: "fx",
      description: "convert",
      parameters: { type: "object", properties: { amount: { type: "number" }, ccy: { type: "string" } }, required: ["amount", "ccy"] },
      handler: ({ amount, ccy }) => `${amount} ${ccy}`,
    });
    expect(reg.schemas()[0].function.name).toBe("fx");
    await expect(reg.call("fx", { amount: 5 })).rejects.toThrow(/missing required argument: ccy/);
    await expect(reg.call("fx", { amount: "5", ccy: "JPY" })).resolves.toBe("5 JPY");
    const traces = reg.traces();
    expect(traces).toHaveLength(2);
    expect(traces[0].ok).toBe(false);
    expect(traces[1].ok).toBe(true);
  });
});

describe("x402 header", () => {
  test("formats and parses the documented contract", () => {
    const h = x402Header({ payTo: "0x211D91beD006f7bB3Eaf97496260a8F905298Cea", amount: 5 });
    expect(h).toBe("x402:0x211D91beD006f7bB3Eaf97496260a8F905298Cea:5");
    expect(parseX402Header(h)).toEqual({ scheme: "x402", payTo: "0x211D91beD006f7bB3Eaf97496260a8F905298Cea", amount: 5 });
    expect(parseX402Header("nope")).toBe(null);
  });
});

describe("hardware pool task contract", () => {
  test("round-trips task ids and rejects malformed ones", async () => {
    const { assetTaskId, i18nTaskId, parseEdgeTaskId, edgeTaskFresh, edgeTaskBucket } = await import("../../public/edge/edge-core.mjs");
    const bucket = edgeTaskBucket();
    expect(edgeTaskFresh(bucket)).toBe(true);
    expect(edgeTaskFresh(bucket - 5)).toBe(false);
    const a = parseEdgeTaskId(assetTaskId("/llms.txt", 65536, 1024, bucket));
    expect(a).toMatchObject({ kind: "asset-hash", path: "/llms.txt", offset: 65536, length: 1024 });
    expect(parseEdgeTaskId(i18nTaskId("ja", bucket))).toMatchObject({ kind: "i18n-leak", lc: "ja" });
    expect(parseEdgeTaskId("asset-hash|/../../etc/passwd|0|10|1")).toBeNull();
    expect(parseEdgeTaskId("asset-hash|/llms.txt|-1|10|1")).toBeNull();
    expect(parseEdgeTaskId("i18n-leak|EN|1")).toBeNull();
    expect(parseEdgeTaskId("")).toBeNull();
  });

  test("counts only real prose leaks, never tokens or placeholders", async () => {
    const { i18nLeakKeys, i18nProse } = await import("../../public/edge/edge-core.mjs");
    expect(i18nProse("Pay 5 USDC via Bankr")).toBe(true);
    expect(i18nProse("x402")).toBe(false);
    expect(i18nProse("{n} USDC")).toBe(false);
    expect(i18nLeakKeys(
      { a: "Route intelligence", b: "x402", c: "{n} USDC", d: "ATL" },
      { a: "Route intelligence", b: "x402", c: "{n} USDC", d: "ATL" },
    )).toEqual(["a"]);
    expect(i18nLeakKeys({ a: "Route intelligence" }, { a: "Разведка маршрутов" })).toEqual([]);
  });
});


describe("hashEmbedding + cosine", () => {
  test("is deterministic, unit-length and keeps similar texts closer", () => {
    const a = hashEmbedding("Northern Sea Route ice class vessels");
    const b = hashEmbedding("Northern Sea Route ice class vessels");
    const near = hashEmbedding("Northern Sea Route ice class tonnage");
    const far = hashEmbedding("greek shipowner private fleet");
    expect([...a]).toEqual([...b]);
    const norm = Math.sqrt([...a].reduce((s, x) => s + x * x, 0));
    expect(Math.abs(norm - 1)).toBeLessThan(1e-5);
    expect(cosine(a, near)).toBeGreaterThan(cosine(a, far));
    expect(cosine(a, new Float32Array(a.length))).toBe(0);
  });
});

describe("VectorIndex", () => {
  const rows = [
    { id: "a", vector: [1, 0, 0], text: "arctic route", meta: { title: "A" } },
    { id: "b", vector: [0, 1, 0], text: "greek fleet", meta: { title: "B" } },
    { id: "c", vector: [0.9, 0.1, 0], text: "arctic shipping", meta: { title: "C" } },
  ];
  test("ranks by approximate cosine and skips zero vectors", () => {
    const idx = new VectorIndex();
    expect(idx.add(rows)).toBe(3);
    expect(idx.add([{ id: "z", vector: [0, 0, 0] }])).toBe(0);
    const hits = idx.search([1, 0, 0], { k: 2 });
    expect(hits.map((h) => h.id)).toEqual(["a", "c"]);
    expect(hits[0].meta.title).toBe("A");
  });
  test("round-trips through JSON and supports delete", () => {
    const idx = new VectorIndex();
    idx.add(rows);
    const restored = VectorIndex.fromJSON(JSON.parse(JSON.stringify(idx.toJSON())));
    expect(restored.dim).toBe(3);
    expect(restored.search([1, 0, 0], { k: 2 }).map((h) => h.id)).toEqual(["a", "c"]);
    expect(restored.vectorOf("b")).toHaveLength(3);
    expect(restored.delete("b")).toBe(true);
    expect(restored.size).toBe(2);
    expect(restored.search([0, 1, 0], { k: 2 }).map((h) => h.id)).not.toContain("b");
  });
  test("rejects a vector of the wrong dimension", () => {
    const idx = new VectorIndex({ dim: 2 });
    expect(() => idx.add([{ id: "x", vector: [1, 2, 3] }])).toThrow(/dim/);
  });
});

describe("fuseRanked", () => {
  const lexical = [{ id: "a", score: 3 }, { id: "b", score: 1 }];
  const dense = [{ id: "b", score: 0.9 }, { id: "c", score: 0.4 }];
  test("fuses by reciprocal rank, dedupes ids and honours weights", () => {
    const fused = fuseRanked([{ name: "lexical", hits: lexical }, { name: "dense", hits: dense }], { k: 5 });
    expect(fused.map((h) => h.id)).toEqual(["b", "a", "c"]);
    expect(fused[0].ranks).toEqual({ lexical: 2, dense: 1 });
    const weighted = fuseRanked([{ name: "lexical", hits: lexical }, { name: "dense", hits: dense }], { k: 5, weights: { dense: 5 } });
    expect(weighted[0].id).toBe("b");
  });
});

describe("mmrSelect", () => {
  const hits = [
    { id: "a1", fused: 1, text: "arctic route shipping arctic" },
    { id: "a2", fused: 0.95, text: "arctic route shipping arctic arctic" },
    { id: "b", fused: 0.6, text: "greek fleet owners" },
  ];
  test("trades relevance for diversity when lambda is low", () => {
    expect(mmrSelect(hits, { k: 2, lambda: 1 }).map((h) => h.id)).toEqual(["a1", "a2"]);
    expect(mmrSelect(hits, { k: 2, lambda: 0.4 }).map((h) => h.id)).toEqual(["a1", "b"]);
  });
  test("uses supplied vectors instead of text similarity", () => {
    const vec = { a1: [1, 0], a2: [1, 0], b: [0, 1] };
    expect(mmrSelect(hits, { k: 2, lambda: 0.4, vectorOf: (h) => vec[h.id] }).map((h) => h.id)).toEqual(["a1", "b"]);
  });
});

describe("packContext", () => {
  test("numbers citations, respects the token budget and drops the rest", () => {
    const hits = [
      { id: "a", meta: { title: "A", url: "https://arctictradelanes.com/a" }, text: "arctic route intelligence ".repeat(40) },
      { id: "b", meta: { title: "B" }, text: "greek fleet owners ".repeat(40) },
      { id: "c", meta: { title: "C" }, text: "korean port busan ".repeat(40) },
    ];
    const packed = packContext(hits, { maxTokens: 90, perDocTokens: 50 });
    expect(packed.text).toContain("[1] A (https://arctictradelanes.com/a)");
    expect(packed.used).toBeGreaterThanOrEqual(1);
    expect(packed.tokens).toBeLessThanOrEqual(90);
    expect(packed.used + packed.dropped).toBe(3);
  });
  test("returns an empty context for no hits", () => {
    expect(packContext([])).toMatchObject({ text: "", used: 0, dropped: 0, tokens: 0 });
  });
});

describe("distributed sharding", () => {
  const docs = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, text: `doc ${i}` }));
  test("assigns every doc exactly once, deterministically", () => {
    const a = shardDocs(docs, { shards: 3, salt: "test" });
    const b = shardDocs(docs, { shards: 3, salt: "test" });
    const ids = a.shards.flat().map((d) => d.id);
    expect(ids.sort()).toEqual(docs.map((d) => d.id).sort());
    expect(a.plan.total).toBe(12);
    expect(a.shards.map((s) => s.map((d) => d.id))).toEqual(b.shards.map((s) => s.map((d) => d.id)));
  });
  test("merges shard rankings and reports a failed shard as partial", () => {
    const merged = mergeShardResults([
      { shard: 0, hits: [{ id: "a", score: 3 }, { id: "b", score: 1 }], ms: 5 },
      { shard: 1, hits: [{ id: "b", score: 9 }, { id: "c", score: 2 }], ms: 7 },
      { shard: 2, error: "down", hits: [] },
    ], { k: 5 });
    expect(merged.partial).toBe(true);
    expect(merged.hits.map((h) => h.id)).toEqual(["b", "a", "c"]);
    expect(merged.shards[2]).toMatchObject({ shard: 2, ok: false, error: "down" });
  });
});

describe("RagSyncLog", () => {
  test("tracks latest ops, serves deltas and keeps tombstones", () => {
    const log = new RagSyncLog({ deviceId: "dev-a", now: () => 100 });
    log.append("upsert", { id: "p1", doc: { text: "v1" }, at: 100 });
    log.append("upsert", { id: "p1", doc: { text: "v2" }, at: 200 });
    log.append("delete", { id: "p2", at: 150 });
    expect(log.lastSeq).toBe(3);
    expect(log.since(1)).toHaveLength(2);
    expect(log.latest().get("p1").doc.text).toBe("v2");
    expect(log.liveDocs().map((d) => d.text)).toEqual(["v2"]);
  });
  test("merges a peer log last-writer-wins and counts conflicts", () => {
    const log = new RagSyncLog({ deviceId: "dev-a", now: () => 300 });
    log.append("upsert", { id: "p1", doc: { text: "local" }, at: 200 });
    const stale = log.merge([{ id: "p1", op: "delete", at: 150, device: "peer" }]);
    expect(stale.applied).toBe(0);
    const fresh = log.merge([{ id: "p1", op: "upsert", doc: { text: "peer" }, at: 400, device: "peer" }]);
    expect(fresh.applied).toBe(1);
    expect(fresh.conflicts).toBe(0);
    expect(log.latest().get("p1").doc.text).toBe("peer");
    const conflict = log.merge([{ id: "p1", op: "delete", at: 400, device: "zzz" }]);
    expect(conflict.applied).toBe(1);
    expect(conflict.conflicts).toBe(1);
    expect(log.liveDocs()).toEqual([]);
  });  test("re-merging the same gossip is a no-op and the origin seq decides same-device ties", () => {
    const a = new RagSyncLog({ deviceId: "dev-a", now: () => 0 });
    const b = new RagSyncLog({ deviceId: "dev-b", now: () => 0 });
    a.append("upsert", { id: "x", doc: { text: "a1" }, at: 10 });
    b.append("upsert", { id: "x", doc: { text: "b1" }, at: 10 });
    b.append("upsert", { id: "x", doc: { text: "b2" }, at: 10 });
    expect(a.merge(b.entries.map((e) => ({ ...e }))).applied).toBe(2);
    expect(a.liveDocs()[0].text).toBe("b2");
    /* The local seq is re-stamped on merge; oseq keeps the writer's own order. */
    expect(a.latest().get("x").oseq).toBe(2);
    const size = a.entries.length;
    expect(a.merge(b.entries.map((e) => ({ ...e }))).applied).toBe(0);
    expect(a.entries.length).toBe(size);
    const restored = RagSyncLog.fromJSON(JSON.parse(JSON.stringify(a.toJSON())));
    expect(restored.merge(b.entries.map((e) => ({ ...e }))).applied).toBe(0);
    expect(restored.liveDocs()[0].text).toBe("b2");
  });
  test("compacts to the latest op per id and round-trips JSON", () => {
    const log = new RagSyncLog({ deviceId: "dev-a" });
    log.append("upsert", { id: "p1", doc: { text: "a" }, at: 1 });
    log.append("upsert", { id: "p1", doc: { text: "b" }, at: 2 });
    log.append("upsert", { id: "p2", doc: { text: "c" }, at: 3 });
    expect(log.compact()).toEqual({ before: 3, after: 2 });
    const restored = RagSyncLog.fromJSON(JSON.parse(JSON.stringify(log.toJSON())));
    expect(restored.lastSeq).toBe(log.lastSeq);
    expect(restored.liveDocs()).toHaveLength(2);
    expect(restored.append("upsert", { id: "p3", doc: {} }).seq).toBe(log.lastSeq + 1);
  });
});

describe("QueryCache", () => {
  test("evicts least-recently-used entries and reports stats", () => {
    const cache = new QueryCache({ maxEntries: 2 });
    const ka = cache.key("arctic", { k: 8 });
    const kab = cache.key("arctic", { k: 8, b: 1, a: 2 });
    expect(kab).toBe(cache.key("arctic", { a: 2, b: 1, k: 8 }));
    cache.set(ka, "A");
    cache.set("kb", "B");
    expect(cache.get(ka)).toBe("A");
    cache.set("kc", "C");
    expect(cache.get("kb")).toBe(null);
    expect(cache.stats).toMatchObject({ size: 2, hits: 1, misses: 1, evictions: 1 });
  });
});

describe("withTimeout", () => {
  test("falls back on a slow promise and passes fast results through", async () => {
    expect(await withTimeout(new Promise(() => {}), 5, "slow")).toBe("slow");
    expect(await withTimeout(Promise.resolve("ok"), 50)).toBe("ok");
  });
});

describe("RagPipeline", () => {
  const docs = [
    { id: "nsr", title: "Northern Sea Route", text: "Ice class vessels transit the Northern Sea Route between Asia and Europe.", url: "https://arctictradelanes.com/route/nsr" },
    { id: "busan", title: "Busan", text: "Korean container port serving Arctic lanes and ice-class tonnage." },
    { id: "greek", title: "Greek fleet", text: "Greek shipowners control the largest privately held fleet." },
  ];
  test("ingests, retrieves offline, packs context and caches the second query", async () => {
    const cache = new QueryCache();
    const p = new RagPipeline({ cache, online: () => false });
    expect(await p.ingest(docs)).toEqual({ added: 3 });
    const first = await p.query("korean port arctic", { k: 3 });
    expect(first.hits[0].id).toBe("busan");
    expect(first.shards).toEqual([]);
    expect(first.cached).toBeUndefined();
    expect(first.context.used).toBeGreaterThan(0);
    const second = await p.query("korean port arctic", { k: 3 });
    expect(second.cached).toBe(true);
    expect(cache.stats.hits).toBe(1);
  });
  test("never fans out while offline, fans out and merges while online", async () => {
    const calls = [];
    const offline = new RagPipeline({ online: () => false, shardSearch: async ({ shard }) => { calls.push(shard); return { hits: [] }; } });
    await offline.ingest(docs);
    const off = await offline.query("arctic", { shards: 2 });
    expect(calls).toEqual([]);
    expect(off.shards).toEqual([]);
    const online = new RagPipeline({
      online: () => true,
      shardSearch: async ({ shard }) => { calls.push(shard); return shard === 0 ? { hits: [{ id: "peer", score: 1, text: "peer arctic intel" }] } : { hits: [] }; },
    });
    await online.ingest(docs);
    const on = await online.query("arctic", { shards: 2 });
    expect(calls).toEqual([0, 1]);
    expect(on.shards).toHaveLength(2);
    expect(on.hits.map((h) => h.id)).toContain("peer");
  });
  test("degrades to lexical when the embedder fails", async () => {
    const p = new RagPipeline({ vectors: new VectorIndex(), embed: async () => { throw new Error("no model"); } });
    await p.ingest([{ id: "a", title: "Arctic", text: "arctic route" }]).catch(() => {});
    const out = await p.query("arctic");
    expect(out.degraded).toContain("embed");
    expect(out.hits.length).toBeGreaterThan(0);
  });
});

describe("distributed RAG v3 (sync replay, streaming, MCP tools)", () => {
  const docs = [
    { id: "nsr", title: "Northern Sea Route", text: "Ice class vessels transit the Northern Sea Route between Asia and Europe. The route shortens the distance to Asia substantially.", url: "https://arctictradelanes.com/route/nsr" },
    { id: "busan", title: "Busan", text: "Korean container port serving Arctic lanes and ice-class tonnage. Busan is a major transshipment hub for the region." },
    { id: "greek", title: "Greek fleet", text: "Greek shipowners control the largest privately held fleet. Ownership is spread across many family offices." },
  ];

  test("BM25 upserts by id instead of duplicating, and tombstones hide deleted rows", () => {
    const idx = new BM25Index();
    idx.add([{ id: "a", title: "cayman owner", text: "offshore vehicle" }]);
    idx.add([{ id: "a", title: "cayman owner", text: "replaced text about a yacht" }]);
    expect(idx.size).toBe(1);
    expect(idx.search("yacht")[0]?.id).toBe("a");
    expect(idx.delete(["a"])).toBe(1);
    expect(idx.search("yacht")).toEqual([]);
    expect(idx.size).toBe(0);
    expect(idx.compact()).toBe(1);
  });

  test("expandQuery and snippet stay offline and deterministic", () => {
    const expanded = expandQuery("offshore");
    expect(expanded.map((e) => e.term)).toContain("cayman");
    expect(expanded.every((e) => e.weight < 1)).toBe(true);
    const long = `${'filler '.repeat(40)} the yacht owner filed a Cayman statement ${'tail '.repeat(40)}`;
    const sn = snippet(long, "yacht cayman", { maxChars: 80 });
    expect(sn.text.length).toBeLessThanOrEqual(82);
    expect(sn.highlights).toContain("yacht");
  });

  test("extractAnswer cites every passage and never invents text", () => {
    const ans = extractAnswer(docs.map((d) => ({ id: d.id, text: d.text, meta: { title: d.title } })), { query: "arctic port" });
    expect(ans.citations.map((c) => c.id)).toContain("busan");
    expect(docs.some((d) => d.text.includes(ans.answer.slice(0, 20)))).toBe(true);
  });

  test("remove records a delete op and applySync replays peer ops into a fresh index", async () => {
    const source = new RagPipeline({ sync: new RagSyncLog({ deviceId: "peer-a" }) });
    await source.ingest(docs);
    source.remove("greek");
    expect(source.bm25.size).toBe(2);
    const ops = source.sync.since(0);
    expect(ops.some((op) => op.op === "delete" && op.id === "greek")).toBe(true);
    const replica = new RagPipeline();
    const report = replica.applySync(ops);
    expect(report.upserts).toBe(3);
    expect(report.deletes).toBe(1);
    expect(replica.bm25.size).toBe(2);
    expect((await replica.query("korean port", { k: 2 })).hits[0].id).toBe("busan");
  });

  test("queryStream yields plan first and the full result last", async () => {
    const p = new RagPipeline({ online: () => false });
    await p.ingest(docs);
    const stages = [];
    for await (const ev of p.queryStream("arctic route", { k: 2 })) stages.push(ev);
    expect(stages[0].stage).toBe("plan");
    expect(stages.at(-1).stage).toBe("done");
    expect(stages.at(-1).result.hits.length).toBeGreaterThan(0);
    expect(stages.map((s) => s.stage)).toContain("lexical");
  });

  test("callMcpTool serves search, answer, stats and opt-in upsert", async () => {
    const p = new RagPipeline();
    await p.ingest(docs);
    const manifest = mcpToolManifest();
    expect(manifest.map((t) => t.name)).toEqual(["rag_search", "rag_answer", "rag_stats"]);
    expect(mcpToolManifest({ includeUpsert: true }).map((t) => t.name)).toContain("rag_upsert");
    const search = await p.callMcpTool("rag_search", { query: "korean port", k: 2 });
    expect(search.hits[0].id).toBe("busan");
    expect(search.hits[0].snippet.text.length).toBeGreaterThan(0);
    const answer = await p.callMcpTool("rag_answer", { query: "northern sea route" });
    expect(answer.citations.length).toBeGreaterThan(0);
    expect((await p.callMcpTool("rag_stats", {})).docs).toBe(3);
    expect((await p.callMcpTool("rag_upsert", { docs: [{ id: "new", title: "Cayman", text: "offshore trust office" }] })).added).toBe(1);
    expect((await p.callMcpTool("rag_stats", {})).docs).toBe(4);
  });
});

describe("hardware-adaptive RAG profiles (edge frontier)", () => {
  test("every device class gets a monotonically larger budget", () => {
    const lite = ragProfileFor({ tier: "phone-lite", formFactor: "phone" });
    const phone = ragProfileFor({ tier: "phone", formFactor: "phone" });
    const laptop = ragProfileFor({ tier: "laptop", formFactor: "desktop" });
    const hub = ragProfileFor({ tier: "hub", formFactor: "desktop" });
    expect(lite.k).toBeLessThan(phone.k);
    expect(phone.k).toBeLessThan(laptop.k);
    expect(laptop.k).toBeLessThan(hub.k);
    expect(lite.maxDocs).toBeLessThan(hub.maxDocs);
    expect(lite.vectorDim).toBeLessThan(hub.vectorDim);
    expect(lite.maxTokens).toBeLessThan(hub.maxTokens);
  });

  test("save-data shrinks the budget and battery form factors never fan out shards", () => {
    const full = ragProfileFor({ tier: "laptop", formFactor: "desktop" });
    const saved = ragProfileFor({ tier: "laptop", formFactor: "desktop", saveData: true });
    expect(saved.k).toBeLessThan(full.k);
    expect(saved.maxTokens).toBeLessThan(full.maxTokens);
    expect(saved.shards).toBe(0);
    expect(ragProfileFor({ tier: "hub", formFactor: "phone" }).shards).toBe(0);
    expect(ragProfileFor({ tier: "hub", formFactor: "tablet" }).shards).toBe(1);
  });

  test("offline disables shard fan-out; an override wins and is explained", () => {
    expect(ragProfileFor({ tier: "hub", formFactor: "desktop", online: false }).shards).toBe(0);
    const o = ragProfileFor({ tier: "phone" }, { override: "hub" });
    expect(o.class).toBe("hub");
    expect(o.k).toBe(HARDWARE_PROFILES.hub.k);
    expect(o.why[0]).toContain("override");
  });

  test("the form factor caps the budget class, not only shard fan-out", () => {
    expect(ragProfileFor({ tier: "hub", formFactor: "phone" }).class).toBe("phone");
    expect(ragProfileFor({ tier: "hub", formFactor: "tablet" }).class).toBe("laptop");
    expect(ragProfileFor({ tier: "hub", formFactor: "wearable" }).class).toBe("phone-lite");
    expect(ragProfileFor({ tier: "hub", formFactor: "tv" }).class).toBe("phone-lite");
    const saved = ragProfileFor({ tier: "hub", formFactor: "phone", saveData: true });
    expect(saved.class).toBe("phone-lite");
    expect(saved.why.join(" ")).toContain("save-data");
    const pinned = ragProfileFor({ tier: "hub", formFactor: "phone" }, { override: "hub" });
    expect(pinned.class).toBe("hub");
    expect(pinned.shards).toBe(0);
  });

  test("the radio caps the budget: 2G shrinks, 3G keeps the cache but never fans out, 5G is full", () => {
    const hub5 = ragProfileFor({ tier: "hub", formFactor: "desktop", effectiveType: "5g" });
    const hub3 = ragProfileFor({ tier: "hub", formFactor: "desktop", effectiveType: "3g" });
    const hub2 = ragProfileFor({ tier: "hub", formFactor: "desktop", effectiveType: "2g" });
    expect(hub5.shards).toBe(4);
    expect(hub5.net).toBe("5g");
    expect(hub3.shards).toBe(0);
    expect(hub3.k).toBe(hub5.k);
    expect(hub3.why.join(" ")).toContain("3g");
    expect(hub2.shards).toBe(0);
    expect(hub2.class).toBe("laptop");
    expect(hub2.k).toBeLessThan(hub5.k);
    const offline = ragProfileFor({ tier: "hub", formFactor: "desktop", effectiveType: "5g", online: false });
    expect(offline.shards).toBe(0);
    expect(offline.net).toBe("5g");
  });

  test("unknown capabilities fail small, never large", () => {
    const p = ragProfileFor({});
    expect(["phone", "phone-lite"]).toContain(p.class);
    expect(p.maxDocs).toBeLessThanOrEqual(HARDWARE_PROFILES.phone.maxDocs);
    expect(p.why.length).toBeGreaterThan(0);
  });

  test("guessFormFactor reads UA hints deterministically", () => {
    expect(guessFormFactor({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" })).toBe("phone");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)" })).toBe("tablet");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (X11; Linux x86_64) Bun" })).toBe("desktop");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) Mobile Safari" })).toBe("phone");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Linux; Android 14; SM-X710) Safari" })).toBe("tablet");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Web0S; Linux) SmartTV" })).toBe("tv");    expect(guessFormFactor({ ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Steam Deck" })).toBe("handheld");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Linux; Android 12; PICO 4) Pico Browser" })).toBe("spatial");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit Vision Pro" })).toBe("spatial");
    expect(ragProfileFor({ tier: "hub", formFactor: "spatial" }).class).toBe("phone");
    expect(ragProfileFor({ tier: "hub", formFactor: "handheld" }).class).toBe("laptop");
    expect(guessFormFactor({})).toBe("unknown");
  });
});

describe("RagPipeline hardware wiring", () => {
  test("profile defaults drive k and context, and ingestText chunks by profile", async () => {
    const p = new RagPipeline({ profile: "phone-lite" });
    expect(p.profile.class).toBe("phone-lite");
    await p.ingestText("Arctic ice. ".repeat(300), { id: "long", title: "Arctic" });
    expect(p.bm25.size).toBeGreaterThan(1);
    const out = await p.query("arctic ice");
    expect(out.hits.length).toBeLessThanOrEqual(p.profile.k);
    expect(out.context.tokens).toBeLessThanOrEqual(p.profile.maxTokens);
    expect(p.profileSummary().class).toBe("phone-lite");
  });

  test("maxDocs bounds the index and records deletes for peers", async () => {
    const sync = new RagSyncLog({ deviceId: "lite" });
    const p = new RagPipeline({ profile: { ...HARDWARE_PROFILES["phone-lite"], maxDocs: 2 }, sync });
    await p.ingest([
      { id: "a", title: "A", text: "alpha" },
      { id: "b", title: "B", text: "beta" },
      { id: "c", title: "C", text: "gamma" },
    ]);
    expect(p.bm25.size).toBe(2);
    expect(p.bm25.search("alpha")).toEqual([]);
    expect(sync.since(0).filter((op) => op.op === "delete").map((op) => op.id)).toEqual(["a"]);
  });

  test("hash embeddings follow the vector index dimension instead of a fixed 256", async () => {
    const vectors = new VectorIndex({ dim: 64 });
    const p = new RagPipeline({ vectors, profile: "hub" });
    await p.ingest([{ id: "a", title: "A", text: "arctic ice route" }]);
    const out = await p.query("arctic route");
    expect(out.degraded).toEqual([]);
    expect(out.hits[0].id).toBe("a");
    expect(vectors.dim).toBe(64);
  });
});

describe("QueryCache edge cases", () => {
  test("guards a non-finite capacity instead of growing without bound", () => {
    expect(new QueryCache({ maxEntries: NaN }).maxEntries).toBe(128);
    expect(new QueryCache({ maxEntries: Infinity }).maxEntries).toBe(128);
    expect(new QueryCache({ maxEntries: -Infinity }).maxEntries).toBe(128);
    expect(new QueryCache({ maxEntries: -5 }).maxEntries).toBe(1);
    expect(new QueryCache({ maxEntries: 0 }).maxEntries).toBe(1);
    expect(new QueryCache({ maxEntries: 2.9 }).maxEntries).toBe(2);
    expect(new QueryCache().maxEntries).toBe(128);
  });

  test("keeps the hot key under churn (LRU, not FIFO)", () => {
    const c = new QueryCache({ maxEntries: 2 });
    c.set("hot", 1);
    c.set("cold", 2);
    c.get("hot");
    c.set("new", 3);
    expect(c.get("hot")).toBe(1);
    expect(c.get("cold")).toBe(null);
    expect(c.stats).toMatchObject({ size: 2, hits: 2, misses: 1, evictions: 1 });
  });

  test("re-setting a key refreshes it without counting an eviction", () => {
    const c = new QueryCache({ maxEntries: 2 });
    c.set("a", 1);
    c.set("b", 2);
    c.set("a", 10);
    c.set("c", 3);
    expect(c.get("a")).toBe(10);
    expect(c.get("b")).toBe(null);
    expect(c.stats.evictions).toBe(1);
  });

  test("the key separates every parameter that changes the answer", () => {
    const c = new QueryCache();
    const base = { k: 4, maxTokens: 100, shards: 0, online: true, privacy: "balanced", gen: 0 };
    const key = c.key("q", base);
    for (const patch of [{ k: 5 }, { maxTokens: 101 }, { shards: 2 }, { online: false }, { privacy: "local-only" }, { gen: 1 }]) {
      expect(c.key("q", { ...base, ...patch })).not.toBe(key);
    }
    expect(c.key("q2", base)).not.toBe(key);
  });
});

describe("withTimeout edge cases", () => {
  test("resolves the fallback when the promise rejects", async () => {
    expect(await withTimeout(Promise.reject(new Error("boom")), 50, "fallback")).toBe("fallback");
  });

  test("a hung promise never blocks past the timeout", async () => {
    const t0 = Date.now();
    expect(await withTimeout(new Promise(() => {}), 20, "late")).toBe("late");
    expect(Date.now() - t0).toBeLessThan(500);
  });
});

describe("RagPipeline edge cases: load, cost and caching", () => {
  const docs = [
    { id: "nsr", title: "Northern Sea Route", text: "Ice class vessels transit the Northern Sea Route between Asia and Europe." },
    { id: "busan", title: "Busan", text: "Korean container port serving Arctic lanes and ice-class tonnage." },
    { id: "greek", title: "Greek fleet", text: "Greek shipowners control the largest privately held fleet." },
  ];

  test("a cache hit never re-runs the embedder or the shard fan-out", async () => {
    let embeds = 0;
    const shardCalls = [];
    const p = new RagPipeline({
      vectors: new VectorIndex({ dim: 64 }),
      embed: async (t) => { embeds++; return hashEmbedding(t, { dim: 64 }); },
      shardSearch: async ({ shard }) => { shardCalls.push(shard); return { hits: [] }; },
      online: () => true,
      profile: "laptop",
      cache: new QueryCache(),
    });
    await p.ingest(docs);
    await p.query("arctic", { shards: 2 });
    const embedsAfterFirst = embeds;
    const shardsAfterFirst = shardCalls.length;
    const again = await p.query("arctic", { shards: 2 });
    expect(again.cached).toBe(true);
    expect(embeds).toBe(embedsAfterFirst);
    expect(shardCalls.length).toBe(shardsAfterFirst);
  });

  test("concurrent identical queries share one computation (in-flight dedupe)", async () => {
    let shardCalls = 0;
    let events = 0;
    const p = new RagPipeline({
      shardSearch: async ({ shard }) => {
        shardCalls++;
        await new Promise((r) => setTimeout(r, 15));
        return { hits: [{ id: `peer-${shard}`, score: 1, text: "peer doc" }] };
      },
      online: () => true,
      profile: "laptop",
      cache: new QueryCache(),
      onEvent: (e) => { if (e.type === "rag-query") events++; },
    });
    await p.ingest(docs);
    const results = await Promise.all(Array.from({ length: 8 }, () => p.query("arctic", { shards: 2 })));
    expect(shardCalls).toBe(2);
    expect(events).toBe(1);
    expect(results.filter((r) => r.deduped)).toHaveLength(7);
    expect(results.every((r) => JSON.stringify(r.hits) === JSON.stringify(results[0].hits))).toBe(true);
  });

  test("a corpus mutation invalidates cached answers (generation in the key)", async () => {
    const cache = new QueryCache();
    const p = new RagPipeline({ cache, online: () => false });
    await p.ingest([{ id: "a", title: "A", text: "alpha arctic" }]);
    expect((await p.query("arctic")).cached).toBeUndefined();
    const gen0 = p.generation;
    await p.ingest([{ id: "b", title: "B", text: "beta arctic" }]);
    expect(p.generation).toBeGreaterThan(gen0);
    expect((await p.query("arctic")).cached).toBeUndefined();
    await p.remove(["b"]);
    expect((await p.query("arctic")).cached).toBeUndefined();
    await p.applySync([{ op: "upsert", id: "c", doc: { id: "c", text: "gamma arctic" } }]);
    expect((await p.query("arctic")).cached).toBeUndefined();
  });

  test("a no-op evict does not invalidate the cache", async () => {
    const cache = new QueryCache();
    const p = new RagPipeline({ cache, online: () => false, profile: { ...HARDWARE_PROFILES.phone, maxDocs: 100 } });
    await p.ingest(docs);
    await p.query("arctic");
    const gen = p.generation;
    p.evict();
    expect(p.generation).toBe(gen);
    expect((await p.query("arctic")).cached).toBe(true);
  });

  test("mutating a returned result cannot poison the cache", async () => {
    const p = new RagPipeline({ cache: new QueryCache(), online: () => false });
    await p.ingest(docs);
    const first = await p.query("korean port");
    const snapshot = JSON.stringify(first.hits);
    first.hits.length = 0;
    first.hits.push({ id: "junk" });
    first.shards.push("junk");
    first.degraded.push("junk");
    const second = await p.query("korean port");
    expect(second.cached).toBe(true);
    expect(JSON.stringify(second.hits)).toBe(snapshot);
    expect(second.shards).toEqual([]);
    expect(second.degraded).toEqual([]);
  });

  test("online is part of the key: an offline answer is never served to an online query", async () => {
    let online = false;
    const p = new RagPipeline({ cache: new QueryCache(), online: () => online, shardSearch: async () => ({ hits: [] }), profile: "laptop" });
    await p.ingest(docs);
    const offline = await p.query("arctic", { shards: 2 });
    expect(offline.online).toBe(false);
    online = true;
    const onlineRes = await p.query("arctic", { shards: 2 });
    expect(onlineRes.cached).toBeUndefined();
    expect(onlineRes.online).toBe(true);
  });

  test("a rejecting shard is reported as an error, not a timeout, and the query still answers", async () => {
    const p = new RagPipeline({
      shardSearch: async ({ shard }) => {
        if (shard === 1) throw new Error("peer down");
        return { hits: [{ id: "peer-0", score: 1, text: "peer doc" }] };
      },
      online: () => true,
      profile: "laptop",
      shardTimeoutMs: 200,
    });
    await p.ingest(docs);
    const res = await p.query("arctic", { shards: 2 });
    expect(res.shards.find((s) => s.shard === 1)).toMatchObject({ ok: false, error: "peer down" });
    expect(res.shards.find((s) => s.shard === 0).ok).toBe(true);
    expect(res.partial).toBe(true);
    expect(res.hits.some((h) => h.id === "peer-0")).toBe(true);
  });

  test("a hanging shard times out without blocking the answer", async () => {
    const p = new RagPipeline({ shardSearch: () => new Promise(() => {}), online: () => true, profile: "laptop", shardTimeoutMs: 10 });
    await p.ingest(docs);
    const res = await p.query("arctic", { shards: 2 });
    expect(res.partial).toBe(true);
    expect(res.shards.map((s) => s.error)).toEqual(["timeout", "timeout"]);
    expect(res.hits.length).toBeGreaterThan(0);
  });

  test("5000 queries over 500 keys never grow the cache past capacity", async () => {
    const cache = new QueryCache({ maxEntries: 64 });
    const p = new RagPipeline({ cache, online: () => false });
    await p.ingest(docs);
    for (let i = 0; i < 5000; i++) await p.query(`query ${i % 500}`);
    expect(cache.map.size).toBe(64);
    expect(cache.stats.evictions).toBe(5000 - 64);
    expect(cache.stats.hitRate).toBe(0);
  });

  test("a working set inside capacity is served almost entirely from cache", async () => {
    const cache = new QueryCache({ maxEntries: 128 });
    const p = new RagPipeline({ cache, online: () => false });
    await p.ingest(docs);
    for (let i = 0; i < 2000; i++) await p.query(`query ${i % 100}`);
    expect(cache.map.size).toBe(100);
    expect(cache.stats.hitRate).toBeGreaterThan(0.9);
  });

  test("bulk ingest stays bounded by maxDocs and a peer replays to the same live set", async () => {
    const sync = new RagSyncLog({ deviceId: "phone" });
    const p = new RagPipeline({ profile: { ...HARDWARE_PROFILES.phone, maxDocs: 50, shards: 0 }, sync });
    const many = Array.from({ length: 300 }, (_, i) => ({ id: `doc-${i}`, title: `Doc ${i}`, text: `arctic cargo ${i}` }));
    await p.ingest(many);
    expect(p.bm25.size).toBe(50);
    const peer = new RagPipeline({ profile: { ...HARDWARE_PROFILES.phone, maxDocs: 50, shards: 0 } });
    peer.applySync(sync.since(0));
    expect(peer.bm25.size).toBe(50);
    expect(peer.bm25.search("arctic cargo")[0].id).toBe(p.bm25.search("arctic cargo")[0].id);
  });
});

describe("link lab (2G / 3G / 4G / 5G / offline)", () => {
  test("one row per link, in order, and the caps object is never mutated", () => {
    const caps = { tier: "laptop", formFactor: "desktop", effectiveType: "4g", online: true };
    const before = JSON.stringify(caps);
    const rows = linkBudgetRows(caps);
    expect(rows.map((r) => r.link)).toEqual(LINK_ROWS);
    expect(JSON.stringify(caps)).toBe(before);
    for (const r of rows) {
      expect(typeof r.class).toBe("string");
      expect(Number.isFinite(r.k)).toBe(true);
      expect(Array.isArray(r.why)).toBe(true);
    }
  });

  test("3G keeps the budget but never fans out; 5G restores the shards", () => {
    const base = { tier: "laptop", formFactor: "desktop" };
    const rows = Object.fromEntries(linkBudgetRows(base).map((r) => [r.link, r]));
    expect(rows["3g"].shards).toBe(0);
    expect(rows["3g"].k).toBe(rows["4g"].k);
    expect(rows["3g"].maxDocs).toBe(rows["4g"].maxDocs);
    expect(rows["5g"].shards).toBe(2);
    expect(rows["5g"].why.join(" ")).toContain("5g");
  });

  test("a phone stays on the phone budget on 5G and drops to phone-lite on 2G", () => {
    const phone = { tier: "phone", formFactor: "phone", effectiveType: "5g" };
    const by = Object.fromEntries(linkBudgetRows(phone).map((r) => [r.link, r]));
    expect(by["5g"].class).toBe("phone");
    expect(by["5g"].shards).toBe(0);
    expect(by["2g"].class).toBe("phone-lite");
    expect(by["2g"].maxTokens).toBeLessThan(by["3g"].maxTokens);
  });

  test("2G never exceeds 3G, offline always wins, and a TV stays at zero shards", () => {
    const rows = Object.fromEntries(linkBudgetRows({ tier: "hub", formFactor: "desktop" }).map((r) => [r.link, r]));
    expect(rows["2g"].maxTokens).toBeLessThanOrEqual(rows["3g"].maxTokens);
    expect(rows["2g"].k).toBeLessThanOrEqual(rows["3g"].k);
    expect(rows["offline"].shards).toBe(0);
    expect(rows["offline"].why.join(" ")).toContain("offline");
    const tv = linkBudgetRows({ tier: "hub", formFactor: "tv" });
    expect(tv.every((r) => r.shards === 0)).toBe(true);
  });
});

describe("satellite and 6G links (LEO / GEO / direct-to-cell / 6G)", () => {
  const hub = { tier: "hub", formFactor: "desktop", online: true };

  test("6G is a capacity note, not a downgrade: the local index still sets k", () => {
    const g6 = ragProfileFor({ ...hub, effectiveType: "6g" });
    const g5 = ragProfileFor({ ...hub, effectiveType: "5g" });
    expect(g6.k).toBe(g5.k);
    expect(g6.shards).toBe(g5.shards);
    expect(g6.why.join(" ")).toContain("IMT-2030");
  });

  test("GEO latency disables fan-out, LEO keeps it, direct-to-cell drops a class", () => {
    expect(ragProfileFor({ ...hub, effectiveType: "geo" }).shards).toBe(0);
    expect(ragProfileFor({ ...hub, effectiveType: "geo" }).why.join(" ")).toContain("600 ms");
    expect(ragProfileFor({ ...hub, effectiveType: "leo" }).shards).toBe(4);
    const d2c = ragProfileFor({ ...hub, effectiveType: "d2c" });
    expect(d2c.class).toBe("laptop");
    expect(d2c.shards).toBe(0);
  });

  test("offline wins over every satellite reading", () => {
    const p = ragProfileFor({ ...hub, online: false, effectiveType: "leo" });
    expect(p.shards).toBe(0);
    expect(p.why.join(" ")).toContain("offline");
  });

  test("the extended table is opt-in: 5 rows by default, 9 with EXTENDED_LINK_ROWS", () => {
    const caps = { tier: "phone", formFactor: "phone" };
    expect(linkBudgetRows(caps)).toHaveLength(5);
    expect(linkBudgetRows(caps, { rows: EXTENDED_LINK_ROWS }).map((r) => r.link)).toEqual(EXTENDED_LINK_ROWS);
  });

  test("linkHint infers satellite-ish latency from RTT only, with low confidence and no provider claim", () => {
    expect(linkHint({ online: true, effectiveType: "4g", rtt: 30, downlink: 20 }).kind).toBe("terrestrial");
    const geo = linkHint({ online: true, effectiveType: "4g", rtt: 620 });
    expect(geo.kind).toBe("satellite");
    expect(geo.confidence).toBe("low");
    expect(JSON.stringify(geo)).not.toMatch(/starlink|kuiper|oneweb|viasat|inmarsat/i);
    expect(linkHint({ online: false, rtt: 600 }).kind).toBe("none");
    expect(linkHint({ online: true, effectiveType: "5g" }).kind).toBe("unknown");
  });

  test("terminal classes map to their own budget: handheld is phone-lite with no shards", () => {
    const handheld = terminalBudget(hub, "handheld");
    expect(handheld.terminal.id).toBe("handheld");
    expect(handheld.profile.class).toBe("phone-lite");
    expect(handheld.profile.shards).toBe(0);
    expect(terminalBudget(hub, "maritime").profile.shards).toBe(0);
    expect(terminalBudget(hub, "nope").terminal.id).toBe("flat-panel");
    expect(terminalBudget(hub, "flat-panel").profile.class).toBe("hub");
  });

  test("LINK_META keeps the orbit geometry honest", () => {
    expect(LINK_META.leo.orbit).toBe("LEO");
    expect(LINK_META.geo.orbit).toBe("GEO");
    expect(LINK_META.geo.rttMs).toBeGreaterThan(LINK_META.leo.rttMs * 5);
    expect(LINK_META["6g"].target).toBe(true);
  });
});
