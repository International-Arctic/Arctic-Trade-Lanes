/**
 * ARCTIC-CATALOG-20261220 -- the complete Arctic language and currency catalog.
 *
 * The registry (arctic-languages.json) is the single source: every language
 * indigenous to the Arctic or official in an Arctic state or territory, and
 * the eight currencies they use. Two renderings live here:
 *
 *   - arcticCatalogCompactHtml(): the homepage language section, under the
 *     served-edition nav. A language with an edition links to it; one without
 *     opens the contribution form with the translation request prefilled.
 *   - arcticCatalogFullHtml(): the body of /languages.
 *
 * Rules:
 *   - a native name is printed only when the registry records one; entries
 *     still awaiting native review are marked, never invented;
 *   - an edition is only called live when HOME_LOCALES serves it;
 *   - the currency is the region's money for display -- settlement stays USDC.
 */
import {
  ARCTIC_LANGUAGES,
  ARCTIC_LANG_GROUPS,
  ARCTIC_CURRENCIES,
  ARCTIC_EDITIONS,
  arcticCurrency,
  arcticLanguage,
} from "./arcticLanguages";

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** UI words of the catalog. English is the base; other locales only where reviewed. */
const UI: Record<string, Record<string, string>> = {
  en: {
    h: "All Arctic languages",
    lede: "Every language of the Arctic states and peoples, with the money each region uses. An edition links where the site serves one; the rest open a translation request.",
    edition: "edition live",
    pending: "edition pending -- request a translation",
    money: "money",
    cur_h: "Arctic currencies",
    cur_lede: "The eight currencies of the Arctic states, each with a live reference rate and its own FX page.",
    langs_h: "Languages",
    editions_h: "Editions live",
    source_cldr: "native name from CLDR",
    source_published: "native name from a published source",
    source_editor: "native name recorded, native review pending",
    source_pending: "native name not recorded yet",
    settle: "Settlement is USDC on Base; local amounts are indicative.",
    json: "Machine-readable registry",
  },
  ru: {
    h: "Все языки Арктики",
    lede: "Каждый язык арктических государств и народов и деньги, которыми пользуется каждый регион. Где есть редакция сайта -- ссылка на неё; остальные открывают заявку на перевод.",
    edition: "редакция работает",
    pending: "редакции нет -- запросить перевод",
    money: "валюта",
    cur_h: "Арктические валюты",
    cur_lede: "Восемь валют арктических государств: живой справочный курс и отдельная страница FX для каждой.",
    langs_h: "Языки",
    editions_h: "Работающие редакции",
    source_pending: "самоназвание ещё не записано",
    settle: "Расчёты в USDC на Base; местные суммы ориентировочные.",
    json: "Машиночитаемый реестр",
  },
  ja: {
    h: "北極圏のすべての言語",
    lede: "北極圏の国々と民族の言語、および各地域で使われる通貨。サイトに版がある言語はリンク、ない言語は翻訳依頼を開きます。",
    money: "通貨",
    cur_h: "北極圏の通貨",
    cur_lede: "北極圏各国の8通貨。最新の参考相場と通貨ごとのFXページがあります。",
    settle: "決済はBase上のUSDC。現地通貨額は目安です。",
  },
};
const ui = (lang: string, key: string) => UI[lang]?.[key] || UI.en[key] || key;

const CODE_LABEL: Record<string, string> = { cldr: "cldr", published: "published", editor: "editor", pending: "pending" };

function nameCell(code: string): string {
  const l = arcticLanguage(code)!;
  const native = l.endonym ? `<b lang="${code}" dir="ltr">${esc(l.endonym)}</b>` : `<b>${esc(l.name)}</b>`;
  const english = l.endonym ? ` <span class="atl-arc-en">${esc(l.name)}</span>` : "";
  const src = CODE_LABEL[l.endonymSource] || "pending";
  const mark = src === "editor" ? `<sup class="atl-arc-mark" title="${esc(ui("en", "source_editor"))}">*</sup>` : src === "pending" ? `<sup class="atl-arc-mark" title="${esc(ui("en", "source_pending"))}">?</sup>` : "";
  return `${native}${mark}${english}`;
}

