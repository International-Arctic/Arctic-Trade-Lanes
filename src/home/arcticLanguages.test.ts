import { describe, expect, test } from "bun:test";
import {
  ARCTIC_LANGUAGES, ARCTIC_CURRENCIES, ARCTIC_GROUPS, ARCTIC_LANG_BY_CODE,
  groupLanguages, arcticLanguagesJson, languageLabel,
} from "./arcticLanguages";
import { HOME_LOCALES } from "./homeExtras";
import { DEF_CUR, SW_CUR } from "./currency";

describe("Arctic language and currency registry", () => {
  test("every language is complete and its code is unique", () => {
    const codes = new Set<string>();
    for (const l of ARCTIC_LANGUAGES) {
      expect(l.code).toMatch(/^[a-z]{2,3}$/);
      expect(codes.has(l.code)).toBe(false);
      codes.add(l.code);
      expect(l.name.length).toBeGreaterThan(0);
      expect(l.countries.length).toBeGreaterThan(0);
      expect(["official", "indigenous", "minority"]).toContain(l.kind);
      expect(["ltr", "rtl"]).toContain(l.dir);
      expect(ARCTIC_CURRENCIES.some((c) => c.code === l.currency)).toBe(true);
    }
    expect(ARCTIC_LANG_BY_CODE.size).toBe(ARCTIC_LANGUAGES.length);
  });

  test("every group is non-empty and every language sits in exactly one group", () => {
    const seen: string[] = [];
    for (const g of ARCTIC_GROUPS) {
      const rows = groupLanguages(g);
      expect(rows.length).toBe(g.codes.length);
      seen.push(...rows.map((r) => r.code));
    }
    expect([...seen].sort()).toEqual(ARCTIC_LANGUAGES.map((l) => l.code).sort());
  });

  test("the eight Arctic-state currencies are the registry's currency set", () => {
    expect(ARCTIC_CURRENCIES.map((c) => c.code).sort()).toEqual(["CAD", "DKK", "EUR", "ISK", "NOK", "RUB", "SEK", "USD"]);
    for (const c of ARCTIC_CURRENCIES) {
      expect(SW_CUR).toContain(c.code as never);
      expect(c.languages.length).toBeGreaterThan(0);
      for (const code of c.languages) expect(ARCTIC_LANG_BY_CODE.has(code)).toBe(true);
    }
  });

  test("a language's own currency is one of the currencies that list it", () => {
    // Sápmi spans four states, so se appears under NOK, SEK, EUR and RUB; its
    // `currency` field is the majority money, which must be in that set.
    for (const l of ARCTIC_LANGUAGES) {
      expect(ARCTIC_CURRENCIES.filter((c) => c.languages.includes(l.code)).map((c) => c.code)).toContain(l.currency);
    }
  });

  test("an edition flag is exactly the served locale list", () => {
    const editions = ARCTIC_LANGUAGES.filter((l) => l.edition).map((l) => l.code).sort();
    const served = HOME_LOCALES.filter((l) => ARCTIC_LANG_BY_CODE.has(l)).sort();
    expect(editions).toEqual(served as string[]);
  });

  test("served Arctic editions keep their existing default display currency", () => {
    for (const code of ["se", "kl", "iu", "fo", "nn", "is", "nb", "sv", "fi", "da", "ru"]) {
      const l = ARCTIC_LANG_BY_CODE.get(code)!;
      expect(DEF_CUR[code]).toBe(l.currency);
    }
  });

  test("the JSON edition is the same registry with counts", () => {
    const j = arcticLanguagesJson();
    expect(j.counts.languages).toBe(ARCTIC_LANGUAGES.length);
    expect(j.counts.currencies).toBe(8);
    expect(j.counts.groups).toBe(ARCTIC_GROUPS.length);
    expect(j.counts.editions).toBe(ARCTIC_LANGUAGES.filter((l) => l.edition).length);
    expect(j.counts.endonymsPublished + j.counts.endonymsPending).toBe(j.counts.languages);
  });

  test("a language is labelled by its endonym when recorded, never an empty string", () => {
    for (const l of ARCTIC_LANGUAGES) {
      expect(languageLabel(l).length).toBeGreaterThan(0);
      if (l.endonym) expect(l.endonymSource).not.toBe("pending");
      else expect(l.endonymSource).toBe("pending");
    }
  });
});
