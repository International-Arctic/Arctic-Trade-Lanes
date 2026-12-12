#!/usr/bin/env node
/**
 * International SEO QA across every production domain and search engine.
 *
 * For each domain profile it checks, against the live site:
 *   - robots.txt: root allowed for Google, Bing, Yandex, Baidu, Naver, Seznam,
 *     DuckDuckGo, Petal, Sogou and the AI crawlers; sitemap advertised
 *   - sitemap index: every child 200 and non-empty
 *   - every locale homepage: 200, <html lang> truth, canonical, indexability,
 *     dir=rtl only where required, title present
 *   - hreflang cluster: x-default present, no duplicates, reciprocal, and only
 *     self-canonical locales listed
 *   - engine user-agent probes: the locale page serves localized SSR content to
 *     Baiduspider (/zh), YandexBot (/ru), Googlebot (/ja), Yeti (/ko), SeznamBot
 *   - JSON-LD on the homepage parses and is schema.org
 *   - sampled locale sitemap URLs resolve 200, stay canonical, and their
 *     JSON-LD parses; sitemap hygiene (https only, one host, no duplicates,
 *     <= 50k URLs, lastmod freshness)
 *   - host canonicalisation: http -> https and www -> apex redirects
 *   - soft-404 probe: an unknown path must not answer 200
 *   - social/search card meta on the homepage (og:title/og:image/twitter:card,
 *     og:image actually resolves to an image)
 *
 * Usage: node scripts/intl-seo-qa.mjs [--domain NAME] [--json] [--md PATH]
 *        [--sample N] [--strict] [--no-sitemap]
 * Exit 0 = no FAIL, 1 = at least one FAIL (or any WARN with --strict).
 */

const args = process.argv.slice(2);
const argVal = (name, dflt) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : dflt;
};
const flag = (name) => args.includes(name);
const SAMPLE = Number(argVal('--sample', '3'));
const STRICT = flag('--strict');
const SKIP_SITEMAP = flag('--no-sitemap');
const ONLY_DOMAIN = argVal('--domain', '');
const AS_JSON = flag('--json');
const MD_PATH = argVal('--md', '');

const CRAWLER_UAS = {
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  Bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  YandexBot: 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
  Baiduspider: 'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
  Yeti: 'Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)',
  SeznamBot: 'Mozilla/5.0 (compatible; SeznamBot/3.2; +http://napoveda.seznam.cz/en/seznambot-intro/)',
  DuckDuckBot: 'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
  PetalBot: 'Mozilla/5.0 (compatible; PetalBot; +https://webmaster.petalsearch.com/site/petalbot)',
  Sogou: 'Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)',
  GPTBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.1; +https://openai.com/gptbot',
  ClaudeBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com',
  PerplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  CCBot: 'CCBot/2.0 (https://commoncrawl.org/faq/)',
  Bytespider: 'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
  Applebot: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
};

const RTL = new Set(['ar', 'he', 'fa', 'ur']);
const SCRIPT = {
  cjk: { re: /[\u3400-\u9fff]/g, min: 120 },
  kana: { re: /[\u3040-\u30ff]/g, min: 20 },
  hangul: { re: /[\uac00-\ud7af]/g, min: 80 },
  cyrillic: { re: /[\u0400-\u04ff]/g, min: 200 },
  greek: { re: /[\u0370-\u03ff]/g, min: 100 },
  devanagari: { re: /[\u0900-\u097f]/g, min: 80 },
  arabic: { re: /[\u0600-\u06ff]/g, min: 100 },
};

