/**
 * x402 v2 payment plumbing for the ArcticTradeLanes paid SKUs
 * (`/api/x402/fulfill`, `/api/x402/upload`) and the discovery documents, so the
 * published docs can never claim a rail the endpoint would not actually settle.
 *
 * Ported from the ReplySweep handshake verified live on 2026-11-29:
 *   - `x402Version: 2`, CAIP-2 network ids (`eip155:84532`), `amount` in atomic units,
 *     `resource` as an object.
 *   - One `accepts` entry per network this deployment can actually receive on.
 *   - A network is advertised only when the facilitator's own `GET /supported` lists
 *     the exact (version, scheme, network) triple. The public facilitator at
 *     https://x402.org/facilitator settles testnets only, so there is no mainnet
 *     network in the table below and none may be advertised.
 */

export const MAX_TIMEOUT_SECONDS = 60;
const USDC_DECIMALS = 6;

/** Base Sepolia USDC, per coinbase/x402 scheme_exact_evm (EIP-712 "USDC" v2). */
export const USDC_BASE_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
/** Solana devnet USDC mint (coinbase/x402 svm defaultAssets, also listed by Circle). */
export const USDC_SOLANA_DEVNET = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

/** Existing deployment values, kept as defaults so nothing changes for it. */
export const DEFAULT_PAY_TO = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";
export const DEFAULT_PRICE_USDC = "5";
export const DEFAULT_FACILITATOR_URL = "https://x402.org/facilitator";

export type NetworkFamily = "evm" | "svm";

export type NetworkDef = {
  family: NetworkFamily;
  /** CAIP-2 id used by x402 v2. */
  network: string;
  asset: string;
  label: string;
  /** Chain id for EVM networks, null for non-EVM. */
  chainId: number | null;
  /** Env var holding the receiving address for this network. */
  payeeEnv: "ATL_PAY_TO" | "ATL_PAY_TO_SOLANA";
  /** Static `extra` fields (EVM needs the EIP-712 domain). */
  extra: Record<string, unknown>;
  /** True when the facilitator must supply `extra.feePayer` for a client to pay. */
  needsFeePayer?: boolean;
};

export const EVM_NETWORK: NetworkDef = {
  family: "evm",
  network: "eip155:84532",
  asset: USDC_BASE_SEPOLIA,
  label: "Base Sepolia",
  chainId: 84532,
  payeeEnv: "ATL_PAY_TO",
  extra: { name: "USDC", version: "2" },
};

export const SVM_NETWORK: NetworkDef = {
  family: "svm",
  network: "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1",
  asset: USDC_SOLANA_DEVNET,
  label: "Solana Devnet",
  chainId: null,
  payeeEnv: "ATL_PAY_TO_SOLANA",
  extra: {},
  needsFeePayer: true,
};

export type X402Config = {
  payTo: string;
  payToSolana: string;
  facilitatorUrl: string;
  priceUsdc: string;
};

export function resolveX402Config(): X402Config {
  return {
    payTo: (process.env.ATL_PAY_TO || DEFAULT_PAY_TO).trim(),
    payToSolana: (process.env.ATL_PAY_TO_SOLANA || "").trim(),
    facilitatorUrl: (process.env.ATL_FACILITATOR_URL || DEFAULT_FACILITATOR_URL).replace(
      /\/+$/,
      "",
    ),
    priceUsdc: (process.env.ATL_PRICE_USDC || DEFAULT_PRICE_USDC).trim() || DEFAULT_PRICE_USDC,
  };
}

export function priceToAtomic(price: string): string | null {
  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 10 ** USDC_DECIMALS).toString();
}

export type X402Offer = {
  scheme: "exact";
  network: string;
  family: NetworkFamily;
  label: string;
  chainId: number | null;
  asset: string;
  payTo: string;
  /** Atomic units as a decimal string. */
  amount: string;
  maxTimeoutSeconds: number;
  extra: Record<string, unknown>;
};

type SupportedKind = {
  x402Version?: number | string;
  scheme?: string;
  network?: string;
  extra?: Record<string, unknown>;
};

