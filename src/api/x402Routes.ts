import { Hono } from "hono";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { loadFx } from "../home/v2/v2Routes";
import { verifySettlement } from "../x402/settlement";
import {
  ladderRows,
  ladderSkus,
  nextSku,
  savingsPct,
  singleSku,
  skuById,
  skuForAmount,
  type LadderSku,
} from "../x402/catalog";
import { consumePass, encodePass, issuePass } from "../x402/passes";
import {
  DEFAULT_PAY_TO,
  buildOffers,
  legacyFakePayEnabled,
  offerForPayment,
  paymentRequirements,
  priceToAtomic,
  resolveX402Config,
  type X402Config,
  type X402Offer,
} from "./x402Payments";

export const X402_VERSION = "edge-v2026-09-01-atl-wellknown-x402";
export const PAY_WALLET = DEFAULT_PAY_TO;
export const BANKR_URL = "https://bankr.bot?ref=um-radar";
export const BANKR_REF = "RN982CZZ-BNKR";
const DOMAIN = "https://arctictradelanes.com";

/* Demand record for the paid rail: one append-only row per paid request in the
   same private intake dir as the edge-pool ledger. No IP, no wallet, no header
   text -- the buyer is never identified, only the SKU and the receipt locale. */
/* Resolved per call, not at import: the test suite points ATL_X402_DEMAND_DIR
   at a throwaway dir after another test file has already loaded this module. */
function demandDir(): string {
  return process.env.ATL_X402_DEMAND_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
}
function demandLog(): string {
  return `${demandDir()}/x402-demand.ndjson`;
}

export function logDemand(row: { slug: string; locale: string; proof: "onchain" | "header" | "pass" | "rejected"; reason?: string; sku?: string }) {
  try {
    if (!existsSync(demandDir())) mkdirSync(demandDir(), { recursive: true, mode: 0o700 });
    appendFileSync(demandLog(), JSON.stringify({ t: Date.now(), ...row }) + "\n", { mode: 0o600 });
  } catch {
    /* demand logging must never break the paid path */
  }
}

let demandCache: { key: string; value: ReturnType<typeof computeDemand> } | null = null;
function computeDemand(days: number) {
  const since = Date.now() - days * 864e5;
  const out = {
    ok: true,
    windowDays: days,
    generatedAt: new Date().toISOString(),
    requests: 0,
    settled: 0,
    headerOnly: 0,
    passes: 0,
    rejected: 0,
    bySlug: {} as Record<string, number>,
    bySkuId: {} as Record<string, number>,
    byLocale: {} as Record<string, number>,
    byDay: {} as Record<string, { requests: number; settled: number; rejected: number }>,
    note: "Aggregate counts only: no IPs, wallets, header text or transaction hashes are stored.",
  };
  let text = "";
  try {
    const size = statSync(demandLog()).size;
    text = readFileSync(demandLog()).subarray(Math.max(0, size - 2 * 1024 * 1024)).toString("utf8");
  } catch {
    return out;
  }
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let row: { t?: number; slug?: string; locale?: string; proof?: string; sku?: string } | null = null;
    try { row = JSON.parse(line); } catch { continue; }
    if (!row || typeof row.t !== "number" || row.t < since) continue;
    out.requests++;
    if (row.proof === "onchain") out.settled++;
    else if (row.proof === "header") out.headerOnly++;
    else if (row.proof === "pass") out.passes++;
    else out.rejected++;
    const slug = String(row.slug || "?");
    out.bySlug[slug] = (out.bySlug[slug] || 0) + 1;
    const skuId = String(row.sku || "run-1");
    out.bySkuId[skuId] = (out.bySkuId[skuId] || 0) + 1;
    const lc = String(row.locale || "en");
    out.byLocale[lc] = (out.byLocale[lc] || 0) + 1;
    const day = new Date(row.t).toISOString().slice(0, 10);
    const d = out.byDay[day] || (out.byDay[day] = { requests: 0, settled: 0, rejected: 0 });
    d.requests++;
    if (row.proof === "onchain") d.settled++;
    if (row.proof === "rejected") d.rejected++;
  }
  return out;
}
/** Aggregate demand over the last N days, re-read only when the log changed. */
export function demandMetrics(days = 30) {
  const d = Math.min(365, Math.max(1, Math.floor(days) || 30));
  let key = `none:${d}`;
  try { const st = statSync(demandLog()); key = `${st.size}:${st.mtimeMs}:${d}`; } catch { /* empty log */ }
  if (demandCache && demandCache.key === key) return demandCache.value;
  const value = computeDemand(d);
  demandCache = { key, value };
  return value;
}

/** Korea Panstar NSR corridor hubs — heuristic baseline. */
const PANSTAR_WAYPOINTS = [
  { name: "Busan", lat: 35.1796, lon: 129.0756 },
  { name: "Vladivostok", lat: 43.1155, lon: 131.8855 },
  { name: "Petropavlovsk-Kamchatsky", lat: 53.0444, lon: 158.65 },
  { name: "Provideniya", lat: 64.4231, lon: -173.2264 },
  { name: "Pevek", lat: 69.7029, lon: 170.2742 },
  { name: "Sabetta", lat: 71.2731, lon: 72.0725 },
  { name: "Murmansk", lat: 68.9585, lon: 33.0827 },
];

