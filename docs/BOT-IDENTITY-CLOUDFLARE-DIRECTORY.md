# Bot identity and the Cloudflare bots directory

Date: 2026-12-07. Applies to ArcticTradeLanes.com ($ATL) and UnicornsMap.com ($UM-Radar).

## What the directory is

`https://radar.cloudflare.com/bots/directory` is Cloudflare's list of **verified bots**:
crawler and agent operators that Cloudflare can authenticate, so a site owner can
tell the real OpenAI, Anthropic or Google crawler from a stranger using its name.
It is not a leaderboard. There is no "top 100" rank to optimise into and no file
you can publish that inserts a bot into the list. Listing happens when the bot
operator submits the bot through Cloudflare's **BotBase** (dashboard ->
Manage Account -> Bot Management -> Verified bots) and Cloudflare reviews it.

## What we already publish

Both domains answer the two machine-readable documents a reviewer checks:

| Document | URL | Shape |
|---|---|---|
| Web Bot Auth key directory (RFC 9421) | `https://arctictradelanes.com/.well-known/http-message-signatures-directory` | `{"keys":[{"kty":"OKP","crv":"Ed25519","x":"iQHEhWaYvn7hmpn80X1HJlPR_i4alGUoDS-4a1dIZyg","kid":"um-atl-bot-2026-12","use":"sig","alg":"Ed25519"}]}` |
| Same, UnicornsMap | `https://unicornsmap.com/.well-known/http-message-signatures-directory` | identical key set |
| Bot identity card | `https://arctictradelanes.com/bots.json`, `https://unicornsmap.com/bots.json` | `ATLScoutBot`, `UMRadarBot`, operator, contact, purpose, robots policy |

The Ed25519 private key is held only as the Zo secret `WEB_BOT_AUTH_PRIVATE_JWK`;
the public half is the `x` value above. Nothing in either repository contains the
private key.

## Submission packet (fill in BotBase)

- **Verification method:** Web Bot Auth (signed agent).
- **Key directory URL:** `https://arctictradelanes.com/.well-known/http-message-signatures-directory`
  (the same key is published on `unicornsmap.com`, so one submission covers both).
- **Bot name:** ATLScoutBot (primary), UMRadarBot (alias).
- **User agents:** `ATLScoutBot/1.0 (+https://arctictradelanes.com/bots.json)`,
  `UMRadarBot/1.0 (+https://unicornsmap.com/bots.json)`.
- **Category:** AI crawler / research agent.
- **Purpose:** reads public OSINT sources, well-known manifests and x402 discovery
  documents for the $UM-Radar GIS index. It respects robots.txt, never bypasses
  authentication or rate limits, and does not collect private data.
- **Operator / contact:** Aleksei Dolgikh (alexdolbun) - ops@unicornsmap.com.
- **Domains:** unicornsmap.com, arctictradelanes.com.

## What cannot be done from here

The submission itself must be made in the Cloudflare dashboard by the account
holder and reviewed by Cloudflare. Until it is approved, the bots are identified
by these public documents, not by the directory.

## Verification commands

```bash
curl -s https://arctictradelanes.com/.well-known/http-message-signatures-directory | jq .
curl -s https://unicornsmap.com/.well-known/http-message-signatures-directory | jq .
curl -s https://arctictradelanes.com/bots.json | jq '.bots[].name'
```
