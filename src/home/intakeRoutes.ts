/**
 * Private intake queues for the homepage extras (2026-10-18).
 *   POST /api/atl-interest   -> $ATL early-interest list (email OR wallet)
 *   POST /api/contributions  -> moderated contribution queue (status "pending"; never auto-published)
 *
 * Storage: NDJSON files OUTSIDE the app repo (default /home/workspace/ArcticTradeLanes.com/_private-intake,
 * override ATL_INTAKE_DIR), mode 0600. IPs are stored only as salted SHA-256 prefixes.
 * Abuse controls: honeypot field "website", per-IP rate limit, body size cap, strict validation,
 * file size ceiling. Accepts JSON (fetch) or form posts (no-JS: 303 back to the homepage anchor).
 */
import { Hono, type Context } from "hono";
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash, randomBytes, randomUUID } from "node:crypto";

const DIR = process.env.ATL_INTAKE_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
const FILES = { interest: `${DIR}/atl-interest.ndjson`, contribution: `${DIR}/contributions.ndjson` } as const;
const MAX_BODY = 16 * 1024;
const MAX_FILE = 25 * 1024 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const PER_IP = 5;
const LOCALES = new Set(["en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it", "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is", "cs", "nn", "se", "kl", "iu", "fo"]);
/** Published field notes (2026-12-08). Moderated by scripts/moderate-intake.mjs into a
 * public JSON file; the homepage and /api/field-notes.json read the same source with a
 * 60 s memo, so an approval shows up without a restart. */
export type FieldNote = { id: string; type: string; name: string; details: string; url?: string; location?: string; date?: string; lang?: string; submittedAt?: string; approvedAt?: string; title?: string; credit?: string };
export type FieldNotesDoc = { updated: string | null; count: number; notes: FieldNote[] };
const NOTES_FILE = process.env.ATL_FIELD_NOTES_FILE || new URL("../../public/data/field-notes.json", import.meta.url);
const EMPTY_NOTES: FieldNotesDoc = { updated: null, count: 0, notes: [] };
let notesCache: { at: number; doc: FieldNotesDoc } | null = null;
export function readFieldNotesDoc(): FieldNotesDoc {
  const now = Date.now();
  if (notesCache && now - notesCache.at < 60_000) return notesCache.doc;
  try {
    const j = JSON.parse(readFileSync(NOTES_FILE, "utf8"));
    const notes: FieldNote[] = Array.isArray(j.notes) ? j.notes : [];
    notesCache = { at: now, doc: { updated: typeof j.updated === "string" ? j.updated : null, count: notes.length, notes } };
  } catch { notesCache = { at: now, doc: EMPTY_NOTES }; }
  return notesCache.doc;
}
export const readFieldNotes = (): FieldNote[] => readFieldNotesDoc().notes;

let salt = "";
function ensureStore(): void {
  if (salt) return;
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const saltFile = `${DIR}/.salt`;
  if (!existsSync(saltFile)) writeFileSync(saltFile, randomBytes(24).toString("hex"), { mode: 0o600 });
  salt = readFileSync(saltFile, "utf8").trim();
}

const hits = new Map<string, number[]>();
function limited(key: string, now = Date.now()): boolean {
  const arr = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= PER_IP) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 50_000) hits.clear();
  return false;
}

