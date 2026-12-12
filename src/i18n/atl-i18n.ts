/**
 * ATL i18n core (2026-11-07) — single source for the homepage currency + x402 copy.
 *
 * Rules:
 *  - asset / network / amount are the canonical chain records, NEVER localized
 *  - every money string carries `display_currency` from the live FX source
 *    (fx.data.json on disk, /api/atl-fx when the server can fetch it) — never a
 *    number copied from a language pack for another currency
 *  - JPY pairing uses pack `local_per_usd` + fx.data.json cross-rate; no invented rates
 */
import { readFileSync } from "node:fs";

type FxData = { base?: string; as_of?: string; rates?: Record<string, number>; sources?: string[] };
type Pack = Record<string, string | number | boolean>;

let FX: FxData | null = null;
function fx(): FxData {
  if (FX) return FX;
  try { FX = JSON.parse(readFileSync(new URL("../home/fx.data.json", import.meta.url), "utf8")); }
  catch { FX = { base: "USD", as_of: "", rates: { USD: 1 }, sources: [] }; }
  return FX;
}

const PACKS = new Map<string, Pack | null>();
function pack(lang: string): Pack | null {
  if (PACKS.has(lang)) return PACKS.get(lang) ?? null;
  let p: Pack | null = null;
  try {
    const raw = readFileSync(new URL(`../../public/x402/i18n/${lang}.json`, import.meta.url), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") p = parsed as Pack;
  } catch { p = null; }
  PACKS.set(lang, p);
  return p;
}

export const ATL_BASE = {
  asset: "USDC",
  network: "Base",
  chain_id: 8453,
  amount: 5,
  amount_display: "5.00 USDC",
  network_display: "Base · chainId 8453",
  pay_to: "0x211D91beD006f7bB3Eaf97496260a8F905298Cea",
};

export function fxAgeDays(asOf: string, today = new Date()): number | null {
  const t = Date.parse(asOf);
  if (!Number.isFinite(t)) return null;
  const d = Math.floor((Date.parse(today.toISOString().slice(0, 10)) - t) / 86400000);
  return d >= 0 ? d : null;
}

export function convertUsdTo(amountUsd: number, to: string): number | null {
  const rates = fx().rates || {};
  const usd = rates.USD ?? 1;
  const rate = rates[to];
  if (!rate || !Number.isFinite(rate)) return null;
  return (amountUsd / usd) * rate;
}

export function formatLocal(amountUsd: number, lang: string): string | null {
  const p = pack(lang);
  const ccy = p?.local_currency;
  if (!ccy || typeof ccy !== "string") return null;
  const v = convertUsdTo(amountUsd, ccy);
  if (v == null) return null;
  try {
    return new Intl.NumberFormat(lang, { style: "currency", currency: ccy, maximumFractionDigits: 0 }).format(v);
  } catch { return `${ccy} ${Math.round(v)}`; }
}

export function payChip(lang: string): { asset: string; amount: string; network: string; chip_text: string; display_currency: string; fx_as_of: string; fx_stale: boolean } {
  const p = pack(lang) || pack("en");
  const display_currency = String(p?.local_currency || "USD");
  const asOf = String(fx().as_of || "");
  const age = fxAgeDays(asOf);
  const stale = age != null && age > 7;
  const local = formatLocal(5, lang);
  const chip_text = local && display_currency !== "USD"
    ? `${ATL_BASE.amount_display} = ${local} (ref. ${display_currency} ${fx().base === "USD" ? "· fx.data.json" : ""})`.replace(/\s+\(ref\.\s+USD\s+\)/, "")
    : ATL_BASE.amount_display;
  return {
    asset: ATL_BASE.asset,
    amount: ATL_BASE.amount_display,
    network: ATL_BASE.network_display,
    chip_text,
    display_currency,
    fx_as_of: asOf,
    fx_stale: stale,
  };
}

export function localizedStrings(lang: string): Record<string, string> {
  const p = pack(lang) || pack("en") || {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) {
    if (typeof v === "string" && !k.startsWith("local_") && k !== "dir" && k !== "locale" && k !== "lang_name") out[k] = v;
  }
  out._dir = String(p?.dir || "ltr");
  out._locale = lang;
  return out;
}

export default { payChip, formatLocal, convertUsdTo, localizedStrings, fxAgeDays, ATL_BASE };
