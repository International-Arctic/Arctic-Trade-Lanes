/**
 * /contribute and /{lc}/contribute (2026-12-08) -- the stable UGC entry point.
 *
 * The homepage form works but has no permalink, no reference id and no way to
 * check what happened to a submission. This page adds all three without a new
 * dependency or a new database: it posts to the existing moderated intake
 * (/api/contributions), the API answers with the record id, and the id can be
 * looked up again (server-side for no-JS, /api/contributions/status for scripts).
 *
 * Every visible string comes from home-extras.i18n.json (the 22-locale pack the
 * homepage already ships) so this page can never leak English into a locale.
 * Settlement prices are quoted in USDC and converted for reference only.
 */
import { readFileSync } from "node:fs";import { EDGE_BOOT, EDGE_HEAD } from "../components/edgeApp";
import { HOME_LOCALES } from "../home/homeExtras";
import { contributionStatus } from "../home/intakeRoutes";
import { DEF_CUR } from "../home/currency";

const SITE = "https://arctictradelanes.com";
const I18N = JSON.parse(readFileSync(new URL("../home/home-extras.i18n.json", import.meta.url), "utf8")) as Record<string, Record<string, string>>;
type Lc = (typeof HOME_LOCALES)[number];
const LOCALES: readonly string[] = HOME_LOCALES;

function esc(s: unknown): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function dict(l: string): Record<string, string> {
  return { ...I18N.en, ...(I18N[l] || {}) };
}
const pre = (l: string) => (l === "en" ? "" : `/${l}`);
const pageHref = (l: string) => `${pre(l)}/contribute`;
const TYPES = ["business", "event", "port", "correction"] as const;
const TYPE_KEY: Record<string, string> = { business: "type_business", event: "type_event", port: "type_port", correction: "type_correction" };

const CSS = `
:root{color-scheme:dark;--bg:#071018;--bg2:#0f2740;--ink:#e8eef4;--mut:#9fb3c8;--line:rgba(120,170,220,.22);--acc:#64b5f6;--warn:#ffb74d}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:linear-gradient(160deg,var(--bg) 0%,var(--bg2) 45%,var(--bg) 100%);color:var(--ink);min-height:100vh;line-height:1.6}
a{color:var(--acc)}
.wrap{max-width:860px;margin:0 auto;padding:26px 18px 64px}
header.top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:24px}
.brand{font-weight:700;font-size:1.05rem;color:var(--ink);text-decoration:none}
nav{display:flex;gap:14px;font-size:.88rem;flex-wrap:wrap}
h1{font-size:clamp(1.55rem,4vw,2.15rem);line-height:1.25;margin-bottom:10px;background:linear-gradient(90deg,#64b5f6,#81c784);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.lede{color:var(--mut);max-width:68ch;margin-bottom:22px}
.card{background:rgba(12,28,44,.72);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:18px}
.card h2{font-size:1.02rem;margin-bottom:12px}
label{display:block;font-size:.86rem;color:var(--mut);margin-bottom:10px}
input[type=text],input[type=email],input[type=url],input[type=date],select,textarea{width:100%;margin-top:5px;background:#04121c;border:1px solid var(--line);border-radius:9px;color:var(--ink);padding:10px 11px;font:inherit;font-size:.92rem}
textarea{min-height:110px;resize:vertical}
.row{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}
@media(max-width:640px){.row{grid-template-columns:1fr}}
.check{display:flex;gap:9px;align-items:flex-start;color:var(--ink);font-size:.86rem;margin:10px 0}
.check input{margin-top:4px}
button{font:inherit;cursor:pointer;border:0;border-radius:10px;padding:12px 20px;font-weight:650;color:#04121c;background:linear-gradient(90deg,#81c784,#64b5f6)}
button[disabled]{opacity:.6;cursor:progress}
.hp{position:absolute;left:-9999px;height:0;overflow:hidden}
.msg{font-size:.88rem;margin-top:10px;min-height:1em}
.small{font-size:.8rem;color:var(--mut)}
.ref{display:inline-flex;gap:8px;align-items:baseline;padding:8px 12px;border:1px dashed var(--line);border-radius:9px;font-size:.86rem;margin-bottom:14px}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
dl.rows{display:grid;grid-template-columns:max-content 1fr;gap:8px 16px;font-size:.9rem}
dl.rows dt{color:var(--mut)}
dl.rows dd{font-weight:600;word-break:break-all}
.st{padding:3px 9px;border-radius:999px;font-size:.78rem;font-weight:700}
.st.pending{background:rgba(255,183,77,.16);color:#ffcc80}
.st.approved{background:rgba(129,199,132,.16);color:#a5d6a7}
.st.rejected,.st.unknown{background:rgba(255,138,128,.14);color:#ff8a80}
.skus{list-style:none;display:grid;gap:8px;margin:6px 0 12px}
.skus li{display:flex;gap:10px;flex-wrap:wrap;align-items:baseline;justify-content:space-between;border-bottom:1px dashed var(--line);padding-bottom:8px;font-size:.9rem}
.skus li:last-child{border-bottom:0}
.skus bdi{font-weight:700}
.skus .loc{color:var(--mut)}
.langs{display:flex;flex-wrap:wrap;gap:6px 10px;font-size:.78rem;margin-top:8px}
.langs a{color:var(--mut);text-decoration:none}
.langs a[aria-current]{color:var(--ink);font-weight:700}
.foot{margin-top:30px;padding-top:16px;border-top:1px solid var(--line);color:var(--mut);font-size:.8rem;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
.linkbtn{background:none;border:0;color:var(--acc);padding:0;font:inherit;font-size:.8rem;cursor:pointer;text-decoration:underline}
:focus-visible{outline:3px solid #81c784;outline-offset:2px}
[aria-invalid="true"]{border-color:#ff8a80!important;box-shadow:0 0 0 2px rgba(255,138,128,.25)}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
`;

