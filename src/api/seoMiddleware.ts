import { existsSync, readFileSync } from "node:fs";
import { edgeBoot, edgeHead } from "../components/edgeApp";

/**
 * ATL SEO shell middleware (restored 2026-10-14).
 *
 * server.ts calls `seoHtml(path, shellHtml)` for every production request that
 * did not match a real file in ./dist. Responsibilities:
 *   1. resolve the locale prefix (22 locales) and the canonical base path
 *   2. inject title / description / canonical / hreflang cluster / OG / JSON-LD
 *   3. serve a real per-route document when one exists on disk
 *      (./dist{c}.html, ./dist{c}/index.html, ./pages{c}.html)
 *   4. otherwise fall back to the static shell with SEO injected
 *
 * Unknown paths keep the long-standing soft-200 behaviour of this origin.
 */

export const SITE_ORIGIN = "https://arctictradelanes.com";

export const LOCALES = [
  "en", "ru", "zh", "ja", "ko", "el", "de", "nl", "fr", "es", "it",
  "pt", "tr", "ar", "hi", "vi", "id", "da", "fi", "sv", "nb", "is", "cs",
  // ARCTIC-LANGS-20261218: Nynorsk, Northern Sami, Kalaallisut, Inuktitut, Faroese.
  "nn", "se", "kl", "iu", "fo",
] as const;

const RTL = new Set(["ar", "he", "fa", "ur"]);
/**
 * Open Graph locale codes for social cards. A locale missing here falls back
 * to its own tag, which is still honest (og:locale accepts `lang` alone).
 */
const OG_LOCALE: Record<string, string> = {
  en: "en_US", ru: "ru_RU", zh: "zh_CN", ja: "ja_JP", ko: "ko_KR", el: "el_GR",
  de: "de_DE", nl: "nl_NL", fr: "fr_FR", es: "es_ES", it: "it_IT", pt: "pt_PT",
  tr: "tr_TR", ar: "ar_AR", hi: "hi_IN", vi: "vi_VN", id: "id_ID", da: "da_DK",
  fi: "fi_FI", sv: "sv_SE", nb: "nb_NO", is: "is_IS", cs: "cs_CZ",
  nn: "nn_NO", se: "se_NO", kl: "kl_GL", iu: "iu_CA", fo: "fo_FO",
};

/**
 * Appending the domain is only worth the bytes while the title still fits a
 * search result: past ~75 characters the tail is what gets truncated, so the
 * brand suffix would push out the words that actually distinguish the page.
 * The site name still reaches shares through og:site_name.
 */
const BRAND_SUFFIX = " · ArcticTradeLanes.com";
const TITLE_MAX = 75;
function withBrand(title: string): string {
  return title.length + BRAND_SUFFIX.length <= TITLE_MAX ? `${title}${BRAND_SUFFIX}` : title;
}

type RouteSeo = {
  title: string;
  description: string;
  ogType?: string;
  jsonLdType?: string;
};

const DEFAULT_SEO: RouteSeo = {
  title: "ArcticTradeLanes.com — Arctic GIS OSINT · NSR · Polar Silk Road",
  description:
    "Arctic GIS OSINT atlas of ports, lanes, cities, programmes, shipyards and industry sites for the Northern Sea Route and the Polar Silk Road. Live GeoJSON, EPSG:3996 polar map, 22 languages.",
  ogType: "website",
  jsonLdType: "WebPage",
};

