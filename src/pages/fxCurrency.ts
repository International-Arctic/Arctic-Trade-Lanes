/**
 * FX-CURRENCY-PAGES-20261219 -- one FX-only page per published currency:
 * /fx/<CODE> and /<lc>/fx/<CODE> for every served locale.
 *
 * Why: the desk (/fx) is where the conversion is explained; these pages are
 * where a single currency is explained -- a converter pinned to it, the HNWI ($1M)
 * / UHNWI ($30M) private-capital gates restated in it, the x402 ladder
 * and the mapped funds' AUM in it, and the cross-rate strip. They exist to be
 * A/B tested and to collect per-currency feedback, so the same aggregate-only
 * store (/api/fx/feedback) receives votes tagged with the page's surface.
 *
 * Honesty rules (same as the desk): no rate is interpolated, a currency the
 * feed does not publish keeps its un-converted figure with a note, settlement
 * is always USDC on Base and local amounts are indicative -- never a second
 * price. Every page is server-rendered, so crawlers and no-JS readers get the
 * numbers as text; the script only re-renders on input.
 */

import { HOME_LOCALES, LOCALE_NAMES } from "../home/homeExtras";
import { DEF_CUR, SW_CUR } from "../home/currency";
import { FX_BOOT } from "../home/fxModule";
import { fundsTopBar, fundsHero, fundsH2, fundsChromeCss, fundsFooter } from "../funds/fundsChrome";
import { commercialOffersJson } from "../api/commercialOffers";
import { bakedFx, loadFx } from "../home/v2/v2Routes";
import { fundsJson } from "./fundsMap";

const ORIGIN = "https://arctictradelanes.com";
export const FX_CURRENCY_LOCALES = HOME_LOCALES;
const pre = (l: string) => (l === "en" ? "" : `/${l}`);
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type FxTable = NonNullable<Awaited<ReturnType<typeof loadFx>>>;

function bakedRates(): Record<string, number> {
  // The shipped snapshot is USD-based; bakedFx() restates it in the live feed's
  // convention (units per 1 EUR, EUR = 1) so one arithmetic path reads both.
  return bakedFx()?.rates || {};
}

