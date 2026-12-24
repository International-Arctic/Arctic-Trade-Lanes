# Edge hardware pool (2026-12-12)

Opt-in browser contributions to ArcticTradeLanes. A visitor on `/edge` can lend
the tab to the platform; the platform hands out small deterministic jobs and
credits only answers it can re-compute itself.

## Why

The hybrid architecture treats the edge as the first inference tier: browsers,
household peers, QVAC nodes and DePIN workers. Before routing real inference to
strangers' hardware, the platform needs the boring part: a way to *register* a
worker, *assign* work, *verify* it, and *publish* what was contributed without
collecting personal data. This pool is that part. It is also useful today:
the jobs audit what the edge actually serves and how complete the language
packs are.

## Job kinds

| kind | payload | answer | credits |
| --- | --- | --- | --- |
| `asset-hash` | one 64 KiB chunk of a public ATL asset | `{sha256, bytes}` | 2 |
| `i18n-leak` | one locale of `public/x402/i18n/` | `{keys: [...]}` -- keys still identical to English prose | 5 |
| `pin-bbox` | one 30x20 degree cell of `/dpworld/dpworld.geojson` | `{count, countries}` -- DP World pins in the box | 3 |

`asset-hash` catches mirror/CDN drift: the visitor hashes what the edge served,
the server hashes the file on disk, and a mismatch is a real integrity finding.

`i18n-leak` feeds the language plan (`docs/LOCAL-NMT-LANGUAGE-SCALE-2026.md`):
it is the same leak definition as the money-path QA, computed by the visitor and
re-checked by the server.

`pin-bbox` exercises the GIS bundle: the visitor counts the point features of
the public DP World GeoJSON inside one bbox and lists their country codes, the
server does the same over the file on disk.

## Integrity findings

A chunk hash that does not match the origin is **never** a credit. It is written
to `_private-intake/edge-pool-findings.ndjson` (0600, rotates at 1 MiB) as
`{t, w, id, got, want}` -- the served hash versus the origin hash, with the
worker id that reported it. The 24 h public snapshot aggregates them by
`path|offset|length|served hash`:

```json
"integrity": {"reports": 3, "confirmed": 1, "chunks": [{"path": "/llms.txt", "offset": 0, "length": 4096, "served": "<sha>", "expected": "<sha>", "reports": 3, "workers": 2}]}
```

`confirmed` counts chunks where at least two distinct workers reported the same
wrong hash -- one worker can be wrong or lying, two agreeing on the same wrong
bytes is a real mirror/CDN drift signal. `/pool.json` and the `/edge` chips show
the totals.

## Contract

A task id is self-describing and time-boxed:

```
asset-hash|<path>|<offset>|<length>|<bucket>
i18n-leak|<lc>|<bucket>
bucket = floor(unix_ms / 600000)       # rotates every 10 minutes
```

A result is accepted only for the current bucket ±1 (clock skew), so an answer
cannot be replayed forever. The parser rejects traversal paths, unknown assets
and unknown locales before any file is read. `public/edge/edge-core.mjs` holds
the shared implementation used by both the browser and the server.

## HTTP surface (mounted at `/api/edge`)

| route | body | answer |
| --- | --- | --- |
| `POST /pool/join` | `{}` | `{worker, token, task, credits, limits, pool}` |
| `POST /pool/next` | `{worker, token, n}` | `{task}` |
| `POST /pool/result` | `{worker, token, task_id, output, ms}` | `{ok, receipt, credits, bytes, kind, worker_credits_24h}` or `{ok:false, reason}` |
| `GET /pool.json` | -- | the public 24 h snapshot (`workers`, `tasks`, `credits`, `bytes`, `by_kind`, `top`, `integrity`) |

Reasons a result is refused: `bad_task_id`, `task_expired`, `unknown_asset`,
`hash_mismatch`, `length_mismatch`, `unknown_locale`, `pack_missing`,
`bad_output`, `key_set_mismatch`, `hourly_credit_cap`, `already_credited`.

## Ledger

`_private-intake/edge-pool.ndjson` (mode 0600, override with
`ATL_EDGE_POOL_DIR`), append-only, one row per verified job:

```json
{"t": 1765543200000, "w": "<worker>", "k": "i18n-leak", "id": "i18n-leak|ru|...", "b": 0, "c": 5, "r": "atl-<receipt>"}
```

The worker id is random and lives only in the visitor's `localStorage`; the
token is an HMAC of it with a server-side salt (`.edge-pool-salt`). No IP
address and no user agent are written. The ledger rotates at 8 MiB to `.1`.

Credits are recognition, not money and not a token claim. The paid path stays on
the x402 rail (`/x402/pay`, `/pricing`).

## Abuse controls

- JSON only, 8 KiB body cap, strict field validation.
- 5 joins per IP per 10 minutes; 120 results per worker per minute.
- 300 credits per worker per hour, enforced from the shared ledger.
- Every answer is re-computed server-side; the worker is never trusted.

## Client

`public/edge/edge-contrib.js` runs the loop. It starts only from the Start
button, pauses when the tab is hidden, waits for `online` after a network drop,
and keeps the worker id, totals and last receipts in `localStorage`. Requests
are same-origin only.

## Tests

```bash
bun test src/edge        # edge-core contract + pool catalog/verification/ledger
```
