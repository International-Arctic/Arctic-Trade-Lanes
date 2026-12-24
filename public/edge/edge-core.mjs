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

export const EDGE_CORE_VERSION = "edge-core/5";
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
  const rtt = typeof conn.rtt === "number" ? conn.rtt : null;
  const downlink = typeof conn.downlink === "number" ? conn.downlink : null;

  const uaData = nav.userAgentData || {};
  const platform = uaData.platform || null;
  const mobile = typeof uaData.mobile === "boolean" ? uaData.mobile : null;
  const webnn = !!nav.ml;
  const formFactor = guessFormFactor({ mobile, platform, ua: nav.userAgent || "" });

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
    webnn,
    wasm,
    memoryGB: mem,
    cores,
    saveData,
    online,
    effectiveType,
    rtt,
    downlink,
    storageEstimate,
    platform,
    mobile,
    formFactor,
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
/* Hardware-adaptive RAG profiles                                      */
/* ------------------------------------------------------------------ */

/**
 * The 2026-2027 edge frontier is a spectrum, not one device: phones
 * (iPhone Pro A19 Pro, iPhone Duo A20 Pro, Snapdragon 8 Elite, Tensor G4,
 * Dimensity 9400, Kirin 9020), tablets and spatial computers (iPad Pro M5,
 * PICO Space Pro), laptops (M4 Max, Ryzen AI 9 HX 370), handhelds
 * (OneXPlayer X2 Mini Pro, GPD WIN 5, AYANEO NEXT 2), home hubs (Jetson Thor
 * MA100), audio/wearables (Anker Thus, Watch S11), TVs (LG a8 Gen3) and
 * routers (ASUS GT-BE19000AI). One index has to fit all of them, so a profile
 * is a budget, not a feature list: candidate depth, context, chunking, vector
 * width, shard fan-out and cache scale with measured capability. An unknown
 * device gets the phone budget -- fail small, never large.
 */
export const HARDWARE_PROFILES = {
  "phone-lite": { label: "Phone (2 GB class)", examples: ["older phones", "TVs (LG a8 Gen3 class)", "routers (ASUS GT-BE19000AI class)", "wearables and earbuds hosts"], k: 4, maxTokens: 500, perDocTokens: 180, chunkChars: 480, chunkOverlap: 80, vectorDim: 128, maxDocs: 1500, cacheEntries: 40, shards: 0, mmrLambda: 0.75, expandExtra: 2, streamTop: 3, poolJoin: false },
  phone: { label: "Phone / tablet", examples: ["iPhone Pro", "iPhone Duo", "Galaxy S25 Ultra", "Pixel 9 Pro", "PICO Space Pro", "iPad Pro M5"], k: 6, maxTokens: 900, perDocTokens: 260, chunkChars: 640, chunkOverlap: 100, vectorDim: 192, maxDocs: 8000, cacheEntries: 80, shards: 0, mmrLambda: 0.72, expandExtra: 4, streamTop: 5, poolJoin: false },
  laptop: { label: "Laptop / handheld", examples: ["MacBook Pro 16 M4 Max", "Razer Blade 16 (Ryzen AI 9 HX 370)", "OneXPlayer X2 Mini Pro", "AYANEO NEXT 2"], k: 8, maxTokens: 1400, perDocTokens: 340, chunkChars: 900, chunkOverlap: 120, vectorDim: 256, maxDocs: 40000, cacheEntries: 160, shards: 2, mmrLambda: 0.7, expandExtra: 6, streamTop: 8, poolJoin: true },
  hub: { label: "Home hub / workstation", examples: ["UGREEN HomeAgent MA100 (Jetson Thor T5000)", "MacBook Pro 16 M4 Max", "128 GB handheld"], k: 10, maxTokens: 2200, perDocTokens: 420, chunkChars: 1100, chunkOverlap: 140, vectorDim: 384, maxDocs: 250000, cacheEntries: 320, shards: 4, mmrLambda: 0.68, expandExtra: 8, streamTop: 10, poolJoin: true },
};

const PROFILE_ORDER = ["phone-lite", "phone", "laptop", "hub"];
const FORM_SHARD_CAP = { phone: 0, tablet: 1, wearable: 0, tv: 0 };
/* The probe over-reads a phone: deviceMemory is capped at 8 and 8 cores looks
 * like a workstation, so the form factor caps the budget CLASS too. */
const FORM_PROFILE_CAP = { phone: "phone", tablet: "laptop", wearable: "phone-lite", tv: "phone-lite", spatial: "phone", handheld: "laptop" };

/** Coarse form factor from whatever hints exist; never throws. */
export function guessFormFactor({ mobile = null, platform = null, ua = "" } = {}) {
  const s = `${platform || ""} ${ua || ""}`.toLowerCase();
  if (/watch|wearable|watchos/.test(s)) return "wearable";
  if (/headset|oculus|\bquest \d|pico (?:browser|\d)|visionos|vision pro|xreal|\bvive\b|playstation vr/.test(s)) return "spatial";
  if (/steam ?deck|steamdeck|rog ally|legion go|aya ?neo|onexplayer|gpd win|msi claw/.test(s)) return "handheld";
  if (/smart-?tv|hbbtv|webos|tizen|\btv\b/.test(s)) return "tv";
  if (/ipad|tablet/.test(s)) return "tablet";
  if (/android/.test(s)) return /mobile/.test(s) || mobile === true ? "phone" : "tablet";
  if (/iphone|phone/.test(s)) return "phone";
  if (/macintosh|windows|linux|cros|chrome os/.test(s)) return "desktop";
  return mobile === true ? "phone" : "unknown";
}

/**
 * Turns detected capabilities into a retrieval budget. Deterministic for a
 * given input; `override` names a profile explicitly (a user setting or a
 * test). Reasons are returned alongside so a UI can explain the budget
 * instead of silently degrading.
 */
export function ragProfileFor(caps = detectCapabilities(), { override = null } = {}) {
  let tier = HARDWARE_PROFILES[override] ? override : HARDWARE_PROFILES[caps?.tier] ? caps.tier : "phone";
  const why = [HARDWARE_PROFILES[override] && override ? `override -> ${tier}` : `tier ${caps?.tier || "unknown"} -> ${tier}`];
  const formCap = HARDWARE_PROFILES[override] ? null : FORM_PROFILE_CAP[caps?.formFactor];
  if (formCap && PROFILE_ORDER.indexOf(tier) > PROFILE_ORDER.indexOf(formCap)) {
    why.push(`${caps.formFactor}: ${tier} budget capped at ${formCap}`);
    tier = formCap;
  }
  let p = { ...HARDWARE_PROFILES[tier], class: tier };
  if (caps?.saveData) {
    const down = PROFILE_ORDER[Math.max(0, PROFILE_ORDER.indexOf(tier) - 1)];
    const d = HARDWARE_PROFILES[down];
    p = { ...p, class: down, k: d.k, maxTokens: d.maxTokens, perDocTokens: d.perDocTokens, cacheEntries: d.cacheEntries, shards: 0, vectorDim: Math.min(p.vectorDim, d.vectorDim) };
    why.push(`save-data: retrieval budget of ${down}`);
  }
  const form = caps?.formFactor || "unknown";
  const cap = FORM_SHARD_CAP[form];
  if (cap !== undefined && p.shards > cap) {
    p.shards = cap;
    why.push(`${form}: shard fan-out capped at ${cap}`);
  }
  if (caps?.online === false) {
    if (p.shards) why.push("offline: shard fan-out disabled");
    p.shards = 0;
  }
  /* The connection is a budget input too. On a metered or slow radio the cost
     is bytes and battery, not RAM: 2G gets the smallest budget, 3G keeps the
     cache (it is what makes 3G usable) but never fans out shards, and 5G is
     only noted so the why[] line tells the truth about the fast path. */
  const net = String(caps?.effectiveType || "").toLowerCase();
  p.net = net || "unknown";
  if (/^(slow-2g|2g)$/.test(net)) {
    const down = PROFILE_ORDER[Math.max(0, PROFILE_ORDER.indexOf(p.class) - 1)];
    const d = HARDWARE_PROFILES[down];
    if (down !== p.class) {
      p = { ...p, class: down, k: Math.min(p.k, d.k), maxTokens: Math.min(p.maxTokens, d.maxTokens), perDocTokens: Math.min(p.perDocTokens, d.perDocTokens), shards: 0 };
    }
    why.push(`${net}: retrieval budget of ${down}, no shard fan-out`);
  } else if (net === "3g") {
    why.push("3g: no shard fan-out, query cache first");
    p.shards = 0;
  } else if (net === "4g" || net === "5g") {
    why.push(`${net}: network is not the bottleneck`);
  } else if (net === "6g") {
    why.push("6g (IMT-2030 target): capacity is not the constraint; the local index still sets k");
  } else if (net === "leo" || net === "satellite" || net === "satellite-leo") {
    why.push("leo satellite: ~50 ms RTT; shard fan-out stays parallel and the cache answers first");
  } else if (net === "geo" || net === "satellite-geo") {
    why.push("geo satellite: ~600 ms RTT; cache first, no shard fan-out");
    p.shards = 0;
  } else if (net === "d2c" || net === "direct-to-cell") {
    const down = PROFILE_ORDER[Math.max(0, PROFILE_ORDER.indexOf(p.class) - 1)];
    const d = HARDWARE_PROFILES[down];
    if (down !== p.class) {
      p = { ...p, class: down, k: Math.min(p.k, d.k), maxTokens: Math.min(p.maxTokens, d.maxTokens), perDocTokens: Math.min(p.perDocTokens, d.perDocTokens), shards: 0 };
    }
    why.push(`direct-to-cell: narrowband, retrieval budget of ${down}, no shard fan-out`);
  }
  why.push(caps?.webgpu ? "webgpu: dense embeddings stay on-device" : "no-webgpu: hashed embeddings only");
  if (caps?.webnn) why.push("webnn: NPU inference path available");
  return { ...p, why };
}
/** Link labels for the simulated budget table (the real reading stays in caps). */
export const NET_LABEL = { "slow-2g": "slow-2G", "2g": "2G", "3g": "3G", "4g": "4G", "5g": "5G", "6g": "6G", leo: "LEO sat", geo: "GEO sat", d2c: "Direct-to-cell", offline: "Offline" };
export const LINK_ROWS = ["2g", "3g", "4g", "5g", "offline"];
/** Terrestrial rows plus the satellite and 6G rows; opt in with linkBudgetRows(caps, { rows: EXTENDED_LINK_ROWS }). */
export const EXTENDED_LINK_ROWS = [...LINK_ROWS, "6g", "leo", "geo", "d2c"];