/** The static universe of currency pages: every served currency plus every baked rate. */
export function fxCurrencyCodes(): string[] {
  const set = new Set<string>([...SW_CUR, "EUR", "USD"]);
  Object.keys(bakedRates()).forEach((c) => set.add(c));
  return [...set].filter((c) => /^[A-Z]{3}$/.test(c)).sort();
}
const CODES = fxCurrencyCodes();
const CODE_SET = new Set(CODES);
export function isFxCurrency(code: string): boolean {
  return CODE_SET.has(String(code || "").toUpperCase());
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

/** Units of `code` per 1 USD (the feed is EUR-based, so cross through USD). */
function perUsd(rates: Record<string, number>, code: string): number | null {
  const usd = code === "USD" ? 1 : Number(rates.USD);
  const r = code === "USD" ? 1 : code === "EUR" ? 1 : Number(rates[code]);
  if (!(usd > 0) || !(r > 0)) return null;
  // rates are "units per 1 EUR" (EUR = 1), so units per USD = rate/rate(USD)
  return code === "EUR" ? 1 / usd : r / usd;
}

function usdPer(rates: Record<string, number>, code: string): number | null {
  const p = perUsd(rates, code);
  return p && p > 0 ? 1 / p : null;
}

function conv(rates: Record<string, number>, v: number, from: string, to: string): number | null {
  const a = usdPer(rates, from), b = usdPer(rates, to);
  return a != null && b != null && b > 0 ? v * a / b : null;
}

/* --- localized title / lede templates --------------------------------------- */
const T: Record<string, string> = {
  en: "{name} ({code}) in your money",
  ru: "{name} ({code}) в вашей валюте",
  zh: "{name}（{code}）换算成你的货币",
  ja: "{name}（{code}）をあなたの通貨で",
  ko: "{name}({code})을 당신의 통화로",
  el: "{name} ({code}) στο νόμισμά σας",
  de: "{name} ({code}) in Ihrer Währung",
  nl: "{name} ({code}) in uw munt",
  fr: "{name} ({code}) dans votre monnaie",
  es: "{name} ({code}) en tu moneda",
  it: "{name} ({code}) nella tua valuta",
  pt: "{name} ({code}) na sua moeda",
  tr: "{name} ({code}) kendi para biriminizde",
  ar: "{name} ({code}) بعملتك",
  hi: "{name} ({code}) आपकी मुद्रा में",
  vi: "{name} ({code}) trong tiền của bạn",
  id: "{name} ({code}) dalam uang Anda",
  da: "{name} ({code}) i din valuta",
  fi: "{name} ({code}) omassa valuutassasi",
  sv: "{name} ({code}) i din valuta",
  nb: "{name} ({code}) i din valuta",
  is: "{name} ({code}) í þínum gjaldmiðli",
  cs: "{name} ({code}) ve vaší měně",
  nn: "{name} ({code}) i valutaen din",
  iu: "{name} ({code}) ᑮᓇᐅᔭᖅᑎᒍᑦ",
  fo: "{name} ({code}) í tínum gjaldoyra",
};
const L: Record<string, string> = {
  en: "One currency, every number: the converter, cross rates, the private-capital gates, x402 prices and the mapped funds' AUM, all read in {code}. Settlement stays in USDC on Base; {code} amounts are indicative conversions, never a second price.",
  ru: "Одна валюта -- все цифры: конвертер, кросс-курсы, пороги частного капитала, цены x402 и капитал фондов в {code}. Расчёты по-прежнему в USDC на Base; суммы в {code} ориентировочные, это не вторая цена.",
  zh: "一种货币，全部数字：换算器、交叉汇率、私人资本门槛、x402 价格与基金规模，全部以 {code} 显示。结算仍为 Base 上的 USDC；{code} 金额仅供参考，绝非第二个价格。",
  ja: "ひとつの通貨ですべての数字を：換算器、クロスレート、プライベートキャピタルの基準、x402 料金、ファンド残高をすべて {code} で表示。決済は Base 上の USDC。{code} の金額は目安であり、二つ目の価格ではありません。",
  ko: "하나의 통화로 모든 숫자를: 환산기, 교차 환율, 프라이빗 캐피털 기준, x402 가격, 펀드 자산을 모두 {code}로 표시. 결제는 Base의 USDC. {code} 금액은 참고용이며 두 번째 가격이 아닙니다.",
  el: "Ένα νόμισμα, όλοι οι αριθμοί: μετατροπέας, σταυρωτές ισοτιμίες, όρια ιδιωτικού κεφαλαίου, τιμές x402 και κεφάλαια ταμείων σε {code}. Διακανονισμός σε USDC στο Base· τα ποσά {code} είναι ενδεικτικά, ποτέ δεύτερη τιμή.",
  de: "Eine Währung, alle Zahlen: Umrechner, Kreuzkurse, Schwellen für privates Kapital, x402-Preise und Fondskapital in {code}. Abrechnung bleibt USDC auf Base; {code}-Beträge sind Richtwerte, nie ein zweiter Preis.",
  nl: "Eén munt, alle getallen: omzetter, kruiskoersen, drempels voor privévermogen, x402-prijzen en fondsvermogen in {code}. Afrekening blijft USDC op Base; {code}-bedragen zijn indicatief, nooit een tweede prijs.",
  fr: "Une monnaie, tous les chiffres : convertisseur, taux croisés, seuils de capital privé, prix x402 et encours des fonds en {code}. Règlement en USDC sur Base ; les montants en {code} sont indicatifs, jamais un second prix.",
  es: "Una moneda, todos los números: conversor, tipos cruzados, umbrales de capital privado, precios x402 y activos de fondos en {code}. Liquidación en USDC en Base; los importes en {code} son indicativos, nunca un segundo precio.",
  it: "Una valuta, tutti i numeri: convertitore, tassi incrociati, soglie di capitale privato, prezzi x402 e patrimoni dei fondi in {code}. Regolamento in USDC su Base; gli importi in {code} sono indicativi, mai un secondo prezzo.",
  pt: "Uma moeda, todos os números: conversor, taxas cruzadas, limites de capital privado, preços x402 e ativos dos fundos em {code}. Liquidação em USDC na Base; valores em {code} são indicativos, nunca um segundo preço.",
  tr: "Tek para birimi, tüm sayılar: çevirici, çapraz kurlar, özel sermaye eşikleri, x402 fiyatları ve fon varlıkları {code} cinsinden. Ödeme Base'de USDC; {code} tutarları göstergeseldir, ikinci fiyat değildir.",
  ar: "عملة واحدة وكل الأرقام: المحوّل، والأسعار المتقاطعة، وحدود رأس المال الخاص، وأسعار x402، وأصول الصناديق بـ {code}. التسوية بـ USDC على Base؛ مبالغ {code} إرشادية وليست سعراً ثانياً.",
  hi: "एक मुद्रा, सभी आंकड़े: कन्वर्टर, क्रॉस दरें, निजी पूंजी सीमाएँ, x402 कीमतें और फंड परिसंपत्तियाँ {code} में। भुगतान Base पर USDC में; {code} राशियाँ सांकेतिक हैं, दूसरी कीमत नहीं।",
  vi: "Một loại tiền, mọi con số: bộ chuyển đổi, tỷ giá chéo, ngưỡng vốn tư nhân, giá x402 và tài sản quỹ quy ra {code}. Thanh toán bằng USDC trên Base; số tiền {code} chỉ tham khảo, không phải giá thứ hai.",
  id: "Satu mata uang, semua angka: konverter, kurs silang, ambang kapital privat, harga x402 dan aset dana dalam {code}. Penyelesaian tetap USDC di Base; jumlah {code} bersifat indikatif, bukan harga kedua.",
  da: "Én valuta, alle tal: konverter, krydskurser, grænser for privat kapital, x402-priser og fondsformue i {code}. Afregning i USDC på Base; {code}-beløb er vejledende, aldrig en anden pris.",
  fi: "Yksi valuutta, kaikki luvut: muunnin, ristikurssit, yksityispääoman kynnykset, x402-hinnat ja rahastojen varat {code}-valuutassa. Maksut USDC:nä Basessa; {code}-summat ovat viitteellisiä, eivät toinen hinta.",
  sv: "En valuta, alla tal: omvandlare, korskurser, trösklar för privat kapital, x402-priser och fondförmögenhet i {code}. Avräkning i USDC på Base; {code}-belopp är vägledande, aldrig ett andra pris.",
  nb: "Én valuta, alle tall: omformer, krysskurser, terskler for privat kapital, x402-priser og fondsformue i {code}. Oppgjør i USDC på Base; {code}-beløp er veiledende, aldri en annen pris.",
  is: "Ein gjaldmiðill, allar tölur: umreiknari, krossgengi, viðmið einkafjármagns, x402 verð og eignir sjóða í {code}. Uppgjör í USDC á Base; {code}-upphæðir eru leiðbeinandi, aldrei annað verð.",
  cs: "Jedna měna, všechna čísla: převodník, křížové kurzy, hranice soukromého kapitálu, ceny x402 a aktiva fondů v {code}. Vypořádání v USDC na Base; částky v {code} jsou orientační, nikdy druhá cena.",
  nn: "Éin valuta, alle tala: omreknar, krosskursar, grenser for privat kapital, x402-prisar og fondsformue i {code}. Oppgjer i USDC på Base; {code}-beløp er rettleiande, aldri ein annan pris.",
};
function tpl(map: Record<string, string>, l: string, vars: Record<string, string>): string {
  const s = map[l] || map.en;
  return s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
}

const FX_CSS = `
.fx-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto minmax(0,1fr);gap:10px 14px;align-items:end}
.fx-grid label{display:flex;flex-direction:column;gap:5px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut)}
.fx-grid input,.fx-grid select{background:#0f1a2c;color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:9px 11px;font:inherit;min-height:42px;min-width:0;width:100%}
.fx-grid input{font-variant-numeric:tabular-nums}
#fx-swap{min-height:42px;min-width:42px;border-radius:8px;border:1px solid var(--line);background:#173550;color:var(--fg);font-size:17px;cursor:pointer}
.fx-out{margin:16px 0 2px;font-size:clamp(20px,3.4vw,30px);font-weight:700;color:var(--gold);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.fx-note{color:var(--mut);font-size:12.5px;margin:4px 0 0;min-height:1.2em}
.fx-ex{list-style:none;display:flex;flex-wrap:wrap;gap:6px 16px;padding:0;margin:12px 0 0;font-size:13.5px;color:#c9d8e6}
.fx-ex data,.fx-lad data,.fx-funds data,.fx-mut{color:var(--acc);font-variant-numeric:tabular-nums}
.fx-mut{color:var(--mut)}
.fx-cross{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:2px 18px;margin:8px 0 0}
.fx-cross div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px dashed var(--line);padding:6px 0;font-size:14px}
.fx-cross b{font-variant-numeric:tabular-nums;color:var(--gold)}
.fx-table{width:100%;border-collapse:collapse;font-size:14px;display:block;overflow-x:auto}
.fx-table caption{caption-side:top;text-align:left;color:var(--mut);font-size:12.5px;padding:0 0 10px}
.fx-table th,.fx-table td{border-bottom:1px solid var(--line);padding:7px 10px;text-align:left;white-space:nowrap}
.fx-table thead th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
.fx-table td.n{text-align:right;font-variant-numeric:tabular-nums}
.fx-lad,.fx-funds{list-style:none;padding:0;margin:8px 0 0}
.fx-lad li,.fx-funds li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between;border-bottom:1px dashed var(--line);padding:8px 0}
.fx-funds li{justify-content:flex-start}
.fx-funds b{margin-left:auto;color:var(--gold);font-variant-numeric:tabular-nums}
.fx-vote{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0 4px}
.fx-vote button,.fx-chip{background:#0f1a2c;color:var(--fg);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font:inherit;cursor:pointer;min-height:40px}
.fx-vote button:hover,.fx-chip:hover{border-color:var(--acc)}
.fx-vote button[aria-pressed=true],.fx-chip[aria-pressed=true]{border-color:var(--gold);color:var(--gold);background:rgba(253,224,71,.08)}
.fx-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.fx-thanks{color:#86efac;font-weight:600}
.fx-codes{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:10px 0 0}
.fx-codes a{border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px;text-decoration:none;color:var(--fg)}
.fx-codes a[aria-current]{border-color:var(--gold);color:var(--gold)}
.fx-codes a:hover{border-color:var(--acc)}
.fx-gates th{white-space:nowrap}
@media (max-width:760px){.fx-grid{grid-template-columns:1fr 1fr}.fx-grid label:first-child{grid-column:1/-1}#fx-swap{grid-column:2;justify-self:start}}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;

function rateCodes(fx: FxTable | null): string[] {
  const set = new Set<string>(CODES);
  if (fx) Object.keys(fx.rates).forEach((c) => set.add(c));
  return [...set].filter((c) => /^[A-Z]{3}$/.test(c)).sort();
}

function crossTable(rates: Record<string, number>, code: string, lang: string): string {
  const majors = ["USD", "EUR", "GBP", "CNY", "JPY", "RUB", "NOK", "CAD", "KRW", "INR", "CHF", "AED"];
  const def = DEF_CUR[lang] || "USD";
  const list = [...new Set([code, def, ...majors])].filter((c) => c !== code);
  return list
    .map((c) => {
      const v = conv(rates, 1, code, c);
      return `<div><span>1 ${code} = <span class="fx-mut">${esc(currencyName(c, lang))}</span></span><b><bdi dir="ltr">${v == null ? "·" : money(v, c, lang)}</bdi></b></div>`;
    })
    .join("");
}

function gatesTable(rates: Record<string, number>, code: string, lang: string): string {
  const rows: [number, string, string][] = [
    [1_000_000, "HNWI line", "high-net-worth individual, a private balance of one million dollars"],
    [30_000_000, "UHNWI gate", "ultra-high-net-worth individual, thirty million dollars"],
    [100_000_000, "Family-office scale", "the desk's slider top, one hundred million"],
    [1_000_000_000, "Fund AUM slider", "the AUM slider's top step"],
  ];
  return `<table class="fx-table fx-gates"><caption>Restated at today's reference rate -- the gate is a USD definition; the ${code} figure is the same gate in the money you think in.</caption>
  <thead><tr><th scope="col">USD definition</th><th scope="col">In ${code}</th><th scope="col">What it means</th></tr></thead>
  <tbody>${rows
    .map(([usd, label, note]) => {
      const v = conv(rates, usd, "USD", code);
      return `<tr><th scope="row"><bdi dir="ltr">$${num(usd, "en")}</bdi> · ${esc(label)}</th><td class="n"><bdi dir="ltr">${v == null ? "·" : money(v, code, lang)}</bdi></td><td>${esc(note)}</td></tr>`;
    })
    .join("")}</tbody></table>
  <p class="fx-note">The 1% annual AUM formula on $30M reads ${(() => { const v = conv(rates, 30_000_000, "USD", code); return v == null ? "·" : `${money(v * 0.01, code, lang)} / year`; })()} -- arithmetic, not an offer.</p>`;
}

function ladderList(rates: Record<string, number>, code: string, lang: string): string {
  const d = commercialOffersJson() as { ladder?: { skus?: { id: string; name: string; price: number; currency: string; runs?: number; badge?: string }[] } };
  const skus = d?.ladder?.skus || [];
  return skus
    .map((s) => {
      const usd = /^USDC?$/i.test(s.currency) ? s.price : null;
      const local = usd == null ? null : conv(rates, usd, "USD", code);
      return `<li><a href="/x402/pay?sku=${encodeURIComponent(s.id)}">${esc(s.name)}</a> <span class="fx-mut">· ${s.runs || 1} run${(s.runs || 1) === 1 ? "" : "s"}${s.badge ? " · " + esc(s.badge) : ""}</span> <b><bdi dir="ltr">${s.price} ${esc(s.currency)}</bdi></b>${local == null ? "" : ` <span class="fx-mut">≈ <bdi dir="ltr">${money(local, code, lang)}</bdi></span>`}</li>`;
    })
    .join("");
}

function fundList(rates: Record<string, number>, code: string, lang: string): string {
  const list = [...fundsJson()].sort((a, b) => (b.aum_usd_bn || 0) - (a.aum_usd_bn || 0)).slice(0, 12);
  return list
    .map((f) => {
      const usd = Math.round((f.aum_usd_bn || 0) * 1e9);
      const local = conv(rates, usd, "USD", code);
      return `<li><a href="/funds/${esc(f.id)}">${esc(f.name)}</a> <span class="fx-mut">· ${esc(f.country)}</span> <b><bdi dir="ltr">$ ${num(f.aum_usd_bn || 0, "en")} bn</bdi></b>${local == null ? "" : ` <span class="fx-mut">≈ <bdi dir="ltr">${money(local, code, lang)}</bdi></span>`}</li>`;
    })
    .join("");
}

function codesRail(code: string, lang: string): string {
  const p = pre(lang);
  return `<ul class="fx-codes" aria-label="Currency pages">${CODES.map((c) => `<li><a href="${p}/fx/${c}" hreflang="${lang}"${c === code ? ' aria-current="page"' : ""}>${c}</a></li>`).join("")}</ul>`;
}

function currencyScript(lang: string, code: string, fx: FxTable | null): string {
  const rates = fx ? JSON.stringify({ base: fx.base, rates: fx.rates, sources: fx.sources, fetched_at: fx.fetched_at, stale: fx.stale || false }).replace(/</g, "\\u003c") : "{}";
  return `<script type="application/json" id="fx-rates-json">${rates}</script>
<script>
(function(){
  var page=document.getElementById("fx-cur-page"); if(!page) return;
  var CODE=${JSON.stringify(code)}, LANG=${JSON.stringify(lang)};
  var DATA={}; try{ DATA=JSON.parse(document.getElementById("fx-rates-json").textContent||"{}"); }catch(e){}
  var R=DATA.rates||{}, SRC=DATA.sources||{};
  var ZERO={JPY:1,KRW:1,ISK:1,HUF:1,CLP:1,VND:1,IDR:1,PYG:1,UGX:1,RWF:1,VUV:1,XAF:1,XOF:1,XPF:1,KMF:1,DJF:1,GNF:1,BIF:1};
  function rate(c){ if(!c) return null; c=String(c).toUpperCase(); if(c==="EUR") return 1; var r=Number(R[c]); return isFinite(r)&&r>0?r:null; }
  function conv(v,a,b){ var x=rate(a), y=rate(b); return x&&y ? v/x*y : null; }
  function fmt(v,c){ c=c==="USDC"?"USD":c; var z=ZERO[c]||Math.abs(v)>=1000?0:Math.abs(v)>=1?2:4;
    try{ return new Intl.NumberFormat(LANG,{style:"currency",currency:c,maximumFractionDigits:z}).format(v); }catch(e){ return (Math.round(v*100)/100)+" "+c; } }
  var amt=document.getElementById("fx-amt"), to=document.getElementById("fx-to"),
      out=document.getElementById("fx-out"), note=document.getElementById("fx-note");
  try{ var sv=localStorage.getItem("atlx-cur"); if(sv&&to&&to.querySelector('option[value="'+sv+'"]')) to.value=sv; }catch(e){}
  function calc(){
    var v=parseFloat(String(amt.value).replace(",",".")); if(!isFinite(v)) v=0;
    var b=to.value, y=conv(v,CODE,b), u=conv(v,CODE,"USD");
    if(y==null){ out.textContent="\\u2014"; note.textContent="No published rate for "+CODE+"; the figure stays in "+CODE+"."; return; }
    out.textContent=fmt(v,CODE)+" = "+fmt(y,b)+(u==null?"":" (\\u2248 "+fmt(u,"USD")+")");
    var src=SRC.ECB&&SRC.ECB.date?"ECB "+SRC.ECB.date:"reference rates";
    if((b==="RUB"||b==="AED"||CODE==="RUB"||CODE==="AED")&&SRC.CBR&&SRC.CBR.date) src+=" / CBR "+SRC.CBR.date;
    note.textContent="1 "+CODE+" = "+fmt(conv(1,CODE,b),b)+" \\u00b7 "+src+(DATA.stale?" \\u00b7 cached":"")+" \\u00b7 settles in USDC";
  }
  [amt,to].forEach(function(el){ if(el){ el.addEventListener("input",calc); el.addEventListener("change",calc); } });
  if(to) to.addEventListener("change",function(){ try{ localStorage.setItem("atlx-cur",to.value); }catch(e){} if(window.atlFx&&window.atlFx.set) window.atlFx.set(to.value); });
  calc();

  /* --- A/B section order + aggregate feedback, queued on the device first --- */
  var UK="atl-fx-visitor-v1", QK="atl-fx-fb-q-v1", EK="atl-fx-exp-log-v1", SURFACE="fx-"+CODE.toLowerCase();
  function ls(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function ss(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  function vid(){ var v=ls(UK); if(!v){ v=Math.random().toString(36).slice(2)+Date.now().toString(36); ss(UK,v); } return v; }
  function hash(s){ var h=2166136261>>>0; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  var V=["A","B","C"][hash(vid())%3];
  try{ var q=new URLSearchParams(location.search).get("fxv"); if(q&&/^[abc]$/i.test(q)) V=q.toUpperCase(); }catch(e){}
  var ORDER={A:["fx-conv","fx-gates","fx-cross","fx-ladder","fx-funds"],B:["fx-gates","fx-conv","fx-cross","fx-funds","fx-ladder"],C:["fx-funds","fx-ladder","fx-cross","fx-conv","fx-gates"]}[V];
  var wrap=document.getElementById("fx-blocks");
  if(wrap&&ORDER) ORDER.forEach(function(id){ var n=document.getElementById(id); if(n) wrap.appendChild(n); });
  page.setAttribute("data-fx-variant",V);
  function queue(o){ var q=[]; try{ q=JSON.parse(ls(QK)||"[]"); }catch(e){} q.push(o); if(q.length>50) q=q.slice(-50); ss(QK,JSON.stringify(q)); }
  function drain(){ var q=[]; try{ q=JSON.parse(ls(QK)||"[]"); }catch(e){} if(!q.length) return;
    fetch("/api/fx/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(q[0])})
      .then(function(r){ if(!r.ok) throw new Error("http "+r.status); q.shift(); ss(QK,JSON.stringify(q)); if(q.length) drain(); })
      .catch(function(){}); }
  var today=new Date().toISOString().slice(0,10), seen=null; try{ seen=JSON.parse(ls(EK)||"null"); }catch(e){}
  var seenKey=today+":"+V+":"+SURFACE;
  if(!seen||seen.k!==seenKey){ ss(EK,JSON.stringify({k:seenKey,d:today,v:V})); queue({e:"exposure",v:V,lang:LANG,surface:SURFACE}); }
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
    queue({e:"vote",v:V,vote:vote,reason:reason||"other",lang:LANG,surface:SURFACE}); drain();
    send.hidden=true; var th=document.getElementById("fx-thanks"); if(th) th.hidden=false;
  });
  addEventListener("online",drain); drain();
})();
</script>`;
}

export async function fxCurrencyPage(lang: string, rawCode: string): Promise<string | null> {
  const code = String(rawCode || "").toUpperCase();
  if (!isFxCurrency(code)) return null;
  return fxCurrencyHTML(lang, code, await loadFx());
}

/** The page itself, pure: only the rate table needs I/O. Null for an unknown code. */
export function fxCurrencyHTML(lang: string, rawCode: string, fx: FxTable | null): string | null {
  const code = String(rawCode || "").toUpperCase();
  if (!isFxCurrency(code)) return null;
  const l = (FX_CURRENCY_LOCALES as readonly string[]).includes(lang) ? lang : "en";
  const p = pre(l);
  const rtl = l === "ar";
  const rates = fx?.rates || bakedRates();
  const name = currencyName(code, l);
  const canonical = `${ORIGIN}${p}/fx/${code}`;
  const defRaw = DEF_CUR[l] || "USD";
  // A page pinned to the visitor's own currency would otherwise convert JPY to JPY:
  // the secondary readout falls back to USD (EUR on the USD page).
  const def = defRaw === code ? (code === "USD" ? "EUR" : "USD") : defRaw;
  const date = fx?.sources?.ECB?.date || "reference rates unavailable";
  const usd = conv(rates, 1, code, "USD");
  const codes = rateCodes(fx);
  const vars = { name, code };
  const title = tpl(T, l, vars);
  const lede = tpl(L, l, vars);
  const alts = [
    ...FX_CURRENCY_LOCALES.map((x) => `<link rel="alternate" hreflang="${x}" href="${ORIGIN}${pre(x)}/fx/${code}">`),
    `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/fx/${code}">`,
  ].join("\n");
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description: lede, url: canonical, inLanguage: l, isPartOf: { "@type": "WebSite", name: "Arctic Trade Lanes", url: ORIGIN } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Arctic Trade Lanes", item: `${ORIGIN}${p || "/"}` },
      { "@type": "ListItem", position: 2, name: "FX desk", item: `${ORIGIN}${p}/fx` },
      { "@type": "ListItem", position: 3, name: `${code} -- ${name}`, item: canonical },
    ] },
  ];
  const toOpts = codes.map((c) => `<option value="${c}"${c === def ? " selected" : ""}>${c} · ${esc(currencyName(c, l))}</option>`).join("");
  const facts = [
    { v: usd == null ? "no rate" : `$${num(usd, l, "USD", usd >= 1 ? 2 : 6)}`, k: `1 ${code} in USD` },
    { v: date, k: "reference date" },
    { v: String(codes.length), k: "currencies published" },
    { v: "USDC", k: "settlement · Base" },
  ];
  const quick = [1, 1000, 1_000_000, 30_000_000].map((v) => {
    const c = conv(rates, v, code, def);
    return `<li dir="ltr">${money(v, code, "en")} → ${c == null ? "·" : money(c, def, l)}</li>`;
  }).join("");

  const body = `
${fundsTopBar({})}
<main>
  <nav class="bc" style="font-size:13px;color:var(--mut);margin:14px 0 0"><a href="${p || "/"}" style="color:var(--mut)">Home</a> › <a href="${p}/fx" style="color:var(--mut)">FX desk</a> › ${code}</nav>
  ${fundsHero({
    eyebrow: ["Arctic money", "FX desk", `${code} · ${String(FX_CURRENCY_LOCALES.length)} editions`],
    title,
    lede,
    facts,
    chips: [`Indicative ${code} money · the x402 charge never leaves USDC`, "Works offline from the last cached snapshot"],
  })}
  <div id="fx-cur-page" data-lang="${l}" data-code="${code}" data-fx-variant="A">
  <div id="fx-blocks">
  <section class="card" id="fx-conv" aria-label="Converter pinned to ${code}">
    ${fundsH2(`Converter: ${code}`, "one currency in · your currency out · USD kept alongside")}
    <div class="fx-grid">
      <label for="fx-amt">Amount in ${code}<input id="fx-amt" type="text" inputmode="decimal" value="1000000" autocomplete="off" spellcheck="false"></label>
      <label for="fx-to">Show also in<select id="fx-to">${toOpts}</select></label>
    </div>
    <p class="fx-out"><output id="fx-out" for="fx-amt fx-to" aria-live="polite">…</output></p>
    <p class="fx-note" id="fx-note" aria-live="polite"></p>    ${usd == null ? `<p class="fx-note">The feed does not publish ${code} right now: any figure that needs a rate stays un-converted -- no rate is interpolated.</p>` : ""}
    <ul class="fx-ex">${quick}</ul>
  </section>

  <section class="card" id="fx-gates" aria-label="Private-capital gates in ${code}">
    ${fundsH2("Private-capital gates", "the same USD definitions, read in this currency")}
    ${gatesTable(rates, code, l)}
  </section>

  <section class="card" id="fx-cross" aria-label="Cross rates from ${code}">
    ${fundsH2("Cross rates", `1 ${code} in the majors, your edition's currency and USD`)}
    <div class="fx-cross">${crossTable(rates, code, l)}</div>
    <p class="fx-note">Each figure is the published rate cross-routed through EUR and USD -- nothing is interpolated. <a href="/api/atl-fx">/api/atl-fx</a></p>
  </section>

  <section class="card" id="fx-ladder" aria-label="x402 prices in ${code}">
    ${fundsH2("What the paid rail costs", "the one price list · USDC · converted for orientation")}
    <ul class="fx-lad">${ladderList(rates, code, l)}</ul>
    <p class="fx-note">The charge is the USDC figure. The ${code} line is what a bank statement would roughly show, not a quote and not a second price.</p>
  </section>

  <section class="card" id="fx-funds" aria-label="Fund AUM in ${code}">
    ${fundsH2("Project numbers: fund AUM", "twelve largest mapped funds · disclosed AUM · mixed dates")}
    <ul class="fx-funds">${fundList(rates, code, l)}</ul>
    <p class="fx-note">AUM is each fund's own disclosed figure, converted for reading only. <a href="/funds">All 48 funds →</a></p>
  </section>
  </div>

  <section class="card" id="fx-feedback" aria-label="Feedback for the ${code} page">
    ${fundsH2(`Was this ${code} page useful?`, "three layouts are tested · aggregate votes only · no account")}
    <p>Your vote tunes which section order most visitors get. Nothing personal is stored: a variant letter, a vote, a reason and the page's currency tag.</p>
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

  <section class="card" id="fx-more" aria-label="More currency pages">
    ${fundsH2("Every currency page", "one page per published currency · same converter, gates and funds")}
    ${codesRail(code, l)}
  </section>

  <p class="lede" style="margin-top:22px">Method: rates are the European Central Bank daily euro reference rates and, only for RUB and AED, the Bank of Russia daily rates -- each dated by its publisher. Every ${code} figure on this page is an indicative conversion for orientation; it is not a settlement quote and never changes what an x402 payment asks a wallet to sign.</p>
