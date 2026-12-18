import { Hono } from "hono";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { loadFx } from "../home/v2/v2Routes";
import { verifySettlement } from "../x402/settlement";
import { ladderRows, paymentHeader as x402Header, nextSku, savingsPct, singleSku, skuById, skuForAmount, type LadderSku } from "../x402/catalog";
import { consumePass, encodePass, issuePass } from "../x402/passes";

export const X402_VERSION = "edge-v2026-09-01-atl-wellknown-x402";
export const PAY_WALLET = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";
export const BANKR_URL = "https://bankr.bot?ref=um-radar";
export const BANKR_REF = "RN982CZZ-BNKR";
const DOMAIN = "https://arctictradelanes.com";

/* Demand record for the paid rail: one append-only row per paid request in the
   same private intake dir as the edge-pool ledger. No IP, no wallet, no header
   text -- the buyer is never identified, only the SKU and the receipt locale. */
const DEMAND_DIR = process.env.ATL_X402_DEMAND_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
const DEMAND_LOG = `${DEMAND_DIR}/x402-demand.ndjson`;

export function logDemand(row: { slug: string; locale: string; proof: "onchain" | "header" | "pass" | "rejected"; reason?: string; sku?: string }) {
  try {
    if (!existsSync(DEMAND_DIR)) mkdirSync(DEMAND_DIR, { recursive: true, mode: 0o700 });
    appendFileSync(DEMAND_LOG, JSON.stringify({ t: Date.now(), ...row }) + "\n", { mode: 0o600 });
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
    const size = statSync(DEMAND_LOG).size;
    text = readFileSync(DEMAND_LOG).subarray(Math.max(0, size - 2 * 1024 * 1024)).toString("utf8");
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
  try { const st = statSync(DEMAND_LOG); key = `${st.size}:${st.mtimeMs}:${d}`; } catch { /* empty log */ }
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
  if (r?.USD && r.CNY && r.KRW && r.RUB) {
    const perUsd = (x: number) => {
      const v = x / r.USD;
      return Number(v.toFixed(v >= 100 ? 0 : 2));
    };
    const dates = [...new Set(Object.values(live.sources).map((s) => s.date).filter(Boolean))].sort();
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

const RAILS = [
  { network: "Base", asset: "USDC", status: "live" },
  { network: "Tron", asset: "USDT-TRC20", status: "live" },
  { network: "BNB", asset: "USDT", status: "live" },
  { network: "Base", asset: "$ATL", status: "planned" },
];

const X402_SCHEMA = {
  schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://arctictradelanes.com/api/x402/schema",
  title: "ArcticTradeLanes.com $ATL x402 — NSR Window + FX Waypoints",
  description:
    "Paid x402 rail shared with UnicornsMap.com $UM-Radar. Pay 5 USDC on Base via Bankr to unlock a real 2026-2036 Northern Sea Route window and live CNY/KRW/RUB FX waypoints on the Korea Panstar lane. Canonical $ATL on Base next to $UM; USDC Base / USDT-TRC20 / BNB USDT settlement.",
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
        network: { type: "string", const: "Base" },
      },
      required: ["amount", "currency", "network"],
    },
    rails: {
      type: "array",
      description:
        "Settlement rails. Native $ATL is NOT minted until this paid SKU returns real waypoints.",
      items: {
        type: "object",
        properties: {
          network: { type: "string" },
          asset: { type: "string" },
          status: { type: "string", enum: ["live", "planned"] },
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

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, x402-payment",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
  });
}

/** Header contract: x402:<wallet|tag>:<amount>. Mirrors /api/atlas and /api/agent. */
export function isWellFormedX402Payment(header: string | null): boolean {
  if (!header || !header.startsWith("x402:")) return false;
  const parts = header.split(":");
  if (parts.length < 3) return false;
  const walletOrTag = parts[1] || "";
  const amount = parts[2] || "";
  /* The amount must name a SKU exactly: 5, 20, 60, 75, 99. The old check was
     `startsWith("5")`, so 50 passed as a 5-USDC payment. */
  const amountOk = !!skuForAmount(amount);
  const walletOk =
    !walletOrTag ||
    walletOrTag.toLowerCase() === PAY_WALLET.toLowerCase() ||
    walletOrTag.length >= 4;
  return amountOk && walletOk;
}

/** The SKU a well-formed payment header names (falls back to the single run). */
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
  headerPreview?: string | null;  amountUsdc?: number;
  settlement?: { verified: boolean; reason?: string; amountUsdc?: number; from?: string; blockNumber?: number } | null;
};

export function receiptFor(locale: string, input: ReceiptInput) {
  const pack = loadReceiptPack(locale) ?? loadReceiptPack("en");
  const issuedAt = new Date().toISOString();
  const txHash = (input.txHash ?? "").trim() || null;
  const amountUsdc = input.amountUsdc && input.amountUsdc > 0 ? input.amountUsdc : singleSku().price;
  const amountText = `${amountUsdc.toFixed(2)} USDC`;
  const network = "Base · chainId 8453";
  /* A receipt is only as good as its settlement proof: when the Base
     receipt of the supplied transaction hash carries a USDC transfer to the
     pay wallet, the status says settled; otherwise it stays the honest alpha
     contract. */
  const settled = !!input.settlement?.verified;
  const status = settled ? "settled" : "alpha";
  const statusText = settled
    ? pack?.receipt_status_settled ?? "settled on Base: USDC transfer confirmed in the transaction receipt"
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
    fill("receipt_payto", "Paid to: {payto}", { payto: PAY_WALLET }),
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
      network: "Base",
      networkText: network,
      chainId: 8453,
      payTo: PAY_WALLET,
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

function paymentRequired(slug: string, extra: Record<string, unknown> = {}, sku: LadderSku = singleSku()): Response {
  return json(
    {
      ok: false,
      error: "Payment Required",
      status: 402,
      slug,
      price: { amount: sku.price, currency: "USDC", network: "Base", sku: sku.id, runs: sku.runs },
      pay: {
        wallet: PAY_WALLET,
        bankr: BANKR_URL,
        refCode: BANKR_REF,
        method: `${sku.price} USDC via @bankrbot`,
      },
      ladder: ladderRows(PAY_WALLET).map((s) => ({
        id: s.id,
        name: s.name,
        price: s.price,
        runs: s.runs,
        unitPrice: s.unitPrice,
        savePct: s.savePct,
        badge: s.badge,
        header: s.header,
        buy: s.buy,
      })),
      passes: {
        redeemHeader: "x402-pass: <pass token>",
        note: "A multi-run SKU is issued as a signed pass after one verified Base settlement; each run redeems with the x402-pass header and no new transaction.",
      },
      how: `Pay ${sku.price} USDC on Base via Bankr, then retry with header x402-payment: x402:${PAY_WALLET}:${sku.price} (add &tx=<transaction hash> for a verified receipt)`,
      note: "Header format mirrors /api/atlas and /api/agent. A well-formed x402: prefix naming a SKU amount unlocks the alpha payload; a Base transaction hash in ?tx= is checked against its receipt for a real USDC transfer to the pay wallet.",
      ...extra,
    },
    402,
  );
}

function fulfillPayload(slug: string, paymentHeader: string, fx: typeof PANSTAR_FX, settlement?: { verified: boolean } | null, sku: LadderSku = singleSku()) {
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug,
    price: { amount: sku.price, currency: "USDC", network: "Base", sku: sku.id, runs: sku.runs },
    format: "json",
    window: "2026 NSR summer (Jul–Oct ice window)",
    lane: "Korea Panstar Busan NSR",
    waypoints: PANSTAR_WAYPOINTS,
    fx,
    paid: true,
    payment: {
      headerPresent: true,
      wellFormed: true,
      verifiedOnchain: !!settlement?.verified,
      note: settlement?.verified
        ? "Base transaction receipt checked: USDC transfer to the pay wallet confirmed."
        : "Accepted well-formed x402-payment header (site alpha/atlas pattern). Supply ?tx=<hash> for an on-chain-verified receipt.",
      // The full header, never a slice: x402:<payTo>:<amount> is only 49 chars
      // and `slice(0, 48)` used to cut the amount off (0x…Cea: without the 5).
      headerPreview: paymentHeader,
    },
    rails: RAILS,
  };
}

/** Discovery manifest served at /.well-known/x402.json (parity with the edge Worker). */
export function x402DiscoveryDocument() {
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    x402Version: 1,
    payTo: PAY_WALLET,
    network: "Base",
    asset: "USDC",
    price: { amount: 5, currency: "USDC", network: "Base" },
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
    settlement: {
      verify: "/api/x402/fulfill?tx=<Base transaction hash>",
      check: "USDC Transfer to the pay wallet, summed amounts >= 5 USDC, receipt status 0x1",
      rpc: "Base mainnet (chainId 8453)",
    },
    resources: [
      {
        path: "/api/x402/fulfill",
        method: "GET",
        price: "5 USDC",
        network: "Base",
        payTo: PAY_WALLET,
        description: "Korea Panstar NSR window + FX waypoints",
      },
      {
        path: "/api/x402/upload",
        method: "POST",
        price: "5 USDC",
        network: "Base",
        payTo: PAY_WALLET,
        description: "Paid upload / fulfill alias",
      },
      {
        path: "/api/alpha/route-optimize",
        method: "POST",
        price: "5 USDC (or free tier)",
        network: "Base",
        payTo: PAY_WALLET,
        description: "Route optimize",
      },
      ...ladderRows(PAY_WALLET).map((s) => ({
        path: "/api/x402/fulfill",
        method: "GET",
        price: `${s.price} USDC`,
        network: "Base",
        payTo: PAY_WALLET,
        sku: s.id,
        runs: s.runs,
        unitPrice: s.unitPrice,
        savePct: s.savePct,
        header: s.header,
        buy: s.buy,
        description: s.name,
      })),
    ],
    passes: {
      redeemHeader: "x402-pass: <token>",
      issue: "A multi-run SKU returns a signed pass after one verified Base settlement; each run redeems with the x402-pass header.",
      note: "The pass is a bearer token: keep it secret. The redemption ledger enforces the run count; no buyer identity is stored.",
    },
    note: "Legacy x402 v1 (custom x402-payment request header). x402 v2 is planned, not live. ?tx=<Base tx hash> settlement verification is live against the Base receipt (USDC transfer to payTo, summed to at least the SKU price). www.arctictradelanes.com stays a grey-cloud CNAME to Zo.",
  };
}

