/**
 * Distributed-RAG contribution emulation (2026-12-14).
 *
 * Emulates the eight device classes of the 2026 compute frontier as RAG
 * agents: each one probes its (mocked) navigator, gets a hardware profile,
 * ingests map documents, logs sync ops, gossips them to its peers until the
 * swarm converges, and federates queries across shards. The map side is
 * checked through the edge pool's pin-bbox tasks, which only credit an agent
 * when its pin count and country set match the published atlas dataset.
 *
 * Class profiles are generic; no named product is a claim about the page.
 */
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BM25Index,
  HARDWARE_PROFILES,
  RagPipeline,
  RagSyncLog,
  VectorIndex,
  detectCapabilities,
  edgeTaskBucket,
  guessFormFactor,
  hashEmbedding,
  i18nLeakKeys,
  i18nTaskId,
  mergeShardResults,
  pinBboxAnswer,
  pinTaskId,
  ragProfileFor,
  shardDocs,
} from "../../public/edge/edge-core.mjs";

process.env.ATL_EDGE_POOL_DIR = mkdtempSync(join(tmpdir(), "atl-pool-rag-"));
const pool = await import("./poolCore");

const PUB = new URL("../../public/", import.meta.url);
const ATLAS = JSON.parse(readFileSync(new URL("dpworld/dpworld.geojson", PUB), "utf8")).features;

/* ---------------- device-class emulation ---------------- */

const wasm = { WebAssembly: {} };
const env = (nav) => ({ ...wasm, navigator: nav });