function clientIp(c: Context): string {
  return (c.req.header("cf-connecting-ip") || c.req.header("x-real-ip") || (c.req.header("x-forwarded-for") || "").split(",")[0] || "unknown").trim();
}
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "");
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;
const WALLET = [/^0x[a-fA-F0-9]{40}$/, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, /^[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*\.eth$/i];
const URL_RE = /^https?:\/\/[^\s<>"]{3,490}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,39}$/;

async function readBody(c: Context): Promise<{ data: Record<string, unknown>; form: boolean } | null> {
  const len = Number(c.req.header("content-length") || "0");
  if (len > MAX_BODY) return null;
  const ct = (c.req.header("content-type") || "").toLowerCase();
  try {
    if (ct.includes("application/json")) {
      const raw = await c.req.text();
      if (raw.length > MAX_BODY) return null;
      const j = JSON.parse(raw);
      return j && typeof j === "object" && !Array.isArray(j) ? { data: j, form: false } : null;
    }
    if (ct.includes("application/x-www-form-urlencoded") || ct.includes("multipart/form-data")) {
      const b = await c.req.parseBody();
      const data: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(b)) if (typeof v === "string") data[k] = v;
      return { data, form: true };
    }
  } catch { /* fallthrough */ }
  return null;
}

function reply(c: Context, form: boolean, lang: string, status: number, anchor: string, body: Record<string, unknown>) {
  if (form) {
    const pre = lang && lang !== "en" ? `/${lang}` : "/";
    return c.redirect(`${pre}?atlx=${status === 200 ? "ok" : "err"}#${anchor}`, 303);
  }
  return c.json(body, status as 200);
}

function store(kind: keyof typeof FILES, rec: Record<string, unknown>): boolean {
  ensureStore();
  const f = FILES[kind];
  try { if (existsSync(f) && statSync(f).size > MAX_FILE) return false; } catch { /* ignore */ }
  appendFileSync(f, JSON.stringify(rec) + "\n", { mode: 0o600 });
  try { chmodSync(f, 0o600); } catch { /* ignore */ }
  return true;
}

function meta(c: Context, kind: string, data: Record<string, unknown>) {
  ensureStore();
  const ip = clientIp(c);
  return {
    id: randomUUID(),
    ts: new Date().toISOString(),
    kind,
    status: "pending",
    test: data.test === "1" || data.test === true || undefined,
    lang: LOCALES.has(String(data.lang)) ? String(data.lang) : "en",
    ipHash: createHash("sha256").update(salt + ip).digest("hex").slice(0, 16),
    ua: clean(c.req.header("user-agent"), 200),
  };
}

/** Last N contribution rows, newest last. One file, capped at 25 MB. */
function recentContributions(limit = 500): Record<string, unknown>[] {
  try {
    return readFileSync(FILES.contribution, "utf8").split("\n").filter(Boolean).slice(-limit).map((l) => { try { return JSON.parse(l) as Record<string, unknown>; } catch { return {}; } });
  } catch { return []; }
}
const fingerprint = (type: unknown, name: unknown, details: unknown, url: unknown) =>
  createHash("sha256").update(JSON.stringify([type, name, details, url || ""])).digest("hex");
function findRecentDuplicate(type: string, name: string, details: string, url: string): string | null {
  const since = Date.now() - 24 * 3600 * 1000;
  const h = fingerprint(type, name, details, url);
  for (const r of recentContributions().reverse()) {
    const ts = Date.parse(String(r.ts || ""));
    if (Number.isFinite(ts) && ts < since) continue;
    if (fingerprint(r.type, r.name, r.details, r.url) === h && /^[0-9a-f-]{36}$/.test(String(r.id))) return String(r.id);
  }
  return null;
}

let statusMemo: { at: number; rows: Map<string, Record<string, unknown>>; mod: Record<string, { status?: string }> } | null = null;
export function contributionStatus(id: string): { status: string; type: string; at: string } | null {
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) return null;
  const now = Date.now();
  if (!statusMemo || now - statusMemo.at > 30_000) {
    const rows = new Map<string, Record<string, unknown>>();
    for (const r of recentContributions()) if (typeof r.id === "string") rows.set(r.id, r);
    let mod: Record<string, { status?: string }> = {};
    try { mod = JSON.parse(readFileSync(`${DIR}/moderation.json`, "utf8")); } catch { /* no decisions yet */ }
    statusMemo = { at: now, rows, mod };
  }
  const row = statusMemo.rows.get(id);
  if (!row) return null;
  return { status: statusMemo.mod[id]?.status || "pending", type: String(row.type || ""), at: String(row.ts || "") };
}

const intake = new Hono();

intake.get("/api/field-notes.json", (c) => c.json(readFieldNotesDoc(), 200, { "cache-control": "public, max-age=60" }));

