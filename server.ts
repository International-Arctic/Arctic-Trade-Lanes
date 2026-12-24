import { existsSync, readFileSync } from "node:fs";import { createHash } from "node:crypto";
import type { ViteDevServer } from "vite";
import { createServer as createViteServer } from "vite";
import { Hono, type Context } from "hono";
import apiRoutes from "./src/api/routes";
import { x402DiscoveryDocument } from "./src/api/x402Routes";import { cachedJson } from "./src/api/byteCache";
import { agentCardDocument } from "./src/api/discoveryRoutes";
import {
  atlCompress,
  countRequest,
  getRenderCache,
  getShell,
  getVault,
  isCacheablePath,
  renderedResponse,
  vaultResponse,
  type Rendered,
} from "./src/api/perfMiddleware";
import { startAisIngestion } from "./src/services/aisIngest";
import { capitalLinkGreecePage, capitalLinkGreeceGeoJSON } from "./src/pages/capitalLinkGreece";
import { greecePersonPage, greecePeopleSitemap } from "./src/pages/greecePerson";
import { capitalLinkShippingPage, capitalLinkShippingGeoJSON } from "./src/pages/capitalLinkShipping";
import { arcticCapitalPage, arcticCapitalSitemap, arcticCapitalGeoJSON } from "./src/pages/arcticCapital";
import { osintDeskPage } from "./src/pages/osintDesk";import { osintQuality } from "./src/osint/provenance";
import { growthPage, growthJson, growthGeoJSON } from "./src/pages/growthDesk";
import { proofOfTalkAbuDhabiPage, proofOfTalkAbuDhabiGeoJSON } from "./src/pages/proofOfTalkAbuDhabi";import { arcUaePage, arcUaeGeoJSON } from "./src/pages/arcUae";
import {
  getGovernor,
  governorMiddleware,
  rememberSocketIp,
  shedResponse,
} from "./src/api/loadGovernor";
import { factNotFound, factResponse, factStats } from "./src/api/factRoutes";
import { isKnownRoutePath, LOCALES, seoHtml } from "./src/api/seoMiddleware";
// ATL-HOME-EXTRAS-HOOK (2026-10-18): additive homepage sections + private intake queues.
import { injectHomeExtras, HOME_LOCALES } from "./src/home/homeExtras";
import { fxBoot } from "./src/home/fxModule";
import { fxDeskPage, fxDeskSitemap } from "./src/pages/fxDesk";import { fxCurrencyPage, fxCurrencySitemap } from "./src/pages/fxCurrency";
import atlIntakeRoutes from "./src/home/intakeRoutes";
// EDGE-POOL-20261212: opt-in hardware contribution pool (verified micro-jobs, public ledger).
import { edgePoolRoutes } from "./src/edge/hardwarePool";
// AGENT-CONTRIB-20261214: one machine-readable contribution contract + a read-only MCP server + OpenAPI.
import { contributeContract } from "./src/edge/poolContract";
import { mcpRoutes } from "./src/api/mcpRoutes";
import { openapiDocument } from "./src/api/openapi";// PLATFORM-20261216: one registry of served domains + machine surfaces (also serialised for /api/platform.json).
import { MANIFEST_ETAG, MANIFEST_JSON, canonicalOrigin } from "./src/platform/registry";
// PEOPLE-MAP (2026-11-08): the money layer for the atlas. Server-rendered page +
// same-origin proxy to the $UM-Radar people feed and its two paid intents.
import { peopleMapJson, peopleMapPage } from "./src/pages/peopleMap";// ATLAS-MAP-20261214: the all-asset icon map behind /arctic-economic-atlas (ports, ships, tankers, planes, industry, rail, rescue, lanes).
import { atlasMapPage } from "./src/pages/atlasMap";
// REGISTERS-20261219: Arctic public assets + Arctic universities (sourced OSINT registers with machine views).
import { publicAssetsPage } from "./src/public-assets/publicAssetsPage";
import { arcticPublicAssetsCsv, arcticPublicAssetsGeoJSON, arcticPublicAssetsSchema, publicAssetsJson } from "./src/public-assets/register";
import { arcticUniversitiesCsv, arcticUniversitiesGeoJSON, arcticUniversitiesJson, arcticUniversitiesPage, arcticUniversitiesSchema } from "./src/pages/arcticUniversities";
import { challengeSolutionsJson, communityChallenges, communityChallengesGeoJSON, communityChallengesJson, communityChallengesPage } from "./src/pages/arcticCommunityChallenges";import { conductorJson, conductorPage } from "./src/pages/conductor";import { languagesPage, arcticLanguagesApi } from "./src/pages/languages";
import { DEVICE_GROUPS, FUNDS, GROUPS, INFRA, page3d } from "./src/pages/infrastructure3d";import { arcticInfrastructureJson, fundAssets, fundPage, fundsJson, fundsPage, fundsSitemap } from "./src/pages/fundsMap";import { leadersJson } from "./src/funds/leaders";import { countryAlphaJson } from "./src/funds/countryAlpha";import { horizonJson } from "./src/horizon/horizon";
import { joinPage, joinSitemap, JOIN_LOCALES } from "./src/pages/join";
import { contributePage, contributeSitemap } from "./src/pages/contribute";
// EDGE-20261212: local-first intelligence surface (capability probe, offline BM25 search, local OpenAI-compatible chat).
import { edgeComputePage, edgeSitemap } from "./src/pages/edgeCompute";
// SPACE-20261215: Arctic space layer -- ground stations, launch sites and satellite networks, mapped and sourced.
import { arcticSpacePage, arcticSpaceSitemap, arcticSpaceJson, arcticSpaceGeoJSON } from "./src/pages/arcticSpace";
// AGENTS-20261213: invitation surface for the agentic network (registry data/agentic-projects.json).
import { agentsPage } from "./src/pages/agents";
// ONCHAIN-20261213: public on-chain register -- settlement rails, published addresses, liquidity, contributor earn paths.
import { onchainPage, onchainJson, chainLiquidityJson, lpMmPlanJson, onchainSitemap, ONCHAIN_LOCALES } from "./src/pages/onchain";
// COMMERCIAL-OFFERS-20261214: the offer catalog behind /pricing, machine-readable for agents.
import { commercialOffersJson } from "./src/api/commercialOffers";
// SOVEREIGN-20261214: the sovereign AI registry surface -- 17 national programmes, named stakeholders, EN/KO editions.
import { sovereignAiPage, sovereignAiJson, sovereignSitemap, SOVEREIGN_LOCALES } from "./src/pages/sovereignAi";
import { gisSourcesJson } from "./src/api/gisSources";
import { dpWorldPage } from "./src/pages/dpWorld";
// ATL-V2-HOOK (2026-10-18): hubs, companies registry, sitemaps, hero/flags/logos/sprint, FX endpoint. Kill switch ATL_V2=0.
import { v2HomeInject, v2Match, v2PageInject } from "./src/home/v2/atlV2";
import atlV2Routes from "./src/home/v2/v2Routes";
import { webSocketServer, bunWebSocketHandler } from "./src/services/WebSocketServer";
// FEEDS-20261212: RSS 2.0 / Atom 1.0 / mRSS over the sourced Arctic capital roster + field notes.
import { feedResponse } from "./src/api/feeds";