/**
 * Representative link numbers used by the budget and the latency hint.
 *   - 6G is the ITU IMT-2030 target (0.1-1 ms air latency, 300 Mbps-1 Gbps
 *     experienced), not a deployed network -- the row is labelled a target.
 *   - LEO constellations fly at roughly 550 km: a 25-60 ms round trip is
 *     typical, with tens to hundreds of Mbps on a flat-panel terminal.
 *   - GEO satellites sit at 35,786 km: the round trip alone is ~480-600 ms
 *     whatever the bandwidth.
 *   - Direct-to-cell is a narrowband LEO service for unmodified phones: SMS
 *     first, small data later, high latency.
 * These are engineering values for planning, not a carrier's SLA.
 */
export const LINK_META = {
  "slow-2g": { rttMs: 2200, mbps: 0.05, kind: "terrestrial", label: "slow-2G" },
  "2g": { rttMs: 800, mbps: 0.25, kind: "terrestrial", label: "2G" },
  "3g": { rttMs: 200, mbps: 1.6, kind: "terrestrial", label: "3G" },
  "4g": { rttMs: 60, mbps: 20, kind: "terrestrial", label: "4G" },
  "5g": { rttMs: 25, mbps: 120, kind: "terrestrial", label: "5G" },
  "6g": { rttMs: 1, mbps: 1000, kind: "terrestrial", label: "6G (IMT-2030 target)", target: true },
  leo: { rttMs: 50, mbps: 80, kind: "satellite", orbit: "LEO", altKm: 550, label: "LEO satellite" },
  geo: { rttMs: 600, mbps: 25, kind: "satellite", orbit: "GEO", altKm: 35786, label: "GEO satellite" },
  d2c: { rttMs: 900, mbps: 0.4, kind: "satellite", orbit: "LEO", label: "Direct-to-cell" },
  offline: { rttMs: null, mbps: 0, kind: "none", label: "Offline" },
};

/**
 * What the browser's readings suggest about the link. It can never identify a
 * satellite provider -- Navigator.connection exposes effectiveType, downlink
 * and rtt, not the access technology -- so this returns a low-confidence hint
 * from RTT alone and always says so. A GEO round trip and a congested cell can
 * look identical; the hint never names Starlink, Kuiper or any operator.
 */
export function linkHint(caps = {}) {
  if (caps?.online === false) return { kind: "none", label: "Offline", confidence: "high", why: ["navigator.onLine is false: the local index answers from cache"] };
  const et = String(caps?.effectiveType || "").toLowerCase();
  const rtt = Number(caps?.rtt);
  const downlink = Number(caps?.downlink);
  if (!Number.isFinite(rtt) || rtt <= 0) return { kind: "unknown", label: NET_LABEL[et] || "Unknown link", confidence: "none", why: ["the browser did not expose RTT"] };
  if (rtt >= 400) return { kind: "satellite", orbit: "GEO or high-latency", label: "High latency (GEO satellite or congested path)", confidence: "low", why: [`RTT ${rtt} ms: a GEO round trip is ~480-600 ms, but a busy mobile path can look the same`] };
  if (rtt >= 120 && (et === "4g" || et === "5g")) return { kind: "satellite", orbit: "LEO or mobile", label: "Satellite-ish latency", confidence: "low", why: [`RTT ${rtt} ms on ${et}: LEO is typically 25-60 ms, so this is LEO under load or a busy mobile path`] };
  if (et === "4g" || et === "5g") return { kind: "terrestrial", label: NET_LABEL[et], confidence: "medium", why: [`RTT ${rtt} ms${downlink ? `, ${downlink} Mbps down` : ""}`] };
  return { kind: "terrestrial", label: NET_LABEL[et] || et || "link", confidence: "medium", why: [`RTT ${rtt} ms`] };
}

/**
 * Terminal classes, not products. A flat panel, a dish, a handheld on
 * direct-to-cell, a ship's stabilised VSAT, an aircraft cabin link, an IoT
 * tracker and a vehicle terminal differ in orbit, antenna and handover -- so
 * each maps to a link row, a class ceiling and a shard cap. The class notes are
 * generic engineering descriptions; no operator or brand is claimed.
 */
export const TERMINAL_CLASSES = [
  { id: "flat-panel", label: "LEO flat-panel terminal", link: "leo", classCap: null, shardsCap: null, notes: "phased-array panel, ~25-60 ms, tens to hundreds of Mbps" },
  { id: "dish", label: "LEO dish terminal", link: "leo", classCap: null, shardsCap: null, notes: "motorised dish, same orbit, weather fade on the uplink" },
  { id: "handheld", label: "Handheld on direct-to-cell", link: "d2c", classCap: "phone-lite", shardsCap: 0, notes: "unmodified phone, narrowband, SMS first, small data later" },
  { id: "maritime", label: "Maritime VSAT", link: "geo", classCap: "laptop", shardsCap: 0, notes: "stabilised antenna, GEO round trip, high downlink" },
  { id: "aircraft", label: "Aircraft cabin link", link: "leo", classCap: "phone", shardsCap: 0, notes: "LEO with a satellite handover every few minutes" },
  { id: "iot", label: "IoT / asset tracker", link: "d2c", classCap: "phone-lite", shardsCap: 0, notes: "tiny payloads, duty-cycled, no interactive query" },
  { id: "vehicle", label: "Vehicle / mobile terminal", link: "leo", classCap: "phone", shardsCap: 0, notes: "mobility and sky obstruction in cities" },
];

/** The retrieval budget of this device behind a given terminal class. */
export function terminalBudget(caps = detectCapabilities(), terminalId = "flat-panel") {
  const t = TERMINAL_CLASSES.find((x) => x.id === terminalId) || TERMINAL_CLASSES[0];
  let p = ragProfileFor({ ...(caps || {}), online: caps?.online !== false, effectiveType: t.link });
  const why = [`terminal ${t.id}: ${t.notes}`];
  if (t.classCap && PROFILE_ORDER.indexOf(p.class) > PROFILE_ORDER.indexOf(t.classCap)) {
    const d = HARDWARE_PROFILES[t.classCap];
    p = { ...p, class: t.classCap, k: Math.min(p.k, d.k), maxTokens: Math.min(p.maxTokens, d.maxTokens), perDocTokens: Math.min(p.perDocTokens, d.perDocTokens), shards: 0 };
    why.push(`terminal caps the budget at ${t.classCap}`);
  }
  if (t.shardsCap !== null && p.shards > t.shardsCap) {
    p = { ...p, shards: t.shardsCap };
    why.push(`terminal caps fan-out at ${t.shardsCap}`);
  }
  return { terminal: t, profile: { ...p, why: [...p.why, ...why] }, why };
}

