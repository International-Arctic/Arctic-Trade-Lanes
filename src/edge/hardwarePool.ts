/**
 * Edge hardware pool -- HTTP surface (2026-12-12), mounted at /api/edge.
 *
 *   POST /pool/join    {kind?}                        -> worker id + token + first task
 *   POST /pool/next    {worker, token, n?}            -> next task for this worker
 *   POST /pool/result  {worker, token, task_id, output, ms} -> verified receipt or a reason
 *   GET  /pool.json                                   -> public 24 h snapshot
 *
 * A worker id is random and stored only in the visitor's localStorage; the
 * token is an HMAC of it with a server-side salt. The ledger keeps no IP and no
 * user agent. Abuse controls: per-IP join limit, body cap, JSON only, per-worker
 * hourly credit cap enforced in the shared ledger.
 */
import { Hono, type Context } from "hono";
import { randomBytes } from "node:crypto";
import { CREDITS, HOURLY_CREDIT_CAP, checkWorker, pickTask, poolSnapshot, recordResult, workerToken } from "./poolCore";
import { contributeContract } from "./poolContract";

const MAX_BODY = 8 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const JOINS_PER_IP = 5;

const hits = new Map<string, number[]>();
function limited(key: string, per: number, windowMs = WINDOW_MS, now = Date.now()): boolean {
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= per) {
    hits.set(key, arr);
    return true;
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 50_000) hits.clear();
  return false;
}

function clientIp(c: Context): string {
  return (c.req.header("cf-connecting-ip") || c.req.header("x-real-ip") || (c.req.header("x-forwarded-for") || "").split(",")[0] || "unknown").trim();
}

async function readJson(c: Context): Promise<Record<string, unknown> | null> {
  if (Number(c.req.header("content-length") || "0") > MAX_BODY) return null;
  if (!(c.req.header("content-type") || "").toLowerCase().includes("application/json")) return null;
  try {
    const raw = await c.req.text();
    if (raw.length > MAX_BODY) return null;
    const j = JSON.parse(raw);
    return j && typeof j === "object" && !Array.isArray(j) ? j : null;
  } catch {
    return null;
  }
}

const noStore = { "cache-control": "no-store" } as const;

export const edgePoolRoutes = new Hono();

edgePoolRoutes.get("/pool.json", (c) =>
  c.json(poolSnapshot(), 200, { "cache-control": "public, max-age=30" }),
);

edgePoolRoutes.get("/pool/contract.json", (c) =>
  c.json(contributeContract(), 200, { "cache-control": "public, max-age=60" }),
);

edgePoolRoutes.post("/pool/join", async (c) => {
  if (limited(`join:${clientIp(c)}`, JOINS_PER_IP)) return c.json({ error: "rate_limited" }, 429, noStore);
  const body = (await readJson(c)) || {};
  if (body.kind !== undefined && typeof body.kind !== "string") return c.json({ error: "bad_kind" }, 400, noStore);
  const worker = randomBytes(8).toString("hex");
  const token = workerToken(worker);
  const task = pickTask(worker, 0);
  if (!task) return c.json({ error: "pool_empty" }, 503, noStore);
  return c.json(
    {
      worker,
      token,
      task,
      credits: CREDITS,
      limits: { hourly_credit_cap: HOURLY_CREDIT_CAP },
      pool: poolSnapshot(),
    },
    200,
    noStore,
  );
});

edgePoolRoutes.post("/pool/next", async (c) => {
  const body = await readJson(c);
  if (!body) return c.json({ error: "bad_body" }, 400, noStore);
  const { worker, token } = body;
  if (!checkWorker(worker, token)) return c.json({ error: "unauthorized" }, 401, noStore);
  const n = Number.isFinite(Number(body.n)) ? Number(body.n) : 0;
  const task = pickTask(worker as string, n);
  return c.json({ task, retry_ms: task ? 0 : 60_000 }, 200, noStore);
});

edgePoolRoutes.post("/pool/result", async (c) => {
  const body = await readJson(c);
  if (!body) return c.json({ error: "bad_body" }, 400, noStore);
  const { worker, token, task_id, output } = body;
  if (!checkWorker(worker, token)) return c.json({ error: "unauthorized" }, 401, noStore);
  if (typeof task_id !== "string" || task_id.length > 200) return c.json({ error: "bad_task" }, 400, noStore);
  if (limited(`result:${worker}`, 120, 60_000)) return c.json({ error: "rate_limited" }, 429, noStore);
  const out = recordResult(worker as string, task_id, output);
  return c.json(out, out.ok ? 200 : 422, noStore);
});

export function poolDocument() {
  return poolSnapshot();
}
