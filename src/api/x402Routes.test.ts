import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { x402Router } from "./x402Routes";
import { resetSupportedCache } from "./x402Payments";

const PAY_TO = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";
const EVM = "eip155:84532";
const SVM = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";

const originalFetch = globalThis.fetch;

type Kind = { x402Version: number; scheme: string; network: string; extra?: Record<string, unknown> };
type FacilitatorReply = { status: number; body: unknown };

/** Stub the facilitator: /supported plus configurable /verify and /settle answers. */
function stubFacilitator(opts: {
  kinds?: Kind[] | null;
  verify?: FacilitatorReply;
  settle?: FacilitatorReply;
}) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === "string" ? input : String(input?.url ?? input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url.endsWith("/supported")) {
      if (opts.kinds === null) throw new Error("facilitator unreachable");
      return new Response(JSON.stringify({ kinds: opts.kinds }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.endsWith("/verify")) {
      const reply = opts.verify ?? { status: 200, body: { isValid: true, payer: "0xpayer" } };
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    }
    if (url.endsWith("/settle")) {
      const reply = opts.settle ?? {
        status: 200,
        body: { success: true, transaction: "0xtxhash", network: EVM, payer: "0xpayer" },
      };
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  return calls;
}

const supportedKinds = (withSolana = false): Kind[] => [
  { x402Version: 2, scheme: "exact", network: EVM },
  ...(withSolana
    ? [{ x402Version: 2, scheme: "exact", network: SVM, extra: { feePayer: "FeePayer111" } }]
    : []),
];

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64");
const paymentPayload = { x402Version: 2, scheme: "exact", network: EVM, payload: { from: "0xpayer" } };

beforeEach(() => {
  resetSupportedCache();
  delete process.env.ATL_LEGACY_FAKE_PAY;
  delete process.env.ATL_PAY_TO_SOLANA;
  delete process.env.ATL_PAY_TO;
  delete process.env.ATL_PRICE_USDC;
  delete process.env.ATL_FACILITATOR_URL;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("402 challenge", () => {
  test("GET the paid route returns an x402 v2 challenge with facilitator-confirmed networks", async () => {
    stubFacilitator({ kinds: supportedKinds() });
    const res = await x402Router.request("/fulfill?slug=panstar-korea-nsr");
    expect(res.status).toBe(402);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body: any = await res.json();
    expect(body.x402Version).toBe(2);
    expect(body.accepts).toHaveLength(1);
    expect(body.accepts[0]).toMatchObject({
      scheme: "exact",
      network: EVM,
      asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      payTo: PAY_TO,
      amount: "5000000",
    });
    expect(body.resource.url).toContain("/fulfill");
    expect(body.waypoints).toBeUndefined();
  });

  test("a configured Solana payee adds the Solana Devnet entry only when the facilitator lists it", async () => {
    process.env.ATL_PAY_TO_SOLANA = "SolanaPayee1111111111111111111111111111111";
    stubFacilitator({ kinds: supportedKinds(true) });
    const body: any = await (await x402Router.request("/fulfill")).json();
    expect(body.accepts.map((a: any) => a.network)).toEqual([EVM, SVM]);
    expect(body.accepts[1].extra.feePayer).toBe("FeePayer111");
  });

  test("falls back to the single EVM entry when /supported is unreachable", async () => {
    stubFacilitator({ kinds: null });
    const body: any = await (await x402Router.request("/fulfill")).json();
    expect(body.accepts).toHaveLength(1);
    expect(body.accepts[0].network).toBe(EVM);
  });

  test("answers 503 rather than advertising a network the facilitator does not confirm", async () => {
    stubFacilitator({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }] });
    const res = await x402Router.request("/fulfill");
    expect(res.status).toBe(503);
    const body: any = await res.json();
    expect(body.error).toBe("no_supported_networks");
  });

  test("price comes from ATL_PRICE_USDC", async () => {
    process.env.ATL_PRICE_USDC = "0.25";
    stubFacilitator({ kinds: supportedKinds() });
    const body: any = await (await x402Router.request("/fulfill")).json();
    expect(body.accepts[0].amount).toBe("250000");
  });
});

describe("forged legacy header", () => {
  test("the old string-match header is still a 402, never the payload", async () => {
    stubFacilitator({ kinds: supportedKinds() });
    const res = await x402Router.request("/fulfill", {
      headers: { "x402-payment": `x402:${PAY_TO}:5` },
    });
    expect(res.status).toBe(402);
    const body: any = await res.json();
    expect(body.x402Version).toBe(2);
    expect(body.waypoints).toBeUndefined();
    expect(body.paid).toBeUndefined();
  });

  test("POST with the forged header is also a 402", async () => {
    stubFacilitator({ kinds: supportedKinds() });
    const res = await x402Router.request("/upload", {
      method: "POST",
      headers: { "x402-payment": `x402:${PAY_TO}:5`, "content-type": "application/json" },
      body: JSON.stringify({ slug: "panstar-korea-nsr" }),
    });
    expect(res.status).toBe(402);
  });

  test("the legacy gate releases nothing unless ATL_LEGACY_FAKE_PAY=1, and marks what it does release", async () => {
    process.env.ATL_LEGACY_FAKE_PAY = "1";
    const res = await x402Router.request("/fulfill", {
      headers: { "x402-payment": `x402:${PAY_TO}:5` },
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.test).toBe(true);
    expect(body.payment.verifiedOnchain).toBe(false);
  });
});

describe("verify then settle", () => {
  test("a well-formed but invalid X-PAYMENT is rejected with no payload", async () => {
    const calls = stubFacilitator({
      kinds: supportedKinds(),
      verify: { status: 200, body: { isValid: false, invalidReason: "invalid_exact_evm_payload" } },
    });
    const res = await x402Router.request("/fulfill", {
      headers: { "X-PAYMENT": b64(paymentPayload) },
    });
    expect(res.status).toBe(402);
    const body: any = await res.json();
    expect(body.waypoints).toBeUndefined();
    expect(body.error).toContain("verification failed");
    expect(calls.some((c) => c.includes("/verify"))).toBe(true);
    expect(calls.some((c) => c.includes("/settle"))).toBe(false);
    const receipt: any = JSON.parse(
      Buffer.from(res.headers.get("X-PAYMENT-RESPONSE") as string, "base64").toString(),
    );
    expect(receipt.success).toBe(false);
  });

  test("a non-base64 X-PAYMENT is a 400 and never reaches the facilitator", async () => {
    const calls = stubFacilitator({ kinds: supportedKinds() });
    const res = await x402Router.request("/fulfill", { headers: { "X-PAYMENT": "not-base64" } });
    expect(res.status).toBe(400);
    expect(calls.some((c) => c.includes("/verify"))).toBe(false);
  });

  test("a failed settle releases no payload", async () => {
    stubFacilitator({
      kinds: supportedKinds(),
      settle: { status: 200, body: { success: false, errorReason: "insufficient_funds" } },
    });
    const res = await x402Router.request("/fulfill", {
      headers: { "X-PAYMENT": b64(paymentPayload) },
    });
    expect(res.status).toBe(402);
    expect(((await res.json()) as any).waypoints).toBeUndefined();
  });

  test("a verified and settled payment releases the payload with X-PAYMENT-RESPONSE", async () => {
    stubFacilitator({ kinds: supportedKinds() });
    const res = await x402Router.request("/fulfill", {
      headers: { "X-PAYMENT": b64(paymentPayload) },
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.waypoints.length).toBeGreaterThan(0);
    expect(body.payment.verifiedOnchain).toBe(true);
    expect(body.payment.transaction).toBe("0xtxhash");
    expect(body.receipt.chainId).toBe(84532);
    expect(body.test).toBe(false);
    const receipt: any = JSON.parse(
      Buffer.from(res.headers.get("X-PAYMENT-RESPONSE") as string, "base64").toString(),
    );
    expect(receipt).toMatchObject({ success: true, transaction: "0xtxhash", network: EVM });
  });
});

describe("advertising matches reality", () => {
  test("status and schema state testnet only, no Tron/BNB rail, and $ATL not for sale", async () => {
    const status: any = await (await x402Router.request("/status")).json();
    expect(status.x402Version).toBe(2);
    expect(status.testnetOnly).toBe(true);
    const tron = status.rails.find((r: any) => r.network === "Tron");
    const bnb = status.rails.find((r: any) => r.network === "BNB");
    expect(tron.status).toBe("not offered");
    expect(bnb.status).toBe("not offered");
    expect(status.rails.some((r: any) => r.status === "live")).toBe(false);
    expect(JSON.stringify(status)).toContain("not minted");

    const schema: any = await (await x402Router.request("/schema")).json();
    expect(schema.description).toContain("TESTNET ONLY");
    expect(schema.description).toContain("Tron and BNB are not offered");
    expect(schema.properties.rails.items.properties.status.enum).not.toContain("live");
  });
});
