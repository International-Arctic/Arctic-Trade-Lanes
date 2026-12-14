#!/usr/bin/env node
/**
 * build-locale-pages (2026-12-12) -- one page, many languages, from plain JSON.
 *
 * A page is defined once in i18n/pages/<slug>.json:
 *   { "source": "public/<slug>.html",
 *     "snips": [ { "key": "h1", "match": "<h1>English...</h1>" }, ... ] }
 * and each translation is i18n/pages/<slug>/<lang>.json: { "h1": "<h1>...</h1>", ... }.
 *
 * For every translation file this script:
 *   1. requires every key, and requires each English snippet to occur exactly once
 *      in the source body (a drifted source fails loudly instead of half-applying),
 *   2. swaps the snippets,
 *   3. sets <html lang> (+ dir=rtl for RTL locales),
 *   4. rewrites the page's own routes (def.localize, e.g. ["/", "/collaborate"])
 *      to the locale prefix ("/de", "/de/collaborate"); assets and API paths
 *      such as /atlas/*.geojson stay unprefixed because they only exist once,
 *   5. writes public/<lang>/<slug>.html.
 *
 * The hreflang cluster, canonical and sitemap entries are NOT written here:
 * seoMiddleware derives hreflang from the files that exist on disk, and
 * scripts/sync-sitemap-alternates.mjs syncs the sitemap to the same truth.
 *
 * Usage: node scripts/build-locale-pages.mjs [slug ...]   (default: every page)
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES_DIR = join(ROOT, "i18n", "pages");
const RTL = new Set(["ar", "he", "fa", "ur"]);

function build(slug) {
  const def = JSON.parse(readFileSync(join(PAGES_DIR, `${slug}.json`), "utf8"));
  const source = readFileSync(join(ROOT, def.source), "utf8");
  const bodyStart = source.indexOf("<body>");
  const bodyEnd = source.indexOf("</body>");
  if (bodyStart < 0 || bodyEnd < 0) throw new Error(`${def.source}: no <body>`);
  const head = source.slice(0, bodyStart);
  const body = source.slice(bodyStart, bodyEnd);

  const langDir = join(PAGES_DIR, slug);
  if (!existsSync(langDir)) return [];
  const done = [];
  for (const file of readdirSync(langDir).filter((f) => f.endsWith(".json")).sort()) {
    const lang = file.slice(0, -5);
    const pack = JSON.parse(readFileSync(join(langDir, file), "utf8"));
    let out = body;
    const problems = [];
    for (const { key, match } of def.snips) {
      if (!(key in pack)) { problems.push(`${key}:missing`); continue; }
      const n = out.split(match).length - 1;
      if (n !== 1) { problems.push(`${key}:found${n}`); continue; }
      out = out.replace(match, pack[key]);
    }
    if (problems.length) {
      console.error(`${slug}/${lang} SKIP ${problems.join(", ")}`);
      process.exitCode = 1;
      continue;
    }
    if (lang !== "en") {
      for (const path of def.localize || []) {      // EN-ONLY annexes (procurement text) are official English only: drop them from localized bodies.
      out = out.replace(/<!--EN-ONLY-->[\s\S]*?<!--\/EN-ONLY-->/g, "");
        const to = path === "/" ? `/${lang}` : `/${lang}${path}`;
        out = out.split(`href="${path}"`).join(`href="${to}"`);
      }
    }
    const html =
      head.replace(/<html lang="en">/, `<html lang="${lang}"${RTL.has(lang) ? ' dir="rtl"' : ""}>`) +
      out +
      "</body>\n</html>\n";
    const dir = join(ROOT, "public", lang);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${slug}.html`), html);
    done.push(`${lang}:${html.length}`);
  }
  return done;
}

const slugs = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(PAGES_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
for (const slug of slugs) console.log(slug, build(slug).join(" ") || "no translations");
