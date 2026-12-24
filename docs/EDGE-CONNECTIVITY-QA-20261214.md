# Edge connectivity + cross-device QA (2026-12-14)

Scope: `/edge` (and its 22 locale editions) after the link-aware budget and
handoff changes. Nothing here changes what a private device sends: the page
still uploads nothing, and the index stays in IndexedDB.

## Automated

| Check | Result |
|---|---|
| `bun run test:edge` | 91 pass / 0 fail (407 expects) |
| `bun run qa:edge-core` | in sync, sha256 `36c2d404…` with the unicornsmap-com mirror |
| `bun build server.ts --target bun` | clean |
| `node --check` on the three edge assets | clean |

New tests: radio caps in the profile (`3g` keeps k/context/maxDocs and drops
shards, `2g` drops a class, `5g` is full, offline wins), and a device-matrix
test where the same hub probes on 5G, 3G and 2G.

## Browser QA (Chromium via agent-browser, localhost:51927)

- **4G (real sandbox link)**: connectivity row `4G · 1.7 Mbps down`; budget line
  `tier phone -> phone; 4g: network is not the bottleneck`.
- **5G (emulated `navigator.connection`)**: `5G · 120 Mbps · 8 ms RTT`; budget
  keeps the full local layer.
- **3G (emulated)**: budget line carries `3g: no shard fan-out, query cache first`.
- **Offline**: after one online search built the IndexedDB index, the network was
  switched off and the same query still returned the Arctic atlas hit -- the
  page never refetched.
- **Cross-device**: handoff field renders
  `/edge?engine=http%3A%2F%2F127.0.0.1%3A8080%2Fv1`, device id `dev-…`; the
  distributed-RAG suite covers sync convergence across 8 device classes.
- **Win-win contribution**: `POST /api/edge/pool/join` answered 200 with a
  worker id, token and first task (asset-hash); `/api/edge/pool.json` is 200.

## Live

- `https://arctictradelanes.com/edge` 200 with the Connectivity and
  Across-your-devices cards; `/ru/edge`, `/ja/edge`, `/ar/edge` 200;
  `/`, `/people-map`, `/onchain`, `/contribute`, `/agents` still 200.

## Contribution loop under the same links (2026-12-14, later pass)

The hardware pool worker now follows the link instead of a fixed 400 ms pace:

- `public/edge/edge-contrib-queue.mjs` (pure, unit-tested in
  `src/edge/contrib-queue.test.mjs`, 10 tests): the offline result queue
  (`pendingPush`/replace by task id, capped at 32, oldest-first flush,
  `pendingDrop` of accepted ids), link pacing (`pacingFor`: 4G/5G 400 ms and no
  size limit; 3G 1.2 s and skip a job above 512 KB; 2G/save-data 4 s and skip
  above 128-256 KB; offline waits), cross-tab totals (merge by maximum, never
  by sum) and the counts-row link label.
- `public/edge/edge-contrib.js`: a result that cannot be sent because the link
  dropped is queued in localStorage and flushed on reconnect (never recomputed,
  never lost); one runner per origin via the Web Locks API (a second tab stays
  idle instead of duplicating jobs); totals are shared across tabs over a
  BroadcastChannel; and a job larger than the link budget is declined with a
  logged reason.
- `public/edge/edge-client.js`: an `online`/`offline`/connection-change event now
  also refreshes the capability chips and the RAG budget line. Before, the
  connectivity row updated to 3G while the budget still said "4g: network is
  not the bottleneck".

### Browser QA after this pass (Chromium)

| Link override | Connectivity row | RAG budget line |
|---|---|---|
| 3G (1.2 Mbps, 350 ms) | `3G · 1.2 Mbps down · 350 ms RTT` | `3g: no shard fan-out, query cache first` |
| 5G (120 Mbps, 8 ms) | `5G · 120 Mbps · 8 ms RTT` | `5g: network is not the bottleneck` |
| Offline (`navigator.onLine=false`) | `Offline` | offline wins |
| Offline search | index from IndexedDB | 6 hits in 1 ms with the network off |

The contribution card was exercised live: Start joined the pool, ran
pin-bbox and i18n-leak jobs, credited real receipts and advanced the tier
(`Navigator`, 25 verified jobs, 99 credits), then Stop ended the loop.
