/**
 * ATL edge client (2026-12-12) -- wires the shared edge core into /edge.
 *
 * Everything here is opt-in and local:
 *   - the search index is built in the browser and persisted in IndexedDB
 *   - the chat only talks to an OpenAI-compatible engine the visitor points
 *     it at (QVAC, WebLLM, llama.cpp, Ollama, a household peer ...)
 *   - no third-party request is made; the only network calls are same-origin
 *     and the visitor's own engine URL
 */
/* The core URL carries the content hash the SSR page rendered (meta ec-core-v),
   so an updated module is never served from a stale browser cache. */
const CORE_V = document.querySelector('meta[name="ec-core-v"]')?.content || "1";
const {
  BM25Index, EdgeRouter, ToolRegistry, VectorIndex, RagPipeline, QueryCache, RagSyncLog,
  benchMatmul, chooseModel, chunkText, detectCapabilities, ragProfileFor, linkBudgetRows, EXTENDED_LINK_ROWS, linkHint, x402Header,
} = await import(`/edge/edge-core.mjs?v=${CORE_V}`);

const $ = (id) => document.getElementById(id);
/* Localised UI strings shipped by the SSR page (#ec-strings); English is the fallback. */
const STR = (() => { try { return JSON.parse($("ec-strings")?.textContent || "{}"); } catch { return {}; } })();
const tr = (key, vars = {}) => Object.entries(vars).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), STR[key] || key);
const status = (msg, kind = "info") => {
  const el = $("ec-status");
  if (!el) return;
  el.textContent = msg;
  el.dataset.kind = kind;
};

/* ---------------- IndexedDB (small key/value store) ---------------- */
function idb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open("atl-edge", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
async function idbGet(key) {
  const db = await idb();
  if (!db) return null;
  return new Promise((resolve) => {
    const req = db.transaction("kv", "readonly").objectStore("kv").get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => resolve(null);
  });
}
async function idbSet(key, value) {
  const db = await idb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

const hash32 = (str) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
};

/* ---------------- Capability probe ---------------- */
function capsChips(caps) {
  const wrap = $("ec-caps");
  if (!wrap) return;
  const rows = [
    ["WebGPU", caps.webgpu ? "on" : "off"],
    ["WASM", caps.wasm ? "on" : "off"],
    ["Memory", caps.memoryGB ? `>= ${caps.memoryGB} GB` : "n/a"],
    ["Cores", caps.cores ?? "n/a"],
    ["Network", caps.online ? (caps.effectiveType || "online") : "offline"],
    ["Save-Data", caps.saveData ? "on" : "off"],
    ["Form", caps.formFactor],
    ["WebNN", caps.webnn ? "on" : "off"],
    ["Tier", caps.tier],
  ];
  const conn = navigator.connection || {};
  if (conn.effectiveType) rows.push(["Link", `${conn.effectiveType}${conn.downlink ? ` · ${conn.downlink} Mbps` : ""}${conn.rtt ? ` · ${conn.rtt} ms` : ""}`]);
  wrap.replaceChildren(...rows.map(([k, v]) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.dataset.on = v === "off" || v === "offline" ? "no" : "yes";
    chip.innerHTML = `<b>${k}</b> <span>${String(v)}</span>`;
    return chip;
  }));
  const bench = $("ec-bench");  const prof = ragProfileFor(caps);
  const line = $("ec-profile");
  if (line) {
    line.textContent = `RAG budget: ${prof.label} -- ${prof.k} hits, ${prof.maxTokens}-token context, ${prof.maxDocs.toLocaleString()} docs, ${prof.shards} shard(s). ${prof.why.join("; ")}.`;
  }

  if (bench) {
    const r = benchMatmul();
    bench.textContent = `~${(r.gflops || 0).toFixed(2)} GFLOP/s local matmul (${r.ms.toFixed(1)} ms)`;
  }
}
/* ---------------- Connectivity (2G / 3G / 4G / 5G / offline) ---------------- */
/* The connection is a cost axis, not a capability: on a slow or metered
   radio the same device should spend fewer bytes, keep its cache and not
   fan out shards. The profile in edge-core already adjusts for it; this
   renders the reading so the adjustment is visible instead of silent. */