const PANSTAR_FX = {
  CNY: 7.24,
  KRW: 1390,
  RUB: 92.5,
  asOf: "2026-09-01",
  note: "Heuristic FX snapshot for the Panstar SKU; not live DeepSeek (keyConfigured=false).",
};

/**
 * FX for the paid SKU: cross-rates per USD derived from the same public
 * reference rates the site serves at /api/atl-fx (ECB euro reference rates,
 * Bank of Russia for RUB). Falls back to the dated snapshot when unavailable.
 */
async function panstarFx() {
  const live = await loadFx();
  const r = live?.rates;
  if (r?.USD && r?.CNY && r?.KRW && r?.RUB) {
    const perUsd = (x: number) => {
      const v = x / r.USD;
      return Number(v.toFixed(v >= 100 ? 0 : 2));
    };
    const dates = [...new Set(Object.values(live?.sources ?? {}).map((s) => s.date).filter(Boolean))].sort();
    return {
      CNY: perUsd(r.CNY),
      KRW: perUsd(r.KRW),
      RUB: perUsd(r.RUB),
      asOf: dates.join(" / "),
      note: "Cross-rates per USD from the site's public reference rates (ECB; Bank of Russia for RUB). Indicative only, not a settlement rate.",
    };
  }
  return PANSTAR_FX;
}

/**
 * Settlement rails, stated as they actually are.
 *
 * The public facilitator at https://x402.org/facilitator settles testnets only, so no
 * mainnet rail can be offered through the x402 challenge. Tron and BNB were never
 * wired to anything and are not offered. $ATL is not minted, has no contract and is
 * not for sale.
 */
const RAILS = [
  {
    network: "Base Sepolia",
    asset: "USDC",
    status: "testnet",
    note: "x402 v2 exact (eip155:84532). Testnet only — this settles no real money.",
  },
  {
    network: "Solana Devnet",
    asset: "USDC",
    status: "testnet",
    note: "x402 v2 exact. Offered only when a Solana payee is configured (ATL_PAY_TO_SOLANA) and the facilitator lists it.",
  },
  {
    network: "Base mainnet",
    asset: "USDC",
    status: "not offered",
    note: "No mainnet facilitator is configured or credentialed, so no x402 challenge names it. A Base mainnet USDC transfer to the pay wallet is accepted only as ?tx= settlement proof.",
  },
  { network: "Tron", asset: "USDT-TRC20", status: "not offered", note: "Not integrated." },
  { network: "BNB", asset: "USDT", status: "not offered", note: "Not integrated." },
  {
    network: "Base",
    asset: "$ATL",
    status: "not minted",
    note: "No contract address, no token sale, not for sale.",
  },
];

const RAIL_STATUSES = ["testnet", "not offered", "not minted"] as const;

const PASSES_NOTE =
  "A multi-run SKU is issued as a signed pass after one verified settlement (an x402 v2 settlement or a ?tx= Base transfer); each run redeems with the x402-pass header and no new transaction.";

const X402_SCHEMA = {
  schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://arctictradelanes.com/api/x402/schema",
  title: "ArcticTradeLanes.com $ATL x402 — NSR Window + FX Waypoints",
  description:
    "Paid x402 v2 SKU: pay USDC on a testnet and receive a real 2026-2036 Northern Sea Route window plus CNY/KRW/RUB FX waypoints on the Korea Panstar lane. Settlement is x402 v2 (exact scheme) on Base Sepolia (eip155:84532), and on Solana Devnet when a Solana payee is configured. TESTNET ONLY: no mainnet facilitator is configured, so no real money can be received through the challenge. Tron and BNB are not offered. $ATL is not minted, has no contract and is not for sale.",
  type: "object",
  properties: {
    ok: { type: "boolean" },
    service: { type: "string" },
    domain: { type: "string" },
    version: { type: "string" },
    slug: { type: "string" },
    price: {
      type: "object",
      properties: {
        amount: { type: "number", enum: ladderRows(PAY_WALLET).map((s) => s.price) },
        currency: { type: "string", const: "USDC" },
        network: { type: "string" },
        atomic: { type: "string" },
        sku: { type: "string" },
        runs: { type: "number" },
      },
      required: ["amount", "currency", "network"],
    },
    rails: {
      type: "array",
      description:
        "Settlement rails. Testnets only; Tron and BNB are not offered; native $ATL is not minted and is not for sale.",
      items: {
        type: "object",
        properties: {
          network: { type: "string" },
          asset: { type: "string" },
          status: { type: "string", enum: [...RAIL_STATUSES] },
          note: { type: "string" },
        },
      },
    },
    pay: {
      type: "object",
      properties: {
        token: { type: "string" },
        contract: { type: "string" },
        wallet: { type: "string" },
        bankr: { type: "string" },
        refCode: { type: "string" },
        method: { type: "string" },
      },
    },
    corridor: { type: "object" },
    output: {
      type: "object",
      properties: {
        format: { type: "string", const: "json" },
        window: { type: "string" },
        lane: { type: "string" },
        waypoints: { type: "array" },
        fx: { type: "object" },
      },
      required: ["format", "window", "lane", "waypoints"],
    },
  },
  required: ["ok", "service", "domain", "price", "rails", "pay"],
};

