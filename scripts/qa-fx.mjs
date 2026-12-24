#!/usr/bin/env node
/**
 * FX-MODULE-20261218 -- the multicurrency rail's gate.
 *
 * Static checks read the shipped sources (the engine, the desk, the feedback API,
 * the boot wiring) and recompute the facts a reader would notice if they drifted:
 * the per-language default currency map, the conversion markers, the honest
 * no-rate behaviour, and one boot per page family.
 *
 * --live adds the deployed checks: every served edition of /fx, the sitemap row
 * count and a full exposure -> vote -> summary round trip on the feedback API.
 *
 * Usage: node scripts/qa-fx.mjs [--live] [--base https://arctictradelanes.com]
 */
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const live = args.includes("--live");
const baseArg = args.indexOf("--base");
const BASE = baseArg > -1 ? args[baseArg + 1] : "https://arctictradelanes.com";

const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => {
  if (cond) { pass++; console.log(`PASS ${name}${detail ? ` -- ${detail}` : ""}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? ` -- ${detail}` : ""}`); }
};

const engine = rd("public/atl-fx.js");
const currency = rd("src/home/currency.ts");
const desk = rd("src/pages/fxDesk.ts");
const routes = rd("src/home/v2/v2Routes.ts");
const edgeApp = rd("src/components/edgeApp.ts");
const server = rd("server.ts");
const v2 = rd("src/home/v2/atlV2.ts");

/* --- the engine ------------------------------------------------------------ */
const defInJs = JSON.parse(`{${/var DEF = \{([^}]*)\};/.exec(engine)?.[1]?.replace(/([a-z]{2}):/g, '"$1":').replace(/'/g, '"')}}`);
const defInTs = JSON.parse(`{${/export const DEF_CUR: Record<string, string> = \{([^}]*)\};/.exec(currency)?.[1]?.replace(/([a-z]{2}):/g, '"$1":').replace(/"/g, '"')}}`);
ok("engine default map equals the server DEF_CUR", JSON.stringify(defInJs) === JSON.stringify(defInTs), `${Object.keys(defInJs).length} languages`);
ok("DEF_CUR covers all 28 served editions", Object.keys(defInTs).length === 28, `${Object.keys(defInTs).length}`);
for (const m of ["[data-usd]", "[data-usdc]", "[data-amt]"]) ok(`engine converts ${m}`, engine.includes(m));
ok("engine keeps the shared currency key", engine.includes('KEY_CUR = "atlx-cur"'));
ok("engine never falls back to a 1:1 rate", !/\|\|\s*1\b/.test(engine) && engine.includes("rate unavailable"));
ok("engine works offline from a cached snapshot", engine.includes("atlx-fx2") && engine.includes("online"));
ok("engine pill is print-hidden and reduced-motion safe", engine.includes("@media print") && engine.includes("prefers-reduced-motion"));

/* --- the boot wiring ------------------------------------------------------ */
ok("EDGE_BOOT carries the FX engine once", edgeApp.includes("FX_BOOT") && edgeApp.split("FX_BOOT").length === 3);
for (const page of ["agents", "arcticSpace", "atlasMap"])
  ok(`${page} boots the FX engine`, rd(`src/pages/${page}.ts`).includes("FX_BOOT"));
