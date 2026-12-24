# x402 settlement, demand metrics, tile offline layer and load QA — 2026-12-15

## Paid rail: real on-chain settlement

- `src/x402/settlement.ts` verifies a Base transaction receipt for the paid SKU: status `0x1`, a USDC `Transfer` log (topic `0xddf252…`) whose recipient topic is the pay wallet, summed amounts >= the price (5 USDC = 5,000,000 base units). The RPC is `ATL_BASE_RPC` or `https://mainnet.base.org`; only conclusive verdicts are cached (10 min, 200 entries), transient RPC failures are retried.
- `GET /api/x402/fulfill?tx=<hash>` (also POST) now checks the receipt before serving. A rejected hash returns 402 with the settlement reason; without `?tx=` the well-formed header keeps the documented alpha behaviour.
- `GET /api/x402/metrics.json` aggregates the demand record (`_private-intake/x402-demand.ndjson`, 0600): requests, settled, header-only, rejected, by SKU, receipt locale and day. No IP, wallet, header text or transaction hash is stored.
- Paid responses are `Cache-Control: private, no-store` with `Vary: x402-payment, accept-language`; a shared cache can no longer hand a paid payload to a requester without a payment header.
- `/x402/pay?tx=0x…` forwards the hash on unlock (`public/x402/x402-receipt.js`), so the receipt page can show a settled receipt.

Verified live 2026-12-15: malformed hash -> 402 `bad_tx_hash`; a real Base transaction without a matching transfer -> 402 `no_transfer_to_payto`; no hash -> 200 alpha receipt. Unit tests cover a matching transfer, dust below the price, two transfers summing to the price, a missing receipt, a failed RPC and the cache.

## Tile offline/online layer

- `public/atl-map-icons.js` v4 exposes `window.__atlMapHealth` (tile counters per host, last failing tiles, viewport, ice date) and `window.__atlMapIcons.cacheReport()` (entries per service-worker bucket). The offline pill only claims cache mode when a reachability probe says the network is really unreachable; a localized "save view offline" button pre-fetches the current view's tiles into the worker cache.
- The edge pool now hashes the offline stack too: `/sw.js`, `/atl-map-icons.js`, `/edge/edge-contrib.js`, `/offline.html` join the `asset-hash` task list, so contributing agents verify exactly the bytes that make the map survive offline.

## Load test

`scripts/load-test.mjs` (zero-dependency, `bun scripts/load-test.mjs --url <u> --c 32 --s 5`) against the local service:

| Endpoint | req/s | p50 | p95 | p99 | status |
|---|---:|---:|---:|---:|---|
| `/` | 3,244 | 9.9 ms | 12.2 ms | 14.1 ms | all 200 |
| `/space` | 3,317 | 4.6 ms | 45.2 ms | 54.3 ms | all 200 |
| `/people-map` | 578 | 55.7 ms | 106.9 ms | 189.6 ms | all 200 |
| `/api/edge/pool.json` | 13,161 | 1.8 ms | 5.2 ms | 17.8 ms | all 200 |
| `/api/gis-sources.json` | 2,199 | 5.9 ms | 65.1 ms | 79.1 ms | all 200 |
| `/api/x402/metrics.json` | 13,160 | 1.5 ms | 4.9 ms | 22.8 ms | all 200 |
| `/api/x402/fulfill` (paid) | 12,592 | 1.3 ms | 1.9 ms | 3.3 ms | all 200 |

`/people-map` is the heaviest page (223 MB/s of GeoJSON-backed HTML at 32 concurrent clients); no 5xx and no timeouts anywhere.

## Data quality of the live data

- `node scripts/intl-seo-qa.mjs --domain arctictradelanes.com --sample 2`: PASS 41 / WARN 0 / FAIL 0.
- `node scripts/arctic-gis-sources.mjs --check-urls`: 49 URLs, 42 OK, 3 reachable bot walls, 4 transient WARN (503/fetch/timeout), 0 DEAD.
- `bun test src/edge src/x402 src/api src/space`: 169 pass / 0 fail.