const DEVICES = [
  { cls: "phone", nav: { deviceMemory: 8, hardwareConcurrency: 8, gpu: {}, ml: {}, userAgentData: { mobile: true, platform: "iOS" }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Safari", connection: { effectiveType: "4g" } }, form: "phone", maxShards: 0 },
  { cls: "tablet", nav: { deviceMemory: 8, hardwareConcurrency: 8, gpu: {}, ml: {}, userAgentData: { mobile: false, platform: "iPadOS" }, userAgent: "Mozilla/5.0 (iPad; CPU OS 19_0)" }, form: "tablet", maxShards: 1 },
  { cls: "laptop", nav: { deviceMemory: 8, hardwareConcurrency: 12, gpu: {}, ml: {}, userAgentData: { mobile: false, platform: "macOS" }, userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)" }, form: "desktop", maxShards: 4 },
  { cls: "handheld", nav: { deviceMemory: 8, hardwareConcurrency: 8, gpu: {}, userAgentData: { mobile: false, platform: "Windows" }, userAgent: "Mozilla/5.0 (Windows NT 10.0)" }, form: "desktop", maxShards: 4 },
  { cls: "hub", nav: { gpu: {} }, form: "unknown", maxShards: 4, override: "hub" },
  { cls: "tv", nav: { deviceMemory: 2, hardwareConcurrency: 4, userAgent: "Mozilla/5.0 (SMART-TV; Tizen 8.0)" }, form: "tv", maxShards: 0 },
  { cls: "wearable", nav: { deviceMemory: 1, hardwareConcurrency: 2, userAgent: "Mozilla/5.0 (WatchOS 12)" }, form: "wearable", maxShards: 0 },
  { cls: "router", nav: {}, form: "unknown", maxShards: 4, override: "hub" },
];

describe("device-class profiles", () => {
  test("every class probes, gets a bounded profile and respects its form-factor shard cap", () => {
    for (const d of DEVICES) {
      const caps = detectCapabilities(env(d.nav));
      expect(caps.formFactor).toBe(d.form);
      const p = ragProfileFor(caps, { override: d.override || null });
      expect(p.maxDocs).toBeGreaterThan(0);
      expect(p.shards).toBeLessThanOrEqual(d.maxShards);
      expect([128, 192, 256, 384]).toContain(p.vectorDim);
      expect(p.why.length).toBeGreaterThan(0);
    }
  });

  test("a phone never fans out to shards even when its memory probes as hub-class", () => {
    const caps = detectCapabilities(env(DEVICES[0].nav));
    /* 8 GB + 8 cores is the hub tier by the memory heuristic; the form cap is
       what actually protects a phone from a 250k-doc budget fan-out. */
    expect(caps.tier).toBe("hub");
    const p = ragProfileFor(caps);
    expect(p.shards).toBe(0);
    expect(p.class).toBe("phone");
    expect(HARDWARE_PROFILES.phone.maxDocs).toBeLessThan(HARDWARE_PROFILES.hub.maxDocs);
  });

  test("save-data and offline degrade retrieval instead of failing it", () => {
    const caps = detectCapabilities(env({ ...DEVICES[2].nav, connection: { saveData: true } }));
    const saved = ragProfileFor(caps);
    const full = ragProfileFor({ ...caps, saveData: false });
    expect(saved.shards).toBe(0);
    expect(saved.maxTokens).toBeLessThan(full.maxTokens);
    expect(Object.values(HARDWARE_PROFILES).some((p) => p.maxTokens === saved.maxTokens)).toBe(true);
    expect(saved.why.some((w) => w.startsWith("save-data"))).toBe(true);

    const offline = ragProfileFor({ ...caps, saveData: false, online: false });
    expect(offline.shards).toBe(0);
    expect(offline.why).toContain("offline: shard fan-out disabled");
  });

  test("form-factor guessing never throws on hostile input", () => {
    for (const ua of ["", "x".repeat(5000), "Android", "Mozilla/5.0 (Linux; Android 14) Mobile"]) {
      expect(typeof guessFormFactor({ ua })).toBe("string");
    }
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Linux; Android 14)" })).toBe("tablet");
    expect(guessFormFactor({ ua: "Mozilla/5.0 (Linux; Android 14) Mobile" })).toBe("phone");
  });
});

describe("network-aware profiles", () => {
  test("the same hub federates on 5G and stops on 3G, without losing its index", () => {
    const base = { gpu: {}, deviceMemory: 8, hardwareConcurrency: 12, userAgentData: { mobile: false, platform: "macOS" }, userAgent: "Mozilla/5.0 (Macintosh)" };
    const fast = ragProfileFor(detectCapabilities(env({ ...base, connection: { effectiveType: "5g" } })));
    const slow = ragProfileFor(detectCapabilities(env({ ...base, connection: { effectiveType: "3g" } })));
    const tiny = ragProfileFor(detectCapabilities(env({ ...base, connection: { effectiveType: "2g" } })));
    expect(fast.shards).toBeGreaterThan(0);
    expect(slow.shards).toBe(0);
    expect(slow.k).toBe(fast.k);
    expect(slow.maxDocs).toBe(fast.maxDocs);
    expect(slow.why.join(" ")).toContain("3g");
    expect(tiny.shards).toBe(0);
    expect(tiny.k).toBeLessThan(fast.k);
    expect(tiny.why.join(" ")).toContain("2g");
  });
});

/* ---------------- swarm sync emulation ---------------- */

describe("distributed sync", () => {
  const doc = (id, text) => ({ id, title: id, text, meta: null });

  test("gossip converges on one live doc set across eight agents", () => {
    const agents = DEVICES.map((d, i) => {
      const log = new RagSyncLog({ deviceId: `dev-${String(i).padStart(2, "0")}`, now: () => 0 });
      if (i === 0) log.append("upsert", { id: "port/tromso", doc: doc("port/tromso", "Tromsø harbour, Norway"), at: 1000 });
      if (i === 1) log.append("upsert", { id: "port/tromso", doc: doc("port/tromso", "Tromso port draft"), at: 1000 });
      if (i === 2) log.append("upsert", { id: "vessel/ya-1", doc: doc("vessel/ya-1", "Ice-class bulk carrier"), at: 1200 });
      if (i === 3) log.append("upsert", { id: "port/tromso", doc: doc("port/tromso", "STALE"), at: 500 });
      if (i === 4) log.append("delete", { id: "vessel/ya-1", at: 1300 });
      return log;
    });

    /* Ring gossip. Origin identity makes merge idempotent: a write is applied at
       most once per agent, so the raw log settles too, not only the live set. */
    const gossip = (rounds) => {
      for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < agents.length; i++) {
          const next = agents[(i + 1) % agents.length];
          agents[i].merge(next.entries.map((e) => ({ ...e })));
        }
      }
    };
    gossip(agents.length * 2);
    const live = agents.map((a) => a.liveDocs().map((d) => d.id).sort().join(","));
    expect(new Set(live).size).toBe(1);
    /* port/tromso survives (dev-01 beats dev-00 on the same timestamp); the
       vessel was deleted at 1300, after its 1200 upsert. */
    expect(live[0]).toBe("port/tromso");
    /* Settled: another full round neither grows any log nor changes the live set. */
    const lens = agents.map((a) => a.entries.length);
    gossip(3);
    expect(agents.map((a) => a.entries.length)).toEqual(lens);
    expect(agents.map((a) => a.liveDocs().map((d) => d.id).sort().join(","))).toEqual(live);
    /* compact() keeps the same guarantee. */
    for (const a of agents) a.compact();
    gossip(2);
    expect(agents.map((a) => a.liveDocs().map((d) => d.id).sort().join(","))).toEqual(live);
    expect(agents.every((a) => a.entries.length <= a.liveDocs().length + 1)).toBe(true);
  });

  test("a stale write never overwrites a newer one, and a same-timestamp conflict is resolved deterministically", () => {
    const a = new RagSyncLog({ deviceId: "dev-a", now: () => 0 });
    const b = new RagSyncLog({ deviceId: "dev-b", now: () => 0 });
    a.append("upsert", { id: "x", doc: doc("x", "from a"), at: 1000 });
    b.append("upsert", { id: "x", doc: doc("x", "from b"), at: 1000 });
    const winner = () => {
      const log = new RagSyncLog({ deviceId: "merger", now: () => 0 });
      const r = log.merge([...b.entries, ...a.entries]);
      return { text: log.liveDocs()[0]?.text, conflicts: r.conflicts };
    };
    /* Equal timestamps: the device id breaks the tie (dev-b > dev-a), so the
       write is skipped rather than counted as a conflict -- and the outcome
       does not depend on merge order. */
    expect(winner()).toEqual({ text: "from b", conflicts: 0 });
    const reversed = new RagSyncLog({ deviceId: "merger3", now: () => 0 });
    reversed.merge([...a.entries, ...b.entries]);
    expect(reversed.liveDocs()[0]?.text).toBe("from b");
    const stale = new RagSyncLog({ deviceId: "merger2", now: () => 0 });
    stale.merge([{ id: "x", op: "upsert", doc: doc("x", "old"), at: 10, device: "zz" }]);
    const r = stale.merge([{ id: "x", op: "upsert", doc: doc("x", "new"), at: 20, device: "aa" }]);
    expect(stale.liveDocs()[0].text).toBe("new");
    expect(r.skipped).toBe(0);
  });

  test("a replay into a pipeline index makes a peer's document retrievable without re-embedding", async () => {
    const hub = new RagPipeline({ profile: "hub", vectors: new VectorIndex({ dim: 64 }) });
    const peer = new RagSyncLog({ deviceId: "peer", now: () => 0 });
    peer.append("upsert", { id: "map/nordkapp", doc: doc("map/nordkapp", "Nordkapp is the northern cape of mainland Norway"), at: 1 });
    const out = hub.applySync(peer.since(0));
    expect(out.upserts).toBe(1);
    const q = await hub.query("Nordkapp Norway", { shards: 0 });
    expect(q.hits[0]?.id).toBe("map/nordkapp");
  });
});

