/**
 * Render the x402 pay sheet for every locale.
 *
 *   bun scripts/build_pay_pages.mjs
 *
 * Writes pages/x402/pay.html (en) and pages/<lang>/x402/pay.html for the 21
 * other locale packs in public/x402/i18n/*.json. Same pattern as
 * build_receipt_pages.mjs: one template, per-locale strings from the packs, so
 * the 22 pages cannot drift apart again.
 *
 * The page states the x402 v2 handshake that the API actually implements
 * (402 challenge -> X-PAYMENT -> verify, settle, X-PAYMENT-RESPONSE) and the
 * facts that are true today: testnet only (Base Sepolia, eip155:84532), no
 * mainnet, 5 USDC, Tron and BNB not offered, $ATL not minted. There is no
 * unlock button and no Bankr hand-off: a human cannot complete an x402 payment
 * by hand, so the page points at the endpoint instead of pretending to be a
 * checkout.
 *
 * Deterministic: same packs in, same bytes out. Safe to re-run.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACK_DIR = join(ROOT, "public", "x402", "i18n");
const OUT_ROOT = join(ROOT, "pages");

/** Facts that do not translate: the endpoint, the network id, the asset, the payee. */
const ENDPOINT = "/api/x402/fulfill";
const NETWORK = "Base Sepolia · eip155:84532";
const PAY_TO = "0x211D91beD006f7bB3Eaf97496260a8F905298Cea";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Locale prose with `code` spans; everything else is escaped. */
const prose = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

const pack = (code) => JSON.parse(readFileSync(join(PACK_DIR, `${code}.json`), "utf8"));

function styles() {
  return `:root{color-scheme:dark;--bg:#071018;--bg2:#0f2740;--ink:#e8eef4;--mut:#9fb3c8;--line:rgba(120,170,220,.22);--acc:#64b5f6;--ok:#81c784;--warn:#ffb74d}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans',sans-serif;background:linear-gradient(160deg,var(--bg) 0%,var(--bg2) 45%,var(--bg) 100%);color:var(--ink);min-height:100vh;line-height:1.6}
a{color:var(--acc)}
.wrap{max-width:820px;margin:0 auto;padding:28px 20px 64px}
header.top{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;padding-bottom:18px;border-bottom:1px solid var(--line);margin-bottom:28px}
.brand{font-weight:700;font-size:1.05rem;letter-spacing:.2px;color:var(--ink);text-decoration:none}
nav{display:flex;gap:16px;font-size:.9rem;flex-wrap:wrap}
h1{font-size:clamp(1.6rem,4vw,2.2rem);line-height:1.25;margin-bottom:12px;background:linear-gradient(90deg,#64b5f6,#81c784);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.lede{color:var(--mut);max-width:66ch;margin-bottom:26px}
.card{background:rgba(12,28,44,.72);border:1px solid var(--line);border-radius:14px;padding:20px;margin-bottom:22px}
.card h2{font-size:1.05rem;margin-bottom:14px;color:var(--ink)}
dl.rows{display:grid;grid-template-columns:max-content 1fr;gap:10px 18px;font-size:.95rem}
dl.rows dt{color:var(--mut)}dl.rows dd{font-weight:600;unicode-bidi:plaintext}
.local{color:var(--mut);font-size:.9rem;margin-top:12px}
.warn{margin-top:14px;padding:12px 14px;border-inline-start:3px solid var(--warn);background:rgba(255,183,77,.08);border-radius:8px;font-size:.88rem;color:#ffe0b2}
.payto{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.82rem;word-break:break-all;color:var(--ink)}
ol.steps{list-style:none;counter-reset:s}
ol.steps li{padding:16px 0;border-top:1px solid var(--line);counter-increment:s;display:grid;grid-template-columns:2rem 1fr;gap:10px}
ol.steps li:first-child{border-top:0;padding-top:0}
ol.steps li::before{content:counter(s);color:var(--ok);font-weight:700;font-size:.95rem;line-height:1.6}
ol.steps p{color:var(--mut);font-size:.92rem}
ul.facts{list-style:none;margin-top:16px;padding-top:14px;border-top:1px solid var(--line);display:grid;gap:8px;font-size:.92rem}
ul.facts li{padding-inline-start:1.1rem;position:relative;color:var(--ink)}
ul.facts li::before{content:"·";position:absolute;inset-inline-start:0;color:var(--acc);font-weight:700}
pre{background:#040b12;border:1px solid var(--line);border-radius:10px;padding:14px;overflow-x:auto;font-size:.82rem;margin-top:12px;direction:ltr;text-align:left}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.86em;background:rgba(0,0,0,.35);padding:.1em .3em;border-radius:4px;unicode-bidi:isolate}
.hint{color:var(--mut);font-size:.85rem;margin-top:8px}
.foot{margin-top:34px;padding-top:18px;border-top:1px solid var(--line);color:var(--mut);font-size:.82rem;display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between}`;
}

