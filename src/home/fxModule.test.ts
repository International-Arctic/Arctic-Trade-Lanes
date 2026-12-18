/**
 * FX-MODULE-20261218: the boot is injected on many surfaces, so it must be
 * exactly once per document, never before a missing </body>, and it must point
 * at the one engine file. The DEF map in the engine is checked against the
 * server-side DEF_CUR so the two copies cannot drift silently.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FX_BOOT, fxBoot, fxDeskHref } from "./fxModule";
import { DEF_CUR } from "./currency";

const ENGINE = readFileSync(new URL("../../public/atl-fx.js", import.meta.url), "utf8");

describe("fx module", () => {
  test("boot points at the one engine, deferred and versioned", () => {
    expect(FX_BOOT).toContain('src="/atl-fx.js?v=');
    expect(FX_BOOT).toContain("defer");
  });

  test("fxBoot inserts once, before the last </body>", () => {
    const html = "<!doctype html><html><body><p>x</p></body></html>";
    const once = fxBoot(html);
    expect(once.indexOf(FX_BOOT)).toBeGreaterThan(once.indexOf("<p>x</p>"));
    expect(once.indexOf(FX_BOOT)).toBeLessThan(once.lastIndexOf("</body>"));
    expect(fxBoot(once)).toBe(once);
  });

  test("a document without </body> or an empty input is returned unchanged", () => {
    expect(fxBoot("")).toBe("");
    expect(fxBoot("<p>fragment</p>")).toBe("<p>fragment</p>");
  });

  test("the desk href stays inside the served edition", () => {
    expect(fxDeskHref("en")).toBe("/fx");
    expect(fxDeskHref("ja")).toBe("/ja/fx");
    expect(fxDeskHref("")).toBe("/fx");
  });

  test("the engine DEF map equals the server DEF_CUR (no drift)", () => {
    const line = ENGINE.match(/var DEF = \{([^}]*)\};/);
    expect(line).not.toBeNull();
    const pairs = [...line![1].matchAll(/([a-z]{2,3}): "([A-Z]{3})"/g)];
    const map = Object.fromEntries(pairs.map((m) => [m[1], m[2]]));
    expect(map).toEqual(DEF_CUR);
  });

  test("the engine never invents a 1:1 rate and keeps the shared currency key", () => {
    expect(ENGINE).toContain('KEY_CUR = "atlx-cur"');
    expect(ENGINE).toContain("isFinite(r) && r > 0");
    expect(ENGINE).not.toMatch(/rates\[[^\]]+\]\s*\|\|\s*1\b/);
  });
});