function editionCell(code: string, lang: string, p: string): string {
  if (ARCTIC_EDITIONS.includes(code)) {
    const href = code === "en" ? "/" : `/${code}`;
    return `<a href="${href}" hreflang="${code}" lang="${code}">${esc(ui(lang, "edition"))} →</a>`;
  }
  const details = encodeURIComponent(`Translation request: ${code} (${arcticLanguage(code)?.name || code})`);
  return `<a href="${p}/contribute?type=correction&details=${details}" class="atl-arc-soon" title="${esc(ui(lang, "pending"))}">${esc(ui(lang, "pending"))} →</a>`;
}

/** Compact catalog under the homepage language nav. */
export function arcticCatalogCompactHtml(lang: string, p: string): string {
  const groups = ARCTIC_LANG_GROUPS.map(
    (g) => `<details class="atl-arc-g"${g.id === "sapmi" ? " open" : ""}><summary><b>${esc(g.en)}</b> <span>${g.codes.length}</span></summary>
<ul>${g.codes
      .map((c) => {
        const l = arcticLanguage(c)!;
        const cur = arcticCurrency(l.currency);
        const req = encodeURIComponent(`Translation request: ${c} (${l.name})`);
        const href = ARCTIC_EDITIONS.includes(c) ? (c === "en" ? "/" : `/${c}`) : `${p}/contribute?type=correction&details=${req}`;
        return `<li><a${ARCTIC_EDITIONS.includes(c) ? ` hreflang="${c}" lang="${c}"` : ""} href="${href}">${nameCell(c)}</a> <span class="atl-arc-cur" title="${esc(cur?.name || l.currency)}">${esc(l.currency)}</span></li>`;
      })
      .join("")}</ul></details>`,
  ).join("");
  return `<div class="atl-arc" id="atl-arc">
<p class="atl-arc-h"><b>${esc(ui(lang, "h"))}</b> <span>${ARCTIC_LANGUAGES.length}</span> · <span>${ARCTIC_CURRENCIES.length}</span> ${esc(ui(lang, "money"))}</p>
<p class="atl-arc-lede">${esc(ui(lang, "lede"))}</p>
${groups}
<p class="atl-arc-foot">${esc(ui(lang, "settle"))} · <a href="/languages">${esc(ui("en", "json"))} / /languages</a></p>
</div>`;
}

/** Full catalog body for /languages. */
export function arcticCatalogFullHtml(lang: string, p = ""): string {
  const nav = ARCTIC_LANG_GROUPS.map((g) => `<a href="#g-${g.id}">${esc(g.en)} <span>${g.codes.length}</span></a>`).join("");
  const sections = ARCTIC_LANG_GROUPS.map(
    (g) => `<section id="g-${g.id}" class="atl-arc-sec"><h2>${esc(g.en)}</h2>
<div class="atl-arc-tablewrap"><table class="atl-arc-table"><thead><tr><th>Language</th><th>ISO</th><th>Region</th><th>${esc(ui(lang, "money"))}</th><th>Edition</th></tr></thead><tbody>${g.codes
      .map((c) => {
        const l = arcticLanguage(c)!;
        const cur = arcticCurrency(l.currency);
        return `<tr><th scope="row">${nameCell(c)}</th><td><code>${c}</code></td><td>${esc(l.region)}<br><span class="atl-arc-en">${l.countries.join(" · ")}</span></td><td><a href="${p}/fx/${l.currency}" hreflang="${lang}">${esc(l.currency)}</a> <span class="atl-arc-en">${esc(cur?.name || "")}</span></td><td>${editionCell(c, lang, p)}</td></tr>`;
      })
      .join("")}</tbody></table></div></section>`,
  ).join("");
  const currencies = `<section id="currencies" class="atl-arc-sec"><h2>${esc(ui(lang, "cur_h"))}</h2><p class="atl-arc-lede">${esc(ui(lang, "cur_lede"))}</p>
<ul class="atl-cur">${ARCTIC_CURRENCIES.map((c) => {
    const langs = ARCTIC_LANGUAGES.filter((l) => l.currency === c.code).length;
    return `<li><a href="${p}/fx/${c.code}" hreflang="${lang}"><b>${esc(c.code)}</b> <span class="atl-cur-sym">${esc(c.symbol)}</span> ${esc(c.name)}</a><span class="atl-arc-en">${esc(c.region)} · ${langs} ${langs === 1 ? "language" : "languages"}</span><span class="atl-arc-en">${c.countries.map((x) => `<a href="${p}/country/${x.toLowerCase()}" hreflang="${lang}">${x}</a>`).slice(0, 6).join(" ")}</span></li>`;
  }).join("")}</ul><p class="atl-arc-foot">${esc(ui(lang, "settle"))} <a href="${p}/fx">FX desk →</a></p></section>`;
  return `<div class="atl-arc" id="atl-arc">
<h1>${esc(ui(lang, "h"))}</h1>
<p class="atl-arc-lede">${esc(ui(lang, "lede"))} <a href="/api/arctic-languages.json">${esc(ui(lang, "json"))} →</a> <span class="atl-arc-en">${ARCTIC_LANGUAGES.length} languages · ${ARCTIC_CURRENCIES.length} currencies · ${ARCTIC_EDITIONS.length} editions live</span></p>
<nav class="ex-langs" aria-label="${esc(ui(lang, "langs_h"))}" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 18px">${nav}</nav>
${sections}
${currencies}</div>`;
}