/* ---------------- shard federation ---------------- */

describe("shard federation", () => {
  const corpus = [
    { id: "p1", title: "Tromsø", text: "Tromsø is a Norwegian Arctic port with a research fleet." },
    { id: "p2", title: "Murmansk", text: "Murmansk is the largest city north of the Arctic Circle." },
    { id: "p3", title: "Nuuk", text: "Nuuk is the capital of Greenland and a fisheries hub." },
    { id: "p4", title: "Kirkenes", text: "Kirkenes hosts an iron and Barents shipping terminal." },
  ];

  function peerSwarm(shards = 2) {
    const { shards: shardDocsList, plan } = shardDocs(corpus, { shards });
    expect(plan.total).toBe(corpus.length);
    const indexes = shardDocsList.map((docs) => {
      const idx = new BM25Index();
      idx.add(docs);
      return idx;
    });
    let calls = 0;
    const shardSearch = async ({ text, k, shard }) => {
      calls++;
      const idx = indexes[shard];
      if (!idx) return { hits: [] };
      return { hits: idx.search(text, { k }) };
    };
    return { shardSearch, calls: () => calls, shards };
  }

  test("a hub fans out to its peers and finds a document it does not hold locally", async () => {
    const swarm = peerSwarm(2);
    const hub = new RagPipeline({ profile: "hub", caps: { tier: "hub", formFactor: "desktop", online: true }, shardSearch: swarm.shardSearch });
    const q = await hub.query("Murmansk", { shards: swarm.shards });
    expect(q.shards.length).toBe(2);
    expect(q.shards.every((s) => s.ok)).toBe(true);
    expect(q.partial).toBe(false);
    expect(q.hits.map((h) => h.id)).toContain("p2");
  });

  test("one dead shard yields a partial answer instead of a failure", async () => {
    const swarm = peerSwarm(2);
    /* Fail the shard that does NOT hold p3, so the surviving shard can still
       answer for it. */
    const p3Shard = shardDocs(corpus, { shards: 2 }).shards.findIndex((docs) => docs.some((d) => d.id === "p3"));
    const flaky = async (args) => {
      /* The supported failure channel is a returned error: query() does not
         catch a rejected shard promise (see the QA report). */
      if (args.shard === 1 - p3Shard) return { error: "peer down", hits: [] };
      return swarm.shardSearch(args);
    };
    const hub = new RagPipeline({ profile: "hub", caps: { tier: "hub", formFactor: "desktop", online: true }, shardSearch: flaky, shardTimeoutMs: 50 });
    const q = await hub.query("Nuuk", { shards: 2 });
    expect(q.partial).toBe(true);
    expect(q.shards.find((s) => s.shard === 1 - p3Shard).error).toBe("peer down");
    expect(q.hits.map((h) => h.id)).toContain("p3");
  });

  test("offline and local-only never call a peer", async () => {
    const swarm = peerSwarm(2);
    const offline = new RagPipeline({ profile: "laptop", online: () => false, shardSearch: swarm.shardSearch });
    await offline.query("Nuuk", { shards: 2 });
    expect(swarm.calls()).toBe(0);
    const local = new RagPipeline({ profile: "laptop", shardSearch: swarm.shardSearch });
    await local.query("Nuuk", { shards: 2, privacy: "local-only" });
    expect(swarm.calls()).toBe(0);
  });

  test("mergeShardResults dedupes across shards and keeps the best rank", () => {
    const merged = mergeShardResults(
      [
        { shard: 0, ok: true, hits: [{ id: "a", score: 1 }, { id: "b", score: 0.5 }] },
        { shard: 1, ok: true, hits: [{ id: "a", score: 2 }, { id: "c", score: 0.1 }] },
      ],
      { k: 10 },
    );
    expect(merged.hits.filter((h) => h.id === "a").length).toBe(1);
    expect(merged.hits.map((h) => h.id)).toContain("c");
  });
});

