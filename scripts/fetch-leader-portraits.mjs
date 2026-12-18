#!/usr/bin/env bun
/**
 * FETCH-LEADER-PORTRAITS-20261218 -- resolve a real portrait for every named
 * fund leader from Wikipedia (exact-title page images only), download the
 * thumbnail, crop it square and write /img/faces/funds/<slug>.webp.
 *
 * Writes `portrait`, `portrait_credit` (Commons file page) and `portrait_wiki`
 * back into data/fund-leaders.json. Idempotent: an entry that already has a
 * portrait file is skipped. No generated imagery -- only published photos.
 *
 * Usage: bun scripts/fetch-leader-portraits.mjs [--force] [--limit N]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname.replace(/\/$/, "");
const LEADERS = `${ROOT}/data/fund-leaders.json`;
const OUT_DIR = `${ROOT}/public/img/faces/funds`;
const UA = "ArcticTradeLanes-funds-map/1.0 (public-data portrait lookup; contact alexdollbun@gmail.com)";
const force = process.argv.includes("--force");
const limitArg = process.argv.indexOf("--limit");
const limit = limitArg > -1 ? Number(process.argv[limitArg + 1]) || Infinity : Infinity;

const WIKI_BY_COUNTRY = {
  Norway: ["no", "en"], Sweden: ["sv", "en"], Finland: ["fi", "en"], Denmark: ["da", "en"],
  Iceland: ["is", "en"], Russia: ["ru", "en"], Japan: ["ja", "en"], China: ["zh", "en"],
  "South Korea": ["ko", "en"], "Korea, South": ["ko", "en"], Canada: ["en", "fr"], "United States": ["en"],
  USA: ["en"], US: ["en"], Greenland: ["kl", "da", "en"], Netherlands: ["nl", "en"], Germany: ["de", "en"],
  Poland: ["pl", "en"], Estonia: ["et", "en"], Latvia: ["lv", "en"], Lithuania: ["lt", "en"],
  India: ["hi", "en"], Singapore: ["en"], "Hong Kong": ["zh", "en"], Switzerland: ["de", "en"],
  "United Kingdom": ["en"], UK: ["en"], Ireland: ["en"], Italy: ["it", "en"], Spain: ["es", "en"],
  France: ["fr", "en"], Portugal: ["pt", "en"], Greece: ["el", "en"], Turkey: ["tr", "en"],
  Kazakhstan: ["kk", "ru", "en"], Azerbaijan: ["az", "en"], Ukraine: ["uk", "en"],
  "United Arab Emirates": ["ar", "en"], UAE: ["ar", "en"], "Saudi Arabia": ["ar", "en"],
  Qatar: ["ar", "en"], Kuwait: ["ar", "en"], Bahrain: ["ar", "en"], Oman: ["ar", "en"],
};

function slugify(str) {
  const CYR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"kh",ц:"ts",ч:"ch",ш:"sh",щ:"shch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
  const SPECIAL = { ø:"o", æ:"ae", œ:"oe", ß:"ss", ł:"l", đ:"d", ð:"d", þ:"th", ı:"i", å:"a", ä:"a", ö:"o", ü:"u", é:"e", è:"e", ê:"e", á:"a", í:"i", ó:"o", ú:"u", ñ:"n", ç:"c", ș:"s", ț:"t", ě:"e", ř:"r", ž:"z", š:"s", č:"c" };
  let s = String(str).toLowerCase();
  s = [...s].map((c) => CYR[c] ?? SPECIAL[c] ?? c).join("");
  return s.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function pageImage(wiki, title) {
  const q = new URLSearchParams({
    action: "query", format: "json", origin: "*", prop: "pageimages",
    piprop: "thumbnail|name", pithumbsize: "400", titles: title, redirects: "1",
  });
  const res = await fetch(`https://${wiki}.wikipedia.org/w/api.php?${q}`, { headers: { "user-agent": UA } });
  if (!res.ok) return null;
  const j = await res.json();
  const pages = j?.query?.pages || {};
  for (const p of Object.values(pages)) {
    if (p.thumbnail?.source) {
      const file = p.pageimage ? String(p.pageimage).replace(/ /g, "_") : "";
      return {
        src: p.thumbnail.source,
        title: p.title,
        page: `https://${wiki}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
        file: file ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` : "",
      };
    }
  }
  return null;
}

function toWebp(srcFile, outFile) {
  execFileSync("convert", [srcFile, "-auto-orient", "-resize", "112x112^", "-gravity", "north", "-extent", "112x112", "-quality", "82", outFile]);
}

const doc = JSON.parse(readFileSync(LEADERS, "utf8"));
mkdirSync(OUT_DIR, { recursive: true });
let done = 0, found = 0, tried = 0;
const tmp = "/tmp/leader-portrait-src";
for (const e of doc.entries) {
  if (tried >= limit) break;
  const slug = slugify(e.name);
  const out = `${OUT_DIR}/${slug}.webp`;
  if (!force && e.portrait && existsSync(`${ROOT}/public${e.portrait}`)) { done++; continue; }
  if (existsSync(out) && !force) { e.portrait = `/img/faces/funds/${slug}.webp`; found++; continue; }
  tried++;
  const wikis = WIKI_BY_COUNTRY[e.country] || ["en"];
  let hit = null;
  for (const w of [...new Set(wikis)]) {
    try { hit = await pageImage(w, e.name); } catch { hit = null; }
    if (hit) break;
    await new Promise((r) => setTimeout(r, 120));
  }
  if (!hit) { console.log(`  -- ${e.name} (${e.country}) no exact-title portrait`); continue; }
  try {
    const res = await fetch(hit.src, { headers: { "user-agent": UA } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const srcExt = (hit.src.match(/\.(jpe?g|png|webp|gif)(?:$|\?)/i) || [, "jpg"])[1].toLowerCase();
    writeFileSync(`${tmp}.${srcExt}`, buf);
    toWebp(`${tmp}.${srcExt}`, out);
    unlinkSync(`${tmp}.${srcExt}`);
    e.portrait = `/img/faces/funds/${slug}.webp`;
    e.portrait_credit = hit.file || hit.page;
    e.portrait_wiki = hit.page;
    found++;
    console.log(`  ok ${e.name} -> ${hit.title} (${wUsed(hit)})`);
  } catch (err) {
    console.log(`  !! ${e.name}: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 150));
}
function wUsed(hit) { return hit.page.includes("wikipedia.org") ? new URL(hit.page).host.split(".")[0] : "wiki"; }
doc.portraits = doc.entries.filter((e) => e.portrait).length;
writeFileSync(LEADERS, JSON.stringify(doc, null, 2) + "\n");
console.log(`portraits: ${doc.portraits}/${doc.entries.length} (already had ${done}, newly resolved ${found})`);
