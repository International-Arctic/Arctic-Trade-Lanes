/**
 * On-chain settlement proof for the x402 rail (2026-12-15).
 *
 * The alpha contract unlocked the payload on a well-formed x402-payment
 * header alone -- a promise, not a payment. This module reads the Base
 * receipt of a supplied transaction hash and checks it for a real USDC
 * transfer to the platform wallet, so a paid response can say
 * verifiedOnchain: true and the buyer keeps a receipt that anyone can
 * re-check on a public explorer.
 *
 * No key, no indexer: one eth_getTransactionReceipt against a public Base
 * RPC (override with ATL_BASE_RPC). Receipts are cached in memory because a
 * buyer retries the same hash.
 */

/** Circle's native USDC on Base (6 decimals). */
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
/** keccak256("Transfer(address,address,uint256)") */
export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
export const BASE_RPC = process.env.ATL_BASE_RPC || "https://mainnet.base.org";

export type Settlement = {
  verified: boolean;
  reason: string;
  txHash?: string;
  from?: string;
  amountUsdc?: number;
  blockNumber?: number;
};

type Log = { address?: string; topics?: string[]; data?: string };
type Receipt = {
  status?: string;
  logs?: Log[];
  transactionHash?: string;
  blockNumber?: string;
  from?: string;
};

/** Last 20 bytes of a 32-byte topic as a lowercase address. */
export function topicAddress(topic: string | undefined): string {
  if (!topic || !/^0x[0-9a-fA-F]{64}$/.test(topic)) return "";
  return ("0x" + topic.slice(-40)).toLowerCase();
}

/**
 * Pure receipt check: a successful transaction carrying at least one USDC
 * Transfer to payTo whose sum reaches minAmount. Anything else is a named
 * refusal, never a silent pass.
 */
export function settlementFromReceipt(receipt: unknown, opts: { payTo: string; minAmount: number }): Settlement {
  const r = receipt as Receipt | null;
  if (!r || typeof r !== "object") return { verified: false, reason: "tx_not_found" };
  if (r.status !== "0x1") return { verified: false, reason: "tx_failed" };
  const payTo = String(opts.payTo || "").toLowerCase();
  const min = BigInt(Math.round(opts.minAmount * 1e6));
  let total = 0n;
  let from = "";
  for (const log of r.logs || []) {
    if ((log.address || "").toLowerCase() !== BASE_USDC.toLowerCase()) continue;
    const topics = log.topics || [];
    if ((topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
    if (topicAddress(topics[2]) !== payTo) continue;
    let value = 0n;
    try {
      value = BigInt(log.data || "0x0");
    } catch {
      continue;
    }
    total += value;
    from = topicAddress(topics[1]) || from;
  }
  if (total < min) {
    return { verified: false, reason: total > 0n ? "amount_below_price" : "no_transfer_to_payto" };
  }
  return {
    verified: true,
    reason: "settled",
    txHash: r.transactionHash,
    from,
    amountUsdc: Number(total) / 1e6,
    blockNumber: r.blockNumber ? parseInt(r.blockNumber, 16) : undefined,
  };
}

const CACHE_MAX = 200;
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: Settlement }>();

/** Verify one Base transaction hash. Transient RPC failures are not cached. */
export async function verifySettlement(
  txHash: string,
  opts: { payTo: string; minAmount: number; rpcUrl?: string; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<Settlement> {
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(txHash || ""))) return { verified: false, reason: "bad_tx_hash" };
  const key = txHash.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const rpc = opts.rpcUrl || BASE_RPC;
  const doFetch = opts.fetchImpl || fetch;
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), opts.timeoutMs ?? 8000);
  let value: Settlement;
  try {
    const res = await doFetch(rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }),
      signal: ctl ? ctl.signal : undefined,
    });
    const body = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (body.error) value = { verified: false, reason: "rpc_error" };
    else if (!body.result) value = { verified: false, reason: "tx_not_found" };
    else value = settlementFromReceipt(body.result, opts);
  } catch {
    value = { verified: false, reason: "rpc_unreachable" };
  } finally {
    clearTimeout(timer);
  }
  /* A pending hash becomes mined and a flaky RPC recovers: neither is a fact
     worth caching. Conclusive answers (settled / refused) are stable. */
  const transient = !["settled", "amount_below_price", "no_transfer_to_payto", "tx_failed"].includes(value.reason);
  if (!transient) {
    if (cache.size >= CACHE_MAX) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    cache.set(key, { at: Date.now(), value });
  }
  return value;
}
