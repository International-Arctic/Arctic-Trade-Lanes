/**
 * GET /api/atl-fx (2026-10-18): dated public reference rates for the homepage currency switcher.
 * ECB euro foreign exchange reference rates (daily XML) + Bank of Russia daily XML for RUB and AED,
 * which the ECB does not publish. Fetched server-side, cached in memory and on disk for 6 h, every
 * source dated. No invented values: a currency without a published rate is simply absent.
 */
import { Hono } from "hono";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";

const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
const CBR_URL = "https://www.cbr.ru/scripts/XML_daily.asp";
const CACHE_FILE = process.env.ATL_FX_CACHE || "/tmp/atl-fx-cache.json";
const TTL = 6 * 3600 * 1000;

interface Fx { base: "EUR"; rates: Record<string, number>; sources: Record<string, { name: string; url: string; date: string; currencies?: string[] }>; fetched_at: string; stale?: boolean }

// Last-resort dated reference table: the USD-based snapshot shipped with the repo.
// It is never presented as live -- `stale: true` and the snapshot date ride along.
const BAKED = (() => {
  try { return JSON.parse(readFileSync(new URL("../fx.data.json", import.meta.url), "utf8")); } catch { return null; }
})();

export function bakedFx(baked: { as_of?: string; rates?: Record<string, number>; sources?: string[] } | null = BAKED): Fx | null {
  const usdRates = baked?.rates;
  if (!usdRates || !Object.keys(usdRates).length) return null;
  const usdPerEur = Number(usdRates.EUR) || 1;
  const rates: Record<string, number> = {};
  for (const [code, usd] of Object.entries(usdRates)) {
    const v = Number(usd);
    if (v > 0) rates[code] = Number((usdPerEur / v).toFixed(6));
  }
  rates.EUR = 1;
  const date = baked?.as_of ?? "unknown";
  return {
    base: "EUR",
    rates,
    sources: { ECB: { name: "Baked ECB-based snapshot (last resort)", url: String(baked?.sources?.[0] ?? ECB_URL), date } },
    fetched_at: `${date}T00:00:00.000Z`,
    stale: true,
  };
}
let mem: { at: number; data: Fx } | null = null;
let inflight: Promise<Fx | null> | null = null;

async function get(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "ArcticTradeLanes-fx/1.0 (+https://arctictradelanes.com)" } });
    if (!r.ok) return null;
    return new TextDecoder("latin1").decode(await r.arrayBuffer());
  } catch { return null; }
}