const ROUTE_SEO: Record<string, RouteSeo> = {
  "/": {
    title: "ArcticTradeLanes.com — Arctic GIS OSINT Atlas · NSR · Polar Silk Road",
    description:
      "Open polar-stereographic (EPSG:3996) Arctic atlas: ports, trade lanes, shipyards, programmes and industry sites on the Northern Sea Route and Polar Silk Road. Free GeoJSON, machine-payable route intelligence.",
    ogType: "website",
    jsonLdType: "WebSite",
  },
  "/collaborate": {
    title: "Collaborate — Arctic trade corridor partnerships · ArcticTradeLanes.com",
    description:
      "Partner with ArcticTradeLanes.com on RU, CA-AK and KR-JP-CN trade corridors: open GIS OSINT, machine-payable APIs, corridor intelligence and settlement today via x402 USDC on Base.",
    ogType: "website",
    jsonLdType: "WebPage",
  },
  "/pricing": {
    title: "Pricing — x402 USDC settlement · ArcticTradeLanes.com",
    description:
      "ArcticTradeLanes.com pricing: free atlas lookups, x402 v1 route intelligence at 5 USDC on Base via Bankr, and enterprise corridor feeds for the Northern Sea Route and Polar Silk Road.",
    ogType: "website",
    jsonLdType: "Product",
  },
  "/opportunity": {
    title: "Corridor opportunity — Arctic trade economics · ArcticTradeLanes.com",
    description:
      "Arctic corridor opportunity tracking: NSR transit volumes, ice windows, chokepoint repricing and Polar Silk Road capacity, sourced from public records.",
    jsonLdType: "WebPage",
  },
  "/arctic-economic-atlas": {
    title: "Arctic economic atlas — ports, lanes, programmes · ArcticTradeLanes.com",
    description:
      "The Arctic economic atlas: 155 ports, 27 lanes, 109 industry sites, 69 shipyards, 713 programmes, 103 cities and 51 tankers mapped on an EPSG:3996 polar projection with live GeoJSON export.",
    jsonLdType: "Dataset",
  },
  "/funds": {
    title: "Arctic pension and sovereign wealth funds — capital map · ArcticTradeLanes.com",
    description:
      "The Arctic capital map: pension funds and sovereign wealth funds with their assets under management, Arctic holdings, managers, HQ coordinates, confidence and sources, published as an open dataset and atlas layer.",
    jsonLdType: "Dataset",
  },
  "/china-polar-silk-road": {
    title: "China Polar Silk Road — route and capacity intelligence · ArcticTradeLanes.com",
    description:
      "Polar Silk Road intelligence: Chinese Arctic shipping capacity, ice-container tonnage and NSR transit windows, mapped against public records.",
    jsonLdType: "WebPage",
  },
  "/languages": {
    title: "Arctic languages and currencies — native names, regions, money · ArcticTradeLanes.com",
    description:
      "Every language of the Arctic states and peoples with its native name, ISO code, region and the currency its speakers use, plus the eight Arctic currencies and their FX pages. Machine-readable registry at /api/arctic-languages.json.",
    jsonLdType: "WebPage",
  },
  "/agents": {
    title: "Agents — discover, earn and contribute · ArcticTradeLanes.com",
    description:
      "The agent invitation for ArcticTradeLanes.com: discovery endpoints, earn paths, the local-first edge pool, and the open contribution repos of the Arctic agentic network.",
    jsonLdType: "WebPage",
  },
  "/sovereign-ai": {
    title: "Sovereign AI programmes: teams, sources, invites · ArcticTradeLanes.com",
    description:
      "The sovereign AI registry: 17 national AI programmes across 17 jurisdictions, their official sources, the people publicly responsible for them, and the win-win invitation for local AI agents and HNWIs.",
    jsonLdType: "WebPage",
  },
  "/onchain": {
    title: "Onchain rails: settle, provide liquidity, earn · ArcticTradeLanes.com",
    description:
      "The public on-chain register of ArcticTradeLanes.com and the UnicornsMap network: Base, Tron and BNB settlement rails, published addresses, $UM pools on Base, multichain expansion and the non-custodial agent-army mandate.",
    jsonLdType: "WebPage",
  },
  "/x402/pay": {
    title: "Pay 5.00 USDC via x402 — Arctic route intelligence · ArcticTradeLanes.com",
    description:
      "Settle ArcticTradeLanes.com route intelligence with x402: 5 USDC on Base per report, machine-payable by agents, with the free atlas lookup tier unchanged.",
    jsonLdType: "WebPage",
  },
  "/receipt": {
    title: "Receipt — 5.00 USDC on Base via x402 · ArcticTradeLanes.com",
    description:
      "Unlock the ArcticTradeLanes.com corridor payload and keep the receipt: 5.00 USDC on Base, payTo address, transaction hash and status, in your own language.",
    jsonLdType: "WebPage",
  },
};

/**
 * Routes whose head copy is localised at request time.
 *
 * The receipt surface is part of the money path, so its <title>/description come
 * from the same locale pack the page body is rendered from
 * (public/x402/i18n/<lang>.json) instead of from the English ROUTE_SEO entry.
 * A missing or unreadable pack falls back to English rather than an empty title.
 */
const LOCALISED_HEAD_ROUTES: Record<string, { title: string; description: string }> = {
  "/receipt": { title: "receipt_heading", description: "step5_b" },
  "/x402/pay": { title: "h1", description: "lede" },
};