</main>
${fundsFooter({ current: "fx", lang: l, extra: `<nav class="langs" aria-label="Languages">${FX_CURRENCY_LOCALES.map((x) => `<a href="${pre(x)}/fx/${code}" hreflang="${x}" lang="${x}"${x === l ? ' aria-current="page"' : ""}>${x.toUpperCase()}</a>`).join("")}</nav>` })}
${currencyScript(l, code, fx)}
${FX_BOOT}
</body>
</html>`;
  return `<!doctype html><html lang="${l}"${rtl ? ' dir="rtl"' : ""}><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Arctic Trade Lanes</title>
<meta name="description" content="${esc(lede)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${canonical}">
${alts}
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArcticTradeLanes.com">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(lede)}">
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

/** The currency-page sitemap: one row per page, no xhtml alternates (the HTML carries the cluster). */
export function fxCurrencySitemap(): string {
  const rows = FX_CURRENCY_LOCALES.flatMap((l) =>
    CODES.map((c) => `  <url>\n    <loc>${ORIGIN}${pre(l)}/fx/${c}</loc>\n    <lastmod>2026-12-19</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${l === "en" ? "0.6" : "0.5"}</priority>\n  </url>`),
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<!-- codes=${CODES.length} editions=${FX_CURRENCY_LOCALES.length} -->\n${rows}\n</urlset>`;
}