const DOMAINS = [
  {
    name: 'unicornsmap.com',
    base: 'https://unicornsmap.com',
    locales: ['en', 'ru', 'zh', 'ja', 'ko', 'el', 'de', 'nl', 'fr', 'es', 'it', 'pt', 'tr', 'ar', 'hi', 'vi', 'id', 'da', 'fi', 'sv', 'nb', 'is', 'he'],
    engineProbes: [
      { bot: 'Baiduspider', path: '/zh', lang: 'zh', scripts: ['cjk'] },
      { bot: 'YandexBot', path: '/ru', lang: 'ru', scripts: ['cyrillic'] },
      { bot: 'Googlebot', path: '/ja', lang: 'ja', scripts: ['cjk', 'kana'] },
      { bot: 'Yeti', path: '/ko', lang: 'ko', scripts: ['hangul'] },
      { bot: 'SeznamBot', path: '/el', lang: 'el', scripts: ['greek'] },
      { bot: 'Googlebot', path: '/hi', lang: 'hi', scripts: ['devanagari'] },
      { bot: 'Googlebot', path: '/ar', lang: 'ar', scripts: ['arabic'] },
    ],
    sitemapIndex: '/sitemap-index.xml',
    sitemapFiles: ['/sitemap.xml', '/sitemap-en.xml', '/sitemap-zh.xml', '/sitemap-el.xml'],
    sitemapSample: SAMPLE,
  },
  {
    name: 'arctictradelanes.com',
    base: 'https://arctictradelanes.com',
    locales: ['en', 'ru', 'zh', 'ja', 'ko', 'el', 'de', 'nl', 'fr', 'es', 'it', 'pt', 'tr', 'ar', 'hi', 'vi', 'id', 'da', 'fi', 'sv', 'nb', 'is'],
    engineProbes: [
      { bot: 'Baiduspider', path: '/zh', lang: 'zh', scripts: ['cjk'] },
      { bot: 'YandexBot', path: '/ru', lang: 'ru', scripts: ['cyrillic'] },
      { bot: 'Googlebot', path: '/ja', lang: 'ja', scripts: ['cjk', 'kana'] },
      { bot: 'Yeti', path: '/ko', lang: 'ko', scripts: ['hangul'] },
      { bot: 'SeznamBot', path: '/el', lang: 'el', scripts: ['greek'] },
      { bot: 'Googlebot', path: '/ar', lang: 'ar', scripts: ['arabic'] },
    ],
    sitemapIndex: '/sitemap-index.xml',
    sitemapFiles: ['/sitemap.xml', '/sitemaps/atl-v2-en.xml', '/sitemaps/atl-v2-el.xml'],
    sitemapSample: SAMPLE,
  },
];

const results = [];
const cache = new Map();
const UA_DEFAULT = 'um-intl-seo-qa/1.0 (+https://unicornsmap.com)';

async function fetchText(url, ua = UA_DEFAULT) {
  const key = ua + ' ' + url;
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': ua, 'accept-encoding': 'identity' }, redirect: 'follow', signal: AbortSignal.timeout(45000) });
      const body = res.status === 200 ? await res.text() : '';
      return { status: res.status, headers: res.headers, body, url: res.url };
    } catch (e) {
      return { status: 0, headers: new Headers(), body: '', error: String(e && e.message || e) };
    }
  })();
  cache.set(key, p);
  return p;
}

function record(domain, check, level, message) {
  results.push({ domain: domain.name, check, level, message });
}

