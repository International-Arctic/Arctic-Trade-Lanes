/**
 * SITE-NAV-20261220: one navigation for every server-rendered ATL surface.
 *
 * The site grew five separate navs (v2 header, funds pill rail, challenge bar,
 * join header, contribute header). This module is the single grouped menu the
 * template shells can share:
 *
 *   - four groups (Atlas, Capital, Intelligence, Collaborate) with panels
 *   - the active group and link marked from the request path
 *   - desktop: hover + keyboard focus opens a panel, no JavaScript
 *   - touch/narrow: one <details> menu, 44px targets
 *   - RTL via logical properties, reduced motion respected
 *
 * Labels fall back to English exactly like the site's tables do: a locale is
 * translated only when a reviewed word exists.
 */

export type NavLink = { href: string; label: string; note?: string };
export type NavGroup = { id: string; label: string; href: string; links: NavLink[] };

const GH = "https://github.com/International-Arctic";

/** Group headings, translated only where the word is unambiguous. */
const G_LABEL: Record<string, Record<string, string>> = {
  atlas: { ru: "Атлас", zh: "地图集", ja: "アトラス", ko: "아틀라스", de: "Atlas", fr: "Atlas", es: "Atlas", pt: "Atlas", it: "Atlante", nl: "Atlas", sv: "Atlas", nb: "Atlas", da: "Atlas", fi: "Atlas", tr: "Atlas", ar: "أطلس", hi: "एटलस", el: "Άτλας" },
  capital: { ru: "Капитал", zh: "资本", ja: "資本", ko: "자본", de: "Kapital", fr: "Capital", es: "Capital", pt: "Capital", it: "Capitale", nl: "Kapitaal", sv: "Kapital", nb: "Kapital", da: "Kapital", fi: "Pääoma", tr: "Sermaye", ar: "رأس المال", hi: "पूंजी", el: "Κεφάλαιο" },
  intelligence: { ru: "Интеллект", zh: "智能", ja: "インテリジェンス", ko: "인텔리전스", de: "Intelligenz", fr: "Intelligence", es: "Inteligencia", pt: "Inteligência", it: "Intelligenza", nl: "Intelligentie", sv: "Intelligens", nb: "Intelligens", da: "Intelligens", fi: "Älykkyys", tr: "Zeka", ar: "ذكاء", hi: "इंटेलिजेंस", el: "Νοημοσύνη" },
  collaborate: { ru: "Сотрудничество", zh: "协作", ja: "コラボレーション", ko: "협업", de: "Kollaborieren", fr: "Collaborer", es: "Colaborar", pt: "Colaborar", it: "Collabora", nl: "Samenwerken", sv: "Samarbeta", nb: "Samarbeid", da: "Samarbejd", fi: "Yhteistyö", tr: "İş birliği", ar: "تعاون", hi: "सहयोग", el: "Συνεργασία" },
};
const MENU_LABEL: Record<string, string> = { ru: "Меню", zh: "菜单", ja: "メニュー", ko: "메뉴", de: "Menü", fr: "Menu", es: "Menú", pt: "Menu", it: "Menu", nl: "Menu", tr: "Menü", ar: "القائمة", hi: "मेनू", el: "Μενού" };