type Mode = "development" | "production";
const app = new Hono();

/**
 * Unhandled route errors are logged instead of vanishing into a bare 500.
 * Cheap (only runs on failure) and leaves the response shape JSON for probes.
 */
app.onError((err, c) => {
  countRequest("errors");
  console.error(`[atl] ${c.req.method} ${c.req.path} -> ${err instanceof Error ? err.stack : String(err)}`);
  return c.json({ error: "internal_error" }, 500);
});

const mode: Mode =
  process.env.NODE_ENV === "production" ? "production" : "development";

/**
 * High-load layer (2026-10-14): pre-compressed in-RAM static vault + render cache.
 * Built once per process, before any route is registered.
 *
 * `atlCompress()` is registered first so it wraps every dynamic response (API JSON,
 * fall-through HTML). Responses the vault already encoded carry Content-Encoding, so
 * the middleware skips them and never re-compresses.
 */
/**
 * Vault roots, in priority order. `./dist` is the built output and always wins;
 * `./public` is a fallback so paths the build does not emit (favicon, brand svgs,
 * og images, ad config) are served from RAM instead of 404ing.
 */
const VAULT_ROOTS = ["./dist", "./public"];
const vault = getVault(VAULT_ROOTS);
const renderCache = getRenderCache();

/**
 * SECURITY HEADERS (2026-12-08): one place, every response, including vault hits,
 * fact pages and 304 revalidations.
 *
 * Deliberately conservative: no `default-src` CSP, because every page ships inline
 * boot scripts and MapLibre spawns blob workers -- a strict policy would break a
 * working page. Only directives that cannot break anything are set, plus the
 * headers browsers honour without an origin redesign. Permissions-Policy switches
 * off hardware APIs no ATL page uses -- the x402 path is HTTP headers, not the
 * Payment Request API, so payment stays available for wallet flows.
 */
/**
 * FRAMING (2026-12-20): the X (Twitter) and Instagram in-app browsers open
 * shared links inside their own webviews, and some surfaces embed the page in
 * an iframe. `X-Frame-Options: SAMEORIGIN` + `frame-ancestors 'self'` made those
 * embeds render blank on iPhone. XFO cannot express an allow-list, and every
 * browser that honours CSP ignores it once frame-ancestors is present, so the
 * header is dropped and the CSP names the social origins explicitly. No ATL
 * page has a payment form or a state-changing button, so clickjacking exposure
 * stays limited to read-only content.
 */
const FRAME_ANCESTORS = "frame-ancestors 'self' https://x.com https://twitter.com https://www.instagram.com https://instagram.com https://www.facebook.com https://facebook.com https://www.threads.net";
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), usb=(), serial=(), hid=(), midi=()");
  c.header("Strict-Transport-Security", "max-age=31536000");
  c.header("Content-Security-Policy", `object-src 'none'; ${FRAME_ANCESTORS}; base-uri 'self'; form-action 'self'`);
});
/**
 * Host canonicalisation (2026-12-14): www.arctictradelanes.com serves the same
 * pages as the apex, so every www URL is a duplicate an engine has to reconcile
 * on its own. One permanent redirect to the apex (path and query kept) removes
 * the whole duplicate host.
 *
 * The proxy in front terminates TLS and rewrites `Host` to its own TCP address,
 * so the public hostname only survives in `X-Forwarded-Host` -- checking `Host`
 * alone never fires in production. The redirect target is restricted to our own
 * domain: a spoofed forwarded header must not turn this into an open redirect.
 * GET/HEAD only, because a 301 on a POST would silently drop the body.
 */
const OWN_DOMAIN = "arctictradelanes.com";
app.use("*", async (c, next) => {
  const forwarded = (c.req.header("x-forwarded-host") || "").split(":")[0].toLowerCase();
  const host = (c.req.header("host") || "").split(":")[0].toLowerCase();
  const seen = forwarded || host;
  const method = c.req.method;
  if (seen.startsWith("www.") && (seen.slice(4) === OWN_DOMAIN || seen.slice(4).endsWith(`.${OWN_DOMAIN}`)) && (method === "GET" || method === "HEAD")) {
    const target = new URL(c.req.url);
    // The proxy terminates TLS, so c.req.url can be http: -- go straight to
    // https instead of chaining a second redirect.
    target.protocol = "https:";
    // hostname + an explicit empty port: assigning `host` alone kept the
    // origin's internal port, so the redirect pointed at :10812.
    target.hostname = seen.slice(4);
    target.port = "";
    return c.redirect(target.toString(), 301);
  }
  await next();
});

/**
 * Load governor, registered after the header layer so even a shed response
 * carries the security headers.
 *
 * It is a single integer compare on the hot path. Warm responses (vault hits and
 * cached renders) pass straight through it; only cold work is ever deferred or
 * shed. Registered before atlCompress so a shed response costs no middleware work.
 */
const governor = getGovernor();
app.use("*", governorMiddleware());
app.use("*", atlCompress({ threshold: 1024 }));
/**
 * Never leak an unhandled throw as a bare 500: log the cause once and count it in
 * /api/perf. Under load this is the difference between "site is down" and
 * "one route is failing".
 */
app.onError((err, c) => {
  countRequest("errors");
  console.error(`[atl-500] ${c.req.method} ${c.req.path} - ${err?.message ?? err}`);
  return c.text("Internal Server Error", 500);
});

/**
 * Configure WebSocket routes
 */
webSocketServer.configureRoutes(app);

/**
 * x402 discovery (www / Zo-origin parity — Worker may not run on grey-cloud www)
 */
