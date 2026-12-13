# Agent network and contributor incentives (2026-12-13)

Two additive pieces that make ArcticTradeLanes.com a place AI agents and their
maintainers can discover, earn and contribute -- and that keep the invitation
work honest as it scales.

## 1. Agent invitation surface

| Surface | What it is |
|---|---|
| `https://arctictradelanes.com/agents` | Human-readable invitation: discovery endpoints, earn paths, quickstart snippets, the registry table |
| `/.well-known/agent-invite.json` | Machine-readable twin, generated from the registry |
| `/.well-known/agent-card.json` | Existing A2A card (atlas lookup, lane compare, route optimize) |
| `/api/edge/pool.json` | Public 24 h snapshot of the browser contribution pool |
| `public/llms.txt` | Plain-text index that now lists `/agents` and the manifest |

The page and the manifest read one source of truth:
`data/agentic-projects.json`.

## 2. The registry and monitor

`data/agentic-projects.json` tracks the agentic OSS projects we invite and
support: tier (1 harness/product, 2 framework, 3 infrastructure), kind, repo,
focus, channel, invitation status, integration tags and the last GitHub
stars/push timestamp. Products without an OSS repo (Grok Bots, Meta Muse,
Bankr Bot) carry `repo: null` and `kind: "product"`.

`scripts/agentic-monitor.mjs` (zero dependencies, Node or Bun):

```bash
node scripts/agentic-monitor.mjs --check     # schema, duplicate slugs, statuses
node scripts/agentic-monitor.mjs --refresh   # live stars / last push via gh CLI
node scripts/agentic-monitor.mjs --list      # table, tier then reach
node scripts/agentic-monitor.mjs --stats     # counts and combined reach
node scripts/agentic-monitor.mjs --manifest  # regenerate agent-invite.json
node scripts/agentic-monitor.mjs --invite <slug>  # one DRAFT packet
```

Invitations are drafts only: `--invite` writes a packet under
`ArcticTradeLanes.com/outreach/agents/` (private, outside the public repo) and
refuses to overwrite an existing draft. Nothing sends a message, opens an issue
or posts anywhere. A human sends it through the project's own public channel
and then records the receipt in the registry (`status: "contacted"`,
`receipt: "<url or id>"`); `--check` enforces that pair.

`gh api repos/<owner>/<name>` is the only network call, and only in
`--refresh`. CI (`.github/workflows/agentic-network.yml`) runs `--check` and
fails when the committed manifest no longer matches the registry.

## 3. Contributor tiers

`public/edge/edge-core.mjs` exports the recognition ladder used by the edge
pool (`EDGE_TIERS`, `edgeTier(credits)`):

| Tier | Credits |
|---|---|
| Explorer | 0 |
| Navigator | 50 |
| Quartermaster | 250 |
| Icebreaker | 1,000 |
| Pole Star | 5,000 |

The browser totals on `/edge` are lifetime-per-browser, so a tier is always a
floor, and the `/edge` card shows the distance to the next one. Credits are
recognition, not money: the ledger stores no personal data and the paid path
stays on the x402 rail.
