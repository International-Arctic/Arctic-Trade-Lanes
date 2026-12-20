/**
 * FX-MODULE-20261218 -- the FX desk: /fx and /<lc>/fx for every served locale.
 *
 * One page owns the multicurrency story the site already tells in fragments:
 * the live reference rates (ECB; Bank of Russia for RUB/AED), a two-way
 * converter, the full published table, what the x402 ladder costs, and what the
 * mapped funds' AUM is in the visitor's money. The same figures run through
 * public/atl-fx.js on every other page -- this desk is where the conversion is
 * explained instead of just applied.
 *
 * Three layouts (A converter-first, B rates-first, C projects-first) are
 * assigned deterministically from a persisted visitor id so a visitor keeps a
 * layout across reloads and offline visits. Every variant renders the same
 * sections -- the experiment changes order, never capability. Votes and
 * exposures are queued on the device first and drained to /api/fx/feedback,
 * which stores aggregate counters only.
 */

import { HOME_LOCALES, LOCALE_NAMES } from "../home/homeExtras";
import { DEF_CUR, SW_CUR } from "../home/currency";
import { FX_BOOT } from "../home/fxModule";
import { fundsTopBar, fundsHero, fundsH2, fundsChromeCss, fundsFooter } from "../funds/fundsChrome";
import { commercialOffersJson } from "../api/commercialOffers";
import { loadFx } from "../home/v2/v2Routes";
import { fundsJson } from "./fundsMap";import { ARCTIC_CURRENCIES, ARCTIC_LANGUAGES } from "../home/arcticLanguages";

