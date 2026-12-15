import { describe, expect, test } from "bun:test";
import { BASE_USDC, TRANSFER_TOPIC, settlementFromReceipt, topicAddress, verifySettlement } from "./settlement";

const PAY = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";
const FROM = "0x1111111111111111111111111111111111111111";
const pad = (a) => "0x" + "0".repeat(24) + a.slice(2).toLowerCase();
const hex = (n) => "0x" + n.toString(16).padStart(64, "0");
const TX = "0x" + "ab".repeat(32);

function receipt(over = {}) {
  return {
    status: "0x1",
    transactionHash: TX,
    blockNumber: "0x10",
    from: FROM,
    logs: [
      {
        address: BASE_USDC,
        topics: [TRANSFER_TOPIC, pad(FROM), pad(PAY)],
        data: hex(5_000_000n),
      },
    ],
    ...over,
  };
}

describe("settlementFromReceipt", () => {
  test("a 5 USDC transfer to the pay wallet settles", () => {
    const s = settlementFromReceipt(receipt(), { payTo: PAY, minAmount: 5 });
    expect(s.verified).toBe(true);
    expect(s.reason).toBe("settled");
    expect(s.amountUsdc).toBe(5);
    expect(s.from).toBe(FROM.toLowerCase());
    expect(s.blockNumber).toBe(16);
  });

  test("four decimals of dust short of the price is refused", () => {
    const s = settlementFromReceipt(receipt({ logs: [{ address: BASE_USDC, topics: [TRANSFER_TOPIC, pad(FROM), pad(PAY)], data: hex(4_999_999n) }] }), { payTo: PAY, minAmount: 5 });
    expect(s.verified).toBe(false);
    expect(s.reason).toBe("amount_below_price");
  });

  test("a transfer to another address is not a payment to us", () => {
    const s = settlementFromReceipt(receipt({ logs: [{ address: BASE_USDC, topics: [TRANSFER_TOPIC, pad(FROM), pad(FROM)], data: hex(9_000_000n) }] }), { payTo: PAY, minAmount: 5 });
    expect(s.verified).toBe(false);
    expect(s.reason).toBe("no_transfer_to_payto");
  });

  test("a reverted transaction never settles even with the right logs", () => {
    expect(settlementFromReceipt(receipt({ status: "0x0" }), { payTo: PAY, minAmount: 5 })).toEqual({ verified: false, reason: "tx_failed" });
  });

  test("another token contract with the same Transfer shape is ignored", () => {
    const r = receipt();
    r.logs[0].address = "0x2222222222222222222222222222222222222222";
    expect(settlementFromReceipt(r, { payTo: PAY, minAmount: 5 }).reason).toBe("no_transfer_to_payto");
  });

  test("two partial transfers to the wallet add up", () => {
    const r = receipt();
    r.logs = [
      { address: BASE_USDC, topics: [TRANSFER_TOPIC, pad(FROM), pad(PAY)], data: hex(2_000_000n) },
      { address: BASE_USDC, topics: [TRANSFER_TOPIC, pad(FROM), pad(PAY)], data: hex(3_000_000n) },
    ];
    const s = settlementFromReceipt(r, { payTo: PAY, minAmount: 5 });
    expect(s.verified).toBe(true);
    expect(s.amountUsdc).toBe(5);
  });

  test("a missing receipt is named, not thrown", () => {
    expect(settlementFromReceipt(null, { payTo: PAY, minAmount: 5 }).reason).toBe("tx_not_found");
  });

  test("topicAddress only accepts a real 32-byte topic", () => {
    expect(topicAddress(pad(PAY))).toBe(PAY.toLowerCase());
    expect(topicAddress("0x12")).toBe("");
    expect(topicAddress(undefined)).toBe("");
  });
});

describe("verifySettlement", () => {
  test("a malformed hash never reaches the RPC", async () => {
    let calls = 0;
    const s = await verifySettlement("0x123", { payTo: PAY, minAmount: 5, fetchImpl: (async () => { calls++; return new Response("{}"); })  });
    expect(s.reason).toBe("bad_tx_hash");
    expect(calls).toBe(0);
  });

  test("an RPC error body is reported as rpc_error", async () => {
    const s = await verifySettlement(TX, { payTo: PAY, minAmount: 5, fetchImpl: (async () => new Response(JSON.stringify({ error: { message: "rate limited" } })))  });
    expect(s.reason).toBe("rpc_error");
  });

  test("an unknown hash is tx_not_found", async () => {
    const s = await verifySettlement(TX, { payTo: PAY, minAmount: 5, fetchImpl: (async () => new Response(JSON.stringify({ result: null })))  });
    expect(s.reason).toBe("tx_not_found");
  });

  test("an unreachable RPC is reported, not thrown", async () => {
    const s = await verifySettlement(TX, { payTo: PAY, minAmount: 5, fetchImpl: (async () => { throw new Error("offline"); })  });
    expect(s.reason).toBe("rpc_unreachable");
  });

  test("a settled receipt is cached: a retry does not hit the RPC again", async () => {
    let calls = 0;
    const fake = (async () => { calls++; return new Response(JSON.stringify({ result: receipt() })); }) ;
    const a = await verifySettlement(TX, { payTo: PAY, minAmount: 5, fetchImpl: fake });
    const b = await verifySettlement(TX, { payTo: PAY, minAmount: 5, fetchImpl: fake });
    expect(a.verified).toBe(true);
    expect(b.verified).toBe(true);
    expect(calls).toBe(1);
  });
});
