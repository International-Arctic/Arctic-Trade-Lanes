/**
 * LANGUAGES-PAGE-20261220 -- /languages, the Arctic language and currency catalogue.
 *
 * Every language spoken in the Arctic, grouped by region, with its native name,
 * ISO code, the money of its region and whether a translated edition is live.
 * A language without an edition is never advertised as one: its row opens the
 * contribution form with a prefilled translation request.
 *
 * The page is EN-only for now (the catalogue copy is editorial and awaits
 * native review per language); the machine edition is
 * /api/arctic-languages.json built from the same registry.
 */
import { shell } from "../home/v2/atlV2";
import { ARCTIC_CATALOG_CSS, arcticCatalogFullHtml } from "../home/arcticCatalog";
import { ARCTIC_CURRENCIES, ARCTIC_LANGUAGES, arcticLanguagesJson } from "../home/arcticLanguages";

const ORIGIN = "https://arctictradelanes.com";

const PAGE_CSS = `
#atl-arc{--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047;color:var(--fg)}
#atl-arc .en{color:var(--mut);font-weight:400}
#atl-arc .card a{color:var(--acc)}
`;

export function languagesPage(lang = "en"): string {
  const editions = ARCTIC_LANGUAGES.filter((l) => l.edition).length;
  return shell(lang, {
    title: "Arctic languages and currencies -- native names, regions, money | Arctic Trade Lanes",
    desc: `${ARCTIC_LANGUAGES.length} Arctic languages with their native names, regions and currencies, plus the ${ARCTIC_CURRENCIES.length} currencies of the Arctic states. ${editions} translated editions live; every other language opens a translation request.`,
    path: "/languages",
    hreflang: "en",
    extraCss: PAGE_CSS + ARCTIC_CATALOG_CSS,
    body: arcticCatalogFullHtml(lang),
    ld: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Arctic languages and currencies",
        description: `Catalogue of ${ARCTIC_LANGUAGES.length} Arctic languages and ${ARCTIC_CURRENCIES.length} Arctic currencies.`,
        url: `${ORIGIN}/languages`,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", name: "Arctic Trade Lanes", url: ORIGIN },
      },
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: "Arctic languages and currencies registry",
        description: "Native names, ISO codes, regions, countries and currency per Arctic language, and the currencies of the Arctic states with the languages that use them.",
        url: `${ORIGIN}/api/arctic-languages.json`,
        creator: { "@type": "Organization", name: "Arctic Trade Lanes", url: ORIGIN },
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    ],
  });
}

export function arcticLanguagesApi(): unknown {
  return arcticLanguagesJson();
}
