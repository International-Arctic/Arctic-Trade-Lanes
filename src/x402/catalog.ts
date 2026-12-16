/**
 * The x402 price ladder (2026-12-16).
 *
 * One source for every SKU: data/commercial-offers.json `ladder.skus`. The
 * paid rail (header amounts, settlement thresholds, receipts), the discovery
 * documents and the pay/pricing pages all read the same rows, so a price can
 * never appear on a page that the rail would not honour.
 *
 * The single run (5 USDC) is the contract the rail has always served; every
 * other SKU is a multi-run pass and is strictly cheaper per run.
 */
import { commercialOffersJson } from "../api/commercialOffers";

export type LadderSku = {
  id: string;
  name: string;
  price: number;
  currency: string;
  unit: string;
  runs: number;
  days: number;
  deliverable: string;
  badge: string;
};

type LadderFile = { single?: string; skus?: Partial<LadderSku>[] };

let ladderCache: LadderSku[] | null = null;

function normalize(row: Partial<LadderSku>): LadderSku {
  return {
    id: String(row.id || ""),
    name: String(row.name || row.id || ""),
    price: Number(row.price) || 0,
    currency: String(row.currency || "USDC"),
    unit: String(row.unit || "run"),
    runs: Math.max(1, Math.floor(Number(row.runs) || 1)),
    days: Math.max(0, Math.floor(Number(row.days) || 0)),
    deliverable: String(row.deliverable || ""),
    badge: String(row.badge || ""),
  };
}

/** Every SKU, validated once: unique ids, positive prices, no dearer run than the single. */
export function ladderSkus(): LadderSku[] {
  if (ladderCache) return ladderCache;
  const file = (commercialOffersJson() as { ladder?: LadderFile }).ladder;
  const rows = (file?.skus || []).map(normalize).filter((s) => s.id && s.price > 0);
  const seen = new Set<string>();
  for (const s of rows) {
    if (seen.has(s.id)) throw new Error(`x402 ladder: duplicate SKU id ${s.id}`);
    seen.add(s.id);
  }
  const single = rows.find((s) => s.id === (file?.single || "run-1")) || rows.find((s) => s.runs === 1);
  if (!single) throw new Error("x402 ladder: no single-run SKU");
  for (const s of rows) {
    if (s !== single && s.price / s.runs >= single.price) throw new Error(`x402 ladder: ${s.id} is not cheaper per run than ${single.id}`);
  }
  ladderCache = rows;
  return rows;
}

export function singleSku(): LadderSku {
  const rows = ladderSkus();
  return rows.find((s) => s.runs === 1) as LadderSku;
}

export function skuById(id: string): LadderSku | undefined {
  return ladderSkus().find((s) => s.id === id);
}

/** The SKU a header amount names, exactly: 5 -> run-1, 20 -> run-5, never "50". */
export function skuForAmount(amount: string | number): LadderSku | null {
  const raw = String(amount).trim();
  /* Numeric equality against a published price, never a string prefix: "5"
     and "5.00" both name run-1 (agents format amounts as decimals), while
     "50" and "5e0" name nothing. The old startsWith("5") check took all." */
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return ladderSkus().find((s) => s.price === n) || null;
}

export function paymentHeader(wallet: string, amount: number): string {
  return `x402:${wallet}:${amount}`;
}

export function unitPriceUsdc(sku: LadderSku): number {
  return Number((sku.price / sku.runs).toFixed(4));
}

/** Discount against buying `runs` single runs, in percent (0 for the single). */
export function savingsPct(sku: LadderSku): number {
  const full = singleSku().price * sku.runs;
  if (sku.runs <= 1 || full <= 0) return 0;
  return Math.round((1 - sku.price / full) * 100);
}

export type LadderRow = LadderSku & { header: string; buy: string; unitPrice: number; savePct: number };

/** Page/discovery rows: the ladder with the payment header and the buy link. */
export function ladderRows(wallet: string): LadderRow[] {
  return ladderSkus().map((s) => ({
    ...s,
    header: paymentHeader(wallet, s.price),
    buy: `/x402/pay?sku=${encodeURIComponent(s.id)}`,
    unitPrice: unitPriceUsdc(s),
    savePct: savingsPct(s),
  }));
}

/** The next rung up the ladder (cheapest SKU that costs more), for the post-purchase upsell. */
export function nextSku(sku: LadderSku): LadderSku | null {
  return ladderSkus().filter((s) => s.price > sku.price).sort((a, b) => a.price - b.price)[0] || null;
}
