import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { RECEIPT_LOCALES } from "../api/x402Routes";

// The fulfill API negotiates the receipt language against this allowlist (it
// also guards the pack path). A pack that ships without its entry here serves
// an English receipt to a customer who paid on a localized page -- the cs pack
// did exactly that. Keep the list and the pack directory in lockstep.
describe("x402 receipt locales", () => {
  test("every shipped pack is negotiable", () => {
    const dir = join(import.meta.dir, "../../public/x402/i18n");
    const packs = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -5));
    const missing = packs.filter((lc) => !RECEIPT_LOCALES.includes(lc));
    expect(missing).toEqual([]);
  });
});