app.get("/.well-known/x402.json", (c) => c.json(x402DiscoveryDocument()));
app.get("/v1/.well-known/x402.json", (c) => c.json(x402DiscoveryDocument()));

/**
 * A2A agent card (parity with the mvp-static discovery files).
 */
app.get("/.well-known/agent-card.json", (c) => c.json(agentCardDocument()));
app.get("/.well-known/agent.json", (c) => c.json(agentCardDocument()));
/**
 * Agent invitation (2026-12-13): machine-readable manifest generated from
 * data/agentic-projects.json by scripts/agentic-monitor.mjs --manifest.
 * Read per request so a regenerated manifest is served without a restart.
 */
app.get("/.well-known/agent-contribute.json", (c) =>
  c.json(contributeContract(), 200, { "cache-control": "public, max-age=60" }),
);
app.get("/openapi.json", (c) =>
  c.json(openapiDocument(canonicalOrigin(c.req.header("host"))), 200, {
    "cache-control": "public, max-age=300",
    vary: "Host",
  }),
);
app.get("/.well-known/agent-invite.json", (c) => {
  try {
    const body = readFileSync(new URL("./public/.well-known/agent-invite.json", import.meta.url), "utf8");
    return c.body(body, 200, { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" });
  } catch {
    return c.json({ error: "agent invitation manifest not generated" }, 404);
  }
});


/**
 * Web Bot Auth (RFC 9421) public key directory + our bot identity card.
 * Public JWKS only; the Ed25519 private key stays in Zo Secrets.
 */
const WBA_DIRECTORY = {
  keys: [{
    kty: "OKP", crv: "Ed25519",
    x: "iQHEhWaYvn7hmpn80X1HJlPR_i4alGUoDS-4a1dIZyg",
    kid: "um-atl-bot-2026-12", use: "sig", alg: "Ed25519",
  }],
};
app.get("/.well-known/http-message-signatures-directory", (c) => c.json(WBA_DIRECTORY, 200, {
  "Cache-Control": "public, max-age=3600",
  "Access-Control-Allow-Origin": "*",
}));

/**
 * RFC 9116 security contact (2026-12-08): a machine-readable disclosure path that
 * matches the addresses already routed (cto@ is published on /funding). Expires is
 * under a year out on purpose, so a stale file is obvious to any reader.
 */
app.get("/.well-known/security.txt", (c) =>
  c.text(
    [
      "Contact: mailto:cto@arctictradelanes.com",
      "Contact: https://arctictradelanes.com/collaborate",
      "Expires: 2027-06-08T00:00:00.000Z",
      "Preferred-Languages: en, ru",
      "Canonical: https://arctictradelanes.com/.well-known/security.txt",
      "Policy: https://arctictradelanes.com/collaborate",
    ].join("\n") + "\n",
    200,
    { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  ),
);

/**
 * Mount API routes
 */
/**
 * Private intake queues (2026-10-18): POST /api/atl-interest, POST /api/contributions.
 * Registered before apiRoutes; only these two exact POST paths are matched.
 */
app.route("/", atlIntakeRoutes);
app.route("/", atlV2Routes);
app.route("/api/edge", edgePoolRoutes);
// MCP-20261214: read-only Model Context Protocol server (JSON-RPC over HTTP), no key.
app.route("/mcp", mcpRoutes);
/**
 * Vessel alias redirects (2026-12-12): country hub pages linked tankers and
 * icebreakers at /tanker/<slug> and /icebreaker/<slug>, but the fact pages are
 * generated under /vessel/<slug>. A 301 keeps every shared or crawled URL alive.
 */
app.get("/:kind{tanker|icebreaker}/:slug", (c) =>
  c.redirect(`/vessel/${encodeURIComponent(c.req.param("slug"))}`, 301),
);
app.get("/:lang/:kind{tanker|icebreaker}/:slug", (c) => {
  const lang = c.req.param("lang");
  if (!(LOCALES as readonly string[]).includes(lang)) return c.notFound();
  return c.redirect(`/${lang}/vessel/${encodeURIComponent(c.req.param("slug"))}`, 301);
});
app.route("/api", apiRoutes);

startAisIngestion();

/** PEOPLE-MAP WARM-UP (2026-12-07): render once at boot so the first visitor
 *  does not pay the upstream feed fetch (cold TTFB was 5.4 s, warm 0.2 s). */
setTimeout(() => { peopleMapPage().catch(() => {}); }, 800);

/**
 * Health check endpoint
 */
app.get("/api/health", (c) => c.json({ status: "ok" }));

/**
 * PLATFORM-20261216: the manifest is serialised and hashed once at module load,
 * so a request is a header check plus a string reply -- no allocation, no I/O.
 * A repeat client gets a 304 from the strong ETag.
 */
app.get("/api/platform.json", (c) => {
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=3600",
    "access-control-allow-origin": "*",
    etag: MANIFEST_ETAG,
  };
  const inm = c.req.header("if-none-match") ?? "";
  if (inm.split(",").some((t) => t.trim() === MANIFEST_ETAG || t.trim() === `W/${MANIFEST_ETAG}`)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(c.req.method === "HEAD" ? null : MANIFEST_JSON, { status: 200, headers });
});

/**
 * PEOPLE-MAP (2026-11-08). Assets on the map had no people; this adds the layer
 * without touching the SPA: an SSR page, a cached JSON twin, and same-origin
 * proxies so intel requests and offer listings settle on the x402 rail the ATL
 * already advertises. All additive.
 */
app.get("/people-map", () => peopleMapPage());app.get("/arctic-economic-atlas", () => atlasMapPage());
// REGISTERS-20261219: /public-assets and /arctic-universities, their machine views and one sitemap.
app.get("/public-assets", () => publicAssetsPage());
app.get("/arctic-universities", () => arcticUniversitiesPage());
app.get("/api/arctic-public-assets.json", (c) => cachedJson(c, "arctic-public-assets", () => Response.json(publicAssetsJson())));
app.get("/api/arctic-public-assets.geojson", (c) => cachedJson(c, "arctic-public-assets-geojson", () => Response.json(arcticPublicAssetsGeoJSON())));
app.get("/api/arctic-public-assets.csv", (c) => c.body(arcticPublicAssetsCsv(), 200, { "content-type": "text/csv; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" }));
app.get("/api/schemas/arctic-public-assets.schema.json", (c) => cachedJson(c, "arctic-public-assets-schema", () => Response.json(arcticPublicAssetsSchema())));
app.get("/api/arctic-universities.json", (c) => cachedJson(c, "arctic-universities", () => Response.json(arcticUniversitiesJson())));
app.get("/api/arctic-universities.geojson", (c) => cachedJson(c, "arctic-universities-geojson", () => Response.json(arcticUniversitiesGeoJSON())));
app.get("/api/arctic-universities.csv", (c) => c.body(arcticUniversitiesCsv(), 200, { "content-type": "text/csv; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" }));
app.get("/api/schemas/arctic-universities.schema.json", (c) => cachedJson(c, "arctic-universities-schema", () => Response.json(arcticUniversitiesSchema())));
// COMMUNITY-CHALLENGES-20261219: the hard open problems behind the universities register, with the computed solutions.
app.get("/arctic-challenges", () => communityChallengesPage());app.get("/conductor", (c) => c.html(conductorPage()));app.get("/api/conductor.json", (c) => cachedJson(c, "conductor", () => conductorJson()));app.get("/languages", (c) => c.html(languagesPage()));app.get("/api/arctic-languages.json", (c) => cachedJson(c, "arctic-languages", () => Response.json(arcticLanguagesApi())));
app.get("/api/arctic-community-challenges.json", (c) => cachedJson(c, "arctic-community-challenges", () => Response.json(communityChallengesJson())));
app.get("/api/arctic-community-challenges.geojson", (c) => cachedJson(c, "arctic-community-challenges-geojson", () => Response.json(communityChallengesGeoJSON())));
app.get("/api/arctic-challenge-solutions.json", (c) => cachedJson(c, "arctic-challenge-solutions", () => Response.json(challengeSolutionsJson())));
app.get("/sitemap-registers.xml", (c) => c.body(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://arctictradelanes.com/public-assets</loc></url>\n<url><loc>https://arctictradelanes.com/arctic-universities</loc></url><url><loc>https://arctictradelanes.com/arctic-challenges</loc></url>\n</urlset>\n`, 200, { "content-type": "application/xml; charset=utf-8" }));app.get("/funds-3d", (c) => c.html(page3d("en")));app.get("/api/arctic-infrastructure-3d.json", (c) => cachedJson(c, "arctic-infrastructure-3d", () => Response.json({ schema: "atl-arctic-infrastructure-3d/1", groups: GROUPS, assets: INFRA, funds: FUNDS, devices: DEVICE_GROUPS })));
app.get("/funds", (c) => c.html(fundsPage("en", { year: c.req.query("hz_year"), cat: c.req.query("hz_cat"), aud: c.req.query("hz_aud") ?? c.req.query("aud") }, c.req.query("people") !== "0")));app.get("/:lc/funds", (c) => { const lc = String(c.req.param("lc") || "").toLowerCase(); return HOME_LOCALES.includes(lc as never) ? c.html(fundsPage(lc, { year: c.req.query("hz_year"), cat: c.req.query("hz_cat"), aud: c.req.query("hz_aud") ?? c.req.query("aud") }, c.req.query("people") !== "0")) : c.notFound(); });app.get("/api/funds.json", (c) => cachedJson(c, "funds", () => Response.json(fundsJson())));app.get("/api/fund-leaders.json", (c) => cachedJson(c, "fund-leaders", () => Response.json(leadersJson())));app.get("/api/fund-arctic-assets.json", (c) => cachedJson(c, "fund-arctic-assets", () => Response.json({ schema: "atl-fund-arctic-assets/1", entries: fundAssets() })));app.get("/api/arctic-infrastructure.json", (c) => cachedJson(c, "arctic-infrastructure", () => Response.json(arcticInfrastructureJson())));app.get("/funds/:id", (c) => { const html = fundPage(c.req.param("id")); return html ? c.html(html) : c.notFound(); });
app.get("/api/fund-country-alpha.json", (c) => cachedJson(c, "fund-country-alpha", () => Response.json(countryAlphaJson())));app.get("/api/arctic-horizon.json", (c) => cachedJson(c, "arctic-horizon", () => Response.json(horizonJson())));
app.get("/sitemap-funds.xml", (c) => c.body(fundsSitemap(), 200, { "content-type": "application/xml; charset=utf-8" }));
// FX-DESK-20261218: /fx and /<lc>/fx -- the multicurrency desk every other page links to.
// Its own sitemap carries the full hreflang cluster; the shared FX engine is public/atl-fx.js.
app.get("/fx", async (c) => c.html(await fxDeskPage("en")));
app.get("/:lc/fx", async (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return HOME_LOCALES.includes(lc as never) ? c.html(await fxDeskPage(lc)) : c.notFound();
});
app.get("/sitemap-fx.xml", (c) => c.body(fxDeskSitemap(), 200, { "content-type": "application/xml; charset=utf-8" }));// FX-CURRENCY-PAGES-20261219: /fx/<CODE> and /<lc>/fx/<CODE> -- one FX-only page per published currency,
// A/B ordered with per-currency feedback tagged on the same aggregate store.
app.get("/fx/:code", async (c) => { const html = await fxCurrencyPage("en", c.req.param("code")); return html ? c.html(html) : c.notFound(); });
app.get("/:lc/fx/:code", async (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  if (!HOME_LOCALES.includes(lc as never)) return c.notFound();
  const html = await fxCurrencyPage(lc, c.req.param("code"));
  return html ? c.html(html) : c.notFound();
});
app.get("/sitemap-fx-currencies.xml", (c) => c.body(fxCurrencySitemap(), 200, { "content-type": "application/xml; charset=utf-8" }));
// DP-WORLD-20261207: DP World global port network layer (public/dpworld/* data).
app.get("/dp-world", (c) => c.html(dpWorldPage()));
app.get("/map/people", () => peopleMapPage());
app.get("/api/people-map.json", (c) => cachedJson(c, "people-map", peopleMapJson));
app.get("/radar/capital-link-invest-in-greece-forum-2026", () => capitalLinkGreecePage());
app.get("/el/radar/capital-link-invest-in-greece-forum-2026", () => capitalLinkGreecePage("el"));
app.get("/p/:slug", (c) => greecePersonPage(c.req.param("slug")));
app.get("/sitemap-greece-people.xml", () => greecePeopleSitemap());
app.get("/sitemap-join.xml", () => joinSitemap());
app.get("/api/capital-link-invest-in-greece-forum-2026.geojson", (c) => cachedJson(c, "greece-geo", capitalLinkGreeceGeoJSON));
app.get("/radar/capital-link-shipping-webinar-series-2026", () => capitalLinkShippingPage());
app.get("/el/radar/capital-link-shipping-webinar-series-2026", () => capitalLinkShippingPage("el"));
app.get("/nb/radar/capital-link-shipping-webinar-series-2026", () => capitalLinkShippingPage("nb"));
app.get("/api/capital-link-shipping-2026.geojson", (c) => cachedJson(c, "shipping-geo", capitalLinkShippingGeoJSON));
// ARCTIC-CAPITAL-20261211: sourced Arctic commercial roster (EN/RU/ZH/KO/JA/EL) + ports GeoJSON + sitemap.
// OSINT-DESK-20261220: provenance ledger over every published register, plus its machine view.
app.get("/growth", (c) => c.html(growthPage()));
app.get("/api/arctic-businesses.json", (c) => cachedJson(c, "arctic-businesses", () => growthJson()));app.get("/api/arctic-businesses.geojson", (c) => cachedJson(c, "arctic-businesses-geojson", () => growthGeoJSON()));
app.get("/osint", () => osintDeskPage());
app.get("/api/osint-quality.json", (c) => cachedJson(c, "osint-quality", () => Response.json(osintQuality())));
app.get("/arctic-capital", () => arcticCapitalPage());
app.get("/:lc/arctic-capital", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return (["ru", "zh", "ko", "ja", "el"] as string[]).includes(lc) ? arcticCapitalPage(lc as any) : c.notFound();
});
app.get("/sitemap-arctic-capital.xml", () => arcticCapitalSitemap());
app.get("/api/arctic-capital-2026.geojson", (c) => cachedJson(c, "arctic-capital-geo", arcticCapitalGeoJSON));

// JOIN-20261207: commercial entry point, one edition per supported language (22).
app.get("/join", () => joinPage());
app.get("/:lc/join", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  const ok = [...JOIN_LOCALES, "no"];
  return ok.includes(lc) ? joinPage((lc === "no" ? "nb" : lc) as any) : c.notFound();
});
// CONTRIBUTE-20261208: stable UGC entry point -- reference id, status lookup, no-JS form.
app.get("/contribute", (c) => contributePage("en", { id: c.req.query("id"), ref: c.req.query("ref"), type: c.req.query("type"), name: c.req.query("name"), details: c.req.query("details"), url: c.req.query("url") }));
app.get("/:lc/contribute", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return HOME_LOCALES.includes(lc as never) ? contributePage(lc, { id: c.req.query("id"), ref: c.req.query("ref"), type: c.req.query("type"), name: c.req.query("name"), details: c.req.query("details"), url: c.req.query("url") }) : c.notFound();
});
app.get("/sitemap-contribute.xml", () => contributeSitemap());
// EDGE-20261212: local-first surface -- device probe, offline search, local OpenAI-compatible chat.
app.get("/edge", () => edgeComputePage());
app.get("/:lc/edge", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return HOME_LOCALES.includes(lc as never) ? edgeComputePage(lc) : c.notFound();
});
app.get("/sitemap-edge.xml", async (c) =>
  xmlResponse(c, await edgeSitemap().text(), { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" }),
);
// SPACE-20261215: Arctic space layer -- the ground segment and constellations serving the North.
app.get("/space", () => arcticSpacePage());
app.get("/:lc/space", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return HOME_LOCALES.includes(lc as never) ? arcticSpacePage(lc) : c.notFound();
});
app.get("/sitemap-space.xml", () => arcticSpaceSitemap());
app.get("/api/arctic-space.json", (c) => c.json(arcticSpaceJson(), 200, { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" }));
app.get("/api/arctic-space.geojson", (c) => c.json(arcticSpaceGeoJSON(), 200, { "cache-control": "public, max-age=300", "access-control-allow-origin": "*", "content-type": "application/geo+json; charset=utf-8" }));
// AGENTS-20261213: agent invitation surface -- discovery, earn paths, contributions, registry table.
app.get("/agents", () => agentsPage());
// ONCHAIN-20261213: the on-chain register page, its machine-readable twin and sitemap.
app.get("/onchain", () => onchainPage());
app.get("/:lc/onchain", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return (ONCHAIN_LOCALES as readonly string[]).includes(lc) ? onchainPage(lc as any) : c.notFound();
});
app.get("/api/onchain.json", () => onchainJson());
app.get("/api/commercial-offers.json", (c) => c.json(commercialOffersJson(), 200, { "cache-control": "public, max-age=300" }));
app.get("/api/chain-liquidity.json", () => chainLiquidityJson());
app.get("/api/lp-mm-plan.json", () => lpMmPlanJson());
app.get("/sitemap-onchain.xml", () => onchainSitemap());
// SOVEREIGN-20261214: sovereign AI programmes, named stakeholders and the invitation frame (EN + KO editions).
app.get("/sovereign-ai", () => sovereignAiPage("en"));
app.get("/:lc/sovereign-ai", (c) => {
  const lc = String(c.req.param("lc") || "").toLowerCase();
  return (SOVEREIGN_LOCALES as readonly string[]).includes(lc) ? sovereignAiPage(lc as any) : c.notFound();
});
app.get("/api/sovereign-ai.json", () => sovereignAiJson());
// GIS-SOURCES-20261215: Arctic GIS source registry for the $ATL OSS foundation (machine-readable).
app.get("/api/gis-sources.json", () => gisSourcesJson());
app.get("/sitemap-sovereign.xml", () => sovereignSitemap());
// AGENTS-20261213: the living registry as JSON for peer agents and community leaders.
app.get("/api/agentic-network.json", (c) => {
  try {
    const body = readFileSync(new URL("./data/agentic-projects.json", import.meta.url), "utf8");
    return c.body(body, 200, { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" });
  } catch {
    return c.json({ error: "registry unavailable" }, 503);
  }
});
// DP-WORLD-20261207: DP World global network layer over public/dpworld/ (data served from the public vault).
app.get("/radar/proof-of-talk-abu-dhabi-2026", () => proofOfTalkAbuDhabiPage());
app.get("/api/proof-of-talk-abu-dhabi-2026.geojson", (c) => cachedJson(c, "pot-geo", proofOfTalkAbuDhabiGeoJSON));// ARC-UAE-2026 (2026-12-12): Arc UAE Community Conference, DMCC Dubai, 11 Dec 2026. Additive route; the $UM-Radar node is the single source of facts.
app.get("/radar/arc-uae-community-conference-2026", () => arcUaePage());
app.get("/ar/radar/arc-uae-community-conference-2026", () => arcUaePage("ar"));
app.get("/api/arc-uae-community-conference-2026.geojson", (c) => cachedJson(c, "arcuae-geo", arcUaeGeoJSON));
app.post("/api/intel/request", async (c) => {
  const body = await c.req.text();
  const r = await fetch("https://unicornsmap.com/api/intel/request", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body || "{}",
  });
  return new Response(await r.text(), {
    status: r.status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
});
app.post("/api/offer", async (c) => {
  const body = await c.req.text();
  const r = await fetch("https://unicornsmap.com/api/offer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body || "{}",
  });
  return new Response(await r.text(), {
    status: r.status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
});


if (mode === "production") {
  configureProduction(app);
} else {
  await configureDevelopment(app);
}

if (mode === "production") {
  const shell = getShell();
  const warm = renderCache.warm(shell);
  const stats = vault.statsSnapshot();
  console.log(
    `[atl-perf] vault ${stats.files} files / ${(stats.bytesOnDisk / 1048576).toFixed(1)} MB on disk -> ` +
      `${stats.sharedPayloads} shared payloads / ${(stats.bytesInRam / 1048576).toFixed(1)} MB in RAM ` +
      `(built ${stats.buildMs} ms) · rendered ${warm.rendered} route-locale docs in ${warm.ms} ms · pid ${process.pid}`,
  );
}

/**
 * Determine port based on mode.
 * In production, use port 3000 or environment variable.
 * In development, use environment variable PORT or default to 3000.
 */
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

/**
 * Cluster worker watchdog.
 *
 * When this process was started by cluster.ts it must not outlive its launcher. A
 * stray worker holding the port with SO_REUSEPORT enabled would answer a share of
 * requests from stale code with no error anywhere — the exact failure that made
 * reusePort opt-in in the first place. Reparenting is the signal that still works
 * when the launcher is SIGKILLed, where no shutdown handler of its own can run.
 */
if (process.env.ATL_CLUSTER_CHILD === "1") {
  const launcherPid = process.ppid;
  const bootId = process.env.ATL_CLUSTER_BOOT_ID ?? "?";
  console.log(
    `[atl] worker ${process.env.ATL_WORKER_INDEX ?? "?"} of cluster boot ${bootId} ` +
      `(launcher pid ${launcherPid}) listening on ${port}`,
  );
  /**
   * `process.ppid` is read once by this runtime and never refreshed, so it still
   * reported the dead launcher after reparenting. `/proc/self/status` is the only
   * reading that actually changes, and it is one small file read per tick.
   */
  const currentPpid = (): number => {
    try {
      const match = /^PPid:\s+(\d+)/m.exec(readFileSync("/proc/self/status", "utf8"));
      return match ? Number(match[1]) : process.ppid;
    } catch {
      return process.ppid;
    }
  };
  setInterval(() => {
    const ppid = currentPpid();
    if (ppid !== launcherPid) {
      console.error(`[atl] launcher ${launcherPid} is gone (ppid now ${ppid}); exiting to avoid a stale listener`);
      process.exit(0);
    }
  }, 1000);
}

export default {
  /**
   * The socket peer address is the one client signal a request cannot forge, so it
   * is captured here — before Hono runs, where `server.requestIP()` is still cheap —
   * and stashed on the Request for the governor's client key. Nothing is decided
   * here; the hot path stays a single Map lookup.
   */
  fetch(req: Request, server: Bun.Server<undefined>) {
    const ip = server.requestIP(req);
    rememberSocketIp(req, ip?.address);
    if (ip) getGovernor().noteSocketIp();
    return app.fetch(req, server);
  },
  port,
  idleTimeout: 255,
  /**
   * SO_REUSEPORT is OFF by default, and that is deliberate.
   *
   * With SO_REUSEPORT the kernel load-balances across EVERY process bound to the
   * port. A stale process left over from a restart then keeps serving stale code
   * on a share of requests - same URL, different body, no error anywhere. On
   * 2026-10-14 that produced an intermittent mixture of 200/404/500 on this origin.
   * Single supervised process = one listener = exactly one answer per URL.
   * Opt in with ATL_REUSEPORT=1 only when running intentional sibling workers.
   */
  reusePort: process.env.ATL_REUSEPORT === "1",
  websocket: bunWebSocketHandler,
};

/** Shared header set for the pre-generated Arctic-panel SSR pages. */
const SSR_HEADERS: Record<string, string> = {
  "Cache-Control": "public, max-age=300",
  "X-ATL-SSR": "arctic-panel",
};

/** Restored static pages (2026-10-18): /[lc/]funding and /[lc/]advertise. */
const ATL_PAGE_RE = /^\/(?:(ru|zh|ja|ko|el|de|nl|fr|es|it|pt|tr|ar|hi|vi|id|da|fi|sv|nb|is)\/)?(funding|advertise|partners(?:\/regolith)?)\/?$/;
const PAGE_HEADERS: Record<string, string> = { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=600" };

/** Neutral people pages + homepage extras (2026-10-18). */
const ATL_PEOPLE_RE = /^\/(?:(ru|zh|ja|ko|el|de|nl|fr|es|it|pt|tr|ar|hi|vi|id|da|fi|sv|nb|is)\/)?people(?:\/([a-z0-9-]+))?\/?$/;
const ATL_HOME_RE = new RegExp(`^/(?:(${HOME_LOCALES.filter((l) => l !== "en").join("|")})/?)?$`);
const HOME_X_HEADERS: Record<string, string> = { "X-ATL-Home": "extras", "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=600" };
const V2_HEADERS: Record<string, string> = { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400", "X-ATL-V2": "page" };
const V2_TYPES: Record<string, string> = { xml: "application/xml; charset=UTF-8", webp: "image/webp", json: "application/json; charset=UTF-8" };

/**
 * Generated XML with a stable ETag, so a crawler that already holds the
 * sitemap index gets a 304 instead of the whole document on every poll.
 */
function xmlResponse(c: Context, body: string, headers: Record<string, string>): Response {
  const etag = `"${createHash("sha1").update(body).digest("base64url").slice(0, 27)}"`;
  const h = { ...headers, ETag: etag };
  const inm = c.req.header("if-none-match") ?? "";
  if (inm.split(",").some((t) => t.trim() === etag || t.trim() === `W/${etag}`)) {
    return new Response(null, { status: 304, headers: h });
  }
  return new Response(c.req.method === "HEAD" ? null : body, { status: 200, headers: h });
}

/**
 * Configure routing for production builds.
 */
function configureProduction(app: Hono) {  // FEEDS-20261212: /rss.xml /atom.xml /mrss.xml and the per-locale -<lc> editions.
  // Registered before the vault so a feed is never resolved as a static miss.
  app.use(async (c, next) => {
    const m = /^\/(rss|atom|mrss)(?:-([a-z]{2}))?\.xml$/.exec(c.req.path);
    if (!m) return next();
    return feedResponse(c, m[1] as "rss" | "atom" | "mrss", m[2] || "en");
  });

  app.get("/favicon.ico", (c) => {
    const svg = vaultResponse(vault, "/favicon.svg", c);
    return svg ?? new Response(null, { status: 404 });
  });
  // UM x ATL ARCTIC-PANEL SYNC (2026-09-28): verified, source-cited fat SSR pages generated by
  // scripts/ssr_arctic_panel/gen.py into ./ssr (6 people + 1 event x 22 locales). Additive: only
  // /[lc/]people|events/<slug> paths with an existing ./ssr file; everything else falls through.
  app.use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    const p = c.req.path.replace(/\/+$/, "");
    if (!/^\/(?:[a-z]{2}\/)?(?:people|events)\/[a-z0-9-]+$/.test(p)) return next();
    // Cache probe first: a warm SSR page must not touch the disk at all. The
    // previous form read the file on EVERY request and threw the bytes away
    // whenever the entry was already cached.
    const key = `ssr:${p}`;
    const warm = renderCache.lookup(key);
    if (warm) return renderedResponse(warm, c, SSR_HEADERS);
    const file = `./ssr${p}.html`;
    if (!existsSync(file)) return next();
    /**
     * Was `renderedResponse(cached, c, SSR_HEADERS)` — `cached` was never assigned
     * anywhere in this file, so the branch could only ever throw a ReferenceError.
     * It stayed invisible because ./ssr is absent, and would have returned 500 for
     * every people/event page the moment the SSR generator was restored.
     */
    return renderedResponse(renderCache.cacheHtml(key, readFileSync(file, "utf8")), c, SSR_HEADERS);
  });
  // RESTORED STATIC PAGES (2026-10-18, owner-approved): /funding and /advertise (+ 21 locale
  // prefixes) served from ./pages/[<lc>/]<slug>.html, generated by site/static-pages/build_pages.py
  // (GitHub International-Arctic/Arctic-Trade-Lanes). Additive: only these two slugs are matched and
  // only when the file exists; every other path falls through to the vault/render/404 chain unchanged.
  app.use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    const m = ATL_PAGE_RE.exec(c.req.path);
    if (!m) return next();
    const rel = `${m[1] ? m[1] + "/" : ""}${m[2]}`;
    const key = `page:${rel}`;
    const warm = renderCache.lookup(key);
    if (warm) return renderedResponse(warm, c, { ...PAGE_HEADERS, "X-ATL-Page": m[2] });
    const file = `./pages/${rel}.html`;
    if (!existsSync(file)) return next();
    return renderedResponse(renderCache.cacheHtml(key, fxBoot(v2PageInject(readFileSync(file, "utf8"), m[1] || "en", m[2]))), c, { ...PAGE_HEADERS, "X-ATL-Page": m[2] });
  });
  // ATL V2 (2026-10-18): /[lc/]country/<iso2>, /[lc/]companies, /[lc/]company/<slug>, /sitemaps/atl-v2-<lc>.xml,
  // /sitemap-index.xml, /atl-hero/*. Template-rendered from src/home/v2 + data/arctic-brands; unknown slugs fall through
  // to the 404 gate unchanged. No ads/payment/token on these pages. Kill switch: ATL_V2=0.
  app.use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    const hit = v2Match(c.req.path);
    if (!hit) return next();
    if (hit.kind === "html") {
      const warm = renderCache.lookup(hit.key);
      if (warm) return renderedResponse(warm, c, V2_HEADERS);
      let html: string | null = null;
      try {
        html = hit.body() as string | null;
      } catch (err) {
        console.error(`[atl-v2] ${c.req.path} -> ${err instanceof Error ? err.message : String(err)}`);
        return next();
      }
      if (!html) return next();
      return renderedResponse(renderCache.cacheHtml(hit.key, html), c, V2_HEADERS);
    }
    let body: string | Uint8Array | null = null;
    try { body = hit.body(); } catch { return next(); }
    if (body == null) return next();
    const cc = hit.kind === "webp" ? "public, max-age=604800, immutable" : "public, max-age=3600, s-maxage=3600";
    const headers = { "Content-Type": V2_TYPES[hit.kind], "Cache-Control": cc, "X-ATL-V2": hit.kind };
    return typeof body === "string" ? xmlResponse(c, body, headers) : new Response(body, { headers });
  });
  // NEUTRAL PEOPLE PAGES (2026-10-18): /[lc/]people and /[lc/]people/<slug> from ./pages, generated by
  // site/people-pages/build_people_pages.py (templates only, no ads/payment/token). Plus /sitemap-people.xml.
  app.use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    if (c.req.path === "/sitemap-people.xml") {
      if (!existsSync("./pages/sitemap-people.xml")) return next();
      return new Response(readFileSync("./pages/sitemap-people.xml"), { headers: { "Content-Type": "application/xml; charset=UTF-8", "Cache-Control": "public, max-age=3600" } });
    }
    const m = ATL_PEOPLE_RE.exec(c.req.path);
    if (!m) return next();
    const rel = `${m[1] ? m[1] + "/" : ""}people${m[2] ? "/" + m[2] : ""}`;
    const key = `page:${rel}`;
    const warm = renderCache.lookup(key);
    if (warm) return renderedResponse(warm, c, { ...PAGE_HEADERS, "X-ATL-Page": "people" });
    const file = `./pages/${rel}.html`;
    if (!existsSync(file)) return next();
    return renderedResponse(renderCache.cacheHtml(key, readFileSync(file, "utf8")), c, { ...PAGE_HEADERS, "X-ATL-Page": "people" });
  });
  // HOME EXTRAS (2026-10-18, owner order): the SAME seoHtml() shell the render chain serves for / and /<lc>,
  // plus server-rendered sections appended after <div id="root"></div> (src/home/homeExtras.ts). The SPA,
  // its JSON-LD, H1, og image and ad slots are untouched. Any error falls through to the original chain.
  // Kill switch: ATL_HOME_EXTRAS=0.
  app.use(async (c, next) => {
    if (process.env.ATL_HOME_EXTRAS === "0") return next();
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
    const m = ATL_HOME_RE.exec(c.req.path);
    if (!m) return next();
    const key = seoHtmlPath(c.req.path);
    const ck = `homex:${key}`;
    const warm = renderCache.lookup(ck);
    if (warm) return renderedResponse(warm, c, HOME_X_HEADERS);
    let entry: Rendered;
    try {
      entry = renderCache.cacheHtml(ck, v2HomeInject(injectHomeExtras(seoHtml(key, getShell()), m[1] || "en"), m[1] || "en"));
    } catch (err) {
      console.error(`[atl-home-x] ${key} -> ${err instanceof Error ? err.message : String(err)}`);
      return next();
    }
    return renderedResponse(entry, c, HOME_X_HEADERS);
  });
  /**
   * Hot path — zero disk I/O for repeat traffic.
   *
   * Before: `Bun.file('./dist'+path).exists()` + `.stat()` per request, then up to nine
   * `existsSync` probes and a `readFileSync` inside seoHtml for the HTML fallback.
   * Now: one Map lookup in the vault; on a miss, one cached render keyed by path.
   */
  app.use(async (c, next) => {
    if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();

    const path = c.req.path;
    if (
      path.startsWith("/api/") ||
      path.startsWith("/.well-known/") ||
      path.startsWith("/v1/.well-known/")
    ) {
      return next();
    }

    // 1. exact file from the pre-compressed vault (dist/, plus public/ in dev)
    countRequest("requests");
    const file = vaultResponse(vault, path, c);
    if (file) {
      countRequest("vaultHits");
      if (file.status === 304) countRequest("notModified");
      else if (file.headers.get("Content-Encoding")) countRequest("servedCompressed");
      return file;
    }

    // 2. generated fact pages + 221 sharded sitemaps (~29.3k static documents).
    //    Additive: only paths listed in factpages/.routes.json are served; anything
    //    else returns null and falls through exactly as it did before. Runs before
    //    the extension guard so /sitemaps/*.xml is reachable.
    const fact = factResponse(c);
    if (fact) return fact;

    // 3. rendered SEO shell, cached and pre-compressed per normalised path
    if (path.includes(".") && !/\.html?$/i.test(path)) return next();

    // 4. a dotless path that is not a route this origin publishes is a 404, not a
    //    copy of the homepage. Before this gate every unmatched path answered 200
    //    with the shell — an unbounded set of indexable duplicates.
    if (!isKnownRoutePath(path)) {
      countRequest("notFound");
      return factNotFound(c) ?? c.text("Not Found", 404);
    }

    const key = seoHtmlPath(path);
    const shell = getShell();

    // Warm path. One Map probe; a hit is answered without ever touching the
    // governor, so normal traffic cannot be throttled by the load ceiling.
    const warm = renderCache.lookup(key);
    if (warm) {
      countRequest("renderHits");
      return emitRendered(warm, c);
    }
    countRequest("renderMisses");

    // Cold path - the only work a flood can amplify.
    //
    // Order matters. The per-client bucket is checked first (cheap Map math), then
    // exactly ONE render slot is taken per distinct path: single-flight wraps the
    // slot acquisition, so a thousand requests racing onto one cold URL consume one
    // slot between them rather than a thousand, and the ones that merely wait are
    // answered from the leader's result the moment it lands.
    const admission = governor.admitClient(c);
    if (!admission.ok) {
      countRequest("shedLoad");
      return shedResponse(c, admission.retryAfter);
    }

    const entry = await governor.singleFlight<Rendered | null>(
      `render:${key}`,
      async (): Promise<Rendered | null> => {
        const release = await governor.acquireRender();
        // Queue full: more distinct cold paths are in flight than this box will
        // ever render. Refuse honestly instead of growing latency without bound.
        if (!release) return null;
        try {
          // A sibling flight may have produced this document while we queued.
          const raced = renderCache.lookup(key, Date.now(), false);
          if (raced) return raced;
          return isCacheablePath(key)
            ? renderCache.renderFresh(key, shell)
            : renderCache.renderUncached(key, shell);
        } finally {
          release();
        }
      },
    );

    if (!entry) {
      countRequest("shedLoad");
      return shedResponse(c, 1);
    }
    return emitRendered(entry, c);
  });
}

/**
 * Emit a rendered document and keep the byte-accounting counters identical to the
 * pre-governor hot path (304 for revalidations, `servedCompressed` for real bodies).
 */
function emitRendered(entry: Rendered, c: Parameters<typeof renderedResponse>[1]): Response {
  const rendered = renderedResponse(entry, c);
  if (rendered.status === 304) countRequest("notModified");
  else if (rendered.headers.get("Content-Encoding")) countRequest("servedCompressed");
  return rendered;
}

/** Mirror the normalisation seoHtml applies so cache keys match byte-for-byte. */
function seoHtmlPath(path: string): string {
  let p = (path || "/").split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

/**
 * Configure routing for development builds.
 */
async function configureDevelopment(app: Hono): Promise<ViteDevServer> {
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });

  app.use("*", async (c, next) => {
    if (c.req.path.startsWith("/api/")) return next();
    if (c.req.path === "/favicon.ico") return c.redirect("/favicon.svg", 302);

    const url = c.req.path;

    const staticFile = vaultResponse(vault, c.req.path, c);
    if (staticFile) return staticFile;

    try {
      if (url === "/" || url === "/index.html") {
        let template = await Bun.file("./index.html").text();
        template = await vite.transformIndexHtml(url, template);
        return c.html(template);
      }

      const publicFile = Bun.file(`./public${url}`);
      if (await publicFile.exists()) {
        const stat = await publicFile.stat();
        if (stat && !stat.isDirectory()) {
          return new Response(publicFile, {
            headers: { "Cache-Control": "no-cache" },
          });
        }
      }

      let result;
      try {
        result = await vite.transformRequest(url);
      } catch {
        result = null;
      }

      if (result) {
        return new Response(result.code, {
          headers: {
            "Content-Type": "application/javascript",
            "Cache-Control": "no-cache",
          },
        });
      }

      let template = await Bun.file("./index.html").text();
      template = await vite.transformIndexHtml("/", template);
      return c.html(template);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      console.error(error);
      return c.text("Internal Server Error", 500);
    }
  });

  return vite;
}
