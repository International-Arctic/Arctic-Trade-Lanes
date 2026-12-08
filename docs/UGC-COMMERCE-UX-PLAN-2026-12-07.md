# UGC + commerce UX plan for ArcticTradeLanes.com (2026-12-07)

Scope: turn the existing private intake queue into a complete, multilingual
user-generated-content loop, and keep every commercial surface readable in the
visitor's language and currency. Additive only: existing routes, the SPA map,
atlas data and the x402 rails are not replaced.

## Status 2026-12-08 -- shipped (f96b5e71f)

- Moderation: `scripts/moderate-intake.mjs list [--all] | show <id> | approve <id> | reject <id> | export`.
  Approvals write a sidecar `_private-intake/moderation.json`; only rows that are approved AND ticked
  "may be published" are exported to `public/data/field-notes.json` (no contact, IP hash or UA).
- Public read: `GET /api/field-notes.json` (60 s memo) and the homepage `#atlx-contribute` field-notes wall
  in all 22 locales (empty state when nothing is approved).
- `/contribute` + `/{lc}/contribute` (22 locales): reference id after submit, server-rendered status lookup
  (`?id=`), record prefill (`?ref=`), type prefill (`?type=`), no-JS form redirect, JSON path with
  `next=contribute`, 24 h duplicate detection, `GET /api/contributions/status?id=`, sitemap-contribute.xml.
- Live FX on the money path: every `/[lc/]x402/pay` page marks its local reference
  (`<bdi data-usdc-num data-usdc-ccy>`) and `x402-receipt.js` refreshes it from `/api/atl-fx`; the
  server-rendered number stays as fallback. `/contribute` quotes the 5 / 149 USDC and 49 USD SKUs in the
  visitor's currency.
- /people-map pin and gathering panels show the polar position (DMS + km north/south of the Arctic Circle).
- Homepage sprint currency selector resolves `?cur=` before localStorage and writes the choice back.

Remaining from the plan: the full `/ugc` ledger page with type filters (the JSON and the homepage wall
exist; the page does not) and the credit-name field is collected + stored but not yet rendered publicly.


## What exists today

- `POST /api/contributions` writes moderated submissions (business, event, port,
  correction) to a private NDJSON file, mode 0600. Nothing is ever published.
- The only UI is a form inside the homepage extras. There is no dedicated page,
  no status lookup, no public output, no credit, no entity reference.
- `/join` exists in 22 languages; `/api/atl-fx` serves dated ECB + Bank of
  Russia reference rates; the homepage has a display-currency switcher.
- x402 SKUs: 5 USDC route intel, 149 USDC / 30-day corridor sponsor, 49 USD/mo
  enterprise feed. They are quoted in USD/USDC only outside the homepage band.

## Gaps this pass closes

1. A visitor cannot submit from a stable URL, cannot reference the record they
   are correcting, and cannot learn what happened to a submission.
2. Nothing a visitor contributes can ever be seen, even after moderation, so
   there is no UGC reputation loop and no reason to contribute twice.
3. No consent distinction between "moderation may read this" and "this may be
   published with my name".
4. Paid tiers are not shown in the visitor's currency on the pages where they
   are sold, and the currency choice does not persist across pages.
5. Moderation is manual file editing with no safe tooling.

## Design

### A. `/contribute` and `/{lc}/contribute` (22 locales)

- Reuses the already-translated homepage form labels (`home-extras.i18n.json`)
  and a new compact pack (`src/pages/ugc.i18n.json`) for the new chrome.
- Prefill: `?type=correction&ref=ARC-FAC-327` preselects the type and shows the
  referenced record; the value is echoed in a hidden field.
- New fields: `credit` (optional display name) and `public` (explicit consent
  to publish in the ledger). Contact details are never published.
- After submit: the reference id is shown with a link to `?id=<uuid>`; the same
  page renders the status server-side (works without JS) and the JSON endpoint
  powers the fetch path.
- Currency band: 5 USDC / 149 USDC / 49 USD converted with `/api/atl-fx`,
  17 display currencies, choice persisted in `localStorage` and overridable by
  `?cur=`. The note says settlement is USDC on Base, so no one believes they
  are paying in yen.
- Language rail with hreflang, RTL for Arabic.

### B. `/ugc` and `/{lc}/ugc` (22 locales)

- Public ledger, server-rendered from published entries only, with filter
  chips per type, search and per-entry language tag.
- Credit appears only when the contributor supplied a credit name.
- Empty state doubles as the call to action.

### C. Backend

- Intake adds `ref`, `credit`, `public`, dedupe (normalised hash, 24 h) and
  returns the record id. The no-JS redirect returns to the referring page
  instead of always the homepage.
- `GET /api/contributions/status?id=<uuid>` returns status and type only.
- `GET /api/ugc/ledger.json` returns published, consented entries with safe
  fields (no contact, IP hash, user agent), plus counts and an ETag.
- `scripts/ugc-moderate.mjs` = list / show / publish / reject / stats, atomic
  rewrite, keeps mode 0600, refuses to publish test entries.

### D. Wiring and QA

- `/sitemap-ugc.xml` with the 44 URLs and hreflang, added to the sitemap index.
- Links from `/join`, the homepage extras and the people-map footer.
- QA script posts a `test=1` submission, checks the status endpoint, proves the
  ledger excludes test and unconsented rows, and sweeps all 22 locales for
  HTTP 200 + `dir` correctness. Then restart the service and verify live.

## Non-goals

- No comments, votes or free-text profiles: moderation cost and abuse risk
  without a logged-in identity layer.
- No auto-publishing, no scraping, no new runtime dependency.
