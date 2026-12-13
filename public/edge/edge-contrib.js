/**
 * ATL hardware contribution loop (2026-12-12) -- the opt-in worker on /edge.
 *
 * It talks only to this origin (/api/edge/pool/*), runs one tiny deterministic
 * job at a time and stops on the button, on a hidden tab pause, or when the
 * network drops (it waits for `online`). Nothing starts by itself: the loop is
 * only entered from the Start button, and the worker id lives in localStorage.
 */
const CORE_V = document.querySelector('meta[name="ec-core-v"]')?.content || "1";
const { i18nLeakKeys, formatBytes, pinBboxAnswer, edgeTier } = await import(`/edge/edge-core.mjs?v=${CORE_V}`);

const $ = (id) => document.getElementById(id);
const STORE = "atl-edge-contrib";
const store = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}") || {};
  } catch {
    return {};
  }
})();
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    /* private mode */
  }
};
store.totals = store.totals || { tasks: 0, bytes: 0, credits: 0 };
store.receipts = Array.isArray(store.receipts) ? store.receipts.slice(0, 8) : [];
/* n survives reloads: /next maps n -> task, so restarting at 0 replays tasks
   this worker already credited and the server answers already_credited. */
store.n = Number.isFinite(store.n) ? store.n : 0;

const status = (msg, kind = "info") => {
  const el = $("ec-contrib-status");
  if (!el) return;
  el.textContent = msg;
  el.dataset.kind = kind;
};
const counts = () => {
  const el = $("ec-contrib-counts");
  if (!el) return;
  const t = store.totals;
  const who = store.worker ? `worker ${store.worker}` : "not joined yet";
  const tier = edgeTier(t.credits);
  const goal = tier.next ? ` · next ${tier.next.label} at ${tier.next.min} (${tier.next.need} to go)` : " · top tier";
  el.textContent = `This browser: ${t.tasks} verified jobs · ${formatBytes(t.bytes)} checked · ${t.credits} credits · ${tier.label}${goal} · ${who}`;
};
const log = (line, receipt) => {
  const el = $("ec-contrib-log");
  if (!el) return;
  const li = document.createElement("li");
  li.textContent = line;
  if (receipt && navigator.clipboard) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "copy";
    b.textContent = "copy";
    b.setAttribute("aria-label", `Copy receipt ${receipt}`);
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(receipt);
        b.textContent = "copied";
      } catch {
        b.textContent = receipt;
      }
    });
    li.append(" ", b);
  }
  el.prepend(li);
  while (el.children.length > 8) el.lastChild.remove();
};

async function api(path, body) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.reason || j.error || `HTTP ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return j;
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/* The cache-busting nonce keeps the service worker from answering a job with a
   cached copy: the point of the audit is what THIS edge serves right now. */
const NOCACHE = `?pool=${Math.random().toString(36).slice(2, 10)}`;

async function runTask(task) {
  if (task.kind === "asset-hash") {
    const r = await fetch(task.path + NOCACHE, { cache: "no-store" });
    if (!r.ok) throw new Error(`fetch ${task.path}: HTTP ${r.status}`);
    const buf = new Uint8Array(await r.arrayBuffer());
    const slice = buf.slice(task.offset, task.offset + task.length);
    const digest = await crypto.subtle.digest("SHA-256", slice);
    return { sha256: hex(digest), bytes: slice.length };
  }
  if (task.kind === "i18n-leak") {
    const pack = (p) => fetch(p + NOCACHE, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {}));
    const [en, lc] = await Promise.all([pack("/x402/i18n/en.json"), pack(`/x402/i18n/${task.lc}.json`)]);
    return { keys: i18nLeakKeys(en, lc) };
  }
  if (task.kind === "pin-bbox") {
    const r = await fetch("/dpworld/dpworld.geojson" + NOCACHE, { cache: "no-store" });
    if (!r.ok) throw new Error(`fetch pins: HTTP ${r.status}`);
    const gj = await r.json();
    return pinBboxAnswer(gj.features, task.bbox);
  }
  throw new Error(`unknown task kind ${task.kind}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const online = () => (navigator.onLine ? Promise.resolve() : new Promise((r) => addEventListener("online", r, { once: true })));
const visible = () =>
  document.visibilityState === "visible"
    ? Promise.resolve()
    : new Promise((r) => document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && r(), { once: true }));

let running = false;

async function start() {
  if (running) return;
  running = true;
  $("ec-contrib-start").disabled = true;
  $("ec-contrib-stop").disabled = false;
  status("Joining the pool…");
  let backoff = 1000;
  let skips = 0;
  while (running) {
    try {
      await online();
      await visible();
      if (!store.worker) {
        const joined = await api("/api/edge/pool/join", { kind: "browser-tab" });
        store.worker = joined.worker;
        store.token = joined.token;
        save();
        counts();
        status("Joined. Running the first job…", "ok");
      }
      const { task } = await api("/api/edge/pool/next", { worker: store.worker, token: store.token, n: store.n++ });
      save();
      if (!task) {
        status("Pool is empty; retrying in a minute.");
        await sleep(60_000);
        continue;
      }
      const t0 = performance.now();
      const output = await runTask(task);
      const ms = Math.round(performance.now() - t0);
      const res = await api("/api/edge/pool/result", { worker: store.worker, token: store.token, task_id: task.id, output, ms });
      store.totals.tasks += 1;
      store.totals.bytes += res.bytes || 0;
      store.totals.credits += res.credits || 0;
      store.receipts.unshift({ r: res.receipt, k: res.kind, c: res.credits, t: Date.now() });
      store.receipts = store.receipts.slice(0, 8);
      save();
      counts();
      log(`${res.receipt} · ${res.kind} · +${res.credits} credits · ${ms} ms`, res.receipt);
      status(`Verified job ${res.receipt}. Continuing…`, "ok");
      backoff = 1000;
      skips = 0;
      await sleep(400);
    } catch (err) {
      if (!running) break;
      if (err.status === 401 && store.worker) {
        store.worker = "";
        store.token = "";
        store.n = 0;
        save();
        counts();
        status("Worker session expired; press Start to rejoin.", "warn");
        break;
      }
      if (err.message === "already_credited") {
        /* A task this worker already earned: move on instead of replaying it. */
        if (++skips > 200) {
          store.worker = "";
          store.token = "";
          store.n = 0;
          skips = 0;
          save();
          counts();
        }
        status("Skipping an already-credited task…");
        await sleep(150);
        continue;
      }
      if (err.message === "hourly_credit_cap") {
        status("Hourly credit cap reached. Stopping; Start again next hour.", "warn");
        break;
      }
      status(`Paused: ${err.message}. Retrying…`, "warn");
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 30_000);
    }
  }
  running = false;
  $("ec-contrib-start").disabled = false;
  $("ec-contrib-stop").disabled = true;
}

function stop() {
  running = false;
  status("Stopped. No further jobs are requested.");
  $("ec-contrib-stop").disabled = true;
  $("ec-contrib-start").disabled = false;
}

$("ec-contrib-start")?.addEventListener("click", start);
$("ec-contrib-stop")?.addEventListener("click", stop);
counts();