function json(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, X-PAYMENT, x402-pass, x402-payment",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Expose-Headers": "X-PAYMENT-RESPONSE",
      ...headers,
    },
  });
}

/** A 402 challenge must never be cached, by us or by anything in front of us. */
function challenge(
  body: Record<string, unknown>,
  status = 402,
  headers: Record<string, string> = {},
): Response {
  return json(body, status, {
    "Cache-Control": "no-store",
    "WWW-Authenticate": 'x402 realm="ArcticTradeLanes"',
    ...headers,
  });
}

/**
 * Legacy header gate: `x402:<wallet|tag>:<amount>`.
 *
 * This is a string match, not a payment, and it is exactly the defect this module was
 * rewritten to remove. It is inert unless `ATL_LEGACY_FAKE_PAY=1` is set for local
 * experiments, and any payload it releases is marked `"test": true`.
 */
export function isWellFormedX402Payment(header: string | null): boolean {
  if (!legacyFakePayEnabled()) return false;
  if (!header || !header.startsWith("x402:")) return false;
  const parts = header.split(":");
  if (parts.length < 3) return false;
  const walletOrTag = parts[1] || "";
  const amount = parts[2] || "";
  /* The amount must name a SKU exactly: 5, 20, 60, 75, 99. Never a prefix match. */
  const amountOk = !!skuForAmount(amount);
  const walletOk =
    !walletOrTag ||
    walletOrTag.toLowerCase() === PAY_WALLET.toLowerCase() ||
    walletOrTag.length >= 4;
  return amountOk && walletOk;
}

/** The SKU a legacy payment header names (falls back to the single run). */
export function skuFromHeader(header: string | null): LadderSku {
  const amount = (header || "").split(":")[2] || "";
  return skuForAmount(amount) || singleSku();
}

/**
 * Localised receipt copy.
 *
 * Packs are the same files the receipt page renders from
 * (public/x402/i18n/<lang>.json), read once and cached for the process. A locale
 * without a pack falls back to en — a receipt must never come back half-translated
 * or blank, because it is the only artefact a buyer keeps.
 */
const RECEIPT_PACK_DIRS = ["./public/x402/i18n", "./dist/x402/i18n"];
const receiptPacks = new Map<string, Record<string, string> | null>();

export const RECEIPT_LOCALES = [
  "en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it",
  "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is", "cs", "nn",
] as const;

function loadReceiptPack(lang: string): Record<string, string> | null {
  const cached = receiptPacks.get(lang);
  if (cached !== undefined) return cached;
  let pack: Record<string, string> | null = null;
  for (const dir of RECEIPT_PACK_DIRS) {
    try {
      const raw = readFileSync(`${dir}/${lang}.json`, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        pack = parsed as Record<string, string>;
        break;
      }
    } catch {
      /* try the next root */
    }
  }
  if (!pack) console.warn(`[atl-x402] no receipt pack for ${lang}`);
  receiptPacks.set(lang, pack);
  return pack;
}

/** First Accept-Language tag that we actually ship a pack for. */
export function resolveReceiptLocale(acceptLanguage: string | null | undefined): string {
  if (!acceptLanguage) return "en";
  for (const part of acceptLanguage.split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!tag) continue;
    const exact = tag.replace("_", "-");
    const base = exact.split("-")[0];
    if (exact === "zh-tw" || exact === "zh-hk") {
      if (loadReceiptPack("zh")) return "zh";
    }
    if ((RECEIPT_LOCALES as readonly string[]).includes(exact) && loadReceiptPack(exact)) return exact;
    if ((RECEIPT_LOCALES as readonly string[]).includes(base) && loadReceiptPack(base)) return base;
  }
  return "en";
}

type ReceiptInput = {
  slug: string;
  txHash?: string | null;
  /** Network label of the settlement that was actually confirmed, e.g. "Base Sepolia". */
  networkLabel?: string;
  chainId?: number | null;
  /** False only for the ?tx= path, which checks a Base mainnet transfer. */
  testnet?: boolean;
  amountUsdc?: number;
  payTo?: string;
  settlement?: { verified: boolean; reason?: string; amountUsdc?: number; from?: string; blockNumber?: number } | null;
};

