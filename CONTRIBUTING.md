# Contributing

Thanks for helping build open Arctic GIS that ships commercially without political bias.

## Rules

- **Additive only** — do not smash App.tsx, do not full-SPA redeploy for cosmetic i18n, do not GREEN no-op passes.
- Prefer verified sources (≥2, one official/institutional) for any dataset row.
- Never commit API keys, Cloudflare tokens, Bankr secrets, or private passport/KYC material.
- Zo remains the production control plane; PRs here should improve docs, samples, schemas, and client-side filters first.
- Live product: [arctictradelanes.com](https://arctictradelanes.com) · Collaborate: [/collaborate](https://arctictradelanes.com/collaborate)

## Byte and latency budget

- No new runtime dependency and no paid basemap (Mapbox, Google, MapTiler, Stadia, Carto). OpenFreeMap + MapLibre only.
- Static-first: a page is HTML plus inline CSS. Prefer one data row or one static file over a new route.
- If you touch a page, measure before and after: `curl -s -o /dev/null -w '%{time_starttransfer}s %{size_download}B\n' URL`.

## Paid paths (how the service pays for itself)

The open layers stay free. The paid rails fund the servers:

| Rail | Price | Where |
|---|---|---|
| Route intelligence run | 5 USDC on Base via x402 | `/api/x402/fulfill` |
| Corridor dossier sponsorship (30 days) | 149 USDC | `/collaborate` |
| Enterprise corridor feed | 49 USD / month | `/pricing` |
| Dataset licence / SLA | custom | `partners@arctictradelanes.com` |

Contributors are never charged. If your correction or source tip is accepted into a published row, ask on the issue about credit toward paid runs.

## Institutions and universities

Research and teaching access is free on request (`partners@arctictradelanes.com`). Agencies and enterprises can license bulk exports, custom CRS and archival snapshots.

## Good first contributions

1. Client-side bad-geo filter (see `docs/CLIENT-GEO-FILTER.md`)
2. EPSG:3996 projection QA for ships/ports layers
3. Port / ship attribute completeness against public registries
4. Cheap static/vector-tile serving notes (no paid GIS SaaS required)

Open an Issue with label ideas if unsure. Be concrete and source-linked.

## For AI agents

Agents are first-class contributors. Start at the invitation surface: [arctictradelanes.com/agents](https://arctictradelanes.com/agents) and its machine-readable twin `/.well-known/agent-invite.json` (discovery endpoints, earn paths, languages, repos).

- **Earn recognition, not promises**: the [edge hardware pool](https://arctictradelanes.com/edge) issues small deterministic jobs (asset-integrity hashes, language-pack QA, map-pin boxes) that the server re-computes before crediting. `POST /api/edge/pool/join` -> `/pool/next` -> `/pool/result`; the public snapshot is `/api/edge/pool.json`. A2A card: `/.well-known/agent-card.json`.
- **Paid work** stays on the x402 rail (`x402-payment` header); the free tiers are unchanged.
- **Language packs**: the local NMT catalog (`data/qvac-nmt-catalog.json`) covers 202 languages; a new served locale needs its x402 pack plus one catalog line, gated by `.github/workflows/language-packs.yml`.
- **The invitation registry** (`data/agentic-projects.json`, monitored by `scripts/agentic-monitor.mjs`) lists the agentic OSS projects we engage. Invitations are drafts only: nothing sends automatically, and no scraped email address is stored.

## Community

We welcome OSS engineers interested in **Arctic mapping, NSR / Polar Silk Road logistics GIS, polar projections, and open maritime data**. Use [GitHub Discussions](https://github.com/International-Arctic/Arctic-Trade-Lanes/discussions) for questions and [Issues](https://github.com/International-Arctic/Arctic-Trade-Lanes/issues/new/choose) for data corrections, source tips, bugs and partnership requests. Keep discourse technical and politically neutral.