const NET_COPY = {
  "slow-2g": ["slow-2G", "Smallest budget, no shard fan-out. Text and the cached index only."],
  "2g": ["2G", "Smallest budget, no shard fan-out. Expect slow page loads; the index still works once built."],
  "3g": ["3G", "The offline index and cached tiles work; no shard fan-out, and the query cache is what makes it usable."],
  "4g": ["4G", "Full local layer; shard fan-out is allowed on non-battery form factors."],
  "5g": ["5G", "Full local layer; the network is not the bottleneck, so the work still stays on the device."],
};
function wireConnectivity(caps) {
  const el = $("ec-conn");
  const conn = navigator.connection || {};
  const offline = navigator.onLine === false;
  const key = String(conn.effectiveType || "").toLowerCase();
  const row = NET_COPY[key];
  const bits = [];
  if (conn.downlink) bits.push(`${conn.downlink} Mbps down`);
  if (conn.rtt) bits.push(`${conn.rtt} ms RTT`);
  if (conn.saveData) bits.push("data saver on");
  /* RTT alone cannot tell a satellite from a busy tower, so the hint is
     labelled as an inference with its confidence -- never a provider name. */
  const hint = linkHint({ online: !offline, effectiveType: conn.effectiveType, rtt: conn.rtt, downlink: conn.downlink });
  if (el) {
    el.innerHTML = `<b>${offline ? "Offline" : row ? row[0] : "unknown link"}</b>` +
      (bits.length ? ` <span>${bits.join(" · ")}</span>` : "") +
      (hint.kind !== "unknown" ? ` <span class="chip">${hint.label}${hint.confidence !== "high" ? ` · ${hint.confidence} confidence` : ""}</span>` : "") +
      `<p class="small mut">${offline ? "Offline: the index and cached map tiles still work; nothing is fetched until you are back online." : row ? row[1] : "Connection type unknown; the budget stays at the phone floor."}${hint.why.length ? ` ${hint.why.join("; ")}.` : ""}</p>`;
  }
  if (conn.addEventListener && !conn.__atlWired) {
    conn.__atlWired = true;
    conn.addEventListener("change", () => {
      const next = detectCapabilities();
      capsChips(next);
      wireDevices(next);
      wireConnectivity(next);
    });
  }
  /* A link change moves the budget too, so refresh the whole probe row -- not
     just the connectivity line -- or the RAG budget keeps the old reading. */
  const refresh = () => {
    const next = detectCapabilities();
    capsChips(next);
    wireDevices(next);
    wireConnectivity(next);
  };
  addEventListener("online", refresh);
  addEventListener("offline", refresh);
  renderLinkLab(caps);
}

/* ---------------- Link lab (simulate 2G / 3G / 4G / 5G / offline) ----------------
   The probe above is always the real reading. The lab only re-runs the same
   deterministic budget function with a simulated radio, so a visitor on wifi can
   see what a 3G phone would keep -- and the simulated line says so. */