/** The registry as the public JSON edition (schema-stamped, counts included). */
export function arcticLanguagesJson() {
  return {
    schema: "atl-arctic-languages/1",
    updated: "2026-12-20",
    counts: {
      languages: ARCTIC_LANGUAGES.length,
      currencies: ARCTIC_CURRENCIES.length,
      groups: ARCTIC_LANG_GROUPS.length,
      editions: ARCTIC_EDITIONS.length,
    },
    editions: ARCTIC_EDITIONS,
    groups: ARCTIC_LANG_GROUPS,
    languages: ARCTIC_LANGUAGES,
    currencies: ARCTIC_CURRENCIES,
  };
}

/** Shared styling for the catalog: compact chips on the homepage, tables on /languages. */
export const ARCTIC_CATALOG_CSS = `
#atlx .x-arc{margin-top:14px}
#atlx .x-arc summary{cursor:pointer;font-weight:700;color:var(--x-ink);padding:10px 0;min-height:44px;display:flex;align-items:center;gap:8px}
#atlx .x-arc summary .x-arc-n{font-weight:600;color:var(--x-mute);font-size:12px}
#atlx .x-arc-g{margin:8px 0 0}
#atlx .x-arc-g h4{margin:6px 0 4px;font-size:13px;color:var(--x-acc2)}
#atlx .x-arc ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
#atlx .x-arc li{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--x-line);border-radius:999px;padding:3px 9px;font-size:12px}
#atlx .x-arc li a{color:var(--x-ink)}
#atlx .x-arc li .x-arc-pend{color:var(--x-mute)}
#atlx .x-arc-cur{font-size:10.5px;color:var(--x-mute);border-left:1px solid var(--x-line);padding-left:6px;letter-spacing:.03em}
#atlx .x-arc-foot{margin:10px 0 0;font-size:12px;color:var(--x-mute)}
#atl-arc .atl-arc-sum{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 22px;padding:0;list-style:none}
#atl-arc .atl-arc-sum li{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:13px;color:var(--mut)}
#atl-arc .atl-arc-sum b{color:var(--fg)}
#atl-arc section{margin:26px 0}
#atl-arc h2{font-size:20px;margin:0 0 6px}
#atl-arc .atl-arc-jump{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}
#atl-arc .atl-arc-jump a{border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px;text-decoration:none;color:var(--fg)}
#atl-arc .atl-arc-jump span{color:var(--mut);margin-left:4px}
#atl-arc .atl-arc-tablewrap{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
#atl-arc .atl-arc-tablewrap table{min-width:560px}#atl-arc table{width:100%;border-collapse:collapse;font-size:14px}
#atl-arc caption{caption-side:top;text-align:left;color:var(--mut);font-size:12.5px;padding:0 0 8px}
#atl-arc th,#atl-arc td{border-bottom:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}
#atl-arc thead th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
#atl-arc tbody th{font-weight:600}
#atl-arc .atl-arc-end{display:block;color:var(--mut);font-size:12.5px}
#atl-arc .atl-arc-pend{color:var(--gold)}
#atl-arc .atl-arc-live{color:#7ee2a8}
#atl-arc .atl-arc-cur-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:0;margin:0;list-style:none}
#atl-arc .atl-arc-cur-grid li{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--card)}
#atl-arc .atl-arc-cur-grid h3{margin:0 0 4px;font-size:16px}
#atl-arc .atl-arc-cur-grid .atl-cur-sym{color:var(--gold);margin-left:6px}
#atl-arc .atl-arc-cur-grid p{margin:2px 0;font-size:13px;color:var(--mut)}
#atl-arc .atl-arc-cur-grid a{color:var(--acc)}
`;
