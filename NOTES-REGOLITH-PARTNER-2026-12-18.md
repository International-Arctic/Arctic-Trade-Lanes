# Regolith.com partner block on ATL (2026-12-18)

Arctic-themed Regolith.com affiliate/partnership block, do-follow, with internal interlinks.

## Surfaces

- **Homepage SPA top menu** (the live nav is a prebuilt bundle, source not in this repo):
  `public/atl-regolith-partner.js` mounts a `❄ Regolith <rotating stat>` chip into `.atl-home-nav`
  and a compact `❄` chip into the header controls on small screens; the hover/focus card is
  portalled to `<body>` and position-clamped so it stays on-screen in LTR and RTL.
  `public/atl-regolith-partner.css` styles it. The markup and the counter snapshot come from
  server-rendered `#atl-rg-template` / `#atl-rg-data` blocks emitted by
  `regolithSpaBootstrap()` in `src/home/v2/regolithPartner.ts` (home extras).
- **v2 server-rendered header** (`header.v2h`, every v2 page): `regolithPartnerHeader(lang)`
  renders the same chip + CSS-only card. **Homepage extras**: `regolithPartnerStrip(lang)`
  renders a crawlable partner section with the do-follow links.
  Wired in `src/home/v2/atlV2.ts` (`shell()` header + `<link>` to the CSS, and `v2HomeInject`).

## Link policy

- External affiliate (do-follow, new tab): `https://regolith.go.link/hq0NX` (`rel="dofollow noopener"`).
- Internal (same tab, do-follow by default): `/<lang>/arctic-capital`, `/<lang>/collaborate`,
  `/<lang>/funds` and cross-site `https://unicornsmap.com/radar/regolith` (growth dossier).
- Counters mirror the UnicornsMap.com Regolith snapshot (`regolith.com` homepage counters,
  snapshot 2026-12-18): 19,868 users / 100 countries / 54,102 purchases / $54M+ invested,
  12 ETFs, $50 minimum. Update `SNAPSHOT` in `regolithPartner.ts` and the UM
  `REGOLITH_COUNTERS` together.

## Cache-busting (important)

Cloudflare edge-caches static assets for 4 h (`max-age=14400`, `cf-cache-status: HIT`).
After editing the CSS or JS, bump the version query in all three places:
`src/home/v2/atlV2.ts` (CSS `<link>`), `src/home/v2/regolithPartner.ts` (script `src`), and
`public/atl-regolith-partner.js` (`cssHref`). Current version: `?v=20261218b`.

## Deploy

No SPA rebuild is needed. Restart the `arctic-trade-lanes` user service
(`svc_UpoHDo9rDHs`, entrypoint `bun run cluster.ts`) with `update_user_service`.

## Verified 2026-12-18

- `bun -e 'import("./src/home/v2/regolithPartner.ts")'` loads; `https://arctictradelanes.com/`,
  `/companies`, `/explore`, `/ar/companies` all 200.
- Header chip + card render on v2 pages (EN and RTL AR), card stays inside the viewport; the
  homepage strip is wrapped in `.x-wrap` and aligns with the page container.
- Homepage SPA chip appears in `.atl-home-nav` (desktop) and as the mini chip on 390 px; portal
  card is on-screen at both edges; no horizontal overflow.