const LINK_KEY = "atl-edge-link";
function renderLinkLab(caps) {
  const sel = localStorage.getItem(LINK_KEY) || "";
  const btns = $("ec-link-sim");
  if (btns) {
    const links = [["", "Live"], ...EXTENDED_LINK_ROWS.map((l) => [l, l === "offline" ? "Offline" : l.toUpperCase()])];
    btns.replaceChildren(...links.map(([v, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.on = v === sel ? "yes" : "no";
      b.textContent = label;
      b.addEventListener("click", () => {
        if (v) localStorage.setItem(LINK_KEY, v); else localStorage.removeItem(LINK_KEY);
        renderLinkLab(detectCapabilities());
      });
      return b;
    }));
  }
  const sim = sel === "offline" ? { ...caps, online: false, effectiveType: "offline" }
    : sel ? { ...caps, online: true, effectiveType: sel } : caps;
  const prof = ragProfileFor(sim);
  const line = $("ec-profile");
  if (line) {
    const label = sel ? `Simulated ${sel === "offline" ? "offline" : sel.toUpperCase()} budget` : "RAG budget";
    line.textContent = `${label}: ${prof.label} -- ${prof.k} hits, ${prof.maxTokens}-token context, ${prof.maxDocs.toLocaleString()} docs, ${prof.shards} shard(s). ${prof.why.join("; ")}.`;
  }
  const table = $("ec-link-table");
  if (table) {
    table.replaceChildren(...linkBudgetRows(caps, { rows: EXTENDED_LINK_ROWS }).map((r) => {
      const row = document.createElement("div");
      row.className = "link-row";
      row.dataset.on = r.link === sel ? "yes" : "no";
      const name = document.createElement("b");
      name.textContent = r.link === "offline" ? "Offline" : r.link.toUpperCase();
      const vals = document.createElement("span");
      vals.textContent = `${r.class} · ${r.k} hits · ${r.maxTokens} tok · ${r.shards} shard(s)`;
      row.append(name, document.createTextNode(" "), vals);
      return row;
    }));
  }
}

/* ---------------- Cross-device handoff ---------------- */
/* A device id is a random local label, never a fingerprint; the handoff link
   carries only the engine URL so another device can point at the same local
   model without retyping it. */
const DEVICE_KEY = "atl-edge-device";
const deviceId = () => {
  let v = localStorage.getItem(DEVICE_KEY);
  if (!v) { v = `dev-${hash32(String(Math.random()) + (navigator.userAgent || ""))}`; localStorage.setItem(DEVICE_KEY, v); }
  return v;
};
function handoffLink() {
  return `${location.origin}/edge?engine=${encodeURIComponent(engineUrl())}`;
}
function wirePairing() {
  const dev = $("ec-device");
  if (dev) dev.textContent = deviceId();
  const link = $("ec-pair-link");
  if (link) link.value = handoffLink();
  $("ec-pair-copy")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(handoffLink()); status(tr("pair_copied"), "ok"); }
    catch { if ($("ec-pair-link")) { $("ec-pair-link").select(); document.execCommand?.("copy"); } }
  });
}

/* ---------------- Device classes + install CTA ---------------- */
/* The probe tier is a floor, so the match is labelled as the probe reading,
   never as a positive identification of the hardware. */
function wireDevices(caps) {
  const tierDevice = { "phone-lite": "phone", phone: "phone", tablet: "tablet", laptop: "laptop", hub: "hub" };
  /* Form factor wins where it is known: a TV probes as phone-lite and a watch as
     a tiny phone, so the tier alone would highlight the wrong class. A desktop
     that probes hub-class with less than 16 GB is shown as a laptop -- the hub
     card describes hosting, which is the profile's shard fan-out, not a badge. */
  const formDevice = { phone: "phone", tablet: "tablet", tv: "tv", wearable: "audio" };
  let mine = formDevice[caps?.formFactor] || tierDevice[caps?.tier] || null;
  if (!formDevice[caps?.formFactor] && mine === "hub" && (caps?.memoryGB ?? 0) < 16) mine = "laptop";
  document.querySelectorAll(".dev[data-device]").forEach((el) => {
    const on = el.dataset.device === mine;
    el.classList.toggle("you", on);
    const old = el.querySelector(".dev-you");
    if (on && !old) {
      const b = document.createElement("span");
      b.className = "badge dev-you";
      b.textContent = "your probe";
      el.querySelector("h3")?.append(b);
    } else if (!on && old) old.remove();
  });
  const install = $("ec-install");
  if (install) {
    let deferred = null;
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; install.hidden = false; });
    install.addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt();
      await (deferred.userChoice || Promise.resolve()).catch(() => null);
      deferred = null;
      install.hidden = true;
    });
    addEventListener("appinstalled", () => { install.hidden = true; });
  }
}

/* ---------------- Offline corpus search (hybrid lexical + dense) ---------------- */
/* Real engine embeddings when the visitor's local engine exposes
   /embeddings; otherwise the deterministic hashEmbedding fallback inside
   RagPipeline. The index cache key carries the embedder kind, so an index
   built with one embedder is never queried with another. */
const ENGINE_KEY = "atl-edge-engine";
const engineUrl = () => ($("ec-engine")?.value || localStorage.getItem(ENGINE_KEY) || "http://127.0.0.1:8080/v1").replace(/\/+$/, "");