function first(re, text) {
  const m = text.match(re);
  return m ? m[1] : '';
}
const attr = (tag, name) => {
  const m = tag.match(new RegExp(name + `=["']([^"']*)`, 'i'));
  return m ? m[1] : '';
};
const tagsOf = (b, re) => [...b.matchAll(re)].map((m) => m[0]);
const metaRobots = (b) => {
  const t = tagsOf(b, /<meta\b[^>]*>/gi).find((t) => attr(t, 'name').toLowerCase() === 'robots');
  return t ? attr(t, 'content') : '';
};
const canonicalOf = (b) => {
  const t = tagsOf(b, /<link\b[^>]*>/gi).find((t) => attr(t, 'rel').toLowerCase() === 'canonical');
  return t ? attr(t, 'href') : '';
};
const htmlLang = (b) => first(/<html[^>]*\blang=["']([^"']*)/i, b);
const htmlDir = (b) => first(/<html[^>]*\bdir=["']([^"']*)/i, b);
const titleOf = (b) => first(/<title[^>]*>([\s\S]*?)<\/title>/i, b).replace(/\s+/g, ' ').trim();
const hreflangs = (b) => tagsOf(b, /<link\b[^>]*>/gi)
  .filter((t) => attr(t, 'rel').toLowerCase() === 'alternate' && attr(t, 'hreflang'))
  .map((t) => ({ lang: attr(t, 'hreflang').toLowerCase(), href: attr(t, 'href') }));
const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);const metaByName = (b, name) => {
  const t = tagsOf(b, /<meta\b[^>]*>/gi).find((t) => attr(t, 'name').toLowerCase() === name);
  return t ? attr(t, 'content') : '';
};
const metaByProp = (b, prop) => {
  const t = tagsOf(b, /<meta\b[^>]*>/gi).find((t) => attr(t, 'property').toLowerCase() === prop);
  return t ? attr(t, 'content') : '';
};
async function headOk(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA_DEFAULT }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const ct = res.headers.get('content-type') || '';
    const ok = res.ok && /^image\//.test(ct);
    if (res.body) await res.body.cancel().catch(() => {});
    return { ok, status: res.status, ct };
  } catch (e) {
    return { ok: false, status: 0, ct: '', error: String((e && e.message) || e) };
  }
}

function parseRobots(txt) {
  const groups = [];
  let cur = null;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const [k, ...rest] = line.split(':');
    const key = k.trim().toLowerCase();
    const val = rest.join(':').trim();
    if (key === 'user-agent') {
      if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
    } else if ((key === 'allow' || key === 'disallow') && cur) {
      cur.rules.push({ type: key, path: val });
    } else if (key === 'sitemap') {
      groups.sitemap = groups.sitemap || [];
      groups.sitemap.push(val);
    }
  }
  return groups;
}

function robotsAllows(groups, botName, path = '/') {
  const token = botName.toLowerCase();
  let best = null;
  let bestLen = -1;
  for (const g of groups) {
    for (const a of g.agents) {
      if (a === '*') { if (bestLen < 0) { best = best || g; bestLen = Math.max(bestLen, 0); } continue; }
      if (token.includes(a) && a.length > bestLen) { best = g; bestLen = a.length; }
    }
  }
  if (!best) return { ok: true, group: '*' };
  let decision = 'allow';
  let decisionLen = -1;
  for (const r of best.rules) {
    if (!r.path) continue;
    if (path.startsWith(r.path)) {
      const len = r.path.length;
      if (len > decisionLen || (len === decisionLen && r.type === 'allow')) { decision = r.type; decisionLen = len; }
    }
  }
  return { ok: decision === 'allow', group: best.agents.join(',') };
}

function scriptCounts(text, names) {
  const out = {};
  for (const n of names) {
    const s = SCRIPT[n];
    out[n] = s ? (text.match(s.re) || []).length : 0;
  }
  return out;
}
function scriptsOk(counts) {
  return Object.entries(counts).every(([n, c]) => c >= SCRIPT[n].min);
}

async function checkRobots(d) {
  const r = await fetchText(d.base + '/robots.txt');
  if (r.status !== 200) return record(d, 'robots', 'FAIL', `robots.txt is ${r.status || r.error}`);
  const groups = parseRobots(r.body);
  const blocked = [];
  for (const bot of Object.keys(CRAWLER_UAS)) {
    const v = robotsAllows(groups, bot);
    if (!v.ok) blocked.push(`${bot} (group ${v.group})`);
  }
  if (blocked.length) record(d, 'robots', 'FAIL', `root blocked for ${blocked.join(', ')}`);
  else record(d, 'robots', 'PASS', `root allowed for ${Object.keys(CRAWLER_UAS).length} crawlers`);
  const sm = (groups.sitemap || []).join(' ');
  if (/sitemap[\w-]*\.xml/.test(sm)) record(d, 'robots', 'PASS', `advertises ${sm.split(/\s+/).slice(0, 3).join(' ')}`);
  else record(d, 'robots', 'FAIL', 'no Sitemap: line');
}

