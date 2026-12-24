# Agent network and contribution economy (2026-2036)

Status: v1 shipped 2026-12-13. This is the operating note for the agent-invitation
surface, not a finished roadmap.

## Objective

Make ArcticTradeLanes.com and the sibling domains self-sustaining: every new domain
inherits the same rails (x402, local NMT, edge pool, agent discovery) at near-zero
marginal cost, and contributors -- people and agents -- capture most of the upside.

## What ships now

| Piece | Where | What it does |
|---|---|---|
| Registry | `data/agentic-projects.json` | 100 agentic projects: 97 OSS repos (harnesses, frameworks, infra, runtimes, finance agents) plus 3 product targets without an OSS repo (Grok Bots, Meta Muse, Bankr Bot). Live stars/last-push per repo; 5.78M combined stars. |
| Monitor | `scripts/agentic-monitor.mjs` | `--refresh` (GitHub via `gh api`), `--check` (schema gate), `--list`, `--stats`, `--manifest`, `--invite <slug>` (draft packet). |
| Public projection | `/api/agentic-network.json`, `/agents` | The registry as JSON and as an HTML invitation surface. |
| Invitation manifest | `/.well-known/agent-invite.json` | Machine-readable: discovery endpoints, earn paths, languages, model/provider openness, contribution repos. Generated, never hand-edited. |
| Contributor ladder | `public/edge/edge-core.mjs` (`EDGE_TIERS`) | Explorer 0 / Navigator 50 / Quartermaster 250 / Icebreaker 1,000 / Pole Star 5,000 verified credits. Recognition only -- it never changes what a job pays. |
| Hardware pool | `/edge`, `/api/edge/pool.json` | Opt-in browser jobs (asset hashes, language-pack QA, map-pin boxes), server-verified, public ledger, no IP or user agent stored. |

## Invitation policy

- Drafts only. `--invite` writes a packet under the private outreach directory; no
  tooling sends it, opens an issue or posts anywhere. A human sends it through the
  project's own channel and records the receipt (`status: contacted`, `receipt`).
- No scraped or guessed email addresses, ever. The registry stores a channel, not a
  person's contact details.
- One invitation per project per quarter unless the project replies. The packet
  carries only public links and a concrete integration (tool schema, language pack,
  pool job kind).

## Operating cadence

1. Weekly: `--refresh`, review projects whose `pushed_at` is older than 90 days or
   `archived: true`, demote or replace them (`--stats` shows the shape).
2. Weekly: draft 5 packets for the highest-reach uninvited Tier-1/Tier-2 projects,
   send them by hand, record receipts.
3. Monthly: re-read receipts; projects that integrated get `integrated` and a note
   describing what they use. Declined projects rest for a year.
4. Per quarter: review the ladder thresholds against the actual credit distribution
   in `/api/edge/pool.json` and adjust only upward.

## Model & provider openness

- Abliterated / uncensored QAT variants and parallel competitive providers are welcome (top 100 and
  beyond) as opt-in choices: `integration.models` in the registry, rendered on `/agents` and carried in
  the manifest. They never replace the default local core (Gemma 4 QAT E2B/E4B + EmbeddingGemma 2)
  or the first-hop routing.
- Distribution stays sovereign (Hugging Face -> Pirate Face magnets -> QVAC P2P); providers are an
  escalation tier behind local, household and swarm compute, and every surface stays OpenAI-compatible.

## Contribution economics

- Local and offline paths stay free. Paid work stays on the x402 rail (5 USDC on
  Base per route-intelligence run, multi-rail where enabled).
- Edge credits are recognition, not money. They rank a contributor and unlock the
  ladder levels; they are never redeemed for cash.
- Language packs are the cheapest way to grow the served-locale count: an x402 pack
  plus one catalog line, gated by `.github/workflows/language-packs.yml`.
- The registry tracks who was invited and who integrated, so the cost of each new
  domain stays a config line, not a new pipeline.

## Metrics to instrument next

- Served locales vs the 202-language catalog capacity (currently 22 vs 202).
- Verified pool jobs per week, unique workers, credit concentration.
- Invitations drafted / sent / integrated / declined per month.
- x402 paid calls and revenue per page and per agent call.
- Domains running the shared stack (target 1k+ by 2036).

## Next increments

1. Mirror the registry and manifest onto UnicornsMap.com (`/agents`,
   `/.well-known/agent-invite.json`).
2. Publish per-project integration snippets (tool schema JSON, x402 header example,
   pool join curl) in the repo, linked from each packet.
3. Add a public receipts board so an invited project sees its status without email.
4. Feed pool findings (asset drift) back to the mirror/CDN owner automatically.