/**
 * What this device's retrieval budget becomes on each link, without waiting
 * for the network to actually change: one row per simulated link. Pure -- the
 * caps object is copied, never mutated, and the real probe stays untouched.
 * The offline row also clears the link reading so a stale "4g" cannot claim
 * the network is not the bottleneck while it is down.
 */
export function linkBudgetRows(caps = detectCapabilities(), { rows = LINK_ROWS } = {}) {
  const base = caps && typeof caps === "object" ? caps : {};
  const list = Array.isArray(rows) && rows.length ? rows : LINK_ROWS;
  return list.map((link) => {
    const sim = link === "offline" ? { ...base, online: false, effectiveType: "offline" } : { ...base, online: true, effectiveType: link };
    const p = ragProfileFor(sim);
    return { link, label: NET_LABEL[link] || link, class: p.class, k: p.k, maxTokens: p.maxTokens, maxDocs: p.maxDocs, shards: p.shards, net: p.net, why: p.why };
  });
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
  constructor({ k1 = 1.2, b = 0.75, titleBoost = 1.35 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.titleBoost = titleBoost;
    this.docs = []; // { id, text, meta, len, tf: Map, titleTf: Map }
    this.df = new Map();
    this.totalLen = 0;
    this.tombstones = new Set();
    this.ids = new Set(); // ids of rows physically present (tombstoned rows stay until compact)
    this._post = null; // lazy inverted index: term -> Int32Array of doc row indices
    this._scores = null; // scratch accumulators, reused across searches
    this._kden = null;
    this._stamp = null;
    this._gen = 0;
  }

  /**
   * Term -> row indices, built once per mutation generation. Search then
   * touches only documents that contain a query term instead of scoring
   * every row, which is what keeps a large index sub-millisecond.
   */
  postings() {
    if (this._post) return this._post;
    const post = new Map();
    for (let i = 0; i < this.docs.length; i++) {
      const doc = this.docs[i];
      for (const [t, count] of doc.tf) {
        let e = post.get(t);
        if (!e) post.set(t, (e = { ids: [], tf: [], ttl: [] }));
        e.ids.push(i);
        e.tf.push(count);
        e.ttl.push(doc.titleTf && doc.titleTf.has(t) ? 1 : 0);
      }
    }
    for (const [t, e] of post) {
      post.set(t, { ids: Int32Array.from(e.ids), tf: Float32Array.from(e.tf), ttl: Uint8Array.from(e.ttl) });
    }
    this._post = post;
    return post;
  }

  /** Adds documents. Re-adding an id replaces its previous row (upsert, not duplicate). */
  add(docs) {
    const list = Array.isArray(docs) ? docs : [];
    const replace = new Set(list.map((d) => String(d?.id)).filter((id) => this.byIdHas(id)));
    if (replace.size) {
      const keep = [];
      for (const d of this.docs) {
        if (!replace.has(d.id)) { keep.push(d); continue; }
        this.ids.delete(d.id);
        this.totalLen -= d.len;
        for (const t of d.tf.keys()) {
          const cur = (this.df.get(t) || 0) - 1;
          if (cur <= 0) this.df.delete(t);
          else this.df.set(t, cur);
        }
      }
      this.docs = keep;
    }
    for (const doc of list) {
      this.tombstones.delete(String(doc?.id));
      const title = doc.title || "";
      const toks = tokenize(`${title} ${doc.text || ""}`);
      if (!toks.length) continue;
      const tf = new Map();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      const titleTf = new Map();
      for (const t of tokenize(title)) titleTf.set(t, (titleTf.get(t) || 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
      this.docs.push({ id: String(doc.id), text: doc.text || "", meta: doc.meta || null, len: toks.length, tf, titleTf });
      this.ids.add(String(doc.id));
      this.totalLen += toks.length;
    }
    this._post = null;
    return this;
  }

  byIdHas(id) {
    return this.ids.has(id);
  }

  /** Marks ids deleted: they stop scoring immediately and drop on compact(). */
  delete(ids) {
    let n = 0;
    for (const id of Array.isArray(ids) ? ids : [ids]) {
      const key = String(id);
      if (this.tombstones.has(key) || !this.byIdHas(key)) continue;
      this.tombstones.add(key);
      n++;
    }
    return n;
  }

  /** Physically removes tombstoned rows and rebuilds df/totalLen. */
  compact() {
    if (!this.tombstones.size) return 0;
    const keep = this.docs.filter((d) => !this.tombstones.has(d.id));
    const removed = this.docs.length - keep.length;
    this.docs = keep;
    this.ids = new Set(keep.map((d) => d.id));
    this.tombstones.clear();
    this.df.clear();
    this.totalLen = 0;
    for (const d of keep) {
      this.totalLen += d.len;
      for (const t of d.tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
    }
    this._post = null;
    return removed;
  }

  get size() {
    return this.docs.length - this.tombstones.size;
  }
  /**
   * Physically drops the oldest rows beyond maxDocs (insertion order) and
   * rebuilds df/totalLen, so a memory-bound device keeps a bounded index.
   * Returns the evicted ids, oldest first.
   */
  evictOldest(maxDocs) {
    const max = Math.max(0, Math.floor(Number(maxDocs) || 0));
    if (!max || this.docs.length <= max) return [];
    const cut = this.docs.length - max;
    const evicted = this.docs.slice(0, cut).map((d) => d.id);
    const keep = this.docs.slice(cut);
    const keepIds = new Set(keep.map((d) => d.id));
    this.docs = keep;
    this.ids = keepIds;
    this.tombstones = new Set([...this.tombstones].filter((id) => keepIds.has(id)));
    this.df.clear();
    this.totalLen = 0;
    for (const d of keep) {
      this.totalLen += d.len;
      for (const t of d.tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
    }
    this._post = null;
    return evicted;
  }

  get avgdl() {
    return this.docs.length ? this.totalLen / this.docs.length : 0;
  }

  search(query, { k = 8 } = {}) {
    const q = [...new Set(tokenize(query))];
    if (!q.length || !this.docs.length) return [];
    const n = this.docs.length;
    const avg = this.avgdl || 1;
    const post = this.postings();
    const terms = [];
    for (const term of q) {
      const e = post.get(term);
      const df = this.df.get(term) || 0;
      if (!e || !df) continue;
      terms.push([e, Math.log(1 + (n - df + 0.5) / (df + 0.5))]);
    }
    if (!terms.length) return [];
    const nslots = Math.max(64, n);
    const scores = this._scores && this._scores.length >= n ? this._scores : (this._scores = new Float64Array(nslots));
    const kden = this._kden && this._kden.length >= n ? this._kden : (this._kden = new Float64Array(nslots));
    const stamp = this._stamp && this._stamp.length >= n ? this._stamp : (this._stamp = new Int32Array(nslots));
    const gen = ++this._gen;
    const { k1, b, titleBoost } = this;
    const docs = this.docs;
    const tomb = this.tombstones.size ? this.tombstones : null;
    for (const [e, idf] of terms) {
      const ids = e.ids, tfs = e.tf, ttl = e.ttl;
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j];
        if (tomb && tomb.has(docs[i].id)) continue;
        const doc = docs[i];
        const kd = stamp[i] === gen ? kden[i] : (kden[i] = k1 * (1 - b + b * (doc.len / avg)), stamp[i] = gen, kden[i]);
        const tf = tfs[j];
        const boosted = ttl[j] ? tf * titleBoost : tf;
        scores[i] += idf * ((boosted * (k1 + 1)) / (boosted + kd));
      }
    }
    const out = [];
    // One pass in row order collects and clears: ties keep document order,
    // exactly like the previous stable sort, without a touched list or sort.
    if (k > 0) {
      const top = [];
      for (let i = 0; i < n; i++) {
        const s = scores[i];
        if (s !== 0) scores[i] = 0;
        if (!(s > 0)) continue;
        if (top.length >= k && s <= top[top.length - 1].score) continue;
        let pos = top.length;
        while (pos > 0 && top[pos - 1].score < s) pos--;
        top.splice(pos, 0, { i, score: s });
        if (top.length > k) top.pop();
      }
      for (const t of top) {
        const doc = docs[t.i];
        out.push({ id: doc.id, score: t.score, text: doc.text, meta: doc.meta });
      }
    } else {
      const all = [];
      for (let i = 0; i < n; i++) {
        const s = scores[i];
        if (s !== 0) scores[i] = 0;
        if (s > 0) all.push({ id: docs[i].id, score: s, text: docs[i].text, meta: docs[i].meta });
      }
      all.sort((a, b) => b.score - a.score);
      out.push(...all.slice(0, k));
    }
    return out;
  }

  /**
   * v3 shares one vocabulary across all documents: each term string is
   * written once and every tf row is a flat [termIdx, count, ...] pair list,
   * which is a fraction of the v2 size that repeated the strings per doc.
   * v2 payloads still load through fromJSON.
   */
  toJSON() {
    const vocab = [];
    const termIdx = new Map();
    const index = (t) => {
      let i = termIdx.get(t);
      if (i === undefined) { i = vocab.length; vocab.push(t); termIdx.set(t, i); }
      return i;
    };
    const docs = this.docs.map((d) => {
      const tf = [];
      for (const [t, c] of d.tf) tf.push(index(t), c);
      const titleTf = [];
      for (const [t, c] of d.titleTf || new Map()) titleTf.push(index(t), c);
      return { id: d.id, text: d.text, meta: d.meta, len: d.len, tf, titleTf };
    });
    return { v: 3, k1: this.k1, b: this.b, titleBoost: this.titleBoost, totalLen: this.totalLen, tombstones: [...this.tombstones], vocab, docs };
  }

  static fromJSON(json) {
    const idx = new BM25Index({ k1: json?.k1, b: json?.b, titleBoost: json?.titleBoost });
    idx.totalLen = json?.totalLen || 0;
    idx.tombstones = new Set(json?.tombstones || []);
    const vocab = Array.isArray(json?.vocab) ? json.vocab : null;
    const toMap = (pairs) => {
      const m = new Map();
      if (!pairs) return m;
      if (vocab) for (let i = 0; i + 1 < pairs.length; i += 2) m.set(vocab[pairs[i]], pairs[i + 1]);
      else for (const [t, c] of pairs) m.set(t, c);
      return m;
    };
    for (const d of json?.docs || []) {
      const tf = toMap(d.tf);
      idx.docs.push({ id: d.id, text: d.text, meta: d.meta, len: d.len, tf, titleTf: toMap(d.titleTf) });
      idx.ids.add(String(d.id));
      for (const t of tf.keys()) idx.df.set(t, (idx.df.get(t) || 0) + 1);
    }
    return idx;
  }
}

/* ------------------------------------------------------------------ */
/* Distributed RAG (2026-12-14)                                         */
/* ------------------------------------------------------------------ */
/* Hybrid lexical + dense retrieval, MMR diversification, byte-budgeted
 * context packing, deterministic sharding across peers, an offline/online
 * sync log and an LRU query cache. Same rules as the rest of the file: no
 * network calls, no model weights, everything serialisable and optional.
 * Vectors are supplied by the caller (a local embedding model such as
 * EmbeddingGemma via the engine, or hashEmbedding as an offline fallback). */

function fnv1a(text) {
  let h = 0x811c9dc5;
  const s = String(text ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** fnv1a over `a + " " + b` without building the string. */
function fnv1aPair(a, b) {
  let h = 0x811c9dc5;
  for (let i = 0; i < a.length; i++) {
    h ^= a.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= 32;
  h = Math.imul(h, 0x01000193);
  for (let i = 0; i < b.length; i++) {
    h ^= b.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function normalizeVec(v) {
  if (!v || typeof v.length !== "number" || !v.length) return null;
  const out = new Float32Array(v.length);
  let norm = 0;
  for (let i = 0; i < v.length; i++) {
    const x = Number(v[i]) || 0;
    out[i] = x;
    norm += x * x;
  }
  if (!norm) return null;
  norm = Math.sqrt(norm);
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

/** Cosine similarity; 0 for mismatched or empty vectors. */
export function cosine(a, b) {
  if (!a || !b || a.length !== b.length || !a.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Deterministic feature-hashed embedding -- the offline fallback when no
 * local embedding model is reachable. Language-aware through tokenize()
 * (CJK bigrams included), unit length, stable across runs and devices.
 * It is a bag-of-features vector, not a learned embedding: good recall for
 * exact terminology, no synonym understanding.
 */
export function hashEmbedding(text, { dim = 256 } = {}) {
  const d = Math.max(8, Math.floor(dim));
  const acc = new Float64Array(d);
  const toks = tokenize(text);
  for (const t of toks) {
    const h = fnv1a(t);
    acc[h % d] += (h >>> 16) & 1 ? -1 : 1;
  }
  for (let j = 0; j < toks.length - 1; j++) {
    const h = fnv1aPair(toks[j], toks[j + 1]);
    acc[h % d] += ((h >>> 16) & 1 ? -1 : 1) * 0.5;
  }
  let norm = 0;
  for (let i = 0; i < d; i++) norm += acc[i] * acc[i];
  norm = Math.sqrt(norm);
  const out = new Float32Array(d);
  if (!norm) return out;
  for (let i = 0; i < d; i++) out[i] = acc[i] / norm;
  return out;
}

/* ---------------- int8 vector index ---------------- */

const B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function bytesToB64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64C[b0 >> 2];
    out += B64C[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? B64C[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? B64C[b2 & 63] : "=";
  }
  return out;
}

function b64ToBytes(str) {
  const clean = String(str ?? "").replace(/=+$/, "");
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64C.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64C.indexOf(clean[i + 1]) : 0;
    const c2 = i + 2 < clean.length ? B64C.indexOf(clean[i + 2]) : 0;
    const c3 = i + 3 < clean.length ? B64C.indexOf(clean[i + 3]) : 0;
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out.push((n >> 16) & 255);
    if (i + 2 < clean.length) out.push((n >> 8) & 255);
    if (i + 3 < clean.length) out.push(n & 255);
  }
  return Uint8Array.from(out);
}

function quantizeInt8(vec) {
  let maxAbs = 0;
  for (let i = 0; i < vec.length; i++) maxAbs = Math.max(maxAbs, Math.abs(vec[i]));
  const scale = maxAbs ? maxAbs / 127 : 1;
  const q = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) q[i] = Math.max(-127, Math.min(127, Math.round(vec[i] / scale)));
  return { scale, q };
}

/**
 * Exact nearest-neighbour index over int8-quantised unit vectors.
 * 4x smaller than float32 on disk (base64 in JSON), one multiply per
 * dimension per query, so a few thousand chunks stay sub-millisecond on a
 * phone. Scores are approximate cosine in [-1, 1].
 */
export class VectorIndex {
  constructor({ dim = 0 } = {}) {
    this.dim = dim | 0;
    this.docs = [];
    this.byId = new Map();
    this._flat = null; // lazy contiguous copy for the scan: Int8Array rows + scales
  }

  /** Rows packed side by side, so a search scans contiguous memory. */
  flatData() {
    if (this._flat) return this._flat;
    const dim = this.dim, m = this.docs.length;
    const rows = new Int8Array(m * dim);
    const scales = new Float64Array(m);
    for (let r = 0; r < m; r++) {
      const row = this.docs[r];
      rows.set(row.q, r * dim);
      scales[r] = row.scale;
    }
    this._flat = { rows, scales };
    return this._flat;
  }

  get size() {
    return this.docs.length;
  }

  add(items) {
    let added = 0;
    for (const item of Array.isArray(items) ? items : []) {
      const vec = normalizeVec(item?.vector);
      if (!vec) continue;
      if (!this.dim) this.dim = vec.length;
      if (vec.length !== this.dim) throw new Error(`vector dim ${vec.length} != index dim ${this.dim}`);
      const id = String(item.id);
      if (this.byId.has(id)) this.delete(id);
      const { scale, q } = quantizeInt8(vec);
      const row = { id, q, scale, text: item.text || "", meta: item.meta || null };
      this.docs.push(row);
      this.byId.set(id, row);
      this._flat = null;
      added++;
    }
    return added;
  }

  delete(id) {
    const row = this.byId.get(String(id));
    if (!row) return false;
    this.byId.delete(String(id));
    this.docs = this.docs.filter((d) => d !== row);
    this._flat = null;
    return true;
  }

  vectorOf(id) {
    const row = this.byId.get(String(id));
    if (!row) return null;
    const out = new Float32Array(this.dim);
    for (let i = 0; i < this.dim; i++) out[i] = row.q[i] * row.scale;
    return out;
  }

  search(query, { k = 8, minScore = -1 } = {}) {
    const qv = normalizeVec(query);
    if (!qv || qv.length !== this.dim || !this.docs.length) return [];
    const dim = this.dim;
    const docs = this.docs;
    if (k > 0) {
      const cap = Math.floor(k);
      if (!cap) return [];
      const { rows, scales } = this.flatData();
      // A hash embedding is mostly zeros: skip them, in ascending index order,
      // so the sum is bit-identical to the full loop.
      const nz = [];
      for (let i = 0; i < dim; i++) if (qv[i] !== 0) nz.push(i);
      const sparse = nz.length * 2 <= dim;
      const top = [];
      for (let r = 0; r < docs.length; r++) {
        const off = r * dim;
        let dot = 0;
        if (sparse) {
          for (let j = 0; j < nz.length; j++) {
            const i = nz[j];
            dot += rows[off + i] * qv[i];
          }
        } else {
          for (let i = 0; i < dim; i++) dot += rows[off + i] * qv[i];
        }
        const score = dot * scales[r];
        if (!(score >= minScore)) continue;
        if (top.length >= cap) {
          const last = top[top.length - 1];
          if (score < last.score || (score === last.score && docs[r].id > last.id)) continue;
        }
        const id = docs[r].id;
        let lo = 0, hi = top.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          const m = top[mid];
          if (m.score > score || (m.score === score && m.id < id)) lo = mid + 1;
          else hi = mid;
        }
        top.splice(lo, 0, { id, score, text: docs[r].text, meta: docs[r].meta });
        if (top.length > cap) top.pop();
      }
      return top;
    }
    const scored = [];
    for (const row of docs) {
      let dot = 0;
      for (let i = 0; i < dim; i++) dot += row.q[i] * qv[i];
      const score = dot * row.scale;
      if (score >= minScore) scored.push({ id: row.id, score, text: row.text, meta: row.meta });
    }
    scored.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    return scored.slice(0, k);
  }

  toJSON() {
    return {
      v: 1,
      dim: this.dim,
      docs: this.docs.map((d) => ({
        id: d.id,
        s: d.scale,
        q: bytesToB64(new Uint8Array(d.q.buffer, d.q.byteOffset, d.q.length)),
        text: d.text,
        meta: d.meta,
      })),
    };
  }

  static fromJSON(json) {
    const idx = new VectorIndex({ dim: json?.dim || 0 });
    for (const d of json?.docs || []) {
      const row = { id: String(d.id), q: Int8Array.from(b64ToBytes(d.q)), scale: Number(d.s) || 1, text: d.text || "", meta: d.meta || null };
      idx.docs.push(row);
      idx.byId.set(row.id, row);
    }
    return idx;
  }
}

/* ---------------- rank fusion, diversity, context packing ---------------- */

/**
 * Reciprocal-rank fusion of any number of ranked lists. Rank-based, so a
 * BM25 score and a cosine score never have to share a scale. `weights` is
 * per list name ({ lexical: 1, dense: 1, swarm: 0.8 }).
 */
export function fuseRanked(lists, { k = 8, rrfK = 60, weights = {} } = {}) {
  const merged = new Map();
  (lists || []).forEach((entry, li) => {
    const name = entry?.name || `list${li}`;
    const weight = Number(weights[name] ?? 1);
    const hits = Array.isArray(entry) ? entry : entry?.hits || [];
    hits.forEach((hit, i) => {
      const id = String(hit.id);
      const cur = merged.get(id) || { id, fused: 0, ranks: {}, text: hit.text || "", meta: hit.meta || null };
      cur.fused += weight / (rrfK + i + 1);
      cur.ranks[name] = i + 1;
      if (!cur.text && hit.text) cur.text = hit.text;
      if (!cur.meta && hit.meta) cur.meta = hit.meta;
      merged.set(id, cur);
    });
  });
  const best = (h) => Math.min(...Object.values(h.ranks));
  return [...merged.values()]
    .sort((a, b) => b.fused - a.fused || best(a) - best(b) || (a.id < b.id ? -1 : 1))
    .slice(0, k);
}

function jaccard(a, b) {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/**
 * Maximal marginal relevance. Picks relevant hits while penalising ones
 * that duplicate an already selected hit (cosine when vectors are given,
 * token Jaccard otherwise). lambda 1 = pure relevance, 0 = pure diversity.
 */
export function mmrSelect(hits, { k = 8, lambda = 0.7, vectorOf = null } = {}) {
  const pool = Array.isArray(hits) ? hits : [];
  if (!pool.length) return [];
  const scores = pool.map((h) => Number(h.fused ?? h.score) || 0);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const rel = (i) => (max > min ? (scores[i] - min) / (max - min) : 1);
  const vec = pool.map((h) => {
    try { return vectorOf ? vectorOf(h) : null; } catch { return null; }
  });
  const sim = (i, j) => {
    const a = vec[i], b = vec[j];
    if (a && b && a.length === b.length) return cosine(a, b);
    return jaccard(pool[i].text, pool[j].text);
  };
  const chosen = [];
  const rest = pool.map((_, i) => i);
  while (chosen.length < Math.min(k, pool.length) && rest.length) {
    let best = 0, bestVal = -Infinity;
    for (let r = 0; r < rest.length; r++) {
      const i = rest[r];
      let div = 0;
      for (const c of chosen) div = Math.max(div, sim(i, c));
      const val = lambda * rel(i) - (1 - lambda) * div;
      if (val > bestVal) { bestVal = val; best = r; }
    }
    chosen.push(rest[best]);
    rest.splice(best, 1);
  }
  return chosen.map((i) => ({ ...pool[i], mmr: Math.round(rel(i) * 1000) / 1000 }));
}

/** Best-effort prefix cut so tokenize(prefix).length <= maxTokens. */
function truncateToTokens(text, maxTokens) {
  const src = String(text ?? "");
  if (!src) return "";
  if (tokenize(src).length <= maxTokens) return src;
  let lo = 0, hi = src.length, best = 0;
  for (let i = 0; i < 14 && lo <= hi; i++) {
    const mid = (lo + hi) >> 1;
    if (tokenize(src.slice(0, mid)).length <= maxTokens) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return `${src.slice(0, best).trimEnd()}…`;
}

/**
 * Packs retrieved hits into a numbered context block under a token budget.
 * Citations are [n] in selection order, each with its title and URL, so an
 * answer can quote [2] and a reader can resolve it. Returns the accounting
 * (used / dropped / tokens / chars) rather than hiding it.
 */
export function packContext(hits, { maxTokens = 1200, perDocTokens = 360 } = {}) {
  const list = Array.isArray(hits) ? hits : [];
  const parts = [];
  let tokens = 0;
  let used = 0;
  for (const hit of list) {
    const title = hit?.meta?.title || hit?.id || "doc";
    const url = hit?.meta?.url ? ` (${hit.meta.url})` : "";
    const header = `[${used + 1}] ${title}${url}`;
    const headTokens = tokenize(header).length;
    const budget = Math.max(24, Math.min(perDocTokens, maxTokens - headTokens));
    const body = truncateToTokens(hit?.text || "", budget);
    const cost = headTokens + tokenize(body).length;
    if (used > 0 && tokens + cost > maxTokens) continue;
    parts.push(`${header}\n${body}`);
    tokens += cost;
    used++;
  }
  const text = parts.join("\n\n");
  return { text, used, dropped: list.length - used, tokens, chars: text.length };
}/* ---------------- query understanding, snippets, extractive answers ---------------- */

/** Small hand-kept synonym table for OSINT/wealth queries. No model needed. */
export const QUERY_SYNONYMS = {
  hnwi: ["high-net-worth"],
  uhnwi: ["ultra-high-net-worth", "billionaire"],
  billionaire: ["uhnwi", "net worth"],
  millionaire: ["hnwi", "net worth"],
  "family office": ["single family office", "investment office"],
  owner: ["ownership", "beneficial owner", "controller"],
  owns: ["ownership", "beneficial owner"],
  yacht: ["vessel", "superyacht", "ais"],
  jet: ["aircraft", "tail number", "faa"],
  fund: ["fund manager", "vehicle", "lp"],
  sanction: ["sanctions", "pep", "designated"],
  offshore: ["bvi", "cayman", "shell company"],
  psc: ["person with significant control", "psc"],
  donation: ["donor", "contribution", "campaign"],
  donor: ["donation", "contribution"],
  property: ["real estate", "parcel", "deed"],
  probate: ["estate", "will", "executor"],
  aircraft: ["jet", "tail number", "faa"],
  vessel: ["yacht", "imo", "ship"],
};

/**
 * Weighted query expansion: original terms keep weight 1, each synonym
 * gets 0.6 so an expansion can never outrank an exact match. Deduped.
 */
export function expandQuery(text, { synonyms = QUERY_SYNONYMS, maxExtra = 6, weight = 0.6 } = {}) {
  const lower = ` ${String(text || "").toLowerCase()} `;
  const base = [...new Set(tokenize(text))];
  const seen = new Set(base);
  const out = [];
  for (const [key, alts] of Object.entries(synonyms || {})) {
    if (!lower.includes(` ${key} `) && !lower.includes(`${key} `)) continue;
    for (const alt of alts) {
      for (const term of tokenize(alt)) {
        if (seen.has(term)) continue;
        seen.add(term);
        out.push({ term, weight, from: key });
        if (out.length >= maxExtra) return out;
      }
    }
  }
  return out;
}

/** One highlighted window around the best query-term cluster. */
export function snippet(text, query, { maxChars = 220 } = {}) {
  const src = String(text || "").replace(/\s+/g, " ").trim();
  if (!src) return { text: "", start: 0, highlights: [] };
  if (src.length <= maxChars) return { text: src, start: 0, highlights: [] };
  const terms = new Set([...tokenize(query), ...expandQuery(query).map((e) => e.term)]);
  const lower = src.toLowerCase();
  const positions = [];
  for (const term of terms) {
    let at = lower.indexOf(term);
    while (at >= 0 && positions.length < 200) {
      positions.push(at);
      at = lower.indexOf(term, at + term.length);
    }
  }
  positions.sort((a, b) => a - b);
  let best = 0;
  let bestHits = -1;
  for (const p of positions) {
    let hits = 0;
    for (const q of positions) if (q >= p && q <= p + maxChars) hits++;
    if (hits > bestHits) { bestHits = hits; best = p; }
  }
  const start = Math.max(0, Math.min(src.length - maxChars, best - Math.floor(maxChars / 4)));
  const windowText = src.slice(start, start + maxChars);
  const highlights = [...terms].filter((t) => windowText.toLowerCase().includes(t)).slice(0, 8);
  const lead = start > 0 ? "\u2026" : "";
  const tail = start + maxChars < src.length ? "\u2026" : "";
  return { text: lead + windowText + tail, start, highlights };
}

function sentences(text, max) {
  const parts = String(text || "").replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-Z0-9\u00c0-\u024f\u0400-\u04ff])/);
  const out = [];
  for (const part of parts) {
    const s = part.trim();
    if (s.length < 24) continue;
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Extractive answer: the best sentences from the top passages, each tied to
 * its source id. Never invents text; the caller's LLM can rewrite it later.
 */
export function extractAnswer(hits, { maxSentences = 3, maxChars = 480, query = "" } = {}) {
  const list = Array.isArray(hits) ? hits : [];
  const citations = [];
  const picked = [];
  let chars = 0;
  for (const hit of list) {
    const id = hit?.id || "doc";
    const title = hit?.meta?.title || id;
    const url = hit?.meta?.url || null;
    const sents = sentences(hit?.text || "", maxSentences);
    if (!sents.length) continue;
    citations.push({ id, title, url });
    for (const s of sents) {
      if (picked.length >= maxSentences || chars + s.length > maxChars) break;
      picked.push(s);
      chars += s.length;
    }
    if (picked.length >= maxSentences || chars >= maxChars) break;
  }
  const answer = picked.join(" ");
  return { query, answer, citations, used: citations.length };
}

function schema(props, required = []) {
  return { type: "object", properties: props, required };
}

/** MCP tools/list payload for the RAG surface. Upsert is opt-in (write path). */
export function mcpToolManifest({ includeUpsert = false } = {}) {
  const tools = [
    {
      name: "rag_search",
      description: "Hybrid lexical+dense retrieval over the local or edge RAG index. Returns ranked passages with source ids and snippets.",
      inputSchema: schema({ query: { type: "string" }, k: { type: "number" }, maxTokens: { type: "number" } }, ["query"]),
    },
    {
      name: "rag_answer",
      description: "Extractive, cited answer from the top passages. No text is invented; every sentence maps to a source id.",
      inputSchema: schema({ query: { type: "string" }, k: { type: "number" }, maxSentences: { type: "number" } }, ["query"]),
    },
    {
      name: "rag_stats",
      description: "Index size, shard and sync state of this RAG node.",
      inputSchema: schema({}),
    },
  ];
  if (includeUpsert) {
    tools.push({
      name: "rag_upsert",
      description: "Add or replace documents in the index and append them to the sync log.",
      inputSchema: schema({ docs: { type: "array", items: { type: "object" } } }, ["docs"]),
    });
  }
  return tools;
}

/* ---------------- distributed sharding ---------------- */

/**
 * Deterministic rendezvous assignment of documents to shards (peers).
 * Same docs + salt + shard count -> same split on every device, so a peer
 * can re-verify an assignment without coordination. One doc lives on
 * exactly one shard; a rebalance only moves the docs whose score changed.
 */
export function shardDocs(docs, { shards = 2, salt = "atl-rag" } = {}) {
  const n = Math.max(1, Math.floor(shards));
  const out = Array.from({ length: n }, () => []);
  for (const doc of docs || []) {
    const id = String(doc?.id ?? "");
    let best = 0, bestScore = -1;
    for (let s = 0; s < n; s++) {
      const score = parseInt(hash32(`${salt}|${s}|${id}`), 36);
      if (score > bestScore) { bestScore = score; best = s; }
    }
    out[best].push(doc);
  }
  return { shards: out, plan: { shards: n, sizes: out.map((s) => s.length), total: (docs || []).length } };
}

/**
 * Merges per-shard ranked results (federated RAG: only hits travel, never
 * raw indexes). A shard that failed or timed out is reported, not hidden --
 * `partial` is true and the answer still uses the shards that replied.
 */
export function mergeShardResults(results, { k = 8, rrfK = 60 } = {}) {
  const rows = Array.isArray(results) ? results : [];
  const lists = [];
  const shards = rows.map((r, i) => {
    const ok = !r?.error && r?.ok !== false && Array.isArray(r?.hits);
    const hits = ok ? r.hits : [];
    if (hits.length) lists.push({ name: `s${r?.shard ?? i}`, hits });
    return { shard: r?.shard ?? i, ok, ms: Number(r?.ms) || 0, count: hits.length, error: r?.error || null };
  });
  return { hits: fuseRanked(lists, { k, rrfK }), shards, partial: shards.some((s) => !s.ok) };
}

/* ---------------- offline / online sync log ---------------- */

/**
 * Append-only index oplog with last-writer-wins merge, so a device that
 * worked offline can sync when a connection appears and never resurrect a
 * deleted doc. Ordering key is (at, device, seq); tombstones are kept until
 * compact() is explicitly called. Serialisable to IndexedDB as JSON.
 */
export class RagSyncLog {
  constructor({ deviceId = "device", now = () => Date.now() } = {}) {
    this.deviceId = deviceId;
    this.now = now;
    this.seq = 0;
    this.entries = [];
    /* Origin identities (device:originSeq) already present, so gossip re-delivering
       the same write is a no-op instead of a re-stamped duplicate entry. */
    this.origins = new Set();
  }

  append(op, { id, doc = null, at = this.now() } = {}) {
    if (op !== "upsert" && op !== "delete") throw new Error("op must be upsert or delete");
    if (id === undefined || id === null || id === "") throw new Error("id required");
    const seq = ++this.seq;
    const entry = { seq, oseq: seq, id: String(id), op, doc: op === "upsert" ? doc : null, at: Number(at) || 0, device: this.deviceId };
    this.entries.push(entry);
    this.origins.add(`${entry.device}:${seq}`);
    return { ...entry };
  }

  since(seq = 0) {
    return this.entries.filter((e) => e.seq > seq).map((e) => ({ ...e }));
  }

  get lastSeq() {
    return this.seq;
  }

  static rank(e) {
    /* oseq is the writer's own sequence; a merged entry's local seq is re-stamped
       and must never decide who wins a same-device, same-timestamp tie. */
    return [Number(e?.at) || 0, String(e?.device || ""), Number(e?.oseq ?? e?.seq) || 0];
  }

  static newer(a, b) {
    const ra = RagSyncLog.rank(a);
    const rb = RagSyncLog.rank(b);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] > rb[i];
    return false;
  }

  latest() {
    const map = new Map();
    for (const e of this.entries) {
      const cur = map.get(e.id);
      if (!cur || RagSyncLog.newer(e, cur)) map.set(e.id, e);
    }
    return map;
  }

  liveDocs() {
    return [...this.latest().values()].filter((e) => e.op === "upsert").map((e) => e.doc);
  }

  merge(remote) {
    const incoming = Array.isArray(remote) ? remote : remote?.entries || [];
    const map = this.latest();
    let applied = 0, skipped = 0, conflicts = 0;
    for (const raw of incoming) {
      if (!raw || raw.id === undefined || raw.id === null) { skipped++; continue; }
      const id = String(raw.id);
      const origin = raw.org || `${raw.device || "remote"}:${Number(raw.oseq ?? raw.seq) || 0}`;
      if (this.origins.has(origin)) { skipped++; continue; }
      const cur = map.get(id);
      if (cur && !RagSyncLog.newer(raw, cur)) { skipped++; continue; }
      const op = raw.op === "delete" ? "delete" : "upsert";
      // A conflict is a same-timestamp divergence resolved by the device tiebreak;
      // a strictly newer write is a normal update, not a conflict.
      if (cur && Number(raw.at) === Number(cur.at) && (cur.op !== op || JSON.stringify(cur.doc) !== JSON.stringify(raw.doc ?? null))) conflicts++;
      const entry = { seq: ++this.seq, oseq: Number(raw.oseq ?? raw.seq) || 0, org: origin, id, op, doc: op === "upsert" ? raw.doc ?? null : null, at: Number(raw.at) || 0, device: String(raw.device || "remote") };
      this.entries.push(entry);
      this.origins.add(origin);
      map.set(id, entry);
      applied++;
    }
    return { applied, skipped, conflicts };
  }

  compact() {
    const keep = new Set([...this.latest().values()].map((e) => e.seq));
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => keep.has(e.seq));
    this.origins = new Set(this.entries.map((e) => e.org || `${e.device}:${e.oseq ?? e.seq}`));
    return { before, after: this.entries.length };
  }

  toJSON() {
    return { v: 1, device: this.deviceId, seq: this.seq, entries: this.entries.map((e) => ({ ...e })) };
  }

  static fromJSON(json, opts = {}) {
    const log = new RagSyncLog({ ...opts, deviceId: opts.deviceId || json?.device || "device" });
    log.entries = (json?.entries || []).map((e) => ({ ...e }));
    log.seq = log.entries.reduce((m, e) => Math.max(m, Number(e.seq) || 0), Number(json?.seq) || 0);
    log.origins = new Set(log.entries.map((e) => e.org || `${e.device}:${e.oseq ?? e.seq}`));
    return log;
  }
}

/* ---------------- query cache ---------------- */

function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
}

/** Bounded LRU for retrieval results; keys are stable hashes of query + params. */
export class QueryCache {
  constructor({ maxEntries = 128 } = {}) {
    const n = Math.floor(Number(maxEntries));
    this.maxEntries = Number.isFinite(n) ? Math.max(1, n) : 128;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  key(query, params = {}) {
    return hash32(`${String(query)}\u0000${stableStringify(params)}`);
  }

  get(key) {
    if (!this.map.has(key)) { this.misses++; return null; }
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    this.hits++;
    return value;
  }

  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.maxEntries) {
      this.map.delete(this.map.keys().next().value);
      this.evictions++;
    }
    return value;
  }

  clear() {
    this.map.clear();
  }

  get stats() {
    const total = this.hits + this.misses;
    return { size: this.map.size, maxEntries: this.maxEntries, hits: this.hits, misses: this.misses, evictions: this.evictions, hitRate: total ? Math.round((this.hits / total) * 1000) / 1000 : 0 };
  }
}

/** Races a promise against a timer; resolves `fallback` instead of rejecting. */
export async function withTimeout(promise, ms, fallback = null) {
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), Math.max(0, Number(ms) || 0)); });
  try {
    return await Promise.race([Promise.resolve(promise).catch(() => fallback), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- the pipeline ---------------- */

const defaultOnline = () => (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean" ? navigator.onLine : true);

/**
 * One retrieval pipeline shared by the browser, agents and tests:
 * ingest -> (lexical + dense [+ federated shards]) -> RRF -> MMR -> pack.
 *
 *   embed        async (text) => vector | null   (local embedding model)
 *   bm25         BM25Index
 *   vectors      VectorIndex | null
 *   cache        QueryCache | null
 *   sync         RagSyncLog | null
 *   shardSearch  async ({ text, k, shard }) => hits   (peer call; caller owns the transport)
 *   online       () => boolean
 *   privacy      "local-only" | "private" | "balanced"
 *
 * Offline (or local-only) means no shard call ever happens; a failing
 * embedder degrades to lexical search instead of failing the query.
 */
export class RagPipeline {
  constructor({ embed = null, embedBatch = null, bm25 = new BM25Index(), vectors = null, cache = null, sync = null, shardSearch = null, online = null, privacy = "balanced", shardTimeoutMs = 800, onEvent = null, caps = null, profile = null } = {}) {
    this.embed = embed;
    this.embedBatch = embedBatch;
    this.bm25 = bm25;
    this.vectors = vectors;
    this.cache = cache;
    this.sync = sync;
    this.shardSearch = shardSearch;
    this.online = online || defaultOnline;
    this.privacy = privacy;
    this.shardTimeoutMs = shardTimeoutMs;
    this.onEvent = onEvent || (() => {});
    this.caps = caps || detectCapabilities();
    this.profile = typeof profile === "object" && profile
      ? profile
      : HARDWARE_PROFILES[profile]
        ? { ...HARDWARE_PROFILES[profile], class: profile, why: [`override -> ${profile}`] }
        : ragProfileFor(this.caps);
    this.generation = 0;
    this.inflight = new Map();
  }

  /**
   * Drops the oldest rows beyond the profile's maxDocs budget and records
   * the deletes for peers, so a small device keeps a bounded index.
   */
  evict() {
    const ids = this.bm25.evictOldest(this.profile.maxDocs);
    if (!ids.length) return ids;
    this._mutated();
    if (this.vectors) for (const id of ids) this.vectors.delete(id);
    if (this.sync) for (const id of ids) this.sync.append("delete", { id });
    this.onEvent({ type: "rag-evict", ids: ids.length });
    return ids;
  }
  /** A corpus change: new generation (cache keys move) and the warm cache is dropped -- every entry is invalid now. */
  _mutated() {
    this.generation++;
    if (this.cache) this.cache.clear();
  }

  /** Chunks one long document with the profile's budget, then ingests it. */
  async ingestText(text, { id = `doc-${Date.now()}`, title = "", meta = null } = {}) {
    const chunks = chunkText(text, { maxChars: this.profile.chunkChars, overlap: this.profile.chunkOverlap });
    return this.ingest(chunks.map((c) => ({ id: `${id}#${c.id}`, title, text: c.text, meta })));
  }

  /** The active hardware budget plus its reasons, for a UI chip or a log line. */
  profileSummary() {
    const { class: cls, label, k, maxTokens, vectorDim, maxDocs, shards, why } = this.profile;
    return { class: cls, label, k, maxTokens, vectorDim, maxDocs, shards, why: [...(why || [])] };
  }

  async ingest(docs) {
    const rows = (Array.isArray(docs) ? docs : []).map((d) => ({
      id: String(d.id),
      title: d.title || "",
      text: d.text || "",
      meta: d.meta || (d.url ? { url: d.url } : null),
    }));
    this.bm25.add(rows);
    if (this.vectors) {
      const texts = rows.map((row) => `${row.title}\n${row.text}`);
      const batch = [];
      if (this.embedBatch) {
        for (let i = 0; i < texts.length; i += 16) {
          const slice = texts.slice(i, i + 16);
          try {
            const got = (await this.embedBatch(slice)) || [];
            for (let j = 0; j < slice.length; j++) batch[i + j] = got[j] || null;
          } catch { /* that slice falls back to per-text embedding below */ }
        }
      }
      const items = [];
      for (let i = 0; i < rows.length; i++) {
        let vec = batch[i] || null;
        if (!vec) {
          try { vec = this.embed ? await this.embed(texts[i]) : hashEmbedding(texts[i], { dim: this.vectors.dim || this.profile.vectorDim }); } catch { vec = null; }
        }
        if (vec) items.push({ id: rows[i].id, vector: vec, text: rows[i].text, meta: rows[i].meta });
      }
      this.vectors.add(items);
    }
    if (this.sync) for (const row of rows) this.sync.append("upsert", { id: row.id, doc: row });
    this.evict();
    this._mutated();
    return { added: rows.length };
  }

  /** Deletes ids from both indexes and records the deletion for peers. */
  remove(ids) {
    const list = (Array.isArray(ids) ? ids : [ids]).map(String);
    const removed = this.bm25.delete(list);
    if (this.vectors) for (const id of list) this.vectors.delete(id);
    if (this.sync) for (const id of list) this.sync.append("delete", { id });
    this._mutated();
    return { removed };
  }

  /** Replays peer sync ops (RagSyncLog#since) into this index without re-embedding. */
  applySync(ops) {
    let upserts = 0;
    let deletes = 0;
    for (const op of Array.isArray(ops) ? ops : []) {
      if (op?.op === "upsert" && op.doc) {
        this.bm25.add([op.doc]);
        if (this.vectors && op.doc.vector) this.vectors.add([{ id: op.doc.id, vector: op.doc.vector, text: op.doc.text, meta: op.doc.meta }]);
        upserts++;
      } else if (op?.op === "delete") {
        this.bm25.delete([op.id]);
        if (this.vectors) this.vectors.delete(op.id);
        deletes++;
      }
    }
    this.evict();
    this._mutated();
    return { upserts, deletes };
  }

  /**
   * Cached + de-duplicated retrieval. Concurrent identical queries share one
   * computation; the cache key carries the corpus generation, so a mutation
   * (ingest/remove/applySync/evict) never serves a stale answer.
   */
  async query(text, { k = this.profile.k, maxTokens = this.profile.maxTokens, shards = this.profile.shards, privacy = this.privacy } = {}) {
    const online = this.online() !== false;
    const cacheKey = this.cache ? this.cache.key(text, { k, maxTokens, shards, online, privacy, gen: this.generation }) : null;
    const cached = cacheKey ? this.cache.get(cacheKey) : null;
    if (cached) return { ...cached, hits: [...cached.hits], shards: [...cached.shards], degraded: [...cached.degraded], cached: true };
    const shared = cacheKey ? this.inflight.get(cacheKey) : null;
    if (shared) {
      const out = await shared;
      return { ...out, hits: [...out.hits], shards: [...out.shards], degraded: [...out.degraded], deduped: true };
    }
    const work = this._retrieve(text, { k, maxTokens, shards, privacy, online, cacheKey });
    if (!cacheKey) return work;
    this.inflight.set(cacheKey, work);
    work.finally(() => this.inflight.delete(cacheKey)).catch(() => {});
    return work;
  }

  async _retrieve(text, { k, maxTokens, shards, privacy, online, cacheKey }) {
    const started = Date.now();
    const degraded = [];
    const lists = [];
    const lexical = this.bm25.search(text, { k: k * 3 });
    if (lexical.length) lists.push({ name: "lexical", hits: lexical });

    if (this.vectors) {
      let qvec = null;
      try { qvec = this.embed ? await this.embed(text) : hashEmbedding(text, { dim: this.vectors.dim || this.profile.vectorDim }); } catch { degraded.push("embed"); }
      if (qvec) {
        const dense = this.vectors.search(qvec, { k: k * 3 });
        if (dense.length) lists.push({ name: "dense", hits: dense });
      }
    }

    let shardReport = [];
    let partial = false;
    if (shards > 0 && this.shardSearch && online && privacy !== "local-only") {
      const jobs = [];
      for (let i = 0; i < shards; i++) {
        const t0 = Date.now();
        jobs.push(
          withTimeout(
            Promise.resolve()
              .then(() => this.shardSearch({ text, k: k * 2, shard: i }))
              // a rejected peer is an error, not a timeout -- withTimeout would otherwise label it one
              .catch((err) => ({ error: String(err?.message || err || "shard error"), hits: [] })),
            this.shardTimeoutMs,
            { timeout: true, hits: [] },
          )
            .then((res) => ({ shard: i, ok: !res?.timeout && !res?.error, ms: Date.now() - t0, hits: res?.hits || [], error: res?.error || (res?.timeout ? "timeout" : null) })),
        );
      }
      const results = await Promise.all(jobs);
      shardReport = results.map(({ shard, ok, ms, hits, error }) => ({ shard, ok, ms, count: hits.length, error }));
      const merged = mergeShardResults(results, { k: k * 2 });
      partial = merged.partial;
      if (merged.hits.length) lists.push({ name: "swarm", hits: merged.hits });
    }

    const fused = fuseRanked(lists, { k: k * 2, weights: { swarm: 0.8 } });
    const selected = mmrSelect(fused, { k, lambda: this.profile.mmrLambda, vectorOf: (hit) => this.vectors?.vectorOf(hit.id) || null });
    const context = packContext(selected, { maxTokens, perDocTokens: this.profile.perDocTokens });
    const out = { query: text, hits: selected, context, shards: shardReport, partial, degraded, online, ms: Date.now() - started };
    this.onEvent({ type: "rag-query", hits: selected.length, tokens: context.tokens, shards: shardReport.length, partial, degraded, ms: out.ms, online });
    if (cacheKey) this.cache.set(cacheKey, { ...out, hits: [...out.hits], shards: [...out.shards], degraded: [...out.degraded] });
    return out;
  }

  /** Streaming variant for progressive UI: every retrieval stage is yielded as it lands. */
  async *queryStream(text, opts = {}) {
    const started = Date.now();
    const k = Number(opts.k) || this.profile.k;
    yield { stage: "plan", query: text, k, online: this.online() !== false, expands: expandQuery(text, { maxExtra: this.profile.expandExtra }).map((e) => e.term) };
    const lexical = this.bm25.search(text, { k: k * 3 });
    if (lexical.length) yield { stage: "lexical", count: lexical.length, top: lexical.slice(0, this.profile.streamTop).map((h) => h.id) };
    if (this.vectors) {
      let qvec = null;
      try { qvec = this.embed ? await this.embed(text) : hashEmbedding(text, { dim: this.vectors.dim || this.profile.vectorDim }); } catch { qvec = null; }
      if (qvec) {
        const dense = this.vectors.search(qvec, { k: k * 3 });
        if (dense.length) yield { stage: "dense", count: dense.length, top: dense.slice(0, k).map((h) => h.id) };
      }
    }
    const result = await this.query(text, opts);
    yield { stage: "context", tokens: result.context.tokens, chars: result.context.chars, used: result.context.used };
    yield { stage: "done", ms: Date.now() - started, result };
  }

  /** MCP tools this pipeline can serve, in the manifest shape an MCP host expects. */
  mcpTools({ includeUpsert = false } = {}) {
    return mcpToolManifest({ includeUpsert });
  }

  /** Executes one MCP tool call (rag_search / rag_answer / rag_stats / rag_upsert). */
  async callMcpTool(name, args = {}) {
    if (name === "rag_search") {
      const query = String(args.query || "");
      const res = await this.query(query, { k: Number(args.k) || this.profile.k, maxTokens: Number(args.maxTokens) || this.profile.maxTokens });
      return { hits: res.hits.map((h) => ({ id: h.id, score: h.score, snippet: snippet(h.text || "", query), meta: h.meta })), partial: res.partial, degraded: res.degraded, online: res.online };
    }
    if (name === "rag_answer") {
      const query = String(args.query || "");
      const res = await this.query(query, { k: Number(args.k) || Math.min(6, this.profile.k) });
      return extractAnswer(res.hits, { query, maxSentences: Number(args.maxSentences) || 3 });
    }
    if (name === "rag_stats") return { docs: this.bm25.size, vectors: this.vectors?.size || 0, syncSeq: this.sync?.latest()?.seq || 0, privacy: this.privacy };
    if (name === "rag_upsert") return this.ingest(Array.isArray(args.docs) ? args.docs : []);
    throw new Error(`unknown MCP tool: ${name}`);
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