const ORIGIN = "https://arctictradelanes.com";
export const FX_LOCALES = HOME_LOCALES;
const pre = (l: string) => (l === "en" ? "" : `/${l}`);
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Copy = { t: string; l: string };
const EN: Copy = {
  t: "FX desk -- every Arctic number in your money",
  l: "Live ECB and Bank of Russia reference rates, a two-way converter, the full rate table, x402 prices and fund AUM restated in the currency you think in. Settlement stays in USDC on Base; local amounts are indicative.",
};
const COPY: Record<string, Copy> = {
  en: EN,
  ru: { t: "FX-стол: каждая арктическая цифра в вашей валюте", l: "Живые справочные курсы ЕЦБ и Банка России, двусторонний конвертер, полная таблица курсов, цены x402 и капитал фондов в валюте, в которой вы думаете. Расчёты по-прежнему в USDC на Base; местные суммы ориентировочные." },
  zh: { t: "汇率工作台：北极的每个数字都用你的货币显示", l: "欧洲央行与俄罗斯央行实时参考汇率、双向换算器、完整汇率表、x402 价格与基金规模，全部换算成你熟悉的货币。结算仍以 Base 上的 USDC 进行；本币金额仅供参考。" },
  ja: { t: "FXデスク：北極のあらゆる数字をあなたの通貨で", l: "ECBとロシア中銀の最新参考相場、双方向コンバーター、全レート表、x402料金とファンド残高を、あなたが考える通貨に換算。決済はBase上のUSDC。現地通貨額は目安です。" },
  ko: { t: "FX 데스크: 북극의 모든 숫자를 당신의 통화로", l: "ECB와 러시아 중앙은행 기준 환율, 양방향 환산기, 전체 환율표, x402 가격과 펀드 자산을 당신이 생각하는 통화로. 결제는 Base의 USDC. 현지 통화 금액은 참고용입니다." },
  el: { t: "FX desk: κάθε αρκτικός αριθμός στο νόμισμά σας", l: "Ζωντανές ισοτιμίες αναφοράς ΕΚΤ και Κεντρικής Τράπεζας Ρωσίας, αμφίδρομος μετατροπέας, πλήρης πίνακας, τιμές x402 και κεφάλαια ταμείων στο νόμισμα που σκέφτεστε. Ο διακανονισμός μένει σε USDC στο Base· τα τοπικά ποσά είναι ενδεικτικά." },
  de: { t: "FX-Desk: jede Arktis-Zahl in Ihrer Währung", l: "Aktuelle Referenzkurse von EZB und russischer Zentralbank, ein Zwei-Wege-Umrechner, die vollständige Kurstabelle, x402-Preise und Fondskapital in der Währung, in der Sie denken. Abrechnung bleibt USDC auf Base; lokale Beträge sind Richtwerte." },
  nl: { t: "FX-desk: elk Arctisch getal in uw munt", l: "Actuele referentiekoersen van de ECB en de Russische centrale bank, een tweerichtingsomzetter, de volledige koerstabel, x402-prijzen en fondsvermogen in de munt waarin u denkt. Afrekening blijft USDC op Base; lokale bedragen zijn indicatief." },
  fr: { t: "Bureau FX : chaque chiffre arctique dans votre monnaie", l: "Taux de référence en direct de la BCE et de la Banque de Russie, convertisseur bidirectionnel, table complète des taux, prix x402 et encours des fonds dans la monnaie dans laquelle vous pensez. Le règlement reste en USDC sur Base ; les montants locaux sont indicatifs." },
  es: { t: "Mesa FX: cada cifra ártica en tu moneda", l: "Tipos de referencia en vivo del BCE y del Banco de Rusia, conversor bidireccional, tabla completa de tipos, precios x402 y activos de fondos en la moneda en la que piensas. La liquidación sigue en USDC en Base; los importes locales son indicativos." },
  it: { t: "Desk FX: ogni cifra artica nella tua valuta", l: "Tassi di riferimento in tempo reale della BCE e della Banca di Russia, convertitore bidirezionale, tabella completa, prezzi x402 e patrimoni dei fondi nella valuta in cui pensi. Il regolamento resta in USDC su Base; gli importi locali sono indicativi." },
  pt: { t: "Mesa FX: cada número do Ártico na sua moeda", l: "Taxas de referência ao vivo do BCE e do Banco da Rússia, conversor bidirecional, tabela completa, preços x402 e ativos de fundos na moeda em que pensa. A liquidação continua em USDC na Base; os valores locais são indicativos." },
  tr: { t: "FX masası: her Arktik rakam kendi para biriminizde", l: "ECB ve Rusya Merkez Bankası canlı referans kurları, iki yönlü çevirici, tam kur tablosu, x402 fiyatları ve fon varlıkları düşündüğünüz para biriminde. Ödeme Base'de USDC olarak kalır; yerel tutarlar göstergeseldir." },
  ar: { t: "مكتب الصرف: كل رقم شمالي بعملتك", l: "أسعار مرجعية حية من البنك المركزي الأوروبي وبنك روسيا، محوّل ثنائي الاتجاه، جدول الأسعار الكامل، أسعار x402 وأصول الصناديق بالعملة التي تفكر بها. التسوية تبقى بـ USDC على Base؛ المبالغ المحلية إرشادية." },
  hi: { t: "FX डेस्क: आर्कटिक का हर आंकड़ा आपकी मुद्रा में", l: "ECB और रूस के केंद्रीय बैंक की लाइव संदर्भ दरें, दोतरफ़ा कन्वर्टर, पूरी दर तालिका, x402 कीमतें और फंड परिसंपत्तियाँ उसी मुद्रा में जिसमें आप सोचते हैं। भुगतान Base पर USDC में ही रहता है; स्थानीय राशियाँ सांकेतिक हैं।" },
  vi: { t: "Bàn FX: mọi con số Bắc Cực trong tiền của bạn", l: "Tỷ giá tham chiếu trực tiếp từ ECB và Ngân hàng Nga, bộ chuyển đổi hai chiều, bảng tỷ giá đầy đủ, giá x402 và tài sản quỹ theo loại tiền bạn nghĩ. Thanh toán vẫn bằng USDC trên Base; số tiền địa phương chỉ mang tính tham khảo." },
  id: { t: "Meja FX: setiap angka Arktik dalam uang Anda", l: "Kurs referensi langsung ECB dan Bank Rusia, konverter dua arah, tabel kurs lengkap, harga x402 dan aset dana dalam mata uang yang Anda pikirkan. Penyelesaian tetap USDC di Base; jumlah lokal bersifat indikatif." },
  da: { t: "FX-desk: hvert arktisk tal i din valuta", l: "Live referencekurser fra ECB og Ruslands centralbank, en tovejs-konverter, den fulde kurstabel, x402-priser og fondsformue i den valuta, du tænker i. Afregning forbliver USDC på Base; lokale beløb er vejledende." },
  fi: { t: "FX-työpöytä: jokainen arktinen luku omassa valuutassasi", l: "ECB:n ja Venäjän keskuspankin tuoreet viitekurssit, kaksisuuntainen muunnin, täysi kurssitaulukko, x402-hinnat ja rahastojen varat siinä valuutassa, jossa ajattelet. Maksut säilyvät USDC:nä Basessa; paikalliset summat ovat viitteellisiä." },
  sv: { t: "FX-desk: varje arktiskt tal i din valuta", l: "Live-referenskurser från ECB och Rysslands centralbank, en dubbelriktad omvandlare, hela kurstabellen, x402-priser och fondförmögenhet i valutan du tänker i. Avräkning sker fortfarande i USDC på Base; lokala belopp är vägledande." },
  nb: { t: "FX-desk: hvert arktiske tall i din valuta", l: "Live referansekurser fra ECB og Russlands sentralbank, en toveis konverter, hele kurstabellen, x402-priser og fondsformue i valutaen du tenker i. Oppgjør er fortsatt USDC på Base; lokale beløp er veiledende." },
  is: { t: "FX-borð: hver einasti norðurslóðatölur í þínum gjaldmiðli", l: "Nýjustu viðmiðunargengi ECB og seðlabanka Rússlands, tvíhliða umreiknari, full gengistafla, x402 verð og eignir sjóða í þeim gjaldmiðli sem þú hugsar í. Uppgjör er áfram í USDC á Base; staðbundnar upphæðir eru leiðbeinandi." },
  cs: { t: "FX stůl: každé arktické číslo ve vaší měně", l: "Živé referenční kurzy ECB a ruské centrální banky, obousměrný převodník, úplná tabulka kurzů, ceny x402 a aktiva fondů v měně, ve které přemýšlíte. Vypořádání zůstává v USDC na Base; místní částky jsou orientační." },
  nn: { t: "FX-skriv: kvar arktisk tal i valutaen din", l: "Ferske referansekursar frå ECB og Sentralbanken i Russland, ein tovegs omreknar, heile kurstabellen, x402-prisar og fondsformue i valutaen du tenkjer i. Oppgjer er framleis USDC på Base; lokale beløp er rettleiande." },
  se: { t: "FX: árktalaš logut du valuhtas" },
  kl: { t: "FX: Issittumi kisitsisit aningaasanni" },
  iu: { t: "FX: ᐅᑭᐅᖅᑕᖅᑐᒥ ᓈᓴᐅᑏᑦ ᑮᓇᐅᔭᖅᑎᒍᑦ" },
  fo: { t: "FX: Arktisk tøl í tínum gjaldoyra" },
};
function copyFor(l: string): Copy {
  const c = COPY[l];
  return { t: c?.t || EN.t, l: c?.l || EN.l };
}

