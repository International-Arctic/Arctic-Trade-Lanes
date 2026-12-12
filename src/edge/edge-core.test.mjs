import { describe, expect, test } from "bun:test";
import {
  BM25Index,
  EdgeRouter,
  ToolRegistry,
  chooseModel,
  chunkText,
  detectCapabilities,
  parseX402Header,
  tokenize,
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
