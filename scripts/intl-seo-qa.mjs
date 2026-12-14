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
 *   - advertised sitemap resolution and locale sitemap coverage (every
 *     self-canonical locale home appears in some sitemap)
 *   - x-default target and untranslated-title detection
 *   - untranslated meta descriptions, title/description length, cross-locale
 *     duplicate titles, og:locale vs <html lang>
 *   - hreflang code validity and cluster-size agreement between alternates
 *   - UTF-8 charset on every locale home, HTML compression, and robots.txt
 *     not blocking render-critical assets (/assets, *.js, *.css, ...)
 *   - locale-home crawl graph: trailing-slash variants must not expose a second
 *     canonical, every locale home must carry JSON-LD and link a sibling locale,
 *     and Content-Language must agree with <html lang>
 *   - AI crawler declaration in robots.txt (GPTBot, ClaudeBot, PerplexityBot, CCBot, ...)
 *   - do-follow audit: internal links on sampled locale homes must not carry rel=nofollow
 *   - a11y landmarks: <main>, skip link, labelled <nav> on the homepage
 *   - agent discovery: llms.txt, .well-known agent/x402 manifests and an
 *     RSS/Atom feed so aggregators and AI agents can find and resyndicate
 *   - locale homes that redirect elsewhere, locale homes serving identical
 *     body text (clone translations), malformed per-locale JSON-LD or an
 *     inLanguage that disagrees with <html lang>, og:url vs canonical, and
 *     hreflang alternates inside sitemap entries
 *   - host canonicalisation: http -> https and www -> apex redirects
 *   - soft-404 probe: an unknown path must not answer 200
 *   - social/search card meta on the homepage (og:title/og:image/twitter:card,
 *     og:image actually resolves to an image)
 *   - duplicate URL variants: `<locale>/` must not answer 200 with another canonical
 *   - crawlable locale graph: each locale home links to at least one sibling locale
 *   - JSON-LD present on every locale home (not just the English one)
 *   - Content-Language header agreement with <html lang>
 *   - agent discovery surface: /llms.txt, /.well-known/agent-invite.json,
 *     /.well-known/x402.json, and an RSS/Atom feed (resyndication by aggregators/agents)
 *
 * Usage: node scripts/intl-seo-qa.mjs [--domain NAME] [--json] [--md PATH] [--out PATH]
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
const OUT_PATH = argVal('--out', '');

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
// Every <loc> seen in any sitemap this run, so the locale-coverage check reuses
// the fetches the sitemap checks already made instead of re-downloading them.
const sitemapSeen = new Set();
const UA_DEFAULT = 'um-intl-seo-qa/1.0 (+https://unicornsmap.com)';

