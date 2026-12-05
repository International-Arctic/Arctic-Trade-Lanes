import { Hono } from "hono";
import { readFileSync } from "node:fs";
import {
  DEFAULT_PAY_TO,
  DEFAULT_PRICE_USDC,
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
 * Settlement rails, stated as they actually are.
 *
 * The public facilitator at https://x402.org/facilitator settles testnets only, so no
 * mainnet rail can be offered. Tron and BNB were never wired to anything and are not
 * offered. $ATL is not minted, has no contract and is not for sale.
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
    note: "No mainnet facilitator is configured or credentialed.",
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

const X402_SCHEMA = {
  schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://arctictradelanes.com/api/x402/schema",
  title: "ArcticTradeLanes.com $ATL x402 — NSR Window + FX Waypoints",
  description:
    "Paid x402 v2 SKU: pay USDC on a testnet and receive a real 2026-2036 Northern Sea Route window plus CNY/KRW/RUB FX waypoints on the Korea Panstar lane. Settlement is x402 v2 (exact scheme) on Base Sepolia (eip155:84532), and on Solana Devnet when a Solana payee is configured. TESTNET ONLY: no mainnet facilitator is configured, so no real money can be received. Tron and BNB are not offered. $ATL is not minted, has no contract and is not for sale.",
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
        amount: { type: "number" },
        currency: { type: "string", const: "USDC" },
        network: { type: "string" },
        atomic: { type: "string" },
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
      "Access-Control-Allow-Headers": "Content-Type, X-PAYMENT, x402-payment",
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
  const amountOk = amount === "5" || amount.startsWith("5");
  const walletOk =
    !walletOrTag ||
    walletOrTag.toLowerCase() === PAY_WALLET.toLowerCase() ||
    walletOrTag.length >= 4;
  return amountOk && walletOk;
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
  "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is",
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
  amountText?: string;
  payTo?: string;
};

export function receiptFor(locale: string, input: ReceiptInput) {
  const pack = loadReceiptPack(locale) ?? loadReceiptPack("en");
  const issuedAt = new Date().toISOString();
  const txHash = (input.txHash ?? "").trim() || null;
  const amountText = input.amountText ?? `${DEFAULT_PRICE_USDC}.00 USDC`;
  const networkLabel = input.networkLabel ?? "Base Sepolia";
  const network =
    typeof input.chainId === "number"
      ? `${networkLabel} · chainId ${input.chainId} (testnet)`
      : `${networkLabel} (testnet)`;
  const payTo = input.payTo ?? PAY_WALLET;
  const status = "settled";
  const statusText =
    "x402 v2 exact settlement confirmed by the facilitator — testnet only, no real money was received";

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
      amount: Number(String(amountText).replace(/[^\d.]/g, "")) || 0,
      amountText,
      network: networkLabel,
      networkText: network,
      chainId: input.chainId ?? null,
      testnet: true,
      payTo,
      txHash,
      verifiedOnchain: true,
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

/** The paid SKU body. Only ever built after a settlement the facilitator confirmed. */
function fulfillPayload(
  slug: string,
  cfg: X402Config,
  offer: X402Offer,
  settlement: { transaction: string; network: string; payer: string },
) {
  const amountText = `${cfg.priceUsdc} USDC`;
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug,
    price: {
      amount: Number(cfg.priceUsdc),
      currency: "USDC",
      network: offer.label,
      atomic: offer.amount,
    },
    format: "json",
    window: "2026 NSR summer (Jul–Oct ice window)",
    lane: "Korea Panstar Busan NSR",
    waypoints: PANSTAR_WAYPOINTS,
    fx: PANSTAR_FX,
    paid: true,
    test: false,
    payment: {
      scheme: "exact",
      x402Version: 2,
      network: settlement.network,
      networkLabel: offer.label,
      testnet: true,
      amount: amountText,
      atomic: offer.amount,
      payTo: offer.payTo,
      payer: settlement.payer,
      transaction: settlement.transaction,
      verifiedOnchain: true,
      note: "Verified and settled through the x402 facilitator before this payload was released. Testnet only: no mainnet facilitator is configured, so no real money was received.",
    },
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
    price: { amount: Number(cfg.priceUsdc), currency: "USDC", network: "Base Sepolia" },
    bankr: { ref: BANKR_REF, url: BANKR_URL },
    endpoints: {
      schema: "/api/x402/schema",
      status: "/api/x402/status",
      fulfill: "/api/x402/fulfill",
      upload: "/api/x402/upload",
      routeOptimize: "/api/alpha/route-optimize",
    },
    resources: [
      {
        path: "/api/x402/fulfill",
        method: "GET",
        price: `${cfg.priceUsdc} USDC`,
        network: "eip155:84532",
        payTo: cfg.payTo,
        description: "Korea Panstar NSR window + FX waypoints",
      },
      {
        path: "/api/x402/upload",
        method: "POST",
        price: `${cfg.priceUsdc} USDC`,
        network: "eip155:84532",
        payTo: cfg.payTo,
        description: "Paid upload / fulfill alias",
      },
    ],
    rails: RAILS,
    note: "x402 v2 (X-PAYMENT header, base64 JSON). TESTNET ONLY — the public facilitator settles testnets only and no mainnet facilitator is configured, so no real money can be received. Tron and BNB are not offered. $ATL is not minted, has no contract and is not for sale. www.arctictradelanes.com stays a grey-cloud CNAME to Zo.",
  };
}

export function x402StatusDocument(slug: string) {
  const cfg = resolveX402Config();
  const atomic = priceToAtomic(cfg.priceUsdc) ?? "0";
  return {
    ok: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    x402Version: 2,
    slug,
    testnetOnly: true,
    price: {
      amount: Number(cfg.priceUsdc),
      currency: "USDC",
      network: "Base Sepolia",
      atomic,
    },
    rails: RAILS,
    pay: {
      token: "$ATL (not minted, no contract, not for sale)",
      contract: null,
      wallet: cfg.payTo,
      bankr: BANKR_URL,
      refCode: BANKR_REF,
      method: `x402 v2 exact — ${cfg.priceUsdc} USDC on Base Sepolia (eip155:84532), testnet only`,
    },
    corridor: { lat: 76, lng: 128, hubs: ["Busan", "Vladivostok", "Korea Panstar NSR"] },
    endpoints: [
      "GET /api/x402/schema",
      "GET /api/x402/status?slug={slug}",
      "GET /api/x402/fulfill?slug={slug}",
      "POST /api/x402/upload",
    ],
    fulfill: {
      requiresHeader: "X-PAYMENT",
      headerFormat: "base64 JSON of { x402Version: 2, scheme: 'exact', network, payload }",
      challenge: "GET the route with no X-PAYMENT header to receive the 402 challenge and its accepts list",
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
          amount: { type: "number", description: `Default ${Number(cfg.priceUsdc)} USDC; set by ATL_PRICE_USDC.` },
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

/** Local-only escape hatch: releases the payload for a forged header, clearly marked. */
async function legacyPayload(c: any, slug: string, paymentHeader: string) {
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
  const requested = c.req.query("lang") || bodyLocale || "";
  const locale = /^[a-z]{2}$/i.test(requested)
    ? resolveReceiptLocale(requested)
    : resolveReceiptLocale(c.req.header("accept-language"));
  const txHash = c.req.query("tx") || null;
  const cfg = resolveX402Config();
  const receiptBlock = receiptFor(locale, {
    slug: bodySlug,
    txHash,
    networkLabel: "Base Sepolia",
    chainId: 84532,
    amountText: `${cfg.priceUsdc}.00 USDC`,
    payTo: cfg.payTo,
  });
  return json({
    ok: true,
    test: true,
    service: "ArcticTradeLanes.com $ATL x402",
    domain: DOMAIN,
    version: X402_VERSION,
    slug: bodySlug,
    paid: false,
    testNotice:
      "ATL_LEGACY_FAKE_PAY=1 — this payload was released by the legacy forged-header gate, which is not a payment. Never enable it in a deployment.",
    payment: {
      headerPresent: true,
      wellFormed: true,
      verifiedOnchain: false,
      headerPreview: paymentHeader.slice(0, 48),
    },
    ...receiptBlock,
  });
}

/**
 * The paid SKU. Order is fixed: challenge → verify → settle → only then the payload.
 * No body, waypoint or receipt leaves the server before the facilitator confirms a
 * settlement for this request.
 */
const paidHandler = async (c: any) => {
  const url = new URL(c.req.url);
  const slug = c.req.query("slug") || "panstar-korea-nsr";
  const cfg = resolveX402Config();

  // Legacy forged-header gate: inert unless ATL_LEGACY_FAKE_PAY=1.
  if (legacyFakePayEnabled()) {
    const legacyHeader = c.req.header("x402-payment") || null;
    if (isWellFormedX402Payment(legacyHeader)) {
      return await legacyPayload(c, slug, legacyHeader as string);
    }
  }

  // Nothing to charge, or nothing the facilitator settles -> say so, advertise nothing.
  const offers = await buildOffers(cfg);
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

  const resource = `${url.origin}${url.pathname}`;
  const accepts = offers.map((offer) => paymentRequirements(offer));

  const paymentHeader = c.req.header("X-PAYMENT") || c.req.header("x-payment") || null;
  if (!paymentHeader) {
    return challenge(challengeBody(resource, accepts, "X-PAYMENT header is required"));
  }

  let paymentPayload: any;
  try {
    paymentPayload = b64decode(paymentHeader);
  } catch {
    return challenge(
      challengeBody(resource, accepts, "X-PAYMENT header is not valid base64 JSON"),
      400,
    );
  }
  if (!paymentPayload || typeof paymentPayload !== "object") {
    return challenge(challengeBody(resource, accepts, "X-PAYMENT payload is empty"), 400);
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
    return challenge(
      challengeBody(resource, accepts, `Payment verification failed: ${reason}`),
      402,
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
    return challenge(
      challengeBody(resource, accepts, `Payment settlement failed: ${reason}`),
      402,
      settlementHeader({
        success: false,
        errorReason: reason,
        network: offer.network,
        payer: payerFrom(paymentPayload, settled.ok ? (settled.data?.payer ?? "") : ""),
      }),
    );
  }

  const settlement = {
    success: true as const,
    transaction: String(settled.data?.transaction ?? ""),
    network: String(settled.data?.network ?? offer.network),
    payer: payerFrom(paymentPayload, settled.data?.payer ?? ""),
  };

  const requested = c.req.query("lang") || "";
  const locale = /^[a-z]{2}$/i.test(requested)
    ? resolveReceiptLocale(requested)
    : resolveReceiptLocale(c.req.header("accept-language"));
  const receiptBlock = receiptFor(locale, {
    slug,
    txHash: settlement.transaction,
    networkLabel: offer.label,
    chainId: offer.chainId,
    amountText: `${cfg.priceUsdc}.00 USDC`,
    payTo: offer.payTo,
  });

  return json(
    {
      ...fulfillPayload(slug, cfg, offer, settlement),
      ts: receiptBlock.receipt.issuedAt,
      locale,
      ...receiptBlock,
    },
    200,
    { "Cache-Control": "no-store", ...settlementHeader(settlement) },
  );
};

x402Router.get("/fulfill", paidHandler);
x402Router.post("/fulfill", paidHandler);
x402Router.post("/upload", paidHandler);
x402Router.get("/upload", paidHandler);

export default x402Router;