export function receiptFor(locale: string, input: ReceiptInput) {
  const pack = loadReceiptPack(locale) ?? loadReceiptPack("en");
  const issuedAt = new Date().toISOString();
  const txHash = (input.txHash ?? "").trim() || null;
  const amountUsdc = input.amountUsdc && input.amountUsdc > 0 ? input.amountUsdc : singleSku().price;
  const amountText = `${amountUsdc.toFixed(2)} USDC`;
  const networkLabel = input.networkLabel ?? "Base Sepolia";
  const testnet = input.testnet !== false;
  const chainId = typeof input.chainId === "number" ? input.chainId : null;
  const network =
    chainId !== null
      ? `${networkLabel} · chainId ${chainId}${testnet ? " (testnet)" : ""}`
      : `${networkLabel}${testnet ? " (testnet)" : ""}`;
  const payTo = input.payTo ?? PAY_WALLET;
  /* A receipt is only as good as its settlement proof: when the facilitator
     settled the request or the Base receipt of the supplied transaction hash
     carries a USDC transfer to the pay wallet, the status says settled;
     otherwise it stays the honest alpha contract. */
  const settled = !!input.settlement?.verified;
  const status = settled ? "settled" : "alpha";
  const statusText = settled
    ? pack?.receipt_status_settled ??
      (testnet
        ? "x402 v2 exact settlement confirmed — testnet only, no real money was received"
        : "settled on Base: USDC transfer confirmed in the transaction receipt")
    : pack?.receipt_status_alpha ?? "alpha contract — on-chain settlement proof is not wired yet";

  const fill = (key: string, fallback: string, vars: Record<string, string>) => {
    const template = pack?.[key] ?? fallback;
    return Object.entries(vars).reduce(
      (acc, [k, v]) => acc.replaceAll(`{${k}}`, v),
      template,
    );
  };

  const lines = [
    fill("receipt_heading", "Receipt", {}),
    fill("receipt_amount", "Amount paid: {amount}", { amount: amountText }),
    fill("receipt_network", "Network: {network}", { network }),
    fill("receipt_payto", "Paid to: {payto}", { payto: payTo }),
    txHash
      ? fill("receipt_txhash", "Transaction hash: {tx}", { tx: txHash })
      : fill("receipt_txhash_none", "Transaction hash: not supplied", {}),
    fill("receipt_status", "Status: {status}", { status: statusText }),
    fill("receipt_time", "Recorded {time}", { time: issuedAt }),
  ];

  return {
    receipt: {
      ok: true,
      locale,
      langName: pack?.lang_name ?? "English",
      dir: pack?.dir ?? "ltr",
      asset: "USDC",
      amount: amountUsdc,
      amountText,
      network: networkLabel,
      networkText: network,
      chainId,
      testnet,
      payTo,
      txHash,
      verifiedOnchain: settled,
      settledAmountUsdc: input.settlement?.amountUsdc ?? null,
      settledFrom: input.settlement?.from ?? null,
      blockNumber: input.settlement?.blockNumber ?? null,
      status,
      statusText,
      slug: input.slug,
      issuedAt,
      lines,
    },
    receiptText: lines.join("\n"),
    receiptLocale: locale,
  };
}

function b64encode(value: unknown): string {
  return btoa(JSON.stringify(value));
}

function b64decode(value: string): any {
  const normalised = value.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalised + "=".repeat((4 - (normalised.length % 4)) % 4);
  return JSON.parse(atob(padded));
}

function challengeBody(
  resource: string,
  accepts: Record<string, unknown>[],
  error: string,
): Record<string, unknown> {
  return {
    ok: false,
    x402Version: 2,
    error,
    resource: {
      url: resource,
      description:
        "ArcticTradeLanes NSR summer window, Korea Panstar lane waypoints and CNY/KRW/RUB FX block",
      mimeType: "application/json",
    },
    accepts,
  };
}

function payerFrom(paymentPayload: any, fallback = ""): string {
  return String(
    paymentPayload?.payload?.authorization?.from ??
      paymentPayload?.payload?.from ??
      paymentPayload?.payer ??
      fallback ??
      "",
  );
}

function settlementHeader(settlement: {
  success: boolean;
  transaction?: string;
  network?: string;
  payer?: string;
  errorReason?: string;
}): Record<string, string> {
  return {
    "X-PAYMENT-RESPONSE": b64encode({
      success: settlement.success,
      ...(settlement.success ? {} : { errorReason: settlement.errorReason ?? "settle_failed" }),
      transaction: settlement.transaction ?? "",
      network: settlement.network ?? "",
      payer: settlement.payer ?? "",
    }),
  };
}