const L = (href: string, label: string, note?: string): NavLink => ({ href, label, note });

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "atlas",
    label: "Atlas",
    href: "/arctic-economic-atlas",
    links: [
      L("/arctic-economic-atlas", "Economic atlas", "Ports, lanes, programmes and industry on the polar map"),
      L("/people-map", "People map", "People, organisations and events with faces"),
      L("/public-assets", "Public assets", "Arctic public bodies and their disclosed assets"),
      L("/arctic-universities", "Universities", "The Arctic university register"),
      L("/funds-3d", "3D globe", "The infrastructure globe"),      L("/languages", "Languages & currencies", "Every Arctic language, native name and the money of its region"),
    ],
  },
  {
    id: "capital",
    label: "Capital",
    href: "/funds",
    links: [
      L("/funds", "Funds", "Pension, sovereign and insurance capital"),
      L("/fx", "FX desk", "Every published rate, converter and A/B desk"),
      L("/arctic-capital", "Capital map", "Who funds Arctic shipping, energy and icebreaking"),
      L("/funding", "Funding calls", "Open Arctic programmes and grants"),
      L("/partners", "Partners", "The 2026-2036 partner sprint"),
    ],
  },
  {
    id: "intelligence",
    label: "Intelligence",
    href: "/space",
    links: [
      L("/conductor", "Swarm conductor", "The platform control deck"),
      L("/osint", "OSINT provenance desk", "Source ledger, freshness and coordinate basis for every register"),
      L("/growth", "Growth sprint", "Profitable Arctic businesses scored for 2027-2037"),
      L("/arctic-challenges", "Challenges", "Open problems and sponsored business tracks"),
      L("/space", "Space", "Ground stations, launch sites and polar coverage"),
      L("/edge", "Edge", "Local-first search and the hardware pool"),
      L("/agents", "Agents", "Discovery, earn paths and the swarm registry"),
      L("/onchain", "Onchain", "Tokens, venues and liquidity"),
    ],
  },
  {
    id: "collaborate",
    label: "Collaborate",
    href: "/collaborate",
    links: [
      L("/collaborate", "Partner with ATL", "Corridor partnerships and data alliances"),
      L("/collaborate#commercial-desk", "Commercial desk 2026-2036", "Buy, sponsor, contribute or support"),
      L("/contribute", "Contribute", "Send a note, correction or dataset"),
      L("/join", "Join", "What you can run and earn"),
      L("/advertise", "Advertise", "Labelled placements for Arctic readers"),
      L("/x402/pay", "x402 pay", "USDC settlement on Base"),
    ],
  },
];

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const norm = (p: string) => (String(p || "/").split("?")[0].split("#")[0] || "/").replace(/\/+$/, "") || "/";

/** True when `path` is the link itself or lives under it. */
function hit(path: string, href: string): boolean {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(href + "/");
}

function activeHref(path: string, links: NavLink[]): string {
  let best = "";
  for (const l of links) if (hit(path, l.href) && l.href.length > best.length) best = l.href;
  return best;
}

function groupLabel(g: NavGroup, lang: string): string {
  return G_LABEL[g.id]?.[lang] || g.label;
}

function linkList(links: NavLink[], path: string, cls = ""): string {
  const act = activeHref(path, links);
  return `<ul${cls ? ` class="${cls}"` : ""}>${links
    .map((l) => `<li><a href="${esc(l.href)}"${l.href === act ? ' aria-current="page"' : ""}><b>${esc(l.label)}</b>${l.note ? `<span>${esc(l.note)}</span>` : ""}</a></li>`)
    .join("")}</ul>`;
}

/**
 * The grouped menu. `current` is the request path; a group is marked when the
 * path lives under one of its links, and exactly one link (the longest match)
 * carries aria-current.
 */
export function siteNav(lang: string, current: string): string {
  const path = norm(current);
  const groups = NAV_GROUPS.map((g) => {
    const on = activeHref(path, g.links) !== "";
    return `<li class="atl-nav-g"><a class="atl-nav-t" href="${esc(g.href)}"${on ? ' aria-current="true"' : ""}>${esc(groupLabel(g, lang))}</a><div class="atl-nav-panel"><p class="atl-nav-k">${esc(groupLabel(g, lang))}</p>${linkList(g.links, path)}</div></li>`;
  }).join("");
  const mobile = NAV_GROUPS.map(
    (g) => `<section class="atl-nav-mg"><h3>${esc(groupLabel(g, lang))}</h3>${linkList(g.links, path, "atl-nav-ml")}</section>`,
  ).join("");
  return `<nav class="atl-nav" aria-label="Sections">
  <ul class="atl-nav-rail">${groups}<li class="atl-nav-g atl-nav-more"><a class="atl-nav-t" href="/explore">Explore</a></li></ul>
  <details class="atl-nav-m">
    <summary><span class="atl-nav-mb" aria-hidden="true">☰</span> ${esc(MENU_LABEL[lang] || "Menu")}</summary>
    <div class="atl-nav-mp">${mobile}<section class="atl-nav-mg"><h3>Open</h3><ul class="atl-nav-ml"><li><a href="/explore"><b>Explore every surface</b></a></li><li><a href="${GH}" rel="noopener"><b>International-Arctic on GitHub</b></a></li><li><a href="/api/platform.json"><b>Platform manifest</b></a></li></ul></section></div>
  </details>
</nav>`;
}

