/**
 * ARCTIC-CATALOG-20261220 -- one registry for every Arctic language and currency.
 *
 * Data lives in arctic-languages.json (the single source); this module is the
 * typed reader every surface shares: the homepage language section, the
 * /languages page, the FX desk's Arctic currency band and /api/arctic-languages.json.
 *
 * Honesty rules for the data:
 *  - an endonym is only present when a published source spells it; endonymSource
 *    says where it came from (cldr | published | editor) and "editor" entries are
 *    marked for native review in the UI
 *  - `edition` is true only for languages the site actually serves at /<code>;
 *    everything else is a catalogue entry that links to the translation form
 *  - currency per language is the money used where its Arctic speakers live,
 *    never a rate and never a wealth claim
 */
import { readFileSync } from "node:fs";

const REG = JSON.parse(readFileSync(new URL("./arctic-languages.json", import.meta.url), "utf8"));

export type ArcticLanguage = {
  code: string;
  name: string;
  endonym: string;
  endonymSource: "cldr" | "published" | "editor" | "pending";
  kind: "official" | "indigenous" | "minority";
  region: string;
  countries: string[];
  currency: string;
  script: string;
  dir: "ltr" | "rtl";
  edition: boolean;
  note?: string;
};
export type ArcticCurrency = { code: string; name: string; symbol: string; region: string; countries: string[]; languages: string[] };
export type ArcticGroup = { id: string; en: string; codes: string[] };

type Registry = {
  schema: string;
  updated: string;
  definition: string;
  groups: ArcticGroup[];
  languages: ArcticLanguage[];
  currencies: ArcticCurrency[];
};

export const ARCTIC_REGISTRY = REG as Registry;
export const ARCTIC_LANGUAGES = ARCTIC_REGISTRY.languages;
export const ARCTIC_CURRENCIES = ARCTIC_REGISTRY.currencies;
export const ARCTIC_GROUPS = ARCTIC_REGISTRY.groups;
export const ARCTIC_LANG_BY_CODE = new Map(ARCTIC_LANGUAGES.map((l) => [l.code, l]));
export const ARCTIC_CUR_BY_CODE = new Map(ARCTIC_CURRENCIES.map((c) => [c.code, c]));
/** The name to show a speaker: their own spelling first, the English name otherwise. */
export const languageLabel = (l: ArcticLanguage): string => l.endonym || l.name;

/** Languages of one group, registry order preserved. */
export const groupLanguages = (g: ArcticGroup): ArcticLanguage[] =>
  g.codes.map((c) => ARCTIC_LANG_BY_CODE.get(c)).filter((l): l is ArcticLanguage => Boolean(l));

/** Currencies used by at least one Arctic language, in registry order. */
export const arcticCurrencyCodes = (): string[] => ARCTIC_CURRENCIES.map((c) => c.code);

/** Machine surface: the registry plus counts computed from the same rows. */
export function arcticLanguagesJson(): Registry & { counts: { languages: number; currencies: number; groups: number; editions: number; endonymsPublished: number; endonymsPending: number } } {
  const editions = ARCTIC_LANGUAGES.filter((l) => l.edition).length;
  const endonymsPublished = ARCTIC_LANGUAGES.filter((l) => l.endonym).length;
  return {
    ...ARCTIC_REGISTRY,
    counts: {
      languages: ARCTIC_LANGUAGES.length,
      currencies: ARCTIC_CURRENCIES.length,
      groups: ARCTIC_GROUPS.length,
      editions,
      endonymsPublished,
      endonymsPending: ARCTIC_LANGUAGES.length - endonymsPublished,
    },
  };
}

/** Short names the catalog templates were written against. */
export const ARCTIC_LANG_GROUPS = ARCTIC_GROUPS;
/** Codes the site actually serves as editions (registry order). */
export const ARCTIC_EDITIONS: string[] = ARCTIC_LANGUAGES.filter((l) => l.edition).map((l) => l.code);
export const arcticCurrency = (code: string): ArcticCurrency | undefined => ARCTIC_CUR_BY_CODE.get(code);
export const arcticLanguage = (code: string): ArcticLanguage | undefined => ARCTIC_LANG_BY_CODE.get(code);
