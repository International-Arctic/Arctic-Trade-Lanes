# Edge distributed-RAG contribution QA -- 8 device classes (2026-12-14)

Scope: emulate AI-agent contributions through the distributed RAG path of
ArcticTradeLanes.com ($ATL) and verify that map contributions are credited only
when they match the published atlas. Test file:
`src/edge/distributed-rag.test.mjs` (14 tests, 0 fail). Full edge suite after the
work: **71 pass / 0 fail** (`bun test src/edge`).

The device list is treated as a *class* landscape. No named product appears on
the page, and no benchmark number here is a claim about a product.

## 1. Emulated device matrix

Each class was probed with a mocked `navigator` (`detectCapabilities(env)`), then
mapped through `ragProfileFor()`:

| Class | Probe | Form factor | Profile class | Shards | Vector dim |
|---|---|---|---|---|---|
| Phone (flagship, 8 GB hint / 8 cores) | tier `hub` by the memory heuristic | phone | phone | 0 | <= 192 |
| Tablet / spatial | tier `hub` | tablet | laptop | 1 | <= 256 |
| Laptop | tier `hub` | desktop | hub | 4 | 384 |
| Handheld | tier `hub` | desktop | hub | 4 | 384 |
| Home hub (server, override) | memory unavailable | unknown | hub | 4 | 384 |
| TV | tier `phone-lite` | tv | phone-lite | 0 | 128 |
| Audio / wearable | tier `phone-lite` | wearable | phone-lite | 0 | 128 |
| Router (server, override) | no browser | unknown | hub | 4 | 384 |

Asserted: every class gets a bounded profile (`maxDocs > 0`), a shard count at or
below its form-factor cap, one of the four vector dims, and at least one `why`
reason. Save-data drops one class and disables shards; offline disables shards.

## 2. Browser E2E (real Chromium, localhost:51927)

`navigator` overridden with an init script before page JS ran; the highlighted
`.dev.you` card was read back from the DOM:

| Emulated UA | Probe tier | Highlighted card |
|---|---|---|
| iPhone Safari, 8 GB / 8 cores | hub | phone |
| iPad, 8 GB / 8 cores | hub | tablet |
| Smart-TV Tizen, 2 GB / 4 cores | phone | tv |
| WatchOS, 1 GB / 2 cores | phone | audio |
| macOS desktop, 8 GB / 12 cores | hub | laptop |

Fix shipped in this pass (`public/edge/edge-client.js`): the mapping was
tier-only, so a TV and a watch were highlighted as "phone" and a 16 GB laptop as
"hub". It is now form-factor first (phone / tablet / TV / wearable), with the hub
row reserved for desktop-class probes at 16 GB or more. The badge still reads
"your probe" -- a floor, never a hardware identification.

Offline search also verified in the browser: with the network set offline,
`/edge` returned 6 results for "Tromso" and the status line read `offline`.

## 3. Distributed sync emulation

Eight agents, one per class, each with its own `RagSyncLog`, gossiping in a ring:

- The **live document set converges** to one answer on every agent
  (`port/tromso`, the same-timestamp conflict resolved deterministically by
  device id; the deleted vessel is gone).
- **Finding:** merge re-stamps `seq`, and `seq` is part of the tie-break rank, so
  an entry copied verbatim looks "newer" on the next hop and is re-applied
  forever -- raw log lengths never settle. Convergence of lengths holds only
  after `compact()`. The live set is correct throughout, but merge should
  ideally keep the origin identity (at, device) for dedupe instead of
  re-sequencing.
- A stale write never overwrites a newer one; a replay through
  `RagPipeline#applySync` makes a peer document retrievable without
  re-embedding.

## 4. Shard federation

A hub pipeline (4 shards) against a 2-shard peer swarm finds a document it does
not hold locally (`partial: false`, both shards `ok`).

- **Finding:** a shard that *rejects* its promise is not caught by `query()` --
  only a returned `{ error }` or a timeout becomes a partial answer. The test
  documents the supported channel (returned error) and the partial report.
- Offline and `local-only` pipelines never call a peer (call counter stays 0).

## 5. Contributions into the main map

Map work is the pool's `pin-bbox` task: the agent must report the exact pin
count and country set for a bbox of `public/dpworld/dpworld.geojson`.

- Exact answer -> credited 3, kind `pin-bbox`; a second attempt is
  `already_credited`; a count off by one is `count_mismatch`; an extra country is
  `country_set_mismatch`.
- Language-pack work (`i18n-leak`) -> credited 5 with the exact leaked key set;
  an extra key is `key_set_mismatch`.
- The public snapshot aggregates by kind and carries no IP address, only worker
  ids and receipts.

## 6. Remaining observations

1. The tier heuristic labels any 8 GB / 8-core device `hub`. It is now harmless
   for phones because the form factor caps the budget class, but a desktop with
   8 GB still gets the hub budget. A memory floor for the hub class would be
   more honest.
2. `wireDevices` maps handhelds to the laptop row -- intended (same silicon
   class), but the row never says so.
3. /edge has no prices, so currency QA belongs to the x402 money surface, which
   is covered by the existing 23-pack x402 i18n gate.