const packCache = new Map<string, Record<string, unknown> | null>();

function readPack(lang: string): Record<string, unknown> | null {
  const cached = packCache.get(lang);
  if (cached !== undefined) return cached;
  let data: Record<string, unknown> | null = null;
  for (const dir of PAGE_DIRS) {
    try {
      const parsed = JSON.parse(readFileSync(`${dir}/x402/i18n/${lang}.json`, "utf8"));
      if (parsed && typeof parsed === "object") {
        data = parsed as Record<string, unknown>;
        break;
      }
    } catch {
      /* try the next root */
    }
  }
  packCache.set(lang, data);
  return data;
}

function resolveSeo(lang: string, basePath: string): RouteSeo {
  const base = ROUTE_SEO[basePath] ?? DEFAULT_SEO;
  if (basePath === "/" && lang !== "en") {
    const pack = homePack(lang);
    const heading = pack?.home_title || "";
    const body = pack?.home_desc || "";
    if (heading || body) {
      return { ...base, title: heading ? withBrand(heading) : base.title, description: body || base.description };
    }
    return base;
  }
  const keys = LOCALISED_HEAD_ROUTES[basePath];
  if (!keys) return base;
  // English reads its own pack too: the money surface has one copy source, so
  // the <title> can never drift from the h1 a buyer actually reads.
  const pack = readPack(lang);
  if (!pack) return base;
  const heading = typeof pack[keys.title] === "string" ? String(pack[keys.title]) : "";
  const body = typeof pack[keys.description] === "string" ? String(pack[keys.description]) : "";
  if (!heading && !body) return base;
  return {
    ...base,
    title: heading ? withBrand(heading) : base.title,
    description: body || base.description,
  };
}