async function build(): Promise<Fx | null> {
  const [ecb, cbr] = await Promise.all([get(ECB_URL), get(CBR_URL)]);
  if (!ecb) return null;
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(ecb)?.[1];
  if (!date) return null;
  const rates: Record<string, number> = {};
  for (const m of ecb.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = Number(m[2]);
  const fx: Fx = { base: "EUR", rates, sources: { ECB: { name: "European Central Bank euro reference rates", url: ECB_URL, date } }, fetched_at: new Date().toISOString() };
  if (cbr) {
    const d = /ValCurs[^>]*Date="(\d{2})\.(\d{2})\.(\d{4})"/.exec(cbr);
    const val = (code: string) => {
      const m = new RegExp(`<CharCode>${code}</CharCode>\\s*<Nominal>(\\d+)</Nominal>[\\s\\S]*?<Value>([\\d,]+)</Value>`).exec(cbr);
      return m ? Number(m[2].replace(",", ".")) / Number(m[1]) : null;
    };
    const eurRub = val("EUR");
    const aedRub = val("AED");
    if (d && eurRub) {
      rates.RUB = Number(eurRub.toFixed(4));
      const cur = ["RUB"];
      if (aedRub) { rates.AED = Number((eurRub / aedRub).toFixed(4)); cur.push("AED"); }
      fx.sources.CBR = { name: "Bank of Russia official rates", url: CBR_URL, date: `${d[3]}-${d[2]}-${d[1]}`, currencies: cur };
    }
  }
  return fx;
}

export async function loadFx(): Promise<Fx | null> {
  const now = Date.now();
  if (mem && now - mem.at < TTL) return mem.data;
  try {
    if (existsSync(CACHE_FILE)) {
      const disk = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
      if (disk?.at && now - disk.at < TTL && disk.data?.rates) { mem = disk; return disk.data; }
    }
  } catch { /* ignore */ }
  inflight ??= build().finally(() => { inflight = null; });
  const data = await inflight;
  if (data) {
    mem = { at: now, data };
    try { const tmp = `${CACHE_FILE}.${process.pid}`; writeFileSync(tmp, JSON.stringify(mem)); renameSync(tmp, CACHE_FILE); } catch { /* ignore */ }
    return data;
  }
  return mem?.data ?? bakedFx();
}

const v2Routes = new Hono();
v2Routes.get("/api/atl-fx", async (c) => {
  const fx = await loadFx();
  if (!fx) return c.json({ error: "reference rates unavailable" }, 503, { "Cache-Control": "no-store" });
  return c.json(fx, 200, { "Cache-Control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=3600" });
});
/* FX-FEEDBACK-20261218: aggregate-only feedback for the FX desk A/B experiment.
   No PII, no cookies: the desk queues votes on the device first and drains them
   here. Counters live in memory and on disk (/tmp by default) so a restart keeps
   them; a private entry never blocks a page. */
const FX_FB_FILE = process.env.ATL_FX_FEEDBACK || "/tmp/atl-fx-feedback.json";
const FX_VARIANTS = ["A", "B", "C"];
const FX_REASONS = new Set(["rates", "layout", "language", "conversion", "speed", "agent", "other"]);
type FxVariantCount = { up: number; down: number; exposures: number };
type FxFeedbackState = { variants: Record<string, FxVariantCount>; reasons: Record<string, number>; surfaces?: Record<string, Record<string, FxVariantCount>>; updated: string | null; writes: number };
let fxFeedback: FxFeedbackState | null = null;
function fxFeedbackState(): FxFeedbackState {
  if (fxFeedback) return fxFeedback;
  try {
    const disk = JSON.parse(readFileSync(FX_FB_FILE, "utf8"));
    if (disk && disk.variants) {
      fxFeedback = { variants: disk.variants, reasons: disk.reasons || {}, surfaces: disk.surfaces || {}, updated: disk.updated || null, writes: Number(disk.writes) || 0 };
      return fxFeedback;
    }
  } catch { /* first run: no file yet */ }
  fxFeedback = { variants: {}, reasons: {}, surfaces: {}, updated: null, writes: 0 };
  return fxFeedback;
}
/* FX-CURRENCY-PAGES-20261219: a vote can carry the surface it was cast on
   (/fx or /fx/<CODE>), so per-currency A/B reads are possible without a
   second store. The global counters stay exactly as before. */
function fxSurfaceBump(s: FxFeedbackState, surface: string, variant: string, k: "up" | "down" | "exposures") {
  if (!surface) return;
  s.surfaces ??= {};
  const sf = (s.surfaces[surface] ??= {});
  if (!sf[variant]) sf[variant] = { up: 0, down: 0, exposures: 0 };
  sf[variant][k] += 1;
}
function fxFeedbackSave(s: FxFeedbackState) {
  try { const tmp = `${FX_FB_FILE}.${process.pid}`; writeFileSync(tmp, JSON.stringify(s)); renameSync(tmp, FX_FB_FILE); } catch { /* counters are best-effort */ }
}
const fxHits = new Map<string, number[]>();
function fxAllowed(ip: string): boolean {
  const now = Date.now();
  const win = (fxHits.get(ip) || []).filter((t) => now - t < 60_000);
  if (win.length >= 30) { fxHits.set(ip, win); return false; }
  win.push(now);
  fxHits.set(ip, win);
  if (fxHits.size > 5000) for (const [k, v] of fxHits) if (!v.some((t) => now - t < 60_000)) fxHits.delete(k);
  return true;
}
const FX_CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
v2Routes.options("/api/fx/feedback", (c) => c.body(null, 204, FX_CORS));
v2Routes.get("/api/fx/feedback", (c) => {
  const s = fxFeedbackState();
  const totalVotes = Object.values(s.variants).reduce((n, v) => n + v.up + v.down, 0);
  return c.json({ ok: true, service: "ArcticTradeLanes FX desk feedback", store: true, summary: { totalVotes, variants: s.variants, reasons: s.reasons, surfaces: s.surfaces || {}, updated: s.updated } }, 200, { ...FX_CORS, "cache-control": "no-store" });
});
v2Routes.post("/api/fx/feedback", async (c) => {
  const ip = c.req.header("cf-connecting-ip") || (c.req.header("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (!fxAllowed(ip)) return c.json({ ok: false, error: "rate_limited" }, 429, { ...FX_CORS, "cache-control": "no-store" });
  let body: Record<string, unknown>;
  try { body = await c.req.json(); } catch { return c.json({ ok: false, error: "invalid_json" }, 400, { ...FX_CORS, "cache-control": "no-store" }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return c.json({ ok: false, error: "invalid_body" }, 400, FX_CORS);
  const variant = String(body.v ?? "").toUpperCase();
  if (!FX_VARIANTS.includes(variant)) return c.json({ ok: false, error: "invalid_variant" }, 400, FX_CORS);
  const surface = String(body.surface || "").toLowerCase();
  if (surface && !/^[a-z0-9-]{2,24}$/.test(surface)) return c.json({ ok: false, error: "invalid_surface" }, 400, FX_CORS);
  const s = fxFeedbackState();
  if (!s.variants[variant]) s.variants[variant] = { up: 0, down: 0, exposures: 0 };
  if (body.e === "exposure") { s.variants[variant].exposures += 1; fxSurfaceBump(s, surface, variant, "exposures"); }
  else if (body.e === "vote") {
    const vote = body.vote === "up" ? "up" : body.vote === "down" ? "down" : null;
    if (!vote) return c.json({ ok: false, error: "invalid_vote" }, 400, FX_CORS);
    s.variants[variant][vote] += 1;
    fxSurfaceBump(s, surface, variant, vote);
    const reason = String(body.reason || "");
    if (FX_REASONS.has(reason)) s.reasons[reason] = (s.reasons[reason] || 0) + 1;
  } else return c.json({ ok: false, error: "invalid_event" }, 400, FX_CORS);
  s.writes += 1;
  s.updated = new Date().toISOString();
  fxFeedbackSave(s);
  return c.json({ ok: true }, 202, { ...FX_CORS, "cache-control": "no-store" });
});

export default v2Routes;