export function siteNavCss(): string {
  return `
.atl-nav{display:flex;align-items:center;gap:4px;min-width:0}
.atl-nav ul{list-style:none;margin:0;padding:0}
.atl-nav-rail{display:flex;align-items:center;gap:2px;flex-wrap:wrap}
.atl-nav-g{position:relative}
.atl-nav-t{display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border-radius:9px;color:#dbe7f2;font-size:13.5px;font-weight:650;letter-spacing:.01em;text-decoration:none;white-space:nowrap;line-height:1.2}
.atl-nav-t::after{content:"";width:5px;height:5px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-2px);opacity:.65;transition:transform .18s ease}
.atl-nav-g:hover>.atl-nav-t,.atl-nav-g:focus-within>.atl-nav-t{background:rgba(124,200,255,.10);color:#fff;text-decoration:none}
.atl-nav-g:hover>.atl-nav-t::after,.atl-nav-g:focus-within>.atl-nav-t::after{transform:rotate(225deg) translateY(-1px)}
.atl-nav-g:focus-within>.atl-nav-panel{display:block}
.atl-nav-t[aria-current]{color:#fde047}
.atl-nav-t[aria-current]::before{content:"";width:5px;height:5px;border-radius:50%;background:#fde047;box-shadow:0 0 10px #fde047}
.atl-nav-more .atl-nav-t::after{display:none}
.atl-nav-panel{display:none;position:absolute;inset-inline-start:0;top:calc(100% + 8px);z-index:70;min-width:320px;padding:10px 12px 12px;border:1px solid #24405c;border-radius:14px;background:linear-gradient(180deg,rgba(14,27,45,.985),rgba(8,18,31,.985));box-shadow:0 22px 48px rgba(0,0,0,.5),0 0 0 1px rgba(124,200,255,.05) inset;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.atl-nav-k{margin:2px 8px 8px;font:600 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#7cc8ff}
.atl-nav-panel ul{display:grid;grid-template-columns:1fr 1fr;gap:2px 6px}
.atl-nav-panel a{display:block;padding:7px 9px;border-radius:8px;color:#dbe7f2;text-decoration:none;font-size:13px;line-height:1.25}
.atl-nav-panel a b{display:block;font-weight:600}
.atl-nav-panel a span{display:block;color:#8fa6bd;font-size:11.5px;margin-top:1px}
.atl-nav-panel a:hover,.atl-nav-panel a:focus-visible{background:rgba(124,200,255,.10);text-decoration:none}
.atl-nav-panel a[aria-current]{color:#fde047}
.atl-nav-m{display:none}
.atl-nav-m>summary{list-style:none;cursor:pointer;display:flex;gap:9px;align-items:center;min-height:44px;padding:8px 13px;border:1px solid #24405c;border-radius:10px;font-weight:650;font-size:13.5px;color:#dbe7f2}
.atl-nav-m>summary::-webkit-details-marker{display:none}
.atl-nav-m[open]>summary{border-color:#7cc8ff;color:#fff}
.atl-nav-mb{font-size:15px;line-height:1}
.atl-nav-mp{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px 22px;padding:14px 2px 8px}
.atl-nav-mg h3{margin:0 0 6px;font:600 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#7cc8ff;border:0;padding:0}
.atl-nav-ml{display:grid;gap:2px}
.atl-nav-ml a{display:block;padding:9px 8px;border-radius:8px;color:#dbe7f2;text-decoration:none;font-size:13.5px;min-height:44px;box-sizing:border-box}
.atl-nav-ml a b{display:block;font-weight:600}
.atl-nav-ml a span{display:block;font-size:11.5px;color:#8fa6bd}
.atl-nav-ml a[aria-current]{color:#fde047}
.atl-nav-g:nth-last-of-type(2)>.atl-nav-panel{inset-inline-start:auto;inset-inline-end:0}
@media (hover:none){.atl-nav-g:hover>.atl-nav-panel{display:none}.atl-nav-g:hover>.atl-nav-t{background:none;color:#dbe7f2}}
@media (max-width:900px){.atl-nav{width:100%}.atl-nav-rail{display:none}.atl-nav-m{display:block;width:100%}}
@media (prefers-reduced-motion:reduce){.atl-nav-t::after{transition:none}}
`;
}