const SUPPORTED_TTL_MS = 10 * 60 * 1000;
const SUPPORTED_FAILURE_TTL_MS = 60 * 1000;
let supportedCache: { url: string; at: number; kinds: SupportedKind[] | null } | null = null;

/**
 * `GET {facilitator}/supported`, cached in memory. `null` means the fetch failed and
 * nothing could be verified.
 */
export async function fetchSupported(facilitatorUrl: string): Promise<SupportedKind[] | null> {
  const now = Date.now();
  if (supportedCache && supportedCache.url === facilitatorUrl) {
    const ttl = supportedCache.kinds ? SUPPORTED_TTL_MS : SUPPORTED_FAILURE_TTL_MS;
    if (now - supportedCache.at < ttl) return supportedCache.kinds;
  }
  let kinds: SupportedKind[] | null = null;
  try {
    const res = await fetch(`${facilitatorUrl}/supported`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data: any = await res.json();
      if (Array.isArray(data?.kinds)) kinds = data.kinds as SupportedKind[];
    }
  } catch {
    kinds = null;
  }
  supportedCache = { url: facilitatorUrl, at: now, kinds };
  return kinds;
}

/** Test hook: drop the cached `/supported` answer. */
export function resetSupportedCache() {
  supportedCache = null;
}

/**
 * The `accepts` list this deployment can actually honour, EVM first, then Solana when
 * `ATL_PAY_TO_SOLANA` is set. Empty when nothing can be offered (caller answers 503).
 */
export async function buildOffers(cfg: X402Config): Promise<X402Offer[]> {
  const candidates = [EVM_NETWORK, ...(cfg.payToSolana ? [SVM_NETWORK] : [])];
  const atomic = priceToAtomic(cfg.priceUsdc);
  if (!atomic) return [];

  // If /supported cannot be read, fall back to the single EVM entry rather than
  // advertising anything unverified.
  const kinds = await fetchSupported(cfg.facilitatorUrl);
  const offers: X402Offer[] = [];

  for (const def of candidates) {
    const payTo = def.payeeEnv === "ATL_PAY_TO" ? cfg.payTo : cfg.payToSolana;
    if (!payTo) continue; // never emit an entry with an empty payee

    const extra: Record<string, unknown> = { ...def.extra };

    if (kinds) {
      const kind = kinds.find(
        (k) => Number(k.x402Version) === 2 && k.scheme === "exact" && k.network === def.network,
      );
      if (!kind) continue; // the facilitator does not settle this triple
      if (def.needsFeePayer) {
        const feePayer = kind.extra?.feePayer;
        // A client cannot build an exact-svm payment without the sponsor's fee payer.
        if (typeof feePayer !== "string" || !feePayer) continue;
        extra.feePayer = feePayer;
      }
    } else if (def !== EVM_NETWORK) {
      continue;
    }

    offers.push({
      scheme: "exact",
      network: def.network,
      family: def.family,
      label: def.label,
      chainId: def.chainId,
      asset: def.asset,
      payTo,
      amount: atomic,
      maxTimeoutSeconds: MAX_TIMEOUT_SECONDS,
      extra,
    });
  }

  return offers;
}

/** One `accepts` entry in the x402 v2 wire shape. */
export function paymentRequirements(offer: X402Offer): Record<string, unknown> {
  return {
    scheme: offer.scheme,
    network: offer.network,
    asset: offer.asset,
    payTo: offer.payTo,
    amount: offer.amount,
    maxTimeoutSeconds: offer.maxTimeoutSeconds,
    extra: offer.extra,
  };
}

/**
 * Pick the offer a payment payload is for, so a client may pay any advertised entry.
 * Falls back to the first offer (the EVM entry) when the payload names no known network.
 */
export function offerForPayment(offers: X402Offer[], paymentPayload: any): X402Offer | null {
  if (offers.length === 0) return null;
  const wanted = [paymentPayload?.accepted?.network, paymentPayload?.network].filter(
    (n): n is string => typeof n === "string" && n.length > 0,
  );
  return offers.find((o) => wanted.includes(o.network)) ?? offers[0];
}

/** The legacy forged-header gate is inert unless explicitly switched on locally. */
export function legacyFakePayEnabled(): boolean {
  return process.env.ATL_LEGACY_FAKE_PAY === "1";
}