intake.post("/api/atl-interest", async (c) => {
  const parsed = await readBody(c);
  if (!parsed) return c.json({ ok: false, error: "bad_request" }, 400);
  const { data, form } = parsed;
  const lang = LOCALES.has(String(data.lang)) ? String(data.lang) : "en";
  if (clean(data.website, 200)) return reply(c, form, lang, 422, "atlx-token", { ok: false, error: "rejected" });
  ensureStore();
  if (limited(`i:${clientIp(c)}`)) { c.header("Retry-After", "600"); return reply(c, form, lang, 429, "atlx-token", { ok: false, error: "rate_limited" }); }
  const email = clean(data.email, 254).toLowerCase();
  const wallet = clean(data.wallet, 128);
  const emailOk = !!email && EMAIL.test(email);
  const walletOk = !!wallet && WALLET.some((r) => r.test(wallet));
  const consent = data.consent === "1" || data.consent === "on" || data.consent === true;
  if ((!emailOk && !walletOk) || (email && !emailOk) || (wallet && !walletOk) || !consent) {
    return reply(c, form, lang, 400, "atlx-token", { ok: false, error: "invalid" });
  }
  const role = ["supporter", "builder", "media", "business"].includes(String(data.role)) ? String(data.role) : "supporter";
  const ok = store("interest", { ...meta(c, "atl-interest", data), email: emailOk ? email : undefined, wallet: walletOk ? wallet : undefined, role, consent: true });
  if (!ok) return reply(c, form, lang, 503, "atlx-token", { ok: false, error: "unavailable" });
  return reply(c, form, lang, 200, "atlx-token", { ok: true });
});

intake.post("/api/contributions", async (c) => {
  const parsed = await readBody(c);
  if (!parsed) return c.json({ ok: false, error: "bad_request" }, 400);
  const { data, form } = parsed;
  const lang = LOCALES.has(String(data.lang)) ? String(data.lang) : "en";
  const next = data.next === "contribute" ? "contribute" : "home";
  /* One redirect rule for both entry points: the homepage form stays on the
   * homepage, the /contribute form comes back to itself with the reference id. */
  const back = (status: number, body: Record<string, unknown>, id?: string) => {
    if (!form) return c.json(body, status as 200);
    const pre = lang === "en" ? "" : `/${lang}`;
    if (next === "contribute") return c.redirect(`${pre}/contribute${status === 200 && id ? `?id=${id}` : ""}#c-form`, 303);
    return c.redirect(`${pre}/?atlx=${status === 200 ? "ok" : "err"}#atlx-contribute`, 303);
  };
  if (clean(data.website, 200)) return back(422, { ok: false, error: "rejected" });
  ensureStore();
  if (limited(`c:${clientIp(c)}`)) { c.header("Retry-After", "600"); return back(429, { ok: false, error: "rate_limited" }); }
  const type = String(data.type);
  const name = clean(data.name, 160);
  const details = clean(data.details, 2000);
  const url = clean(data.url, 500);
  const location = clean(data.location, 160);
  const date = clean(data.date, 10);
  const contact = clean(data.contact, 254).toLowerCase();
  const credit = clean(data.credit, 80);
  const ref = clean(data.ref, 40);
  const publish = data.public === "1" || data.public === "on" || data.public === true;
  const consent = data.consent === "1" || data.consent === "on" || data.consent === true;
  const bad =
    !["business", "event", "port", "correction"].includes(type) ||
    name.length < 2 || details.length < 10 || !consent ||
    (url && !URL_RE.test(url)) || (date && !DATE_RE.test(date)) || (contact && !EMAIL.test(contact)) ||
    (ref && !REF_RE.test(ref));
  if (bad) return back(400, { ok: false, error: "invalid" });
  /* Same person, same note, double click or a resubmitted form: answer with the
   * first id instead of creating a second row for the moderator to reject. */
  const dup = findRecentDuplicate(type, name, details, url);
  if (dup) { statusMemo = null; return back(200, { ok: true, id: dup, duplicate: true }, dup); }
  const m = meta(c, "contribution", data);
  const ok = store("contribution", { ...m, type, name, details, url: url || undefined, location: location || undefined, date: date || undefined, contact: contact || undefined, credit: credit || undefined, ref: ref || undefined, publish: publish || undefined });
  if (!ok) return back(503, { ok: false, error: "unavailable" });
  statusMemo = null;
  return back(200, { ok: true, id: m.id }, m.id);
});

/** Public status lookup for a submission reference (2026-12-08). Returns only
 * the moderation state, the type and the timestamp -- never the note, the
 * contact or the IP hash. UUIDs are unguessable, so the id is the capability. */
intake.get("/api/contributions/status", (c) => {
  const st = contributionStatus(c.req.query("id") || "");
  return st
    ? c.json({ ok: true, ...st }, 200, { "cache-control": "no-store" })
    : c.json({ ok: false, error: "not_found" }, 404, { "cache-control": "no-store" });
});
export default intake;
