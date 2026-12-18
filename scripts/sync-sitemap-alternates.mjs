#!/usr/bin/env node
/**
 * Sync public/sitemap.xml hreflang alternates with the locale pages that
 * actually exist on disk for one base path.
 *
 * Usage: node scripts/sync-sitemap-alternates.mjs /pricing [more paths...]
 *
 * Disk truth wins: a locale is advertised only when its own page file exists
 * (dist|pages|public)/<lc><path>.html, the same rule seoMiddleware uses for
 * the <head> hreflang cluster. Idempotent: re-running changes nothing.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ORIGIN = "https://arctictradelanes.com";
const SITEMAP = "public/sitemap.xml";
const PAGE_DIRS = ["./dist", "./pages", "./public"];

const seo = readFileSync("src/api/seoMiddleware.ts", "utf8");
const locales = [...seo.match(/export const LOCALES = \[([\s\S]*?)\] as const;/)[1].matchAll(/"([a-z]{2})"/g)].map(
  (m) => m[1]
);

/* The home edition has no per-locale file: seoMiddleware.availableLocales("/")
 * advertises a locale once its home-extras pack is complete. Mirror that exact
 * rule here so the sitemap alternates and the <head> cluster cannot disagree. */
let HOME_PACKS = null;
try {
  HOME_PACKS = JSON.parse(readFileSync("src/home/home-extras.i18n.json", "utf8"));
} catch { /* no packs on disk: fall back to page files only */ }
function homePackComplete(lang) {
  if (!HOME_PACKS || !HOME_PACKS.en || !HOME_PACKS[lang]) return false;
  return Object.keys(HOME_PACKS.en).every((k) => k in HOME_PACKS[lang]);
}
function ownPage(basePath, lang) {
  if (basePath === "/" && homePackComplete(lang)) return true;
  const prefix = lang === "en" ? "" : `/${lang}`;
  return PAGE_DIRS.some((d) => existsSync(`${d}${prefix}${basePath}.html`));
}

function href(lang, basePath) {
  return `${ORIGIN}${lang === "en" ? "" : `/${lang}`}${basePath}`;
}

let xml = readFileSync(SITEMAP, "utf8");
let changed = 0;

for (const basePath of process.argv.slice(2)) {
  const available = ["en", ...locales.filter((l) => l !== "en" && ownPage(basePath, l))];
  const alternates = [
    ...available.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${href(l, basePath)}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${href("en", basePath)}"/>`,
  ].join("\n");

  const blockRe = new RegExp(
    `<url>\\s*<loc>${ORIGIN.replace(/\./g, "\\.")}(?:/[a-z]{2})?${basePath.replace(/[/.]/g, "\\$&")}</loc>[\\s\\S]*?</url>`,
    "g"
  );
  const blocks = xml.match(blockRe) || [];
  if (blocks.length === 0) {
    console.error(`no <url> block for ${basePath} in ${SITEMAP}`);
    process.exitCode = 1;
    continue;
  }

  for (const block of blocks) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)[1];
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? new Date().toISOString().slice(0, 10);
    const rebuilt = `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n  </url>`;
    if (rebuilt !== block) {
      xml = xml.replace(block, rebuilt);
      changed++;
    }
  }

  const missing = available.filter((l) => !blocks.some((b) => b.includes(`<loc>${href(l, basePath)}</loc>`)));
  if (missing.length) {
    const anchor = blocks[blocks.length - 1];
    xml = xml.replace(
      anchor,
      anchor +
        "\n" +
        missing
          .map(
            (l) =>
              `  <url>\n    <loc>${href(l, basePath)}</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n${alternates}\n  </url>`
          )
          .join("\n")
    );
    changed += missing.length;
  }
  console.log(`${basePath}: ${available.length} locales [${available.join(" ")}], ${blocks.length} blocks`);
}

if (changed) writeFileSync(SITEMAP, xml);
console.log(changed ? `updated ${SITEMAP} (${changed} changes)` : "sitemap already in sync");
