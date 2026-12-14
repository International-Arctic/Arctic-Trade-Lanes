# Edge Link Lab QA -- 2026-12-14

Scope: the Link lab on `/edge` (and `/{lc}/edge`), the per-link RAG budget it renders,
and the offline path it is meant to demonstrate. Simulated links never change what the
contribution loop does; it keeps reading the real `navigator.connection`.

## What was checked

| Check | Result |
|---|---|
| Six controls rendered (Live, 2G, 3G, 4G, 5G, Offline) | pass |
| Selecting 3G rewrites the budget line as `Simulated 3G budget: ...` with the 3G reason | pass |
| Real probe chips stay the measured reading while a link is simulated | pass |
| Per-link table: `2G phone-lite · 4 hits · 500 tok · 0 shard(s)` | pass |
| Per-link table: `3G/4G/5G phone · 6 hits · 900 tok · 0 shard(s)` on a phone-class probe | pass |
| Offline row always reports 0 shards | pass |
| Selection survives a reload (localStorage `atl-edge-link`) | pass |
| Live clears the simulation and restores the measured line | pass |
| Offline reload with the network off: search answered from IndexedDB | pass -- 6 hits, first "Arctic funding programmes" |

Environment: headless Chromium via `agent-browser` against the local service on
`localhost:51927`. The probe there reads as a phone-class device, so 4G and 5G rows are
identical -- that is the form-factor shard cap doing its job, not a missing row.

## Pure-function coverage

`linkBudgetRows(caps)` in `public/edge/edge-core.mjs` (mirrored byte-identical to
`unicornsmap-com`):

- one row per `LINK_ROWS` entry, in order, each with class/k/maxTokens/maxDocs/shards/why;
- the caps object is copied and never mutated;
- 3G keeps k and maxDocs but never fans out shards; 5G restores them on a desktop;
- 2G never exceeds 3G; offline wins and never claims "network is not the bottleneck";
- a TV form factor stays at zero shards on every link.

## Test suite

`bun test src/edge`: 110 pass / 0 fail.

| File | Pass |
|---|---|
| edge-core.test.mjs | 72 |
| distributed-rag.test.mjs | 15 |
| contrib-queue.test.mjs | 10 |
| pool-core.test.mjs | 8 |
| pool-contract.test.mjs | 5 |

Two concurrent sessions had added overlapping link-lab tests; the duplicate row/mutation
test was removed and the unique phone case moved into the standalone `link lab` describe.

## Deploy

`bun build server.ts --target bun` clean, `node --check` on the client and core, service
`svc_UpoHDo9rDHs` restarted, live 200 on `/`, `/edge`, `/ru/edge`, `/people-map`,
`/agents` and `/api/edge/pool.json`.