export function x402StatusDocument(slug: string) {
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug,
    price: { amount: 5, currency: "USDC", network: "Base" },
    rails: RAILS,
    pay: {
      token: "$ATL (canonical, Base)",
      contract: "TBD — no mint until paid SKU returns waypoints",
      wallet: PAY_WALLET,
      bankr: BANKR_URL,
      refCode: BANKR_REF,
      method: `${singleSku().price} USDC via @bankrbot`,
    },
    corridor: { lat: 76, lng: 128, hubs: ["Busan", "Vladivostok", "Korea Panstar NSR"] },
    endpoints: [
      "GET /api/x402/schema",
      "GET /api/x402/status?slug={slug}",
      "GET /api/x402/fulfill?slug={slug}",
      "POST /api/x402/upload",
    ],
    fulfill: {
      requiresHeader: "x402-payment",
      example: `x402-payment: x402:${PAY_WALLET}:5`,
    },
    ladder: ladderRows(PAY_WALLET).map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      runs: s.runs,
      unitPrice: s.unitPrice,
      savePct: s.savePct,
      header: s.header,
      buy: s.buy,
    })),
    passes: {
      redeemHeader: "x402-pass: <token>",
      note: "Issued only after a verified Base settlement of a multi-run SKU; each redemption spends one run from the ledger.",
    },
  };
}