ok("static pages are booted through fxBoot", /fxBoot\(v2PageInject/.test(server));

/* --- the desk ------------------------------------------------------------- */
const copyBlock = desk.slice(desk.indexOf("const COPY"), desk.indexOf("function copyFor"));
const copies = [...copyBlock.matchAll(/^  ([a-z]{2}):/gm)].map((m) => m[1]);
ok("every served language has desk copy", copies.length === 28 && new Set(copies).size === 28, `${copies.length} locales`);
ok("fund AUM is marked for conversion", desk.includes("data-usd") && desk.includes("data-fx-compact"));
ok("the desk accepts no invented rate", desk.includes("no rate is shown"));
ok("three A/B layouts reorder the same sections", ["A:", "B:", "C:"].every((v) => desk.includes(v)));
ok("votes are queued on the device before the network", desk.includes("atl-fx-fb-q-v1") && desk.includes("online"));
ok("settlement is stated as USDC, local money as indicative", desk.includes("USDC") && desk.includes("indicative"));
ok("desk pages link the agent surfaces", desk.includes("/api/atl-fx") && desk.includes("/mcp"));

/* --- the feedback API ----------------------------------------------------- */
for (const route of ['v2Routes.get("/api/fx/feedback"', 'v2Routes.post("/api/fx/feedback"', 'v2Routes.options("/api/fx/feedback"'])
  ok(`feedback API: ${route.split("(")[0]}`, routes.includes(route));
ok("feedback is aggregate-only", routes.includes("exposures") && !/body\.(ip|email|ua|user_agent)/.test(routes) && !/\bemail\s*[:=]/.test(routes));
ok("feedback is rate limited", routes.includes("fxAllowed"));

/* --- discoverability ------------------------------------------------------ */
ok("sitemap index advertises the FX sitemap", v2.includes("/sitemap-fx.xml"));
ok("explore hub links the FX desk", v2.includes('h: "/fx"'));
ok("server serves /fx, /:lc/fx and the sitemap", server.includes('app.get("/fx"') && server.includes('app.get("/:lc/fx"') && server.includes('"/sitemap-fx.xml"'));

/* --- the per-currency FX pages --------------------------------------------- */
const cur = rd("src/pages/fxCurrency.ts");
const titleBlock = cur.slice(cur.indexOf("const T:"), cur.indexOf("const L:"));
const titleLocales = [...titleBlock.matchAll(/^  ([a-z]{2}):/gm)].map((m) => m[1]);
ok("currency pages carry localized titles", titleLocales.length >= 24 && new Set(titleLocales).size === titleLocales.length, `${titleLocales.length} locales`);
ok("currency pages never invent a rate", cur.includes("no rate is interpolated"));
ok("currency pages tag the feedback surface", cur.includes('SURFACE="fx-"') && cur.includes("surface:SURFACE"));
ok("currency pages test three section orders", ["A:[", "B:[", "C:["].every((v) => cur.includes(v)));
ok("currency pages keep USDC settlement explicit", cur.includes("settles in USDC") && cur.includes("never a second price"));
ok("the desk links each code to its page", desk.includes("/fx/${code}"));
ok("server serves /fx/<code>, /:lc/fx/<code> and the currency sitemap", server.includes('app.get("/fx/:code"') && server.includes('app.get("/:lc/fx/:code"') && server.includes('"/sitemap-fx-currencies.xml"'));
ok("sitemap index advertises the currency sitemap", v2.includes("/sitemap-fx-currencies.xml"));ok("currency sitemap is self-describing (codes × editions)", cur.includes("codes=${CODES.length} editions=${FX_CURRENCY_LOCALES.length}"));
ok("feedback API validates the surface tag", routes.includes("invalid_surface") && routes.includes("fxSurfaceBump"));

/* --- live ----------------------------------------------------------------- */
if (live) {
  const get = async (path, init) => {
    try { return await fetch(BASE + path, init); } catch (e) { console.log(`FAIL fetch ${path} -- ${e.message}`); fail++; return null; }
  };
  const locales = Object.keys(defInTs);
  let editions = 0;
  for (const lc of locales) {
    const r = await get(lc === "en" ? "/fx" : `/${lc}/fx`);
    const html = r && r.ok ? await r.text() : "";
    if (r && r.ok && html.includes('id="fx-desk"') && html.includes(`hreflang="${lc}"`)) editions++;
    else console.log(`FAIL live edition ${lc} -- status ${r ? r.status : "n/a"}`);
  }
  ok("live: every edition renders the desk", editions === locales.length, `${editions}/${locales.length}`);
  const sm = await get("/sitemap-fx.xml");
  const smText = sm && sm.ok ? await sm.text() : "";
  ok("live: FX sitemap has one row per edition", (smText.match(/<loc>/g) || []).length === locales.length, `${(smText.match(/<loc>/g) || []).length}`);
  const post = await get("/api/fx/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ e: "exposure", v: "A", lang: "en" }) });
  ok("live: exposure accepted", !!post && post.status === 202, post ? String(post.status) : "n/a");
  const bad = await get("/api/fx/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ e: "vote", v: "Z", vote: "up" }) });
  ok("live: invalid variant rejected", !!bad && bad.status === 400, bad ? String(bad.status) : "n/a");
  const sum = await get("/api/fx/feedback");
  const j = sum && sum.ok ? await sum.json() : {};
  ok("live: summary counts the exposure", ((j?.summary?.variants?.A?.exposures) || 0) >= 1);
  const curEn = await get("/fx/JPY");
  const curHtml = curEn && curEn.ok ? await curEn.text() : "";
  ok("live: /fx/JPY renders with its canonical", !!curEn && curEn.ok && curHtml.includes('rel="canonical" href="https://arctictradelanes.com/fx/JPY"'), curEn ? String(curEn.status) : "n/a");
  ok("live: /fx/JPY carries the 28-edition hreflang cluster", locales.every((lc) => curHtml.includes(`hreflang="${lc}"`)), `${locales.length} locales`);
  ok("live: /fx/JPY is pinned to the code", curHtml.includes('data-code="JPY"') && curHtml.includes("id=\"fx-conv\"") && curHtml.includes("USDC"));
  ok("live: /fx/JPY shows no placeholder junk", !/NaN|undefined/.test(curHtml));
  const curJa = await get("/ja/fx/JPY");
  const jaHtml = curJa && curJa.ok ? await curJa.text() : "";
  ok("live: /ja/fx/JPY keeps its own canonical", !!curJa && curJa.ok && jaHtml.includes('rel="canonical" href="https://arctictradelanes.com/ja/fx/JPY"'), curJa ? String(curJa.status) : "n/a");
  const curAr = await get("/ar/fx/USD");
  const arHtml = curAr && curAr.ok ? await curAr.text() : "";
  ok("live: /ar/fx/USD is RTL with isolated figures", !!curAr && curAr.ok && arHtml.includes('dir="rtl"') && arHtml.includes("<bdi"), curAr ? String(curAr.status) : "n/a");
  const cur404 = await get("/fx/XYZ");
  ok("live: an unknown code is 404", !!cur404 && cur404.status === 404, cur404 ? String(cur404.status) : "n/a");
  const curSm = await get("/sitemap-fx-currencies.xml");
  const curSmText = curSm && curSm.ok ? await curSm.text() : "";
  const meta = /codes=(\d+) editions=(\d+)/.exec(curSmText) || [];
  const locs = (curSmText.match(/<loc>/g) || []).length;
  ok("live: currency sitemap lists every edition × code", !!meta && locs === Number(meta[1]) * Number(meta[2]) && locs > 800 && curSmText.includes("<loc>https://arctictradelanes.com/fx/JPY</loc>"), `${locs} rows = ${meta[1] || "?"} codes × ${meta[2] || "?"} editions`);
  const sfPost = await get("/api/fx/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ e: "exposure", v: "B", lang: "en", surface: "fx-jpy" }) });
  ok("live: surface-tagged exposure accepted", !!sfPost && sfPost.status === 202, sfPost ? String(sfPost.status) : "n/a");
  const sfBad = await get("/api/fx/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ e: "exposure", v: "B", surface: "<script>" }) });
  ok("live: an invalid surface is rejected", !!sfBad && sfBad.status === 400, sfBad ? String(sfBad.status) : "n/a");
  const sfSum = await get("/api/fx/feedback");
  const sfJ = sfSum && sfSum.ok ? await sfSum.json() : {};
  ok("live: summary reports per-surface counters", ((sfJ?.summary?.surfaces?.["fx-jpy"]?.B?.exposures) || 0) >= 1);
  const cors = sum && sum.headers.get("access-control-allow-origin");
  ok("live: aggregate is agent-readable (CORS)", cors === "*", String(cors));
}

console.log(`\n${pass} PASS / ${fail} FAIL${live ? " (live)" : " (static)"}`);
process.exit(fail ? 1 : 0);