async function callFacilitator(
  endpoint: "verify" | "settle",
  facilitatorUrl: string,
  payload: unknown,
): Promise<{ ok: true; data: any } | { ok: false; reason: string }> {
  try {
    const res = await fetch(`${facilitatorUrl}/${endpoint}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      return {
        ok: false,
        reason: String(
          data?.invalidReason ?? data?.errorReason ?? data?.error ?? `facilitator_${res.status}`,
        ),
      };
    }
    return { ok: true, data: data ?? {} };
  } catch (err) {
    console.error(`[atl-x402] facilitator ${endpoint} failed`, err);
    return { ok: false, reason: "facilitator_unreachable" };
  }
}

/** The ladder as discovery/status documents publish it: no forged header string. */
function ladderPublic(wallet: string) {
  return ladderRows(wallet).map((s) => ({
    id: s.id,
    name: s.name,
    price: s.price,
    currency: s.currency,
    unit: s.unit,
    runs: s.runs,
    days: s.days,
    unitPrice: s.unitPrice,
    savePct: s.savePct,
    badge: s.badge,
    buy: s.buy,
  }));
}

type SettlementInfo = {
  method: "facilitator" | "tx";
  transaction: string;
  network: string;
  networkLabel: string;
  chainId: number | null;
  testnet: boolean;
  payer: string;
  payTo: string;
  atomic: string;
};

/** The paid SKU body. Only ever built after a settlement that was verified. */
function fulfillPayload(
  slug: string,
  sku: LadderSku,
  fx: typeof PANSTAR_FX,
  settlement: SettlementInfo | null,
) {
  const payment = settlement
    ? {
        scheme: "exact",
        x402Version: 2,
        method: settlement.method === "facilitator" ? "x402-v2-facilitator" : "onchain-tx",
        network: settlement.network,
        networkLabel: settlement.networkLabel,
        testnet: settlement.testnet,
        amount: `${sku.price} USDC`,
        atomic: settlement.atomic,
        payTo: settlement.payTo,
        payer: settlement.payer,
        transaction: settlement.transaction,
        verifiedOnchain: true,
        note:
          settlement.method === "facilitator"
            ? "Verified and settled through the x402 facilitator before this payload was released. Testnet only: no mainnet facilitator is configured, so no real money was received."
            : "Base mainnet transaction receipt checked: USDC transfer to the pay wallet confirmed before this payload was released.",
      }
    : {
        scheme: "pass",
        x402Version: 2,
        verifiedOnchain: false,
        note: "Prepaid pass redeemed: the payment was settled when the pass was issued. No new transaction was made for this run.",
      };
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug,
    price: {
      amount: sku.price,
      currency: "USDC",
      network: settlement?.networkLabel ?? "Base Sepolia",
      atomic: settlement?.atomic ?? priceToAtomic(String(sku.price)) ?? "0",
      sku: sku.id,
      runs: sku.runs,
    },
    format: "json",
    window: "2026 NSR summer (Jul–Oct ice window)",
    lane: "Korea Panstar Busan NSR",
    waypoints: PANSTAR_WAYPOINTS,
    fx,
    paid: true,
    test: false,
    payment,
    rails: RAILS,
  };
}

/** Discovery manifest served at /.well-known/x402.json (parity with the edge Worker). */
export function x402DiscoveryDocument() {
  const cfg = resolveX402Config();
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    x402Version: 2,
    payTo: cfg.payTo,
    networks: ["eip155:84532", ...(cfg.payToSolana ? ["solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1"] : [])],
    asset: "USDC",
    testnetOnly: true,
    price: {
      amount: singleSku().price,
      currency: "USDC",
      network: "Base Sepolia",
      atomic: priceToAtomic(String(singleSku().price)) ?? "0",
      sku: singleSku().id,
    },
    bankr: { ref: BANKR_REF, url: BANKR_URL },
    endpoints: {
      schema: "/api/x402/schema",
      status: "/api/x402/status",
      fulfill: "/api/x402/fulfill",
      upload: "/api/x402/upload",
      routeOptimize: "/api/alpha/route-optimize",
      catalog: "/api/commercial-offers.json",
      metrics: "/api/x402/metrics.json",
    },
    ladder: ladderPublic(cfg.payTo),
    resources: [
      {
        path: "/api/x402/fulfill",
        method: "GET",
        price: `${singleSku().price} USDC`,
        network: "eip155:84532",
        payTo: cfg.payTo,
        sku: singleSku().id,
        description: "Korea Panstar NSR window + FX waypoints",
      },
      {
        path: "/api/x402/upload",
        method: "POST",
        price: `${singleSku().price} USDC`,
        network: "eip155:84532",
        payTo: cfg.payTo,
        sku: singleSku().id,
        description: "Paid upload / fulfill alias",
      },
      ...ladderSkus().map((s) => ({
        path: "/api/x402/fulfill",
        method: "GET",
        price: `${s.price} USDC`,
        network: "eip155:84532",
        payTo: cfg.payTo,
        sku: s.id,
        runs: s.runs,
        description: s.name,
      })),
    ],
    passes: {
      redeemHeader: "x402-pass: <token>",
      issue: PASSES_NOTE,
      note: "The pass is a bearer token: keep it secret. The redemption ledger enforces the run count; no buyer identity is stored.",
    },
    settlement: {
      verify: "/api/x402/fulfill?tx=<Base transaction hash>",
      check: "USDC Transfer to the pay wallet, summed amounts >= the SKU price, receipt status 0x1",
      rpc: "Base mainnet (chainId 8453)",
      note: "?tx= is an alternative proof path for a direct Base USDC transfer; the x402 v2 challenge itself is testnet only.",
    },
    rails: RAILS,
    note: "x402 v2 (X-PAYMENT header, base64 JSON). TESTNET ONLY — the public facilitator settles testnets only and no mainnet facilitator is configured, so no real money can be received through the challenge. Tron and BNB are not offered. $ATL is not minted, has no contract and is not for sale. ?tx=<Base tx hash> settlement verification is live against the Base receipt (USDC transfer to payTo, summed to at least the SKU price). www.arctictradelanes.com stays a grey-cloud CNAME to Zo.",
  };
}

export function x402StatusDocument(slug: string) {
  const cfg = resolveX402Config();
  const single = singleSku();
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    x402Version: 2,
    slug,
    testnetOnly: true,
    price: {
      amount: single.price,
      currency: "USDC",
      network: "Base Sepolia",
      atomic: priceToAtomic(String(single.price)) ?? "0",
      sku: single.id,
    },
    rails: RAILS,
    pay: {
      token: "$ATL (not minted, no contract, not for sale)",
      contract: null,
      wallet: cfg.payTo,
      bankr: BANKR_URL,
      refCode: BANKR_REF,
      method: `x402 v2 exact — ${single.price} USDC on Base Sepolia (eip155:84532), testnet only`,
    },
    corridor: { lat: 76, lng: 128, hubs: ["Busan", "Vladivostok", "Korea Panstar NSR"] },
    endpoints: [
      "GET /api/x402/schema",
      "GET /api/x402/status?slug={slug}",
      "GET /api/x402/fulfill?slug={slug}",
      "POST /api/x402/upload",
      "GET /api/x402/metrics.json",
    ],
    fulfill: {
      requiresHeader: "X-PAYMENT",
      headerFormat: "base64 JSON of { x402Version: 2, scheme: 'exact', network, payload }",
      challenge: "GET the route with no X-PAYMENT header to receive the 402 challenge and its accepts list",
      skuParam: "?sku=<id> selects a ladder SKU; the SKU is never taken from a request header",
      txProof: "?tx=<Base transaction hash> verifies a direct USDC transfer of at least the SKU price",
      passHeader: "x402-pass: <token>",
    },
    ladder: ladderPublic(cfg.payTo),
    passes: {
      redeemHeader: "x402-pass: <token>",
      note: "Issued only after a verified settlement of a multi-run SKU; each redemption spends one run from the ledger.",
    },
  };
}

export function x402SchemaDocument() {
  const cfg = resolveX402Config();
  return {
    ...X402_SCHEMA,
    properties: {
      ...X402_SCHEMA.properties,
      price: {
        ...X402_SCHEMA.properties.price,
        properties: {
          ...X402_SCHEMA.properties.price.properties,
          amount: {
            type: "number",
            enum: ladderRows(cfg.payTo).map((s) => s.price),
            description: "The ladder SKU price in USDC (default run-1, 5 USDC); selected with ?sku=.",
          },
          network: { type: "string", description: "Testnet network label, e.g. Base Sepolia (eip155:84532)." },
          atomic: { type: "string", description: "Amount in atomic USDC units (6 decimals)." },
        },
      },
    },
  };
}

/** Mounted at /api/x402 by routes.ts. */
export const x402Router = new Hono();

x402Router.options("*", () => json({ ok: true }));

x402Router.get("/status", (c) =>
  c.json(x402StatusDocument(c.req.query("slug") || "panstar-korea-nsr")),
);

x402Router.get("/schema", (c) => c.json(x402SchemaDocument()));
/* Demand aggregates for the paid rail: how many paid calls, how many carried
   real on-chain settlement, which SKUs and receipt locales buyers use. */
x402Router.get("/metrics.json", (c) =>
  c.json(demandMetrics(Number(c.req.query("days")) || 30), 200, { "cache-control": "public, max-age=60" }),
);

/** Local-only escape hatch: releases the payload for a forged header, clearly marked. */
async function legacyPayload(
  slug: string,
  paymentHeader: string,
  sku: LadderSku,
  locale: string,
  txHash: string | null,
) {
  const cfg = resolveX402Config();
  const fx = await panstarFx();
  const receiptBlock = receiptFor(locale, {
    slug,
    txHash,
    networkLabel: "Base Sepolia",
    chainId: 84532,
    testnet: true,
    amountUsdc: sku.price,
    payTo: cfg.payTo,
    settlement: null,
  });
  return json({
    ok: true,
    test: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug,
    price: { amount: sku.price, currency: "USDC", network: "Base Sepolia", sku: sku.id, runs: sku.runs },
    format: "json",
    window: "2026 NSR summer (Jul–Oct ice window)",
    lane: "Korea Panstar Busan NSR",
    waypoints: PANSTAR_WAYPOINTS,
    fx,
    paid: false,
    testNotice:
      "ATL_LEGACY_FAKE_PAY=1 — this payload was released by the legacy forged-header gate, which is not a payment. Never enable it in a deployment.",
    payment: {
      headerPresent: true,
      wellFormed: true,
      verifiedOnchain: false,
      headerPreview: paymentHeader,
    },
    ...receiptBlock,
  });
}

/** A 402 (or 400) in the x402 v2 shape for one SKU, built from offers the facilitator confirms. */
function buildChallenge(
  c: any,
  cfg: X402Config,
  sku: LadderSku,
  slug: string,
  offers: X402Offer[],
  error: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  status = 402,
): Response {
  const url = new URL(c.req.url);
  const resource = `${url.origin}${url.pathname}`;
  const accepts = offers.map((offer) => paymentRequirements(offer));
  return challenge(
    {
      ...challengeBody(resource, accepts, error),
      slug,
      sku: { id: sku.id, name: sku.name, price: sku.price, runs: sku.runs },
      price: {
        amount: sku.price,
        currency: "USDC",
        network: offers[0].label,
        atomic: offers[0].amount,
        sku: sku.id,
        runs: sku.runs,
      },
      ladder: ladderPublic(cfg.payTo),
      passes: { redeemHeader: "x402-pass: <token>", note: PASSES_NOTE },
      how: `Pay ${sku.price} USDC over x402 v2: retry with an X-PAYMENT header the facilitator verifies and settles. A direct Base transfer of at least ${sku.price} USDC to the pay wallet is also accepted as ?tx=<Base transaction hash>.`,
      ...extra,
    },
    status,
    headers,
  );
}

async function challengeFor(
  c: any,
  cfg: X402Config,
  sku: LadderSku,
  slug: string,
  error: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  status = 402,
): Promise<Response> {
  const offers = await buildOffers({ ...cfg, priceUsdc: String(sku.price) });
  if (offers.length === 0) {
    return json(
      {
        ok: false,
        error: "no_supported_networks",
        message:
          "No advertised network is confirmed by the facilitator's /supported list, so no payment challenge can be issued.",
        facilitator: cfg.facilitatorUrl,
      },
      503,
    );
  }
  return buildChallenge(c, cfg, sku, slug, offers, error, extra, headers, status);
}

/**
 * The paid SKU. Order is fixed: challenge -> verify -> settle -> only then the payload.
 * No body, waypoint or receipt leaves the server before a settlement is verified.
 *
 * Proof accepted, in order:
 *   - ATL_LEGACY_FAKE_PAY=1 only: the legacy forged x402-payment header ("test": true);
 *   - a prepaid pass (x402-pass header) — one run, no new transaction;
 *   - ?tx=<Base transaction hash> — USDC transfer of at least the SKU price to the pay wallet;
 *   - x402 v2: X-PAYMENT verified and settled by the facilitator.
 */
const paidHandler = async (c: any) => {
  const slug = c.req.query("slug") || "panstar-korea-nsr";
  const cfg = resolveX402Config();

  let bodySlug = slug;
  let bodyLocale = "";
  if (c.req.method === "POST") {
    try {
      const body = await c.req.json();
      if (body && body.slug) bodySlug = String(body.slug);
      if (body && body.locale) bodyLocale = String(body.locale);
    } catch {
      /* empty or non-JSON body is fine */
    }
  }

  /**
   * Receipt language: explicit ?lang= wins, then the body locale the page
   * sends, then the buyer's Accept-Language, then English. resolveReceiptLocale
   * only returns a locale we actually ship a pack for.
   */
  const requested = c.req.query("lang") || bodyLocale || "";
  const locale = /^[a-z]{2}$/i.test(requested)
    ? resolveReceiptLocale(requested)
    : resolveReceiptLocale(c.req.header("accept-language"));

  /* The SKU is named by ?sku= only. A request header can never pick a price. */
  let sku = singleSku();
  const skuParam = (c.req.query("sku") || "").trim();
  if (skuParam) {
    const found = skuById(skuParam);
    if (!found) {
      return json({ ok: false, error: "unknown_sku", valid: ladderSkus().map((s) => s.id) }, 400);
    }
    sku = found;
  }

  // Legacy forged-header gate: inert unless ATL_LEGACY_FAKE_PAY=1.
  if (legacyFakePayEnabled()) {
    const legacyHeader = c.req.header("x402-payment") || null;
    if (isWellFormedX402Payment(legacyHeader)) {
      return await legacyPayload(bodySlug, legacyHeader as string, sku, locale, (c.req.query("tx") || "").trim() || null);
    }
  }

  /* Proof 1: a prepaid pass spends one run and needs no new transaction. */
  const passToken = (c.req.header("x402-pass") || "").trim() || null;
  let redeemedPass: { remaining: number } | null = null;
  if (passToken) {
    const redeemed = consumePass(passToken);
    if (!redeemed.ok) {
      logDemand({ slug: bodySlug, locale, proof: "rejected", reason: redeemed.reason, sku: sku.id });
      return challengeFor(c, cfg, sku, bodySlug, `Pass not redeemable: ${redeemed.reason}`, { reason: redeemed.reason });
    }
    sku = skuById(redeemed.sku) || sku;
    redeemedPass = { remaining: redeemed.remaining };
  }

  /* Proof 2: ?tx=<Base transaction hash> — checked against the Base receipt
     for a USDC transfer of at least the SKU price to the pay wallet. */
  const txHash = (c.req.query("tx") || "").trim() || null;
  let txSettlement: Awaited<ReturnType<typeof verifySettlement>> | null = null;
  if (txHash) {
    txSettlement = await verifySettlement(txHash, { payTo: cfg.payTo, minAmount: sku.price });
    if (!txSettlement.verified) {
      logDemand({ slug: bodySlug, locale, proof: "rejected", reason: txSettlement.reason, sku: sku.id });
      return challengeFor(c, cfg, sku, bodySlug, `Settlement not verified: ${txSettlement.reason}`, {
        settlement: { ...txSettlement, txHash },
        hint: `The hash must be a successful Base transaction whose receipt contains a USDC transfer of at least ${sku.price} USDC to the pay wallet.`,
      });
    }
  }

  let settlement: SettlementInfo | null = null;
  if (txSettlement?.verified) {
    settlement = {
      method: "tx",
      transaction: String(txSettlement.txHash ?? txHash ?? ""),
      network: "eip155:8453",
      networkLabel: "Base",
      chainId: 8453,
      testnet: false,
      payer: txSettlement.from ?? "",
      payTo: cfg.payTo,
      atomic: priceToAtomic(String(sku.price)) ?? "0",
    };
  } else if (!redeemedPass) {
    /* Proof 3: x402 v2 — X-PAYMENT, verified then settled by the facilitator. */
    const paymentHeader = c.req.header("X-PAYMENT") || c.req.header("x-payment") || null;
    if (!paymentHeader) {
      return challengeFor(c, cfg, sku, bodySlug, "X-PAYMENT header is required");
    }

    let paymentPayload: any;
    try {
      paymentPayload = b64decode(paymentHeader);
    } catch {
      return challengeFor(c, cfg, sku, bodySlug, "X-PAYMENT header is not valid base64 JSON", {}, {}, 400);
    }
    if (!paymentPayload || typeof paymentPayload !== "object") {
      return challengeFor(c, cfg, sku, bodySlug, "X-PAYMENT payload is empty", {}, {}, 400);
    }

    const offers = await buildOffers({ ...cfg, priceUsdc: String(sku.price) });
    if (offers.length === 0) {
      return json(
        {
          ok: false,
          error: "no_supported_networks",
          message:
            "No advertised network is confirmed by the facilitator's /supported list, so no payment challenge can be issued.",
          facilitator: cfg.facilitatorUrl,
        },
        503,
      );
    }
    // A client may pay any advertised entry; charge the one its payload names.
    const offer = offerForPayment(offers, paymentPayload);
    if (!offer) {
      return json({ ok: false, error: "no_supported_networks" }, 503);
    }

    const facilitatorRequest = {
      x402Version: 2,
      paymentPayload,
      paymentRequirements: paymentRequirements(offer),
    };

    // Verify first: a bad or forged payload must never reach settle, and never fulfil.
    const verified = await callFacilitator("verify", cfg.facilitatorUrl, facilitatorRequest);
    const isValid = verified.ok && (verified.data?.isValid === true || verified.data?.valid === true);
    if (!isValid) {
      const reason = verified.ok
        ? String(verified.data?.invalidReason ?? verified.data?.errorReason ?? "invalid_payment")
        : verified.reason;
      return buildChallenge(
        c,
        cfg,
        sku,
        bodySlug,
        offers,
        `Payment verification failed: ${reason}`,
        { reason },
        settlementHeader({
          success: false,
          errorReason: reason,
          network: offer.network,
          payer: payerFrom(paymentPayload, verified.ok ? (verified.data?.payer ?? "") : ""),
        }),
      );
    }

    // Settle before anything is released. No settle -> no payload, ever.
    const settled = await callFacilitator("settle", cfg.facilitatorUrl, facilitatorRequest);
    if (!settled.ok || settled.data?.success !== true) {
      const reason = settled.ok ? String(settled.data?.errorReason ?? "settle_failed") : settled.reason;
      return buildChallenge(
        c,
        cfg,
        sku,
        bodySlug,
        offers,
        `Payment settlement failed: ${reason}`,
        { reason },
        settlementHeader({
          success: false,
          errorReason: reason,
          network: offer.network,
          payer: payerFrom(paymentPayload, settled.ok ? (settled.data?.payer ?? "") : ""),
        }),
      );
    }

    settlement = {
      method: "facilitator",
      transaction: String(settled.data?.transaction ?? ""),
      network: String(settled.data?.network ?? offer.network),
      networkLabel: offer.label,
      chainId: offer.chainId,
      testnet: true,
      payer: payerFrom(paymentPayload, settled.data?.payer ?? ""),
      payTo: offer.payTo,
      atomic: offer.amount,
    };
  }

  /* A multi-run SKU is prepaid value: its pass is issued only against a
     verified settlement (facilitator or ?tx=), never on a header alone. */
  let issuedPass: ReturnType<typeof issuePass> | null = null;
  if (!redeemedPass && sku.runs > 1 && settlement) issuedPass = issuePass(sku);

  const receiptBlock = receiptFor(locale, {
    slug: bodySlug,
    txHash: settlement?.transaction ?? txHash,
    networkLabel: settlement?.networkLabel,
    chainId: settlement?.chainId ?? null,
    testnet: settlement ? settlement.testnet : true,
    amountUsdc: sku.price,
    payTo: settlement?.payTo ?? cfg.payTo,
    settlement: settlement
      ? { verified: true, amountUsdc: txSettlement?.amountUsdc ?? sku.price, from: settlement.payer }
      : null,
  });
  const fx = await panstarFx();
  logDemand({ slug: bodySlug, locale, proof: redeemedPass ? "pass" : "onchain", sku: sku.id });

  /* A paid payload is per-buyer: a shared cache must never hand it to a
     requester who sent no payment proof. */
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    vary: "X-PAYMENT, x402-pass, accept-language",
  };
  if (settlement?.method === "facilitator") {
    Object.assign(
      headers,
      settlementHeader({
        success: true,
        transaction: settlement.transaction,
        network: settlement.network,
        payer: settlement.payer,
      }),
    );
  }

  return json(
    {
      ...fulfillPayload(bodySlug, sku, fx, settlement),
      ts: receiptBlock.receipt.issuedAt,
      locale,
      pass: redeemedPass
        ? { redeemed: true, sku: sku.id, remaining: redeemedPass.remaining }
        : issuedPass
          ? {
              issued: true,
              sku: sku.id,
              runs: issuedPass.runs,
              expiresAt: new Date(issuedPass.expiresAt).toISOString(),
              token: encodePass(issuedPass),
              redeemHeader: "x402-pass: <token>",
            }
          : null,
      upsell: (() => {
        const next = nextSku(sku);
        return next
          ? {
              sku: next.id,
              name: next.name,
              price: next.price,
              runs: next.runs,
              savePct: savingsPct(next),
              buy: `/x402/pay?sku=${encodeURIComponent(next.id)}`,
            }
          : null;
      })(),
      ...receiptBlock,
    },
    200,
    headers,
  );
};

x402Router.get("/fulfill", paidHandler);
x402Router.post("/fulfill", paidHandler);
x402Router.post("/upload", paidHandler);
x402Router.get("/upload", paidHandler);

export default x402Router;