/* ---------------- contributions into the main map ---------------- */

describe("map contributions", () => {
  test("an agent is credited only when its pin count and country set match the atlas", () => {
    const bboxes = pool.pinBboxes();
    expect(bboxes.length).toBeGreaterThan(0);
    const bbox = bboxes[0];
    const id = pinTaskId(bbox, edgeTaskBucket());
    const expected = pinBboxAnswer(ATLAS, bbox);
    expect(expected.count).toBeGreaterThan(0);

    const worker = "abcdef0123456789";
    const first = pool.recordResult(worker, id, expected);
    expect(first.ok).toBe(true);
    expect(first.credits).toBe(3);
    expect(first.kind).toBe("pin-bbox");
    expect(pool.recordResult(worker, id, expected).reason).toBe("already_credited");

    const other = "abcdef012345678e";
    expect(pool.recordResult(other, id, { ...expected, count: expected.count + 1 }).reason).toBe("count_mismatch");
    expect(pool.recordResult(other, id, { ...expected, countries: [...expected.countries, "ZZZ"] }).reason).toBe("country_set_mismatch");
  });

  const en = JSON.parse(readFileSync(new URL("x402/i18n/en.json", PUB), "utf8"));
  const ru = JSON.parse(readFileSync(new URL("x402/i18n/ru.json", PUB), "utf8"));

  test("a language-pack contribution is credited with the exact leaked key set", () => {
    const id = i18nTaskId("ru", edgeTaskBucket());
    const keys = i18nLeakKeys(en, ru);
    const res = pool.recordResult("1234567890abcdef", id, { keys });
    expect(res.ok).toBe(true);
    expect(res.credits).toBe(5);
    expect(pool.recordResult("1234567890abcdef", id, { keys: [...keys, "bogus"] }).reason).toBe("key_set_mismatch");
  });

  test("the pool snapshot aggregates the contributions by kind", () => {
    const snap = pool.poolSnapshot();
    expect(snap.tasks).toBeGreaterThan(0);
    expect(snap.by_kind["pin-bbox"].tasks).toBeGreaterThan(0);
    expect(snap.by_kind["i18n-leak"].tasks).toBeGreaterThan(0);
    expect(snap.workers).toBeGreaterThan(0);
    /* no address, no user agent, only worker ids and receipts */
    expect(JSON.stringify(snap)).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });
});
