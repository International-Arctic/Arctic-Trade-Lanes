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