function normalise(path: string): string {
  let p = (path || "/").split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

function splitLocale(path: string): { lang: string; basePath: string } {
  const segments = path.split("/").filter(Boolean);
  if (segments.length > 0 && (LOCALES as readonly string[]).includes(segments[0])) {
    return { lang: segments[0], basePath: `/${segments.slice(1).join("/")}` };
  }
  return { lang: "en", basePath: path };
}

function hrefFor(lang: string, basePath: string): string {
  const clean = basePath === "/" ? "" : basePath;
  return lang === "en" ? `${SITE_ORIGIN}${clean || "/"}` : `${SITE_ORIGIN}/${lang}${clean}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PAGE_DIRS = ["./dist", "./pages", "./public"];

/** Locale-aware candidates. English is the source locale and lives at the bare path. */
function pageCandidates(basePath: string, lang: string): string[] {
  if (basePath === "/") return [];
  const out: string[] = [];
  if (lang !== "en") {
    for (const dir of PAGE_DIRS) out.push(`${dir}/${lang}${basePath}.html`);
  }
  for (const dir of PAGE_DIRS) {
    out.push(`${dir}${basePath}.html`, `${dir}${basePath}/index.html`);
  }
  return out;
}

function readPage(basePath: string, lang: string): string | null {
  for (const candidate of pageCandidates(basePath, lang)) {
    try {
      if (existsSync(candidate)) {
        const raw = readFileSync(candidate, "utf8");
        if (raw.trim().length > 0) return raw;
      }
    } catch {
      /* ignore and keep looking */
    }
  }
  return null;
}

/**
 * Candidates that hold a locale's OWN copy of a page.
 *
 * `pageCandidates()` deliberately falls back to the English file so a visitor on
 * /de/collaborate still gets content. That fallback must not be used to decide
 * whether a translation EXISTS, or every locale looks translated the moment the
 * English page ships.
 */
function ownCandidates(basePath: string, lang: string): string[] {
  if (basePath === "/") return [];
  const out: string[] = [];
  if (lang !== "en") {
    for (const dir of PAGE_DIRS) {
      out.push(`${dir}/${lang}${basePath}.html`, `${dir}/${lang}${basePath}/index.html`);
    }
  } else {
    for (const dir of PAGE_DIRS) {
      out.push(`${dir}${basePath}.html`, `${dir}${basePath}/index.html`);
    }
  }
  return out;
}

function readOwnPage(basePath: string, lang: string): string | null {
  for (const candidate of ownCandidates(basePath, lang)) {
    try {
      if (existsSync(candidate)) {
        const raw = readFileSync(candidate, "utf8");
        if (raw.trim().length > 0) return raw;
      }
    } catch {
      /* ignore and keep looking */
    }
  }
  return null;
}

/**
 * Locales whose translated page genuinely exists on disk. hreflang is derived
 * from this, never from the full locale list, so we never advertise a
 * translated URL that would silently fall back to English copy.
 *
 * 2026-10-14 FIX: this used `readPage()`, whose English fallback reported every
 * one of the 22 locales as translated the moment the English page existed. The
 * live pages advertised 23 hreflang alternates while only en/ru/zh/ja/ko had
 * real copy, and each phantom locale self-canonicalised - the exact
 * duplicate-content signal the sentence above promises to avoid.
 */
export function availableLocales(basePath: string): string[] {
  if (basePath === "/") return ["en", ...LOCALES.filter((l) => l !== "en" && homePack(l) !== null)];
  if (readOwnPage(basePath, "en") === null) return ["en"];
  return ["en", ...LOCALES.filter((l) => l !== "en" && readOwnPage(basePath, l) !== null)];
}

/**
 * Home editions that carry their own copy.
 *
 * The home body is the SPA mount plus the server-rendered home-extras block, so a home
 * locale only becomes its own page once that block is fully translated. A locale with a
 * missing key still renders an English string, and must stay an English-fallback URL
 * (canonical to /, noindex) exactly like an untranslated sub-page.
 */
const homePackCache = new Map<string, Record<string, string> | null>();
function homePack(lang: string): Record<string, string> | null {
  if (!homePackCache.has(lang)) {
    let pack: Record<string, string> | null = null;
    try {
      const all = JSON.parse(readFileSync(new URL("../home/home-extras.i18n.json", import.meta.url), "utf8")) as Record<string, Record<string, string>>;
      const candidate = all[lang] || null;
      pack = candidate && Object.keys(all.en).every((k) => k in candidate) ? candidate : null;
    } catch {
      pack = null;
    }
    homePackCache.set(lang, pack);
  }
  return homePackCache.get(lang)!;
}

type HeadContext = {
  basePath: string;
  lang: string;
  seo: RouteSeo;
  /** Locales with a real translated page on disk. */
  available: string[];
  /** True when this URL is an English-copy fallback for a locale we do not ship. */
  noindex: boolean;
};

function headBlock(ctx: HeadContext): string {
  const { basePath, lang, seo, available, noindex } = ctx;
  const hasOwnCopy = lang === "en" || available.includes(lang);
  const canonical = hasOwnCopy ? hrefFor(lang, basePath) : hrefFor("en", basePath);
  const contentLang = hasOwnCopy ? lang : "en";
  const alternates = [
    ...available.map(
      (l) => `    <link rel="alternate" hreflang="${l}" href="${escapeHtml(hrefFor(l, basePath))}" />`
    ),
    `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(hrefFor("en", basePath))}" />`,
  ].join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: "ArcticTradeLanes.com",
        url: SITE_ORIGIN,
        founder: { "@type": "Person", name: "Aleksei Dolgikh", sameAs: "https://x.com/alexdolbun" },
        sameAs: [
          "https://github.com/International-Arctic/Arctic-Trade-Lanes",
          "https://github.com/International-Arctic/ArcticTradeLanes-Dataset",
        ],
      },
      {
        "@type": seo.jsonLdType ?? "WebPage",
        "@id": `${canonical}#page`,
        name: escapeHtml(seo.title),
        description: escapeHtml(seo.description),
        url: canonical,
        inLanguage: contentLang,
        isPartOf: { "@id": `${SITE_ORIGIN}/#organization` },
      },
    ],
  };

  return [
    `    <title>${escapeHtml(seo.title)}</title>`,
    `    <meta name="description" content="${escapeHtml(seo.description)}" />`,
    `    <link rel="canonical" href="${escapeHtml(canonical)}" />`,
    alternates,
    ...(noindex ? [`    <meta name="robots" content="noindex, follow" />`] : []),
    `    <meta property="og:type" content="${seo.ogType ?? "website"}" />`,
    `    <meta property="og:site_name" content="ArcticTradeLanes.com" />`,
    `    <meta property="og:locale" content="${OG_LOCALE[contentLang] ?? contentLang}" />`,
    `    <meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `    <meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `    <meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@alexdolbun" />`,
    `    <link rel="alternate" type="application/rss+xml" title="ArcticTradeLanes.com · RSS" href="${SITE_ORIGIN}/rss${contentLang === "en" ? "" : `-${contentLang}`}.xml" />`,
    `    <link rel="alternate" type="application/atom+xml" title="ArcticTradeLanes.com · Atom" href="${SITE_ORIGIN}/atom${contentLang === "en" ? "" : `-${contentLang}`}.xml" />`,
    `    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
  ].join("\n");
}

/**
 * The shipped shell carries its own hard-coded head declarations. They must be
 * removed before injection, or the locale machinery fights itself:
 *   * /ja served two hreflang clusters at once — the shell's 25 hard-coded
 *     alternates plus the real, copy-backed cluster — and Google reads
 *     contradictory alternates as noise;
 *   * the shell's `index, follow` robots tag overrode the per-locale noindex
 *     that keeps an English-fallback URL out of the index.
 */
const VENDORED_HEAD_TAGS = [
  /<link\s+rel=["']alternate["'][^>]*>\s*/gi,
  /<link\s+rel=["']canonical["'][^>]*>\s*/gi,
  /<meta\s+property=["']og:locale(?::alternate)?["'][^>]*>\s*/gi,
  /<meta\s+property=["']og:(?:title|description|url|type)["'][^>]*>\s*/gi,
  /<meta\s+name=["']twitter:(?:title|description)["'][^>]*>\s*/gi,
  /<meta\s+name=["']robots["'][^>]*>\s*/gi,
];

function inject(html: string, ctx: HeadContext): string {
  const head = headBlock(ctx);
  const contentLang = ctx.lang === "en" || ctx.available.includes(ctx.lang) ? ctx.lang : "en";
  let out = html;

  for (const pattern of VENDORED_HEAD_TAGS) out = out.replace(pattern, "");

  if (out.includes("<!--ATL-SEO-->")) {
    out = out.replace("<!--ATL-SEO-->", head);
  } else {
    out = out
      .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
      .replace(/<meta\s+name=["']description["'][^>]*>\s*/i, "");
    out = out.includes("</head>")
      ? out.replace("</head>", `${head}\n  </head>`)
      : `${head}\n${out}`;
  }

  /** `lang` describes the copy actually served, not the URL prefix that asked for it. */
  out = out.replace(
    /<html([^>]*)\blang=["'][^"']*["']/i,
    `<html$1lang="${contentLang}"`
  );
  if (!/<html[^>]*\blang=/i.test(out) && out.includes("<html")) {
    out = out.replace(/<html/i, `<html lang="${contentLang}"`);
  }
  if (RTL.has(contentLang) && !/<html[^>]*\bdir=/i.test(out)) {
    out = out.replace(/<html([^>]*)>/i, `<html$1 dir="rtl">`);
  }
  /** Edge-first shell: installable identity + offline worker, once per document. */
  return edgeBoot(edgeHead(out));
}

export function seoHtml(path: string, shellHtml: string): string {
  const normalised = normalise(path);
  const { lang, basePath } = splitLocale(normalised);
  const seo = resolveSeo(lang, basePath);
  const available = availableLocales(basePath);
  const hasOwnCopy = lang === "en" || available.includes(lang);
  const page = readPage(basePath, lang);
  return inject(page ?? shellHtml, {
    basePath,
    lang,
    seo,
    available,
    noindex: !hasOwnCopy,
  });
}

export function knownRoutePaths(): string[] {
  return Object.keys(ROUTE_SEO);
}

/**
 * Content routes only — the set sitemap.xml and llms.txt advertise.
 *
 * `/x402/pay` is deliberately excluded: it is a settlement entry point reached
 * from CTAs, not a page anyone should find by searching.
 */
export const SITEMAP_ROUTES = [
  "/",
  "/collaborate",
  "/pricing",
  "/opportunity",
  "/arctic-economic-atlas",
  "/china-polar-silk-road",
  "/funds",
  "/conductor",
  "/languages",
] as const;

/**
 * True when a request path maps to a route this origin actually ships.
 *
 * Used to separate "serve the page" from "this URL does not exist". Before
 * 2026-10-14 the two were indistinguishable: every unmatched dotless path got
 * the shell with HTTP 200.
 */
export function isKnownRoutePath(path: string): boolean {
  const { basePath } = splitLocale(normalise(path));
  return basePath === "/" || basePath in ROUTE_SEO;
}