function page(code, p) {
  const home = code === "en" ? "" : `/${code}`;
  const nav = `<nav>
      <a href="${home}/x402/pay" aria-current="page">x402</a>
      <a href="${home}/collaborate">${esc(p.nav_collaborate)}</a>
      <a href="${home}/pricing">${esc(p.nav_pricing)}</a>
      <a href="${home}/arctic-economic-atlas">${esc(p.nav_atlas)}</a>
    </nav>`;
  return `<!DOCTYPE html>
<html lang="${code}"${p.dir === "rtl" ? ' dir="rtl"' : ""}>
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<!--ATL-SEO-->
<style>
${styles()}
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <a class="brand" href="${home || "/"}">ArcticTradeLanes.com</a>
    ${nav}
  </header>

  <main>
    <h1>${esc(p.h1)}</h1>
    <p class="lede">${esc(p.lede)}</p>

    <section class="card">
      <h2>${esc(p.settle_heading)}</h2>
      <dl class="rows">
        <dt>${esc(p.settle_amount_label)}</dt><dd><bdi dir="ltr">${esc(p.settle_amount_value)}</bdi></dd>
        <dt>${esc(p.settle_network_label)}</dt><dd><bdi dir="ltr">${esc(NETWORK)}</bdi></dd>
        <dt>${esc(p.payto_label)}</dt><dd><bdi class="payto" dir="ltr">${PAY_TO}</bdi></dd>
      </dl>
      <p class="local"><bdi>${esc(p.discovery_label)}:</bdi> <a href="/.well-known/x402.json" dir="ltr">/.well-known/x402.json</a></p>
    </section>

    <section class="card" id="x402-notice">
      <h2>${esc(p.notice_heading)}</h2>
      <ol class="steps">
        <li><p>${prose(p.notice_step1)}</p></li>
        <li><p>${prose(p.notice_step2)}</p></li>
        <li><p>${prose(p.notice_step3)}</p></li>
      </ol>
      <ul class="facts">
        <li>${prose(p.notice_fact1)}</li>
        <li>${prose(p.notice_fact2)}</li>
      </ul>
      <p class="warn">${prose(p.notice_human)}</p>
      <pre dir="ltr"><code>GET ${ENDPOINT}</code></pre>
    </section>

    <section class="card">
      <h2>${esc(p.contact_heading)}</h2>
      <p class="local">${esc(p.contact_line)}</p>
      <p style="margin-top:10px"><a href="${home || "/"}">${esc(p.back_map)}</a></p>
    </section>
  </main>

  <footer class="foot">
    <span>ArcticTradeLanes.com · x402 v2 · USDC on Base Sepolia (testnet)</span>
    <span>eip155:84532 · USDC · x402 v2</span>
  </footer>
</div>
</body>
</html>
`;
}

const codes = readdirSync(PACK_DIR)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => f.replace(/\.json$/, ""))
  .sort();

let written = 0;
for (const code of codes) {
  const p = pack(code);
  const dir = code === "en" ? join(OUT_ROOT, "x402") : join(OUT_ROOT, code, "x402");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "pay.html"), page(code, p));
  written += 1;
}
console.log(`[pay] wrote ${written} locale pay sheet(s) to pages/<lang>/x402/pay.html`);