const ZERO = new Set(["JPY", "KRW", "ISK", "HUF", "CLP", "VND", "IDR", "PYG", "UGX", "RWF", "VUV", "XAF", "XOF", "XPF", "KMF", "DJF", "GNF", "BIF"]);

function currencyName(code: string, lang: string): string {
  try {
    return new Intl.DisplayNames([lang === "nb" ? "nb" : lang, "en"], { type: "currency" }).of(code) || code;
  } catch {
    return code;
  }
}

function num(v: number, lang: string, code?: string, max?: number): string {
  const digits = max ?? (ZERO.has(String(code || "").toUpperCase()) ? 0 : Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 1 ? 2 : 4);
  try {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(v);
  } catch {
    return String(Math.round(v * 10000) / 10000);
  }
}

function money(v: number, code: string, lang: string): string {
  try {
    return new Intl.NumberFormat(lang, { style: "currency", currency: code, maximumFractionDigits: ZERO.has(code) ? 0 : Math.abs(v) >= 1000 ? 0 : 2 }).format(v);
  } catch {
    return `${num(v, lang, code)} ${code}`;
  }
}

type FxTable = NonNullable<Awaited<ReturnType<typeof loadFx>>>;

function crossPerUsd(rates: Record<string, number>, code: string): number | null {
  const usd = Number(rates.USD);
  if (!(usd > 0)) return null;
  if (code === "USD") return 1;
  const r = code === "EUR" ? 1 : Number(rates[code]);
  return r > 0 ? r / usd : null;
}

function rateCodes(fx: FxTable | null): string[] {
  const set = new Set<string>([...SW_CUR, "EUR", "USD"]);
  if (fx) Object.keys(fx.rates).forEach((c) => set.add(c));
  return [...set].filter((c) => /^[A-Z]{3}$/.test(c)).sort();
}

function optionsHTML(codes: string[], selected: string, lang: string): string {
  return codes.map((c) => `<option value="${c}"${c === selected ? " selected" : ""}>${c} · ${esc(currencyName(c, lang))}</option>`).join("");
}

function rateTable(fx: FxTable | null, lang: string): string {
  const rows = rateCodes(fx)
    .map((code) => {
      const perEur = fx ? (code === "EUR" ? 1 : Number(fx.rates[code]) || null) : null;
      const perUsd = fx ? crossPerUsd(fx.rates, code) : null;
      return `<tr><th scope="row"><a href="${pre(lang)}/fx/${code}" hreflang="${lang}">${code}</a></th><td>${esc(currencyName(code, lang))}</td><td class="n"><bdi dir="ltr">${perEur ? num(perEur, lang) : "·"}</bdi></td><td class="n"><bdi dir="ltr">${perUsd ? num(perUsd, lang) : "·"}</bdi></td><td class="n" data-per-usd="${code}"></td></tr>`;
    })
    .join("");
  return `<table class="fx-table">
  <caption>${fx ? `Reference rates as published${fx.stale ? " (cached snapshot)" : ""} · ECB ${esc(fx.sources.ECB?.date || "date n/a")}${fx.sources.CBR ? ` · CBR ${esc(fx.sources.CBR.date)}` : ""} · no rate is interpolated: a currency the feed does not publish shows ·` : "Reference rates are unavailable right now; no rate is shown and the converter keeps the last published figures."}</caption>
  <thead><tr><th scope="col">Code</th><th scope="col">Currency</th><th scope="col">Per 1 EUR</th><th scope="col">Per 1 USD</th><th scope="col">In your money</th></tr></thead>
  <tbody>${rows}</tbody></table>`;
}