export function x402SchemaDocument() {
  return { ...X402_SCHEMA };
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
const paidHandler = async (c: any) => {
  const slug = c.req.query("slug") || "panstar-korea-nsr";
  const paymentHeader = c.req.header("x402-payment") || null;
  const passToken = (c.req.header("x402-pass") || "").trim() || null;

  /* Two ways in: redeem a prepaid pass, or name one SKU's amount in the
     payment header. A pass needs no new transaction per run. */
  let sku = singleSku();
  let redeemedPass: { remaining: number } | null = null;
  if (passToken) {
    const redeemed = consumePass(passToken);
    if (!redeemed.ok) return paymentRequired(slug, { error: "Pass not redeemable", reason: redeemed.reason });
    sku = skuById(redeemed.sku) || singleSku();
    redeemedPass = { remaining: redeemed.remaining };
  } else if (isWellFormedX402Payment(paymentHeader)) {
    sku = skuFromHeader(paymentHeader);
  } else {
    return paymentRequired(slug);
  }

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

  const txHash = (c.req.query("tx") || "").trim() || null;
  let settlement: Awaited<ReturnType<typeof verifySettlement>> | null = null;
  if (txHash) {
    settlement = await verifySettlement(txHash, { payTo: PAY_WALLET, minAmount: sku.price });
    if (!settlement.verified) {
      logDemand({ slug: bodySlug, locale, proof: "rejected", reason: settlement.reason, sku: sku.id });
      return paymentRequired(bodySlug, {
        error: "Settlement not verified",
        settlement: { ...settlement, txHash },
        hint: `The hash must be a successful Base transaction whose receipt contains a USDC transfer of at least ${sku.price} USDC to the pay wallet.`,
      }, sku);
    }
  }
  /* A multi-run SKU is prepaid value: its pass is issued only against a
     verified settlement, never on a header alone, or anyone could mint
     passes for free. */
  let issuedPass: ReturnType<typeof issuePass> | null = null;
  if (!redeemedPass && sku.runs > 1) {
    if (!settlement?.verified) {
      return paymentRequired(bodySlug, {
        error: "Pack purchase requires a Base transaction hash",
        sku: sku.id,
        hint: `Pay ${sku.price} USDC, then retry with ?tx=<hash>: the pass is issued only after the receipt shows the transfer.`,
      }, sku);
    }
    issuedPass = issuePass(sku);
  }
  const receiptBlock = receiptFor(locale, { slug: bodySlug, txHash, settlement, amountUsdc: sku.price });
  const fx = await panstarFx();
  logDemand({ slug: bodySlug, locale, proof: redeemedPass ? "pass" : settlement ? "onchain" : "header", sku: sku.id });

  /* A paid payload is per-buyer: a shared cache must never hand it to a
     requester who sent no payment header. */
  return c.json(
    {
      ...fulfillPayload(bodySlug, paymentHeader || `x402-pass:${sku.id}`, fx, settlement, sku),
      ts: receiptBlock.receipt.issuedAt,
      locale,
      pass: redeemedPass
        ? { redeemed: true, sku: sku.id, remaining: redeemedPass.remaining }
        : issuedPass
          ? { issued: true, sku: sku.id, runs: issuedPass.runs, expiresAt: new Date(issuedPass.expiresAt).toISOString(), token: encodePass(issuedPass), redeemHeader: "x402-pass: <token>" }
          : null,
      upsell: (() => {
        const next = nextSku(sku);
        return next
          ? { sku: next.id, name: next.name, price: next.price, runs: next.runs, savePct: savingsPct(next), header: x402Header(PAY_WALLET, next.price), buy: `/x402/pay?sku=${encodeURIComponent(next.id)}` }
          : null;
      })(),
      ...receiptBlock,
    },
    200,
    { "cache-control": "private, no-store", vary: "x402-payment, accept-language" },
  );
};

x402Router.get("/fulfill", paidHandler);
x402Router.post("/fulfill", paidHandler);
x402Router.post("/upload", paidHandler);
x402Router.get("/upload", paidHandler);

export default x402Router;
