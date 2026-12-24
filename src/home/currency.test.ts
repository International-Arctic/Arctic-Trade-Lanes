import { describe, expect, test } from "bun:test";
import { DEF_CUR, SW_CUR } from "./currency";
import { HOME_LOCALES } from "./homeExtras";

describe("display-currency hints", () => {
  test("every served locale has a default currency the selector can render", () => {
    for (const l of HOME_LOCALES) {
      expect(DEF_CUR[l]).toBeDefined();
      expect(SW_CUR).toContain(DEF_CUR[l]);
    }
  });

  test("every Arctic state currency is selectable", () => {
    for (const c of ["RUB", "NOK", "SEK", "DKK", "ISK", "CAD", "USD", "EUR"]) expect(SW_CUR).toContain(c);
  });

  test("Arctic-region languages default to their own money", () => {
    expect(DEF_CUR.nn).toBe("NOK");
    expect(DEF_CUR.se).toBe("NOK");
    expect(DEF_CUR.kl).toBe("DKK");
    expect(DEF_CUR.iu).toBe("CAD");
    expect(DEF_CUR.fo).toBe("DKK");
    expect(DEF_CUR.ru).toBe("RUB");
  });
});