function fundRail(): string {
  const list = [...fundsJson()].sort((a, b) => (b.aum_usd_bn || 0) - (a.aum_usd_bn || 0)).slice(0, 8);
  return list
    .map((f) => {
      const usd = Math.round((f.aum_usd_bn || 0) * 1e9);
      return `<li><a href="/funds/${esc(f.id)}">${esc(f.name)}</a> <span class="fx-mut">· ${esc(f.country)}</span> <b><bdi dir="ltr">$${num(f.aum_usd_bn || 0, "en")} bn</bdi></b>${f.aum_local ? ` <span class="fx-mut">(${esc(f.aum_local)})</span>` : ""} <data data-fx-compact data-usd="${usd}"></data></li>`;
    })
    .join("");
}

function ladderList(): string {
  const d = commercialOffersJson() as { ladder?: { skus?: { id: string; name: string; price: number; currency: string; runs?: number; badge?: string }[] } };
  const skus = d?.ladder?.skus || [];
  return skus
    .map((s) => `<li><a href="/x402/pay?sku=${encodeURIComponent(s.id)}">${esc(s.name)}</a> <span class="fx-mut">· ${s.runs || 1} run${(s.runs || 1) === 1 ? "" : "s"}${s.badge ? " · " + esc(s.badge) : ""}</span> <b><bdi dir="ltr">${s.price} ${esc(s.currency)}</bdi></b> ${/^USDC?$/i.test(s.currency) ? `<data data-usd="${s.price}"></data>` : ""}</li>`)
    .join("");
}

const FX_CSS = `
.fx-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) auto minmax(0,1.4fr);gap:10px 14px;align-items:end}
.fx-grid label{display:flex;flex-direction:column;gap:5px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.fx-grid input,.fx-grid select{background:#0f1a2c;color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:9px 11px;font:inherit;min-height:42px;min-width:0;width:100%}
.fx-grid input{font-variant-numeric:tabular-nums}
#fx-swap{min-height:42px;min-width:42px;border-radius:8px;border:1px solid var(--line);background:#173550;color:var(--fg);font-size:17px;cursor:pointer}
#fx-swap:hover{border-color:var(--acc)}
.fx-out{margin:16px 0 2px;font-size:clamp(20px,3.4vw,30px);font-weight:700;color:var(--gold);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.fx-note{color:var(--mut);font-size:12.5px;margin:4px 0 0;min-height:1.2em}
.fx-ex{list-style:none;display:flex;flex-wrap:wrap;gap:6px 16px;padding:0;margin:12px 0 0;font-size:13.5px;color:#c9d8e6}
.fx-ex data,.fx-lad data,.fx-funds data,.fx-mut{color:var(--acc);font-variant-numeric:tabular-nums}
.fx-mut{color:var(--mut)}
.fx-table{width:100%;border-collapse:collapse;font-size:14px;display:block;overflow-x:auto}
.fx-table caption{caption-side:top;text-align:left;color:var(--mut);font-size:12.5px;padding:0 0 10px}
.fx-table th,.fx-table td{border-bottom:1px solid var(--line);padding:7px 10px;text-align:left;white-space:nowrap}
.fx-table thead th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);position:sticky;top:0;background:#0a1827}
.fx-table td.n{text-align:right;font-variant-numeric:tabular-nums}
.fx-table tr:target th{color:var(--gold)}
.fx-lad,.fx-funds{list-style:none;padding:0;margin:8px 0 0}
.fx-lad li,.fx-funds li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between;border-bottom:1px dashed var(--line);padding:8px 0}
.fx-funds li{justify-content:flex-start}
.fx-funds b{margin-left:auto;color:var(--gold);font-variant-numeric:tabular-nums}
.fx-arc{list-style:none;padding:0;margin:8px 0 0}.fx-arc li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;border-bottom:1px dashed var(--line);padding:8px 0}.fx-arc li>a{text-decoration:none}.fx-arc b{color:var(--gold);font-variant-numeric:tabular-nums}
.fx-vote{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 4px}
.fx-vote button,.fx-chip{background:#0f1a2c;color:var(--fg);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font:inherit;cursor:pointer;min-height:40px}
.fx-vote button:hover,.fx-chip:hover{border-color:var(--acc)}
.fx-vote button[aria-pressed=true],.fx-chip[aria-pressed=true]{border-color:var(--gold);color:var(--gold);background:rgba(253,224,71,.08)}
.fx-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.fx-thanks{color:#86efac;font-weight:600}
.fx-agents{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px 18px;font-size:14px}
.fx-agents code{color:var(--acc)}
.fx-badge{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:12px;color:var(--mut);margin-inline-start:8px}
@media (max-width:760px){.fx-grid{grid-template-columns:1fr 1fr}.fx-grid label:first-child{grid-column:1/-1}#fx-swap{grid-column:2;justify-self:start}}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;

function deskScript(lang: string, initial: FxTable | null, defaultTo: string): string {
  const rates = initial ? JSON.stringify({ base: initial.base, rates: initial.rates, sources: initial.sources, fetched_at: initial.fetched_at, stale: initial.stale || false }).replace(/</g, "\\u003c") : "{}";
  return `<script type="application/json" id="fx-rates-json">${rates}</script>