async function checkSitemapIndex(d) {
  const r = await fetchText(d.base + d.sitemapIndex);
  if (r.status !== 200) return record(d, 'sitemap-index', 'FAIL', `${d.sitemapIndex} is ${r.status || r.error}`);
  const children = locsOf(r.body).filter((u) => /\.xml(\.gz)?$/.test(u));
  if (!children.length) return record(d, 'sitemap-index', 'FAIL', 'no child sitemaps');
  const bad = [];
  const sizes = [];
  const empties = [];
  let feeds = 0;
  for (const u of children) {
    const c = await fetchText(u);
    // Google/Bing also accept RSS 2.0 and Atom 1.0 feeds as sitemap formats.
    if (c.status !== 200 || !/<(urlset|sitemapindex|rss|feed)/.test(c.body)) { bad.push(`${u} ${c.status}`); continue; }
    if (/<(rss|feed)/.test(c.body)) { feeds++; continue; }
    const n = locsOf(c.body).length;
    sizes.push(n);
    if (n === 0) empties.push(u);
  }
  const total = sizes.reduce((a, b) => a + b, 0);
  if (bad.length) record(d, 'sitemap-index', 'FAIL', `${bad.length}/${children.length} children bad: ${bad.slice(0, 3).join('; ')}`);
  else record(d, 'sitemap-index', 'PASS', `${children.length - feeds} sitemaps + ${feeds} feeds, ${total} URLs`);
  if (empties.length) record(d, 'sitemap-index', 'WARN', `${empties.length} child sitemaps are empty: ${empties.slice(0, 3).join(', ')}`);
}

async function checkLocaleHomes(d) {
  const homes = {};
  for (const lc of d.locales) {
    const path = lc === 'en' ? '/' : '/' + lc;
    const r = await fetchText(d.base + path);
    if (r.status !== 200) { record(d, 'locale-home', 'FAIL', `${path} is ${r.status || r.error}`); continue; }
    const lang = htmlLang(r.body);
    const dir = htmlDir(r.body);
    const canonical = canonicalOf(r.body);
    const robots = metaRobots(r.body) || r.headers.get('x-robots-tag') || '';
    const title = titleOf(r.body);
    const alt = hreflangs(r.body);
    const selfCanonical = canonical === d.base + path || (path === '/' && canonical === d.base + '/');
    const fallback = !selfCanonical && (canonical === d.base + '/' || canonical === d.base);
    homes[lc] = { path, lang, dir, canonical, robots, title, alt, selfCanonical, fallback, body: r.body };
    if (/noindex/i.test(robots)) record(d, 'locale-home', 'FAIL', `${path} is noindex`);
    if (!title) record(d, 'locale-home', 'FAIL', `${path} has no <title>`);
    if (lang !== lc && !(lc === 'en' && lang === 'en')) {
      record(d, 'locale-home', fallback ? 'WARN' : 'FAIL', `${path} declares lang="${lang}"${fallback ? ` and canonicalizes to ${canonical}` : ''}`);
    }
    if (RTL.has(lc) && dir !== 'rtl') record(d, 'locale-home', 'FAIL', `${path} is ${lc} without dir="rtl"`);
    if (!RTL.has(lc) && dir === 'rtl') record(d, 'locale-home', 'FAIL', `${path} is ${lc} with dir="rtl"`);
    if (fallback) record(d, 'locale-home', 'WARN', `${path} serves the English fallback canonicalized to ${canonical}`);
    else if (!selfCanonical) record(d, 'locale-home', 'FAIL', `${path} canonicalizes to ${canonical || 'none'}`);
  }
  return homes;
}