async function makeEmbedder() {
  const url = engineUrl();
  try {
    const probe = await fetch(`${url}/embeddings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "embedding", input: "atl" }),
    });
    if (!probe.ok) throw new Error(`HTTP ${probe.status}`);
    const first = await probe.json();
    const vec = first?.data?.[0]?.embedding;
    if (!Array.isArray(vec) || !vec.length) throw new Error("no embedding");
    const model = first.model || "embedding";
    return {
      kind: `engine:${model}:${vec.length}`,
      embed: async (text) => {
        const r = await fetch(`${url}/embeddings`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ model, input: text }),
        });
        if (!r.ok) throw new Error(`embeddings HTTP ${r.status}`);
        const body = await r.json();
        return body?.data?.[0]?.embedding || null;
      },
      embedBatch: async (texts) => {
        const list = Array.isArray(texts) ? texts : [texts];
        if (!list.length) return [];
        const r = await fetch(`${url}/embeddings`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ model, input: list }),
        });
        if (!r.ok) throw new Error(`embeddings HTTP ${r.status}`);
        const body = await r.json();
        return [...(body?.data || [])]
          .sort((a, b) => (a?.index ?? 0) - (b?.index ?? 0))
          .map((d) => d?.embedding || null);
      },
    };
  } catch {
    return { kind: "hash256", embed: null, embedBatch: null };
  }
}

/* ---------------- Local OpenAI-compatible chat ---------------- */
let connectedModels = [];

async function buildIndex() {
  const payload = $("ec-corpus");
  let docs = [];
  try { docs = JSON.parse(payload?.textContent || "{}").docs || []; } catch { docs = []; }
  if (!docs.length) { status(tr("no_corpus"), "warn"); return null; }

  const embedder = await makeEmbedder();
  const profile = ragProfileFor(detectCapabilities());
  const key = `rag:${profile.class}:${hash32(JSON.stringify(docs))}:${embedder.kind}`;
  const cached = await idbGet(key);
  if (cached?.bm25) {
    return {
      pipeline: new RagPipeline({
        bm25: BM25Index.fromJSON(cached.bm25),
        vectors: cached.vectors ? VectorIndex.fromJSON(cached.vectors) : null,
        cache: new QueryCache({ maxEntries: profile.cacheEntries }),
        online: () => navigator.onLine,
      }),
      count: cached.count || 0,
      cached: true,
    };
  }

  const bm25 = new BM25Index();
  const vectors = new VectorIndex();
  const sync = new RagSyncLog({ deviceId: `browser-${hash32(navigator.userAgent || "ua")}` });
  const pipe = new RagPipeline({ bm25, vectors, embed: embedder.embed, embedBatch: embedder.embedBatch, sync, profile, online: () => navigator.onLine });
  const rows = [];
  for (const doc of docs) {
    for (const chunk of chunkText(`${doc.title}\n${doc.text}`, { maxChars: profile.chunkChars, overlap: profile.chunkOverlap })) {
      rows.push({ id: `${doc.id}#${chunk.id}`, title: doc.title, text: chunk.text, meta: { title: doc.title, url: doc.url || "" } });
    }
  }
  await pipe.ingest(rows);
  await idbSet(key, { bm25: bm25.toJSON(), vectors: vectors.toJSON(), sync: sync.toJSON(), count: rows.length, embedder: embedder.kind });
  return { pipeline: pipe, count: rows.length, cached: false };
}

let searchState = null;
async function search(query) {
  if (!String(query || "").trim()) { $("ec-results")?.replaceChildren(); return; }
  if (!searchState) searchState = await buildIndex();
  const out = $("ec-results");
  if (!out) return;
  if (!searchState) { out.replaceChildren(); return; }
  const res = await searchState.pipeline.query(query);
  if (!res.hits.length) {
    out.innerHTML = `<li class="mut">${tr("no_match")}</li>`;
    return;
  }
  out.replaceChildren(...res.hits.map((hit) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = hit.meta?.url || "#";
    a.textContent = hit.meta?.title || hit.id;
    const p = document.createElement("p");
    const why = Object.entries(hit.ranks || {}).map(([name, rank]) => `${name}#${rank}`).join(" · ");
    p.textContent = `${String(hit.text || "").slice(0, 220)}${why ? `  [${why}]` : ""}`;
    li.append(a, p);
    return li;
  }));
  status(`${res.hits.length} hits · ${res.context.tokens} ctx tokens · ${res.ms} ms${res.cached ? " · cached" : ""}`, "ok");
}

/* ---------------- Local OpenAI-compatible chat ---------------- */