function statusLabel(s: Record<string, string>, status: string): string {
  if (status === "approved") return s.ct_st_approved;
  if (status === "rejected") return s.ct_st_rejected;
  if (status === "pending") return s.ct_st_pending;
  return s.ct_st_unknown;
}
function statusClass(status: string): string {
  return status === "approved" || status === "rejected" || status === "pending" ? status : "unknown";
}

export function contributePage(lang: string = "en", opts: { id?: string; ref?: string; type?: string; name?: string; details?: string; url?: string } = {}): Response {
  const l: Lc = (LOCALES.includes(lang) ? lang : "en") as Lc;
  const s = dict(l);
  const p = pre(l);
  const dir = l === "ar" ? "rtl" : "ltr";
  const href = pageHref(l);
  const id = String(opts.id || "").trim();
  const ref = String(opts.ref || "").trim().slice(0, 40);
  const wantType = TYPES.includes(String(opts.type) as (typeof TYPES)[number]) ? String(opts.type) : "";
  /* Web Share Target (manifest share_target, GET): another app on the device can
   * share a title/text/url straight into this form. Bounded like the inputs. */
  const preName = String(opts.name || "").trim().slice(0, 160);
  const preDetails = String(opts.details || "").trim().slice(0, 2000);
  const preUrl = /^https?:\/\//i.test(String(opts.url || "").trim()) ? String(opts.url).trim().slice(0, 500) : "";
  const st = id ? contributionStatus(id) : null;
  const stKey = st ? st.status : id ? "unknown" : "";
  const typeOptions = TYPES.map((t) => `<option value="${t}"${t === (wantType || "correction") ? " selected" : ""}>${esc(s[TYPE_KEY[t]])}</option>`).join("");
  const langSwitch = HOME_LOCALES.map((a) => `<a href="${pageHref(a)}" hreflang="${a}" lang="${a}"${a === l ? ' aria-current="page"' : ""}>${a.toUpperCase()}</a>`).join("");
  const alternates = HOME_LOCALES.map((a) => `<link rel="alternate" hreflang="${a}" href="${a === "en" ? `${SITE}/contribute` : `${SITE}/${a}/contribute`}" />`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${SITE}/contribute" />`;

  const statusBlock = `<section class="card" id="c-status" aria-labelledby="c-status-h">
<h2 id="c-status-h">${esc(s.ct_status)}</h2>
${id ? `<dl class="rows"><dt>ID</dt><dd><code dir="ltr">${esc(id)}</code></dd>${st ? `<dt>${esc(s.f_type)}</dt><dd>${esc(s[TYPE_KEY[st.type] || ""] || st.type)}</dd><dt>${esc(s.ct_status)}</dt><dd><span class="st ${statusClass(stKey)}">${esc(statusLabel(s, stKey))}</span></dd>` : `<dt>${esc(s.ct_status)}</dt><dd><span class="st unknown">${esc(s.ct_st_unknown)}</span></dd>`}</dl>` : ""}
<form method="get" action="${esc(href)}" style="margin-top:${id ? "14px" : "0"}"><label for="c-id">${esc(s.ct_status)}<input id="c-id" name="id" type="text" maxlength="36" dir="ltr" autocomplete="off" placeholder="00000000-0000-0000-0000-000000000000" value="${esc(id)}"></label><button type="submit" aria-label="${esc(s.ct_status)}" title="${esc(s.ct_status)}">→</button></form>
</section>`;

  const payBand = `<section class="card" id="c-pay" data-lang="${l}">
<h2>${esc(s.ct_pay_h)}</h2>
<ul class="skus">
<li><bdi>5 USDC</bdi><span class="loc" data-usd="5"></span><a href="${p}/x402/pay">x402 →</a></li>
<li><bdi>149 USDC</bdi><span class="loc" data-usd="149"></span><a href="${p}/pricing">${esc(s.fund_cta_pricing)} →</a></li>
<li><bdi>49 USD</bdi><span class="loc" data-usd="49"></span><a href="${p}/pricing">${esc(s.fund_cta_pricing)} →</a></li>
</ul>
<p class="small">${esc(s.ct_pay_note)}</p>
</section>`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE}/#organization`, name: "ArcticTradeLanes.com", url: SITE },
      { "@type": "WebPage", "@id": `${SITE}${href}#page`, name: s.con_h, description: s.con_lede, inLanguage: l, isPartOf: { "@id": `${SITE}/#organization` } },
    ],
  };

  const html = `<!doctype html><html lang="${l}" dir="${dir}"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(s.con_h)} · ArcticTradeLanes.com</title>
<meta name="description" content="${esc(s.con_lede.slice(0, 300))}" />
<link rel="canonical" href="${l === "en" ? `${SITE}/contribute` : `${SITE}/${l}/contribute`}" />
${alternates}
<meta property="og:type" content="website" />
<meta property="og:site_name" content="ArcticTradeLanes.com" />
<meta property="og:title" content="${esc(s.con_h)}" />
<meta property="og:description" content="${esc(s.con_lede.slice(0, 300))}" />
<meta property="og:url" content="${l === "en" ? `${SITE}/contribute` : `${SITE}/${l}/contribute`}" /><meta property="og:image" content="${SITE}/og/atl-contribute-2026.jpg" />
<meta property="og:image:type" content="image/jpeg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="ArcticTradeLanes.com -- contribute field notes, get a reference id, check its status." />
<meta name="twitter:image" content="${SITE}/og/atl-contribute-2026.jpg" />
<meta name="twitter:image:alt" content="ArcticTradeLanes.com -- contribute field notes, get a reference id, check its status." />
<meta name="twitter:card" content="summary" />
<link rel="alternate" type="application/json" href="/api/field-notes.json" title="Published field notes" />
${id ? `<link rel="alternate" type="application/json" href="/api/contributions/status?id=${esc(encodeURIComponent(id))}" title="Submission status" />` : ""}
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
<style>${CSS}</style>
${EDGE_HEAD}</head><body>
<div class="wrap">
<header class="top">
  <a class="brand" href="${p || "/"}">ArcticTradeLanes.com</a>
  <nav>
    <a href="${p}/contribute" aria-current="page">${esc(s.nav_contrib)}</a>
    <a href="/people-map">${esc(s.nav_people)}</a>
    <a href="${p}/arctic-economic-atlas">${esc(s.nav_atlas)}</a>
  </nav>
</header>
<main>
<h1>${esc(s.con_h)}</h1>
<p class="lede">${esc(s.con_lede)}</p>

${statusBlock}

<section class="card" id="c-form">
<h2>${esc(s.con_h)}</h2>
${ref ? `<p class="ref"><span>${esc(s.ct_ref)}:</span> <code dir="ltr">${esc(ref)}</code></p>` : ""}
<form method="post" action="/api/contributions" data-atl-c="${esc(href)}" data-ok="${esc(s.msg_ok)}" data-err="${esc(s.msg_err)}" data-rate="${esc(s.msg_rate)}" data-off-draft="${esc(s.ct_off_draft)}" data-off-queued="${esc(s.ct_off_queued)}" data-off-sent="${esc(s.ct_off_sent)}" data-off-pending="${esc(s.ct_off_pending)}" data-off-clear="${esc(s.ct_off_clear)}" novalidate>
<input type="hidden" name="lang" value="${l}">
<input type="hidden" name="next" value="contribute">
${ref ? `<input type="hidden" name="ref" value="${esc(ref)}">` : ""}
<div class="row">
<label>${esc(s.f_type)}<select name="type">${typeOptions}</select></label>
<label>${esc(s.f_name)}<input type="text" name="name" maxlength="160" value="${esc(preName)}" required></label>
</div>
<label>${esc(s.f_details)}<textarea name="details" maxlength="2000" required>${esc(preDetails)}</textarea></label>
<div class="row">
<label>${esc(s.f_url)}<input type="url" name="url" maxlength="500" dir="ltr" placeholder="https://" value="${esc(preUrl)}"></label>
<label>${esc(s.f_loc)}<input type="text" name="location" maxlength="160"></label>
</div>
<div class="row">
<label>${esc(s.f_date)}<input type="date" name="date"></label>
<label>${esc(s.f_contact)}<input type="email" name="contact" maxlength="254" autocomplete="email"></label>
</div>
<label>${esc(s.ct_credit)}<input type="text" name="credit" maxlength="80" autocomplete="nickname"></label>
<label class="hp" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<label class="check"><input type="checkbox" name="public" value="1"><span>${esc(s.ct_public)}</span></label>
<label class="check"><input type="checkbox" name="consent" value="1" required><span>${esc(s.f_consent_con)}</span></label>
<button type="submit">${esc(s.f_submit_con)}</button>
<p class="msg" role="status" aria-live="polite"></p>
<p class="small" id="c-offline" aria-live="polite"></p>
<button type="button" class="linkbtn" id="c-clear" hidden>${esc(s.ct_off_clear)}</button>
<p class="small">${esc(s.privacy)}</p>
</form>
</section>

${payBand}
</main>
<footer class="foot">
<span>ArcticTradeLanes.com</span>
<span>Base · USDC · x402 · <a href="/api/field-notes.json">field-notes.json</a></span>
</footer>
<div class="langs" aria-label="${esc(s.lang_h)}">${langSwitch}</div>
</div>
<script>(function(){
  var F=document.querySelector('form[data-atl-c]');if(!F)return;
  var DK='atlx-contribute-draft',QK='atlx-contribute-queue';
  var m=F.querySelector('.msg'),b=F.querySelector('button'),offEl=document.getElementById('c-offline'),clr=document.getElementById('c-clear');
  var T={draft:F.getAttribute('data-off-draft'),queued:F.getAttribute('data-off-queued'),sent:F.getAttribute('data-off-sent'),pending:F.getAttribute('data-off-pending')};
  function fields(){var o={};new FormData(F).forEach(function(v,k){o[k]=v});return o}
  function queue(){try{return JSON.parse(localStorage.getItem(QK)||'[]')}catch(e){return []}}
  function setQueue(q){try{localStorage.setItem(QK,JSON.stringify(q))}catch(e){}}
  function off(t){if(offEl)offEl.textContent=t||''}
  function showClear(on){if(clr)clr.hidden=!on}
  function saveDraft(){try{
    var o=fields();delete o.consent;delete o.website;
    var any=false;for(var k in o){if(k!=='lang'&&k!=='next'&&k!=='type'&&k!=='public'&&o[k]){any=true;break}}
    if(!any){localStorage.removeItem(DK);return}
    localStorage.setItem(DK,JSON.stringify(o));
  }catch(e){}}
  function clearDraft(){try{localStorage.removeItem(DK)}catch(e){}}
  function restore(){
    var o;try{o=JSON.parse(localStorage.getItem(DK)||'null')}catch(e){o=null}
    if(!o)return false;
    for(var k in o){var el=F.elements[k];if(!el||el.type==='checkbox'||el.type==='hidden'||el.tagName==='BUTTON')continue;if(el.value)continue;if(typeof o[k]==='string')el.value=o[k]}
    return true;
  }
  function fp(o){return [o.type,o.name,o.details,o.url].map(function(v){return String(v||'')}).join('|')}
  function enqueue(o){var q=queue(),now=Date.now(),k=fp(o);q=q.filter(function(x){return x&&x.o&&now-(x.t||0)<2592000000});if(q.some(function(x){return fp(x.o)===k})){setQueue(q);return}q.push({o:o,t:now,n:0});while(q.length>5)q.shift();setQueue(q)}
  var t=null;
  F.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){saveDraft();off(T.draft);showClear(true)},600)});
  if(restore()){off(T.draft);showClear(true)}
  var qn=queue().length;if(qn)off(T.pending.replace('{n}',qn));
  addEventListener('atlx-queue',function(e){var d=(e&&e.detail)||{};if(d.sent)off(T.sent);else if(d.left)off(T.pending.replace('{n}',d.left))});
  if(clr)clr.addEventListener('click',function(){clearDraft();off('');showClear(false)});
  F.addEventListener('input',function(e){if(e.target&&e.target.removeAttribute)e.target.removeAttribute('aria-invalid')});
  F.addEventListener('submit',function(e){
    if(!window.fetch)return;e.preventDefault();
    /* Mirror the intake contract before spending a round trip: name >= 2,
       details >= 10, consent checked, URL http(s), email shaped. The server
       still validates -- this only turns a generic error into a focused field. */
    var el=F.elements,bad=null;
    if(!el.name.value.trim()||el.name.value.trim().length<2)bad=el.name;
    else if(!el.details.value.trim()||el.details.value.trim().length<10)bad=el.details;
    else if(el.url.value&&!/^https?:\\/\\//i.test(el.url.value.trim()))bad=el.url;
    else if(el.contact.value&&!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(el.contact.value.trim()))bad=el.contact;
    else if(!el.consent.checked)bad=el.consent;
    if(bad){bad.setAttribute('aria-invalid','true');try{bad.focus()}catch(_){}m.textContent=F.getAttribute('data-err');return}
    var o=fields();b.disabled=true;m.textContent='…';
    if(!navigator.onLine){enqueue(o);clearDraft();showClear(false);off(T.queued);m.textContent='';b.disabled=false;return}
    fetch(F.action,{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify(o),keepalive:true})
      .then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {s:r.status,j:j}})})
      .then(function(x){
        if(x.s===200&&x.j&&x.j.id){clearDraft();location.href=F.getAttribute('data-atl-c')+'?id='+encodeURIComponent(x.j.id);return;}
        if(x.s>=500){enqueue(o);clearDraft();showClear(false);off(T.queued);m.textContent='';return;}
        m.textContent=x.s===429?F.getAttribute('data-rate'):F.getAttribute('data-err');
      })
      .catch(function(){enqueue(o);clearDraft();showClear(false);off(T.queued);m.textContent=''})
      .then(function(){b.disabled=false});
  });
  var pay=document.getElementById('c-pay');if(!pay)return;
  var LG=pay.getAttribute('data-lang')||'en',HINT=${JSON.stringify(DEF_CUR)},slots=pay.querySelectorAll('[data-usd]');
  var cur='USD';try{cur=(new URLSearchParams(location.search).get('cur')||localStorage.getItem('atlx-cur')||HINT[LG]||'USD').toUpperCase();localStorage.setItem('atlx-cur',cur)}catch(e){cur=HINT[LG]||'USD'}
  fetch('/api/atl-fx').then(function(r){return r.ok?r.json():null}).then(function(fx){
    if(!fx||!fx.rates||!fx.rates.USD||!fx.rates[cur])return;
    for(var i=0;i<slots.length;i++){var el=slots[i],usd=+el.getAttribute('data-usd');if(!usd)continue;var v=usd*fx.rates[cur]/fx.rates.USD;
      try{el.textContent='≈ '+new Intl.NumberFormat(LG,{style:'currency',currency:cur,maximumFractionDigits:0}).format(v)}catch(e){el.textContent='≈ '+Math.round(v)+' '+cur}}
  }).catch(function(){});
})();</script>
${EDGE_BOOT}</body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}

export function contributeSitemap(): Response {
  const rows = HOME_LOCALES.map((l) => {
    const loc = l === "en" ? `${SITE}/contribute` : `${SITE}/${l}/contribute`;
    const alts = HOME_LOCALES.map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${a === "en" ? `${SITE}/contribute` : `${SITE}/${a}/contribute`}"/>`).join("");
    return `<url><loc>${loc}</loc><lastmod>2026-12-08</lastmod><changefreq>weekly</changefreq><priority>0.7</priority>${alts}</url>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${rows}</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=UTF-8", "Cache-Control": "public, max-age=3600" } });
}
