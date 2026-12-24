/**
 * ATL-FX-AUTO-20261218: the engine also marks money figures it finds in page
 * copy, so every surface converts -- not only the templates that carry a
 * hand-written data-usd. These checks pin the contract that makes that safe:
 * the original text is never removed, the money path stays literal, and the
 * parser understands the unit suffixes the site actually writes.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const ENGINE = readFileSync(new URL("../../public/atl-fx.js", import.meta.url), "utf8");

function literals() {
  const unit = /var UNIT = (\{[^}]*\});/.exec(ENGINE);
  const money = /var MONEY = (\/.*\/g);/.exec(ENGINE);
  expect(unit).not.toBeNull();
  expect(money).not.toBeNull();
  const { UNIT, MONEY } = new Function(`const UNIT = ${unit![1]}; const MONEY = ${money![1]}; return { UNIT, MONEY };`)() as {
    UNIT: Record<string, number>;
    MONEY: RegExp;
  };
  return { UNIT, MONEY };
}

const parse = (text: string) => {
  const { UNIT, MONEY } = literals();
  const out: { val: number; attr: string }[] = [];
  let m: RegExpExecArray | null;
  MONEY.lastIndex = 0;
  while ((m = MONEY.exec(text))) {
    if (m[3] != null) out.push({ val: Number(m[3].replace(/,/g, "")), attr: "data-usdc" });
    else out.push({ val: Number(m[1].replace(/,/g, "")) * (UNIT[String(m[2] || "").toLowerCase()] || 1), attr: "data-usd" });
  }
  return out;
};

describe("fx auto-mark", () => {
  test("reads dollar amounts with the site's unit suffixes", () => {
    expect(parse("$5")).toEqual([{ val: 5, attr: "data-usd" }]);
    expect(parse("$2.27T")).toEqual([{ val: 2.27e12, attr: "data-usd" }]);
    expect(parse("$54M")).toEqual([{ val: 54e6, attr: "data-usd" }]);
    expect(parse("$20.6 trillion")).toEqual([{ val: 20.6e12, attr: "data-usd" }]);
    expect(parse("$1,000")).toEqual([{ val: 1000, attr: "data-usd" }]);
    expect(parse("$3.5bn")).toEqual([{ val: 3.5e9, attr: "data-usd" }]);
  });

  test("reads USDC settlement amounts as USDC, not local money", () => {
    expect(parse("pay 5 USDC")).toEqual([{ val: 5, attr: "data-usdc" }]);
    expect(parse("2,500 USDC")).toEqual([{ val: 2500, attr: "data-usdc" }]);
  });

  test("leaves tickers, ids and dates alone", () => {
    expect(parse("$UM-Radar and $ATL")).toEqual([]);
    expect(parse("ARC-FUND-001")).toEqual([]);
    expect(parse("2026-12-18")).toEqual([]);
  });

  test("appends a marker without removing the original text", () => {
    expect(ENGINE).toContain("frag.appendChild(txt(text.slice(last, m.index)))");
    expect(ENGINE).toContain("frag.appendChild(txt(text.slice(last)))");
    expect(ENGINE).toContain('s.className = "atl-fx-alt"');
    expect(ENGINE).not.toMatch(/nodeValue\s*=\s*["'`]/);
  });

  test("flags its own text nodes so the observer cannot re-mark them (ATL-FX-LOOP-20261219)", () => {
    expect(ENGINE).toContain("function txt(s) { var t = D.createTextNode(s); t.__atlFx = 1; return t; }");
    expect(ENGINE).toContain("if (node.__atlFx) return;");
    expect(ENGINE).toContain("if (!root || root.__atlFx || autoOff()) return;");
  });

  test("is off on the x402 / receipt money path and behind an explicit opt-out", () => {
    expect(ENGINE).toContain("data-atl-fx-auto");
    expect(ENGINE).toMatch(/x402\|receipt/);
    expect(ENGINE).toContain("[data-no-fx]");
  });

  test("never paints a USD figure twice or offers USDC as a display currency", () => {
    expect(ENGINE).toContain('String(to).toUpperCase() === "USDC" ? "USD"');
    expect(ENGINE).toContain('return list.filter(function (c) { return c !== "USDC"; }).sort();');
  });

  test("skips code, scripts and svg so it cannot rewrite machine text", () => {
    for (const tag of ["SCRIPT", "STYLE", "CODE", "PRE", "SVG", "TEXTAREA"]) expect(ENGINE).toContain(`${tag}: 1`);
  });

  test("never paints a USD figure twice as USDC", () => {
    expect(ENGINE).toContain('String(to).toUpperCase() === "USDC" ? "USD"');
    expect(ENGINE).toContain('return list.filter(function (c) { return c !== "USDC"; }).sort();');
    expect(ENGINE).toContain('if (cur === "USDC") cur = DEF[BASE_LANG] || "USD";');
  });
});