<script>
(function(){
  var desk=document.getElementById("fx-desk"); if(!desk) return;
  var LANG=${JSON.stringify(lang)};
  var DATA={}; try{ DATA=JSON.parse(document.getElementById("fx-rates-json").textContent||"{}"); }catch(e){}
  var R=DATA.rates||{}, SRC=DATA.sources||{};
  var from=document.getElementById("fx-from"), to=document.getElementById("fx-to"), amt=document.getElementById("fx-amt"),
      out=document.getElementById("fx-out"), note=document.getElementById("fx-conv-note"), swap=document.getElementById("fx-swap");
  var ZERO={JPY:1,KRW:1,ISK:1,HUF:1,CLP:1,VND:1,IDR:1,PYG:1,UGX:1,RWF:1,VUV:1,XAF:1,XOF:1,XPF:1,KMF:1,DJF:1,GNF:1,BIF:1};
  function rate(c){ if(!c) return null; c=String(c).toUpperCase(); if(c==="EUR") return 1; var r=Number(R[c]); return isFinite(r)&&r>0?r:null; }
  function conv(v,a,b){ var x=rate(a), y=rate(b); return x&&y ? v/x*y : null; }
  function fmt(v,c){ c=c==="USDC"?"USD":c; var z=ZERO[c]||Math.abs(v)>=1000?0:Math.abs(v)>=1?2:4;
    try{ return new Intl.NumberFormat(LANG,{style:"currency",currency:c,maximumFractionDigits:z}).format(v); }catch(e){ return (Math.round(v*100)/100)+" "+c; } }
  try{ var sv=localStorage.getItem("atlx-cur"); if(sv&&to&&to.querySelector('option[value="'+sv+'"]')) to.value=sv; }catch(e){}
  function calc(){
    var v=parseFloat(String(amt.value).replace(",",".")); if(!isFinite(v)) v=0;
    var a=from.value,b=to.value,one=conv(1,a,b),y=conv(v,a,b);
    if(y==null){ out.textContent="\\u2014"; note.textContent="No published rate for "+(rate(a)?b:a)+"; the figure stays in "+a+"."; return; }
    out.textContent=fmt(v,a)+" = "+fmt(y,b);
    var src=SRC.ECB&&SRC.ECB.date?"ECB "+SRC.ECB.date:"reference rates";
    if((b==="RUB"||b==="AED")&&SRC.CBR&&SRC.CBR.date) src+=" / CBR "+SRC.CBR.date;
    note.textContent="1 "+a+" = "+fmt(one,b)+" \\u00b7 "+src+(DATA.stale?" \\u00b7 cached":"")+" \\u00b7 settles in USDC";
    [].forEach.call(document.querySelectorAll("[data-per-usd]"),function(el){ var z=conv(1,el.getAttribute("data-per-usd"),b); if(z==null){el.textContent="\\u00b7";return;} el.textContent=fmt(z,b); });
  }
  [from,to,amt].forEach(function(el){ if(el){ el.addEventListener("input",calc); el.addEventListener("change",calc); } });
  if(swap) swap.addEventListener("click",function(){ var t=from.value; from.value=to.value; to.value=t; calc(); });
  if(to) to.addEventListener("change",function(){ try{ localStorage.setItem("atlx-cur",to.value); }catch(e){} if(window.atlFx&&window.atlFx.set) window.atlFx.set(to.value); else try{ document.dispatchEvent(new CustomEvent("atl:fx-set",{detail:{currency:to.value}})); }catch(e){} });
  try{ var sv=localStorage.getItem("atlx-cur"); if(sv && [].some.call(to.options,function(o){return o.value===sv;})) to.value=sv; }catch(e){}
  calc();

  /* --- A/B layout + aggregate feedback, queued on the device first --- */
  var VK="atl-fx-exp-v1", UK="atl-fx-visitor-v1", QK="atl-fx-fb-q-v1", EK="atl-fx-exp-log-v1";
  function ls(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function ss(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  function vid(){ var v=ls(UK); if(!v){ v=Math.random().toString(36).slice(2)+Date.now().toString(36); ss(UK,v); } return v; }
  function hash(s){ var h=2166136261>>>0; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  var V=["A","B","C"][hash(vid())%3];
  try{ var q=new URLSearchParams(location.search).get("fxv"); if(q&&/^[abc]$/i.test(q)) V=q.toUpperCase(); }catch(e){}
  var ORDER={A:["fx-conv","fx-rates","fx-ladder","fx-aum"],B:["fx-rates","fx-conv","fx-aum","fx-ladder"],C:["fx-aum","fx-ladder","fx-conv","fx-rates"]}[V];
  var wrap=document.getElementById("fx-blocks");
  if(wrap&&ORDER) ORDER.forEach(function(id){ var n=document.getElementById(id); if(n) wrap.appendChild(n); });
  desk.setAttribute("data-fx-variant",V);
  function queue(o){ var q=[]; try{ q=JSON.parse(ls(QK)||"[]"); }catch(e){} q.push(o); if(q.length>50) q=q.slice(-50); ss(QK,JSON.stringify(q)); }
  function drain(){ var q=[]; try{ q=JSON.parse(ls(QK)||"[]"); }catch(e){} if(!q.length) return;
    fetch("/api/fx/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(q[0])})
      .then(function(r){ if(!r.ok) throw new Error("http "+r.status); q.shift(); ss(QK,JSON.stringify(q)); if(q.length) drain(); })
      .catch(function(){}); }
  var today=new Date().toISOString().slice(0,10), seen=null; try{ seen=JSON.parse(ls(EK)||"null"); }catch(e){}
  if(!seen||seen.d!==today||seen.v!==V){ ss(EK,JSON.stringify({d:today,v:V})); queue({e:"exposure",v:V,lang:LANG}); }
  var vote=null, reason=null;
  var voteBtns=[].slice.call(document.querySelectorAll("[data-vote]"));
  voteBtns.forEach(function(b){ b.addEventListener("click",function(){ vote=b.getAttribute("data-vote");
    voteBtns.forEach(function(x){ x.setAttribute("aria-pressed",x===b?"true":"false"); });
    var rs=document.getElementById("fx-reasons"); if(rs) rs.hidden=false;
    var send=document.getElementById("fx-send"); if(send) send.hidden=false;
  }); });
  var chips=[].slice.call(document.querySelectorAll("[data-reason]"));
  chips.forEach(function(b){ b.addEventListener("click",function(){ reason=b.getAttribute("data-reason");
    chips.forEach(function(x){ x.setAttribute("aria-pressed",x===b?"true":"false"); }); }); });
  var send=document.getElementById("fx-send");
  if(send) send.addEventListener("click",function(){ if(!vote) return;
    queue({e:"vote",v:V,vote:vote,reason:reason||"other",lang:LANG}); drain();
    send.hidden=true; var th=document.getElementById("fx-thanks"); if(th) th.hidden=false;
  });
  addEventListener("online",drain); drain();
})();
</script>`;
}

export async function fxDeskPage(lang = "en"): Promise<string> {
  return fxDeskHTML(lang, await loadFx());
}

/** The page itself, pure: the rates table is the only input that needs I/O. */
export function fxDeskHTML(lang: string, fx: FxTable | null): string {
  const l = (FX_LOCALES as readonly string[]).includes(lang) ? lang : "en";
  const copy = copyFor(l);
  const p = pre(l);
  const canonical = `${ORIGIN}${p}/fx`;
  const codes = rateCodes(fx);
  const def = DEF_CUR[l] || "USD";
  const rtl = l === "ar";
  const date = fx?.sources?.ECB?.date || "reference rates unavailable";
  const alts = [
    ...FX_LOCALES.map((x) => `<link rel="alternate" hreflang="${x}" href="${ORIGIN}${pre(x)}/fx">`),
    `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/fx">`,
  ].join("\n");
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: copy.t, description: copy.l, url: canonical, inLanguage: l, isPartOf: { "@type": "WebSite", name: "Arctic Trade Lanes", url: ORIGIN } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Arctic Trade Lanes", item: `${ORIGIN}${p || "/"}` },
      { "@type": "ListItem", position: 2, name: "FX desk", item: canonical },
    ] },
  ];
  const fromOpts = optionsHTML(codes, "USD", l);
  const toOpts = optionsHTML(codes, def, l);
  const examples = [5, 20, 149].map((v) => `<li>${v} USDC → <data data-usd="${v}"></data></li>`).join("") + `<li>49 USD → <data data-usd="49"></data></li>`;
  const body = `
${fundsTopBar({})}
<main>
  <nav class="bc" style="font-size:13px;color:var(--mut);margin:14px 0 0"><a href="${p || "/"}" style="color:var(--mut)">Home</a> › FX desk</nav>
  ${fundsHero({
    eyebrow: ["Arctic money", "multicurrency", `${FX_LOCALES.length} language editions`],
    title: copy.t,
    lede: copy.l,
    facts: [
      { v: String(codes.length), k: "currencies published" },
      { v: date, k: "reference date" },
      { v: String(FX_LOCALES.length), k: "editions" },
      { v: "USDC", k: "settlement · Base" },
    ],
    chips: ["Indicative local money · the x402 charge never leaves USDC", "Works offline from the last cached snapshot"],
  })}
  <nav class="ex-langs" aria-label="FX desk language editions" style="display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:12px 0 18px">${FX_LOCALES.map((x) => `<a href="${pre(x)}/fx" hreflang="${x}" lang="${x}" style="border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px;text-decoration:none;color:var(--fg)${x === l ? ";border-color:var(--gold);color:var(--gold)" : ""}">${esc(LOCALE_NAMES[x] || x)}</a>`).join("")}</nav>

  <div id="fx-desk" data-lang="${l}" data-fx-variant="A">
  <div id="fx-blocks">
  <section class="card" id="fx-conv" aria-label="Currency converter">
    ${fundsH2("Converter", "two-way · every published currency · your language's number format")}
    <div class="fx-grid">
      <label for="fx-amt">Amount<input id="fx-amt" type="text" inputmode="decimal" value="1000" autocomplete="off" spellcheck="false"></label>
      <label for="fx-from">From<select id="fx-from">${fromOpts}</select></label>
      <button id="fx-swap" type="button" aria-label="Swap currencies">⇄</button>
      <label for="fx-to">To<select id="fx-to">${toOpts}</select></label>
    </div>
    <p class="fx-out"><output id="fx-out" for="fx-amt fx-from fx-to" aria-live="polite">…</output></p>
    <p class="fx-note" id="fx-conv-note" aria-live="polite"></p>
    <ul class="fx-ex">${examples}</ul>
  </section>

  <section class="card" id="fx-rates" aria-label="Reference rates table">
    ${fundsH2("Reference rates", "ECB daily · Bank of Russia for RUB/AED · each source dated")}
    ${rateTable(fx, l)}
    <p class="fx-note">Machine-readable: <a href="/api/atl-fx">/api/atl-fx</a> · settlement asset: USDC on Base (chain 8453) · <a href="/x402/pay">x402 pay sheet</a></p>
  </section>

  <section class="card" id="fx-arctic" aria-label="Arctic currencies">
    ${fundsH2("Arctic currencies", `all ${ARCTIC_CURRENCIES.length} currencies of the Arctic states · live reference rate · one FX page each`)}
    <ul class="fx-arc">${ARCTIC_CURRENCIES.map((c) => {
      const perUsd = fx ? crossPerUsd(fx.rates, c.code) : null;
      const langs = ARCTIC_LANGUAGES.filter((x) => x.currency === c.code).length;
      return `<li><a href="${p}/fx/${c.code}" hreflang="${l}"><b>${c.code}</b> <span class="fx-mut">${esc(c.symbol)}</span> ${esc(currencyName(c.code, l))}</a> <span class="fx-mut">${esc(c.region)} · ${langs} ${langs === 1 ? "language" : "languages"}</span> <b><bdi dir="ltr">${perUsd ? money(perUsd, c.code, l) : "·"}</bdi></b> <span class="fx-mut">per 1 USDC</span></li>`;
    }).join("")}</ul>
    <p class="fx-note">Every Arctic currency has its own FX-only page in every edition (<a href="${p}/fx/NOK">/fx/NOK</a>, <a href="${p}/fx/RUB">/fx/RUB</a>, <a href="${p}/fx/CAD">/fx/CAD</a>, <a href="${p}/fx/DKK">/fx/DKK</a>, <a href="${p}/fx/ISK">/fx/ISK</a>, <a href="${p}/fx/SEK">/fx/SEK</a>, <a href="${p}/fx/EUR">/fx/EUR</a>, <a href="${p}/fx/USD">/fx/USD</a>). Settlement stays in USDC on Base; these are reference conversions. The full catalogue of languages and money is <a href="/languages">/languages</a>.</p>
  </section>

  <section class="card" id="fx-ladder" aria-label="x402 prices in local money">
    ${fundsH2("What the paid rail costs", "the one price list · USDC · converted for orientation")}
    <ul class="fx-lad">${ladderList()}</ul>
    <p class="fx-note">The charge is the USDC figure. The converted line is what your bank would roughly show if you converted it, not a quote and not a second price.</p>
  </section>

  <section class="card" id="fx-aum" aria-label="Fund AUM in local money">
    ${fundsH2("Project numbers: fund AUM", "eight largest mapped funds · disclosed AUM · mixed dates")}
    <ul class="fx-funds">${fundRail()}</ul>
    <p class="fx-note">AUM is the fund's own disclosed figure, converted for reading only. <a href="/funds">All 48 funds →</a></p>
  </section>
  </div>

  <section class="card" id="fx-feedback" aria-label="FX desk feedback">
    ${fundsH2("Was this desk useful?", "three layouts are tested · aggregate votes only · no account")}
    <p>Your vote tunes which section order most visitors get. Nothing personal is stored: a variant letter, a vote and a reason.</p>
    <div class="fx-vote"><button type="button" data-vote="up" aria-pressed="false">👍 Useful</button><button type="button" data-vote="down" aria-pressed="false">👎 Needs work</button></div>
    <div id="fx-reasons" hidden>
      <p class="fx-note">What should improve?</p>
      <div class="fx-chips">${["rates", "layout", "language", "conversion", "speed", "agent", "other"].map((r) => `<button type="button" class="fx-chip" data-reason="${r}" aria-pressed="false">${r}</button>`).join("")}</div>
    </div>
    <p><button type="button" id="fx-send" hidden>Send feedback</button></p>
    <p class="fx-thanks" id="fx-thanks" hidden>Thanks -- saved on this device and synced when online.</p>
    <p class="fx-note">Aggregate store: <a href="/api/fx/feedback">/api/fx/feedback</a> (GET summary · POST one event).</p>
  </section>
  </div>

  <section class="card" id="fx-agents" aria-label="Machine surfaces">
    ${fundsH2("For people and their agents", "the same figures, machine-readable")}
    <div class="fx-agents">
      <div><code>GET /api/atl-fx</code> -- every published rate, each source dated</div>
      <div><code>GET /api/commercial-offers.json</code> -- the price list in USDC</div>
      <div><code>GET /api/funds.json</code> -- AUM in USD and the fund's own local text</div>
      <div><code>GET /api/fx/feedback</code> -- aggregate vote summary</div>
      <div><code>GET /fx/&lt;CODE&gt;</code> -- one FX-only page per published currency, in every edition</div>
      <div><code>GET /mcp</code> · <code>GET /openapi.json</code> -- the agent surface</div>
      <div><code>GET /llms.txt</code> -- what this site is, in plain text</div>
    </div>
  </section>

  <p class="lede" style="margin-top:22px">Method: rates are the European Central Bank daily euro reference rates and, only for RUB and AED, the Bank of Russia daily rates -- each dated by its publisher. The converter cross-rates through EUR and never interpolates a missing currency. Local amounts are indicative conversions for orientation; they are not a settlement quote and they never change what an x402 payment asks a wallet to sign.</p>
</main>
${fundsFooter({ current: "fx", lang: l, extra: `<nav class="langs" aria-label="Languages">${FX_LOCALES.map((x) => `<a href="${pre(x)}/fx" hreflang="${x}" lang="${x}"${x === l ? ' aria-current="page"' : ""}>${x.toUpperCase()}</a>`).join("")}</nav>` })}
${deskScript(l, fx, def)}
${FX_BOOT}
</body>
</html>`;
  return `<!doctype html><html lang="${l}"${rtl ? ' dir="rtl"' : ""}><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(copy.t)} | Arctic Trade Lanes</title>
<meta name="description" content="${esc(copy.l)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${canonical}">
${alts}
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(copy.t)}">
<meta property="og:description" content="${esc(copy.l)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ORIGIN}/og/funds/fx-desk.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Arctic Trade Lanes FX desk: every figure in your own currency">
<meta property="og:locale" content="${l}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${ORIGIN}/og/funds/fx-desk.png">
<meta name="twitter:site" content="@alexdolbun">
<link rel="alternate" type="application/json" href="/api/atl-fx" title="Reference rates JSON">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>
:root{color-scheme:dark;--bg:#07121f;--fg:#e6eef7;--mut:#8fa6bb;--line:#18324d;--card:#0b1a2b;--acc:#7cc8ff;--gold:#fde047}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:var(--acc)}header.top,main,footer.top{max-width:1100px;margin:0 auto;padding:14px 18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:14px 0}
footer.top{border-top:1px solid var(--line);margin-top:30px;font-size:13px;color:var(--mut)}
.langs{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:10px;font-size:12.5px}.langs a{color:var(--mut);text-decoration:none}.langs a:hover{color:var(--fg)}.langs a[aria-current]{color:var(--fg);font-weight:700}
${fundsChromeCss()}${FX_CSS}
</style>
</head>
<body>${body}`;
}

export function fxDeskSitemap(): string {
  const alts = [
    ...FX_LOCALES.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${ORIGIN}${pre(x)}/fx"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/fx"/>`,
  ].join("\n");
  const rows = FX_LOCALES.map(
    (x) => `  <url>\n    <loc>${ORIGIN}${pre(x)}/fx</loc>\n    <lastmod>2026-12-18</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${x === "en" ? "0.8" : "0.7"}</priority>\n${alts}\n  </url>`,
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows}\n</urlset>`;
}