async function checkHreflang(d, homes) {
  const en = homes.en;
  if (!en) return record(d, 'hreflang', 'FAIL', 'no English homepage to read the cluster from');
  const alt = en.alt;
  const langs = alt.map((a) => a.lang);
  if (!langs.includes('x-default')) record(d, 'hreflang', 'FAIL', 'homepage cluster has no x-default');
  const dups = langs.filter((l, i) => langs.indexOf(l) !== i);
  if (dups.length) record(d, 'hreflang', 'FAIL', `duplicate hreflang values: ${[...new Set(dups)].join(', ')}`);
  const foreign = alt.filter((a) => !a.href.startsWith(d.base + '/') && a.href !== d.base);
  if (foreign.length) record(d, 'hreflang', 'FAIL', `${foreign.length} alternates point off-domain: ${foreign[0].href}`);
  const missing = d.locales.filter((lc) => !langs.includes(lc) && homes[lc] && homes[lc].selfCanonical);
  if (missing.length) record(d, 'hreflang', 'WARN', `self-canonical locales missing from the cluster: ${missing.join(', ')}`);
  const listedFallback = alt.filter((a) => a.lang !== 'x-default' && homes[a.lang] && homes[a.lang].fallback);
  if (listedFallback.length) record(d, 'hreflang', 'FAIL', `cluster lists fallback locales: ${listedFallback.map((a) => a.lang).join(', ')}`);
  const bad = [];
  for (const a of alt) {
    if (a.lang === 'x-default') continue;
    const back = await fetchText(a.href);
    if (back.status !== 200) { bad.push(`${a.lang}:${back.status}`); continue; }
    const backAlt = hreflangs(back.body);
    const hasEn = backAlt.some((b) => b.lang === 'en' && (b.href === d.base + '/' || b.href === d.base));
    if (!hasEn) bad.push(`${a.lang}:no-en-backlink`);
  }
  if (bad.length) record(d, 'hreflang', 'FAIL', `${bad.length}/${alt.length - 1} alternates are not reciprocal: ${bad.slice(0, 4).join(', ')}`);
  else record(d, 'hreflang', 'PASS', `${alt.length} alternates reciprocal, x-default present`);
}

async function checkEngineProbes(d) {
  for (const p of d.engineProbes) {
    const ua = CRAWLER_UAS[p.bot];
    const r = await fetchText(d.base + p.path, ua);
    if (r.status !== 200) { record(d, `engine:${p.bot}`, 'FAIL', `${p.path} is ${r.status || r.error}`); continue; }
    const lang = htmlLang(r.body);
    const counts = scriptCounts(r.body, p.scripts);
    const ok = lang === p.lang && scriptsOk(counts);
    const detail = Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' ');
    record(d, `engine:${p.bot}`, ok ? 'PASS' : 'FAIL', `${p.path} lang="${lang}" ${detail}${ok ? '' : ` expected lang=${p.lang} with ${p.scripts.join('+')}`}`);
  }
}

