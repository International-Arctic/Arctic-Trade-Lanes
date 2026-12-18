import { describe, expect, test } from "bun:test";
import { bakedFx } from "./v2Routes";

const BAKED = { as_of: "2026-10-16", rates: { USD: 1, EUR: 1.25, JPY: 0.00625 }, sources: ["https://example.org/ecb"] };

describe("baked FX fallback", () => {
  test("is always dated and marked stale, never presented as live", () => {
    const fx = bakedFx(BAKED);
    expect(fx?.stale).toBe(true);
    expect(fx?.sources.ECB.date).toBe("2026-10-16");
    expect(fx?.fetched_at).toBe("2026-10-16T00:00:00.000Z");
  });

  test("re-expresses the USD-based table in the live feed's EUR base", () => {
    const fx = bakedFx(BAKED);
    expect(fx?.rates.EUR).toBe(1);
    expect(fx?.rates.USD).toBeCloseTo(1.25, 6);
    expect(fx?.rates.JPY).toBeCloseTo(200, 6);
  });

  test("the EUR-based cross rate agrees with the baked USD table", () => {
    const fx = bakedFx(BAKED)!;
    // JPY per USD must come back out of the EUR-based table (rounded to 6 dp).
    expect(fx.rates.JPY / fx.rates.USD).toBeCloseTo(1 / BAKED.rates.JPY, 3);
  });

  test("returns null without a rates table and drops non-positive rows", () => {
    expect(bakedFx(null)).toBeNull();
    expect(bakedFx({ rates: {} })).toBeNull();
    const fx = bakedFx({ as_of: "2026-10-16", rates: { USD: 1, EUR: 1.25, XXX: 0 } })!;
    expect(fx.rates.XXX).toBeUndefined();
    expect(fx.rates.USD).toBeCloseTo(1.25, 6);
  });

  test("the shipped snapshot parses into a usable table", () => {
    const fx = bakedFx();
    expect(fx).not.toBeNull();
    expect(Object.keys(fx!.rates).length).toBeGreaterThan(20);
    expect(fx!.rates.EUR).toBe(1);
    expect(fx!.rates.USD).toBeGreaterThan(0);
  });
});