async function connectEngine() {
  const url = engineUrl();
  localStorage.setItem(ENGINE_KEY, url);
  const out = $("ec-models");
  status(tr("connecting"));
  try {
    const r = await fetch(`${url}/models`, { headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    connectedModels = (data.data || []).map((m) => m.id).filter(Boolean);
    if (out) out.replaceChildren(...connectedModels.map((id) => {
      const o = document.createElement("option");
      o.value = id; o.textContent = id; return o;
    }));
    status(tr("connected", { n: connectedModels.length, url }), "ok");
    $("ec-send").disabled = false;
  } catch (err) {
    connectedModels = [];
    status(tr("no_engine", { url, err: err.message }), "warn");
  }
}

async function sendChat() {
  const input = $("ec-prompt");
  const log = $("ec-log");
  const text = (input?.value || "").trim();
  if (!text) return;
  const model = $("ec-models")?.value || connectedModels[0];
  if (!model) { status(tr("connect_first"), "warn"); return; }
  const bubble = (role, body) => {
    const el = document.createElement("div");
    el.className = `msg ${role}`;
    el.textContent = body;
    log?.append(el);
    return el;
  };
  bubble("user", text);
  input.value = "";
  const rag = searchState?.pipeline ? await searchState.pipeline.query(text, { k: 6, maxTokens: 900 }) : null;
  const contextText = rag?.context?.text ? `Context from the local index (cite as [n]):\n${rag.context.text}` : "";
  const reply = bubble("bot", "…");
  try {
    const r = await fetch(`${engineUrl()}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are a concise Arctic trade and GIS analyst. Answer from the context the user gives; say when you do not know." },
          { role: "user", content: contextText ? `${contextText}\n\nQuestion: ${text}` : text },
        ],
        temperature: 0.2,
        stream: false,
      }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    reply.textContent = data.choices?.[0]?.message?.content || "(empty reply)";
    if (rag?.hits?.length) {
      const src = document.createElement("small");
      src.textContent = `Sources: ${rag.hits.map((h, i) => `[${i + 1}] ${h.meta?.title || h.id}`).join(" · ")}`;
      reply.append(document.createElement("br"), src);
    }
  } catch (err) {
    reply.textContent = `engine error: ${err.message}`;
  }
}

/* ---------------- Boot ---------------- */
function boot() {
  const caps = detectCapabilities();
  capsChips(caps);
  wireDevices(caps);
  wireConnectivity(caps);
  fetch("/slm/manifest.json").then((r) => r.json()).then((manifest) => {
    const pick = chooseModel(caps, manifest.ladder || []);
    const el = $("ec-model-pick");
    if (el) el.textContent = pick.model ? `${pick.model.family} ${pick.model.size} (${pick.tier})` : pick.tier;
    const note = $("ec-model-why");
    if (note) note.textContent = pick.why.join(" · ");
  }).catch(() => {});

  $("ec-search")?.addEventListener("submit", (e) => { e.preventDefault(); search($("ec-q")?.value || ""); });
  let t = null;
  $("ec-q")?.addEventListener("input", (e) => {
    clearTimeout(t);
    t = setTimeout(() => search(e.target.value), 220);
  });
  $("ec-connect")?.addEventListener("click", connectEngine);
  $("ec-send")?.addEventListener("click", sendChat);
  $("ec-prompt")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendChat(); }
  });

  const net = $("ec-net");
  const paintNet = () => { if (net) net.textContent = navigator.onLine ? "online" : "offline"; };
  addEventListener("online", paintNet);
  addEventListener("offline", paintNet);
  paintNet();

  /* ?engine= is the handoff link from another device: pre-fill and keep it. */
  const carried = new URLSearchParams(location.search).get("engine");
  if (carried) {
    localStorage.setItem(ENGINE_KEY, carried.replace(/\/+$/, ""));
    history.replaceState(null, "", location.pathname);
  }
  if ($("ec-engine")) $("ec-engine").value = localStorage.getItem(ENGINE_KEY) || "http://127.0.0.1:8080/v1";
  wirePairing();
  searchState = null;
  status(tr("ready"), "ok");
}

if (document.readyState === "loading") addEventListener("DOMContentLoaded", boot);
else boot();

export { EdgeRouter, ToolRegistry, x402Header };