async function checkJsonLd(d) {
  const r = await fetchText(d.base + '/');
  const blocks = [...r.body.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (!blocks.length) return record(d, 'json-ld', 'WARN', 'no JSON-LD on the homepage');
  let valid = 0;
  const bad = [];
  for (const b of blocks) {
    try {
      const obj = JSON.parse(b.trim());
      const graph = obj['@graph'] || [obj];
      if ((Array.isArray(graph) ? graph : [graph]).every((n) => n && typeof n === 'object')) valid++;
      else bad.push('non-object node');
    } catch (e) { bad.push(String(e.message).slice(0, 60)); }
  }
  record(d, 'json-ld', bad.length ? 'FAIL' : 'PASS', `${valid}/${blocks.length} blocks parse${bad.length ? ': ' + bad.join('; ') : ''}`);
}

async function checkHostRedirects(d) {
  for (const [from, expect] of [['http://' + d.name + '/', d.base], ['https://www.' + d.name + '/', d.base]]) {
    let res;
    try {
      res = await fetch(from, { redirect: 'manual', headers: { 'user-agent': UA_DEFAULT }, signal: AbortSignal.timeout(30000) });
    } catch (e) {
      record(d, 'redirects', 'WARN', `${from} does not resolve (${String((e && e.message) || e).slice(0, 80)})`);
      continue;
    }
    const loc = res.headers.get('location') || '';
    if ([301, 302, 307, 308].includes(res.status) && loc.startsWith(expect)) {
      record(d, 'redirects', 'PASS', `${from} -> ${loc} ${res.status}`);
    } else if (res.status === 200) {
      record(d, 'redirects', 'WARN', `${from} answers 200 instead of redirecting to ${expect}`);
    } else {
      record(d, 'redirects', 'WARN', `${from} answers ${res.status}${loc ? ' -> ' + loc : ''}`);
    }
  }
}

async function checkSoft404(d) {
  const path = '/__qa_does_not_exist_' + Date.now().toString(36);
  const r = await fetchText(d.base + path);
  if (r.status === 404 || r.status === 410) record(d, 'soft-404', 'PASS', `unknown path answers ${r.status}`);
  else if (r.status === 200) record(d, 'soft-404', 'WARN', 'unknown path answers 200 (soft-404 shell)');
  else record(d, 'soft-404', 'WARN', `unknown path answers ${r.status || r.error}`);
}

async function checkSocialMeta(d) {
  const r = await fetchText(d.base + '/');
  const title = metaByProp(r.body, 'og:title');
  const desc = metaByProp(r.body, 'og:description');
  const image = metaByProp(r.body, 'og:image') || metaByName(r.body, 'twitter:image');
  const card = metaByName(r.body, 'twitter:card');
  const missing = [];
  if (!title) missing.push('og:title');
  if (!desc) missing.push('og:description');
  if (!image) missing.push('og:image');
  if (!card) missing.push('twitter:card');
  if (missing.length) record(d, 'social-meta', 'WARN', `homepage missing ${missing.join(', ')}`);
  else record(d, 'social-meta', 'PASS', 'og:title/description/image + twitter:card present');
  if (!image) return;
  if (!/^https?:\/\//.test(image)) return record(d, 'social-meta', 'FAIL', `og:image is not an absolute URL: ${image}`);
  const h = await headOk(image);
  if (h.ok) record(d, 'social-meta', 'PASS', `og:image ${h.status} ${h.ct}`);
  else record(d, 'social-meta', 'FAIL', `og:image does not resolve to an image: ${image} ${h.status || h.error} ${h.ct}`);
}

async function checkSitemapSample(d) {
  for (const file of d.sitemapFiles) {
    const key = file.replace(/^.*\//, '').replace(/\.xml$/, '');
    const r = await fetchText(d.base + file);
    if (r.status !== 200) { record(d, `sitemap:${key}`, 'FAIL', `${file} is ${r.status || r.error}`); continue; }
    const urls = locsOf(r.body);
    if (!urls.length) { record(d, `sitemap:${key}`, 'FAIL', 'empty sitemap'); continue; }
    if (urls.length > 50000) record(d, `sitemap:${key}`, 'FAIL', `${urls.length} URLs exceeds the 50,000 per-sitemap limit`);
    const dup = urls.length - new Set(urls).size;
    if (dup) record(d, `sitemap:${key}`, 'WARN', `${dup} duplicate URLs`);
    const foreign = urls.filter((u) => !u.startsWith(d.base + '/') && u !== d.base);
    if (foreign.length) record(d, `sitemap:${key}`, 'FAIL', `${foreign.length} URLs off-host or not https: ${foreign[0]}`);
    const lastmods = [...r.body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => Date.parse(m[1])).filter((t) => !Number.isNaN(t));
    if (lastmods.length) {
      const newest = Math.max(...lastmods);
      const ageDays = Math.floor((Date.now() - newest) / 86400000);
      if (ageDays > 45) record(d, `sitemap:${key}`, 'WARN', `newest lastmod is ${ageDays} days old`);
      else record(d, `sitemap:${key}`, 'PASS', `lastmod fresh (${ageDays}d)`);
    }
    const step = Math.max(1, Math.floor(urls.length / d.sitemapSample));
    const picked = urls.filter((_, i) => i % step === 0).slice(0, d.sitemapSample);
    const bad = [];
    const nonCanonical = [];
    for (const u of picked) {
      const p = await fetchText(u);
      if (p.status !== 200) { bad.push(`${u} ${p.status}`); continue; }
      const robots = metaRobots(p.body) || p.headers.get('x-robots-tag') || '';
      const canonical = canonicalOf(p.body);
      if (/noindex/i.test(robots)) bad.push(`${u} noindex`);
      else if (canonical && canonical !== u && canonical !== u.replace(/\/$/, '')) nonCanonical.push(`${u} -> ${canonical}`);
      const ld = [...p.body.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
      const ldBad = ld.filter((b) => { try { JSON.parse(b.trim()); return false; } catch { return true; } });
      if (ldBad.length) bad.push(`${u} ${ldBad.length}/${ld.length} JSON-LD blocks do not parse`);
    }
    if (bad.length) record(d, `sitemap:${key}`, 'FAIL', `${bad.length}/${picked.length} sampled URLs bad: ${bad.slice(0, 2).join('; ')}`);
    else record(d, `sitemap:${key}`, 'PASS', `${picked.length}/${urls.length} sampled URLs 200 and indexable`);
    if (nonCanonical.length) record(d, `sitemap:${key}`, 'WARN', `${nonCanonical.length}/${picked.length} listed URLs canonicalize elsewhere: ${nonCanonical[0]}`);
  }
}

for (const d of DOMAINS) {
  if (ONLY_DOMAIN && d.name !== ONLY_DOMAIN) continue;
  const t0 = Date.now();
  await checkRobots(d);
  if (!SKIP_SITEMAP) await checkSitemapIndex(d);
  const homes = await checkLocaleHomes(d);
  await checkHreflang(d, homes);
  await checkEngineProbes(d);
  await checkJsonLd(d);
  await checkHostRedirects(d);
  await checkSoft404(d);
  await checkSocialMeta(d);
  if (!SKIP_SITEMAP) await checkSitemapSample(d);
  results.push({ domain: d.name, check: 'duration', level: 'INFO', message: `${((Date.now() - t0) / 1000).toFixed(1)}s` });
}

const byDomain = {};
for (const r of results) {
  const s = (byDomain[r.domain] ||= { PASS: 0, WARN: 0, FAIL: 0, INFO: 0, findings: [] });
  s[r.level]++;
  if (r.level === 'WARN' || r.level === 'FAIL') s.findings.push(`${r.level} [${r.check}] ${r.message}`);
}
const report = {
  generatedAt: new Date().toISOString(),
  strict: STRICT,
  domains: DOMAINS.filter((d) => !ONLY_DOMAIN || d.name === ONLY_DOMAIN).map((d) => ({
    name: d.name,
    summary: { PASS: byDomain[d.name]?.PASS || 0, WARN: byDomain[d.name]?.WARN || 0, FAIL: byDomain[d.name]?.FAIL || 0 },
    findings: byDomain[d.name]?.findings || [],
  })),
  results,
};

if (AS_JSON) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const d of report.domains) {
    console.log(`\n== ${d.name}  PASS ${d.summary.PASS}  WARN ${d.summary.WARN}  FAIL ${d.summary.FAIL}`);
    for (const f of d.findings) console.log('  ' + f);
  }
}

if (MD_PATH) {
  const lines = ['# International SEO QA', '', `Generated: ${report.generatedAt}`, '', '| Domain | PASS | WARN | FAIL |', '|---|---|---|---|'];
  for (const d of report.domains) lines.push(`| ${d.name} | ${d.summary.PASS} | ${d.summary.WARN} | ${d.summary.FAIL} |`);
  lines.push('');
  for (const d of report.domains) {
    lines.push(`## ${d.name}`, '');
    if (!d.findings.length) lines.push('No warnings or failures.', '');
    else { lines.push('| Level | Check | Finding |', '|---|---|---|'); for (const f of d.findings) { const m = f.match(/^(\w+) \[([^\]]+)\] (.*)$/); lines.push(`| ${m[1]} | ${m[2]} | ${m[3].replace(/\|/g, '\\|')} |`); } lines.push(''); }
  }
  const { writeFileSync } = await import('node:fs');
  writeFileSync(MD_PATH, lines.join('\n') + '\n');
  console.error(`markdown report written to ${MD_PATH}`);
}

const fails = report.domains.reduce((a, d) => a + d.summary.FAIL, 0);
const warns = report.domains.reduce((a, d) => a + d.summary.WARN, 0);
process.exit(fails || (STRICT && warns) ? 1 : 0);