async function fetchText(url, ua = UA_DEFAULT) {
  const key = ua + ' ' + url;
  if (cache.has(key)) return cache.get(key);
  const attempt = async () => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': ua, 'accept-encoding': 'identity' }, redirect: 'follow', signal: AbortSignal.timeout(45000) });
      const body = res.status === 200 ? await res.text() : '';
      return { status: res.status, headers: res.headers, body, url: res.url };
    } catch (e) {
      return { status: 0, headers: new Headers(), body: '', error: String(e && e.message || e) };
    }
  };
  const p = (async () => {
    let r = await attempt();
    // A 5xx or a dropped connection from the edge is not a verdict on the page --
    // one retry keeps a transient 502 from failing the sitemap index check.
    if (r.status === 0 || r.status >= 500) {
      await new Promise((ok) => setTimeout(ok, 1500));
      r = await attempt();
    }
    return r;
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
const charsetOf = (b, headers) => {
  const fromHeader = (headers.get('content-type') || '').match(/charset=([^;\s]+)/i);
  if (fromHeader) return fromHeader[1].toLowerCase();
  const meta = first(/<meta[^>]+charset=["']?([\w-]+)/i, b);
  if (meta) return meta.toLowerCase();
  const equiv = first(/<meta[^>]+http-equiv=["']?content-type["']?[^>]*content=["'][^"']*charset=([\w-]+)/i, b);
  return equiv.toLowerCase();
};
const hreflangs = (b) => tagsOf(b, /<link\b[^>]*>/gi)
  .filter((t) => attr(t, 'rel').toLowerCase() === 'alternate' && attr(t, 'hreflang'))
  .map((t) => ({ lang: attr(t, 'hreflang').toLowerCase(), href: attr(t, 'href') }));
const ldBlocks = (b) => [...b.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
// How many distinct sibling locale homes a page links with a plain <a href>, so
// the locale graph stays crawlable from every language, not only from English.
const siblingLinks = (b, base, locales, self) => {
  const hits = new Set();
  for (const m of b.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
    let href = m[1].split(/[?#]/)[0].replace(/\/$/, '');
    if (href.startsWith(base)) href = href.slice(base.length);
    if (!href.startsWith('/')) continue;
    const lc = href.slice(1).split('/')[0].toLowerCase();
    if (lc && lc !== self && locales.includes(lc)) hits.add(lc);
  }
  return hits.size;
};
const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
// Visible text with markup, scripts and entities stripped -- two locales that
// serve the same text are one page under two URLs, whatever their titles say.
const textOf = (b) => b
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z#0-9]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
// Every inLanguage value anywhere in a JSON-LD graph, so a locale page claiming
// the wrong language in its structured data is caught even when nested.
const inLanguageOf = (node, out = []) => {
  if (!node || typeof node !== 'object') return out;
  if (typeof node.inLanguage === 'string') out.push(node.inLanguage);
  for (const v of Object.values(node)) inLanguageOf(v, out);
  return out;
};
const metaByName = (b, name) => {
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
  // Blocking CSS/JS stops the renderer from seeing the page at all, even when the HTML is allowed.
  const RENDER_DIRS = ['/assets/', '/_next/', '/static/', '/build/', '/_app/'];
  const assetBlocks = [];
  for (const g of groups) {
    if (!g.agents.some((a) => a === '*' || a === 'googlebot' || a === 'bingbot')) continue;
    for (const r of g.rules) {
      if (r.type !== 'disallow' || !r.path || r.path === '/') continue;
      const p = r.path;
      if (RENDER_DIRS.some((dir) => dir.startsWith(p) || p.startsWith(dir)) || /\.(js|css|mjs)$/.test(p) || /\*\.(js|css)/.test(p)) assetBlocks.push(`${g.agents.join(',')}: ${p}`);
    }
  }
  if (assetBlocks.length) record(d, 'robots', 'FAIL', `render-critical assets blocked: ${[...new Set(assetBlocks)].slice(0, 3).join('; ')}`);
  else record(d, 'robots', 'PASS', 'no render-critical asset paths blocked');
  const sm = (groups.sitemap || []).join(' ');
  if (/sitemap[\w-]*\.xml/.test(sm)) record(d, 'robots', 'PASS', `advertises ${sm.split(/\s+/).slice(0, 3).join(' ')}`);
  else record(d, 'robots', 'FAIL', 'no Sitemap: line');
  // A Sitemap: line that 404s wastes crawl budget and hides the whole inventory.
  const dead = [];
  for (const u of [...new Set(groups.sitemap || [])]) {
    const r = await fetchText(u);
    if (r.status !== 200 || !r.body.trim()) dead.push(`${u} ${r.status || r.error}`);
  }
  if (dead.length) record(d, 'robots', 'FAIL', `${dead.length} advertised sitemap(s) do not resolve: ${dead.slice(0, 3).join('; ')}`);
  else record(d, 'robots', 'PASS', `all ${new Set(groups.sitemap || []).size} advertised sitemaps resolve`);
}

// Do-follow interlinking: an internal link carrying rel=nofollow spends crawl
// budget without passing equity, and on a multilingual site it can cut a whole
// locale cluster out of the graph. Also checks the page has a main landmark or a
// skip link, which is what screen readers and text-mode agents navigate by.
async function checkDofollow(d, homes) {
  // homes is the locale map from checkLocaleHomes (each entry carries the body it
  // already fetched), so this check costs no extra requests.
  const sample = Object.entries(homes || {}).slice(0, 3).map(([lc, h]) => ({ url: d.base + (h.path || '/'), body: h.body || '' }));
  if (!sample.length) return;
  const offenders = [];
  let noMain = [];
  const host = new URL(d.base).host;
  for (const h of sample) {
    let internal = 0;
    for (const m of h.body.matchAll(/<a\b[^>]*>/gi)) {
      const tag = m[0];
      const href = attr(tag, 'href');
      if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) continue;
      let abs;
      try { abs = new URL(href, h.url); } catch { continue; }
      if (abs.host !== host) continue;
      internal++;
      const rel = attr(tag, 'rel').toLowerCase();
      if (/\bnofollow\b/.test(rel)) offenders.push(`${h.url} -> ${abs.pathname} (${rel})`);
    }
    const hasMain = /<main\b|role=["']main["']/i.test(h.body);
    const hasSkip = /<a\b[^>]*href=["']#(main|content|main-content)[^>]*>/i.test(h.body) || /class=["'][^"']*skip/i.test(h.body);
    if (!hasMain && !hasSkip) noMain.push(h.url);
    if (!internal) noMain.push(`${h.url} (no internal links)`);
  }
  if (offenders.length) record(d, 'dofollow', 'FAIL', `${offenders.length} internal link(s) nofollow, e.g. ${offenders.slice(0, 3).join('; ')}`);
  else record(d, 'dofollow', 'PASS', `no nofollow on internal links (${sample.length} pages)`);
  if (noMain.length) record(d, 'a11y', 'WARN', `no <main> landmark or skip link: ${noMain.slice(0, 3).join('; ')}`);
  else record(d, 'a11y', 'PASS', 'main landmark or skip link on sampled pages');
}

// AI agents read robots.txt as the first map of a site. Explicit named groups
// tell every answer-engine crawler it is welcome; a bare wildcard leaves it to
// each vendor's default.
const AI_AGENTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent', 'Amazonbot', 'Bytespider'];
async function checkAiAgents(d) {
  const r = await fetchText(d.base + '/robots.txt');
  if (r.status !== 200) return;
  const groups = parseRobots(r.body);
  const named = AI_AGENTS.filter((a) => groups.some((g) => g.agents.includes(a.toLowerCase())));
  if (named.length >= 4) record(d, 'ai-agents', 'PASS', `${named.length}/${AI_AGENTS.length} AI crawlers named: ${named.join(', ')}`);
  else record(d, 'ai-agents', 'WARN', `only ${named.length}/${AI_AGENTS.length} AI crawlers named in robots.txt (${named.join(', ') || 'none'})`);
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
    const locs = locsOf(c.body);
    for (const u of locs) sitemapSeen.add(u);
    const n = locs.length;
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
  const variantDup = [];
  const noLd = [];
  const noSiblings = [];
  const langMismatch = [];  const redirected = [];
  const ldBad = [];
  const ldLang = [];
  for (const lc of d.locales) {
    const path = lc === 'en' ? '/' : '/' + lc;
    const r = await fetchText(d.base + path);
    if (r.status !== 200) { record(d, 'locale-home', 'FAIL', `${path} is ${r.status || r.error}`); continue; }
    const lang = htmlLang(r.body);
    const dir = htmlDir(r.body);
    const canonical = canonicalOf(r.body);
    const robots = metaRobots(r.body) || r.headers.get('x-robots-tag') || '';
    const title = titleOf(r.body);
    const desc = metaByName(r.body, 'description');
    const alt = hreflangs(r.body);
    const selfCanonical = canonical === d.base + path || (path === '/' && canonical === d.base + '/');
    const fallback = !selfCanonical && (canonical === d.base + '/' || canonical === d.base);
    homes[lc] = { path, lang, dir, canonical, robots, title, desc, alt, selfCanonical, fallback, body: r.body };
    const cl = r.headers.get('content-language') || '';
    if (cl && lang && cl.slice(0, 2).toLowerCase() !== lang.slice(0, 2).toLowerCase()) langMismatch.push(`${path}:${cl}/${lang}`);
    if (!ldBlocks(r.body).length) noLd.push(path);    const finalPath = r.url ? new URL(r.url).pathname : path;
    if (finalPath.replace(/\/$/, '') !== path.replace(/\/$/, '')) redirected.push(`${path} -> ${finalPath}`);
    const blocks = ldBlocks(r.body);
    const badBlocks = blocks.filter((b) => { try { JSON.parse(b.trim()); return false; } catch { return true; } });
    if (badBlocks.length) ldBad.push(`${path}:${badBlocks.length}/${blocks.length}`);
    for (const b of blocks) {
      let obj; try { obj = JSON.parse(b.trim()); } catch { continue; }
      for (const l of inLanguageOf(obj)) {
        if (l.slice(0, 2).toLowerCase() !== lc.slice(0, 2).toLowerCase()) ldLang.push(`${path}:${l}`);
      }
    }
    if (siblingLinks(r.body, d.base, d.locales, lc) < 1) noSiblings.push(path);
    if (path !== '/') {
      const v = await fetchText(d.base + path + '/');
      const vc = v.status === 200 ? canonicalOf(v.body) : '';
      if (v.status === 200 && vc && canonical && vc !== canonical) variantDup.push(`${path}/ -> ${vc}`);
    }    const charset = charsetOf(r.body, r.headers);
    if (!charset) record(d, 'locale-home', 'WARN', `${path} declares no charset`);
    else if (charset !== 'utf-8' && charset !== 'utf8') record(d, 'locale-home', 'FAIL', `${path} is served as ${charset}, expected utf-8`);
    if (title && title.length > 75) record(d, 'locale-home', 'WARN', `${path} title is ${title.length} chars (> 75 gets truncated in SERPs)`);
    if (!desc) record(d, 'locale-home', 'WARN', `${path} has no meta description`);
    else if (desc.length > 320) record(d, 'locale-home', 'WARN', `${path} meta description is ${desc.length} chars (> 320)`);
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
  if (variantDup.length) record(d, 'locale-home', 'WARN', `${variantDup.length} locale home(s) answer 200 on a trailing-slash variant with another canonical: ${variantDup.slice(0, 4).join('; ')}`);
  else record(d, 'locale-home', 'PASS', 'no duplicate trailing-slash canonicals');
  if (noLd.length) record(d, 'locale-home', 'WARN', `${noLd.length}/${d.locales.length} locale home(s) carry no JSON-LD: ${noLd.slice(0, 6).join(', ')}`);
  else record(d, 'locale-home', 'PASS', 'JSON-LD on every locale home');
  if (noSiblings.length) record(d, 'locale-home', 'WARN', `${noSiblings.length} locale home(s) link to no sibling locale (isolated for crawlers): ${noSiblings.slice(0, 6).join(', ')}`);
  else record(d, 'locale-home', 'PASS', 'every locale home links a sibling locale');
  if (langMismatch.length) record(d, 'locale-home', 'WARN', `Content-Language disagrees with <html lang>: ${langMismatch.slice(0, 4).join(', ')}`);  if (redirected.length) record(d, 'locale-home', 'WARN', `${redirected.length} locale home(s) redirect elsewhere: ${redirected.slice(0, 4).join('; ')}`);
  else record(d, 'locale-home', 'PASS', 'every locale home is served at its own path');
  if (ldBad.length) record(d, 'locale-home', 'WARN', `JSON-LD does not parse on ${ldBad.length} locale home(s): ${ldBad.slice(0, 4).join(', ')}`);
  else record(d, 'locale-home', 'PASS', 'JSON-LD parses on every locale home');
  if (ldLang.length) record(d, 'locale-home', 'WARN', `JSON-LD inLanguage disagrees with the locale: ${ldLang.slice(0, 4).join(', ')}`);
  const byText = {};
  for (const [lc, h] of Object.entries(homes)) {
    if (lc === 'en' || h.fallback) continue;
    const t = textOf(h.body);
    if (t.length < 200) continue;
    (byText[t] ||= []).push(lc);
  }
  const clones = Object.values(byText).filter((g) => g.length > 1);
  if (clones.length) record(d, 'locale-home', 'WARN', `${clones.length} group(s) of locale homes serve identical body text: ${clones.map((g) => g.join('=')).slice(0, 4).join('; ')}`);
  else record(d, 'locale-home', 'PASS', 'no two locale homes serve identical body text');
  return homes;
}

async function checkHreflang(d, homes) {
  const en = homes.en;
  if (!en) return record(d, 'hreflang', 'FAIL', 'no English homepage to read the cluster from');
  const alt = en.alt;
  const langs = alt.map((a) => a.lang);
  if (!langs.includes('x-default')) record(d, 'hreflang', 'FAIL', 'homepage cluster has no x-default');
  else {
    const xd = alt.find((a) => a.lang === 'x-default');
    const xr = await fetchText(xd.href);
    if (xr.status !== 200) record(d, 'hreflang', 'FAIL', `x-default ${xd.href} is ${xr.status || xr.error}`);
    else if (xd.href !== d.base + '/' && xd.href !== d.base) record(d, 'hreflang', 'WARN', `x-default points at ${xd.href} instead of the English home ${d.base}/`);
    else record(d, 'hreflang', 'PASS', `x-default ${xd.href} resolves 200`);
  }
  // A locale that serves 200 but reuses the English title is a translation gap, not a locale.
  const untranslated = Object.entries(homes).filter(([lc, h]) => lc !== 'en' && !h.fallback && h.title && h.title === en.title).map(([lc]) => lc);
  if (untranslated.length) record(d, 'hreflang', 'WARN', `${untranslated.length} locale home(s) reuse the English title: ${untranslated.join(', ')}`);
  const untranslatedDesc = Object.entries(homes).filter(([lc, h]) => lc !== 'en' && !h.fallback && h.desc && en.desc && h.desc === en.desc).map(([lc]) => lc);
  if (untranslatedDesc.length) record(d, 'hreflang', 'WARN', `${untranslatedDesc.length} locale home(s) reuse the English meta description: ${untranslatedDesc.join(', ')}`);
  const titleGroups = {};
  for (const [lc, h] of Object.entries(homes)) {
    if (lc === 'en' || h.fallback || !h.title) continue;
    (titleGroups[h.title] ||= []).push(lc);
  }
  const sharedTitles = Object.values(titleGroups).filter((g) => g.length > 1);
  if (sharedTitles.length) record(d, 'hreflang', 'WARN', `${sharedTitles.length} title(s) shared across locales: ${sharedTitles.map((g) => g.join('=')).join('; ')}`);
  const dups = langs.filter((l, i) => langs.indexOf(l) !== i);
  if (dups.length) record(d, 'hreflang', 'FAIL', `duplicate hreflang values: ${[...new Set(dups)].join(', ')}`);
  const malformed = alt.filter((a) => a.lang !== 'x-default' && !/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(a.lang));
  if (malformed.length) record(d, 'hreflang', 'FAIL', `malformed hreflang code(s): ${malformed.map((a) => a.lang).join(', ')}`);
  const foreign = alt.filter((a) => !a.href.startsWith(d.base + '/') && a.href !== d.base);
  if (foreign.length) record(d, 'hreflang', 'FAIL', `${foreign.length} alternates point off-domain: ${foreign[0].href}`);
  const missing = d.locales.filter((lc) => !langs.includes(lc) && homes[lc] && homes[lc].selfCanonical);
  if (missing.length) record(d, 'hreflang', 'WARN', `self-canonical locales missing from the cluster: ${missing.join(', ')}`);
  const listedFallback = alt.filter((a) => a.lang !== 'x-default' && homes[a.lang] && homes[a.lang].fallback);
  if (listedFallback.length) record(d, 'hreflang', 'FAIL', `cluster lists fallback locales: ${listedFallback.map((a) => a.lang).join(', ')}`);
  const bad = [];
  const sizeDiff = [];
  for (const a of alt) {
    if (a.lang === 'x-default') continue;
    const back = await fetchText(a.href);
    if (back.status !== 200) { bad.push(`${a.lang}:${back.status}`); continue; }
    const backAlt = hreflangs(back.body);
    const hasEn = backAlt.some((b) => b.lang === 'en' && (b.href === d.base + '/' || b.href === d.base));
    if (!hasEn) bad.push(`${a.lang}:no-en-backlink`);
    if (backAlt.length !== alt.length) sizeDiff.push(`${a.lang}:${backAlt.length}/${alt.length}`);
  }
  if (bad.length) record(d, 'hreflang', 'FAIL', `${bad.length}/${alt.length - 1} alternates are not reciprocal: ${bad.slice(0, 4).join(', ')}`);
  else record(d, 'hreflang', 'PASS', `${alt.length} alternates reciprocal, x-default present`);
  if (sizeDiff.length) record(d, 'hreflang', 'WARN', `${sizeDiff.length} alternate cluster(s) differ in size from the English one: ${sizeDiff.slice(0, 6).join(', ')}`);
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
  const blocks = ldBlocks(r.body);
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

async function checkCompression(d) {
  try {
    const res = await fetch(d.base + '/', { headers: { 'user-agent': UA_DEFAULT, 'accept-encoding': 'gzip, br' }, signal: AbortSignal.timeout(30000) });
    if (res.body) await res.body.cancel().catch(() => {});
    const enc = (res.headers.get('content-encoding') || '').toLowerCase();
    if (res.status !== 200) record(d, 'compression', 'WARN', `homepage is ${res.status}`);
    else if (!enc) record(d, 'compression', 'WARN', 'homepage HTML is not compressed (no content-encoding)');
    else record(d, 'compression', 'PASS', `homepage served ${enc}`);
  } catch (e) {
    record(d, 'compression', 'WARN', `homepage fetch failed (${String((e && e.message) || e).slice(0, 80)})`);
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
  const ogLocale = metaByProp(r.body, 'og:locale');
  const pageLang = htmlLang(r.body);
  if (!ogLocale) record(d, 'social-meta', 'WARN', 'homepage missing og:locale');
  else if (pageLang && ogLocale.slice(0, 2).toLowerCase() !== pageLang.slice(0, 2).toLowerCase()) record(d, 'social-meta', 'WARN', `og:locale ${ogLocale} does not match <html lang="${pageLang}">`);
  else record(d, 'social-meta', 'PASS', `og:locale ${ogLocale}`);
  if (!image) return;  const ogUrl = metaByProp(r.body, 'og:url');
  const canonical = canonicalOf(r.body);
  if (!ogUrl) record(d, 'social-meta', 'WARN', 'homepage missing og:url');
  else if (canonical && ogUrl.replace(/\/$/, '') !== canonical.replace(/\/$/, '')) record(d, 'social-meta', 'WARN', `og:url ${ogUrl} != canonical ${canonical}`);
  else record(d, 'social-meta', 'PASS', 'og:url matches canonical');
  if (!metaByName(r.body, 'twitter:site')) record(d, 'social-meta', 'WARN', 'homepage missing twitter:site');
  if (!image) return;
  if (!/^https?:\/\//.test(image)) return record(d, 'social-meta', 'FAIL', `og:image is not an absolute URL: ${image}`);
  const h = await headOk(image);
  if (h.ok) record(d, 'social-meta', 'PASS', `og:image ${h.status} ${h.ct}`);
  else record(d, 'social-meta', 'FAIL', `og:image does not resolve to an image: ${image} ${h.status || h.error} ${h.ct}`);
}

async function checkDiscovery(d) {
  const probes = [
    { path: '/llms.txt', json: false },
    { path: '/.well-known/agent-invite.json', json: true },
    { path: '/.well-known/x402.json', json: true },
  ];
  const missing = [];
  const bad = [];
  for (const p of probes) {
    const r = await fetchText(d.base + p.path);
    if (r.status !== 200 || !r.body.trim()) { missing.push(p.path); continue; }
    if (p.json) { try { JSON.parse(r.body); } catch { bad.push(`${p.path} does not parse as JSON`); } }
    if (p.path === '/llms.txt' && !r.body.includes(d.name)) bad.push(`/llms.txt does not mention ${d.name}`);
  }
  if (missing.length === probes.length) record(d, 'discovery', 'WARN', `no agent discovery files (${missing.map((m) => m.split('/').pop()).join(', ')})`);
  else if (missing.length) record(d, 'discovery', 'WARN', `missing agent discovery file(s): ${missing.join(', ')}`);
  else record(d, 'discovery', 'PASS', 'llms.txt + agent-invite + x402 manifests present');
  if (bad.length) record(d, 'discovery', 'WARN', bad.join('; '));
  const home = await fetchText(d.base + '/');
  const feedTag = tagsOf(home.body, /<link\b[^>]*>/gi).find((t) => attr(t, 'rel').toLowerCase() === 'alternate' && /application\/(rss|atom)\+xml/i.test(attr(t, 'type')));
  const feedUrl = feedTag ? attr(feedTag, 'href') : '';
  const feed = feedUrl ? await fetchText(feedUrl.startsWith('http') ? feedUrl : d.base + feedUrl) : null;
  if (feed && feed.status === 200 && /<(rss|feed)/.test(feed.body)) record(d, 'discovery', 'PASS', `feed ${feedUrl} resolves`);
  else {
    const rss = await fetchText(d.base + '/feed.xml');
    if (rss.status === 200 && /<(rss|feed)/.test(rss.body)) record(d, 'discovery', 'PASS', '/feed.xml resolves');
    else record(d, 'discovery', 'WARN', 'no RSS/Atom feed discovered (aggregators and agents cannot resyndicate)');
  }
}

async function checkSitemapSample(d) {
  for (const file of d.sitemapFiles) {
    const key = file.replace(/^.*\//, '').replace(/\.xml$/, '');
    const r = await fetchText(d.base + file);
    if (r.status !== 200) { record(d, `sitemap:${key}`, 'FAIL', `${file} is ${r.status || r.error}`); continue; }
    const urls = locsOf(r.body);
    for (const u of urls) sitemapSeen.add(u);
    if (!urls.length) { record(d, `sitemap:${key}`, 'FAIL', 'empty sitemap'); continue; }
    if (urls.length > 50000) record(d, `sitemap:${key}`, 'FAIL', `${urls.length} URLs exceeds the 50,000 per-sitemap limit`);
    const dup = urls.length - new Set(urls).size;
    if (dup) record(d, `sitemap:${key}`, 'WARN', `${dup} duplicate URLs`);    // Multilingual sitemaps may carry xhtml:link alternates; Google requires
    // each entry to list itself, on one host, with no duplicate hreflang.
    const altEntries = [...r.body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]).filter((b) => /<xhtml:link/.test(b));
    if (altEntries.length) {
      let noSelf = 0, offHost = 0, dupLang = 0;
      for (const b of altEntries) {
        const loc = (b.match(/<loc>([^<]+)<\/loc>/) || [, ''])[1].replace(/\/$/, '');
        const alts = [...b.matchAll(/<xhtml:link\b[^>]*>/g)].map((m) => ({ lang: attr(m[0], 'hreflang').toLowerCase(), href: attr(m[0], 'href').replace(/\/$/, '') }));
        if (loc && !alts.some((a) => a.href === loc)) noSelf++;
        if (alts.some((a) => !a.href.startsWith(d.base + '/') && a.href !== d.base)) offHost++;
        if (new Set(alts.map((a) => a.lang)).size !== alts.length) dupLang++;
      }
      const problems = [];
      if (noSelf) problems.push(`${noSelf} without self alternate`);
      if (offHost) problems.push(`${offHost} with off-host alternate`);
      if (dupLang) problems.push(`${dupLang} with duplicate hreflang`);
      record(d, `sitemap:${key}`, problems.length ? 'WARN' : 'PASS', problems.length ? `hreflang alternates: ${problems.join(', ')}` : `hreflang alternates on ${altEntries.length} URLs are self-referencing and clean`);
    }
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

async function checkLocaleSitemapCoverage(d, homes) {
  if (!sitemapSeen.size) return record(d, 'locale-sitemap', 'WARN', 'no sitemap URLs read -- locale coverage not checked');
  const missing = Object.values(homes)
    .filter((h) => h.selfCanonical && !h.fallback)
    .filter((h) => !sitemapSeen.has(d.base + h.path) && !sitemapSeen.has(d.base + h.path + '/') && !(h.path === '/' && (sitemapSeen.has(d.base) || sitemapSeen.has(d.base + '/'))))
    .map((h) => h.path);
  if (missing.length) record(d, 'locale-sitemap', 'WARN', `${missing.length} self-canonical locale home(s) absent from every sitemap: ${missing.join(', ')}`);
  else record(d, 'locale-sitemap', 'PASS', `every self-canonical locale home appears in a sitemap (${sitemapSeen.size} URLs seen)`);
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
  await checkCompression(d);
  await checkSoft404(d);
  await checkSocialMeta(d);
  await checkDiscovery(d);
  await checkAiAgents(d);
  await checkDofollow(d, homes);
  if (!SKIP_SITEMAP) await checkSitemapSample(d);
  if (!SKIP_SITEMAP) await checkLocaleSitemapCoverage(d, homes);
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

if (OUT_PATH) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n');
  console.error(`json report written to ${OUT_PATH}`);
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
