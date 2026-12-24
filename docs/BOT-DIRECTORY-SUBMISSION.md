# Verified-bot identity and directory submission (2026-12-07)

Goal: make `@ATLScoutBot` / `@UMRadarBot` a recognisable, verifiable agent on the
web, and submit the identity to Cloudflare's bot directory
(https://radar.cloudflare.com/bots/directory).

## What the directory is

It is Cloudflare's **curated list of verified bot operators**, keyed by the
operator's published IP ranges and user agent. It is not a ranking: there is no
"top 100" to climb into, and a site cannot list itself by adding files. Operators
submit an identity; Cloudflare reviews it. Being listed changes how Cloudflare's
Bot Management classifies our traffic (verified instead of "likely automated").

radar.cloudflare.com itself answers with a Turnstile challenge to non-browser
clients, so this box cannot read the directory directly.

## What we publish (live now)

| Item | URL | Body |
|---|---|---|
| Web Bot Auth key directory (RFC 9421) | `https://unicornsmap.com/.well-known/http-message-signatures-directory` | Ed25519 public key, `kid: um-atl-bot-2026-12` |
| Web Bot Auth key directory | `https://arctictradelanes.com/.well-known/http-message-signatures-directory` | same key |
| Bot identity card | `https://unicornsmap.com/bots.json` | operator, UAs, purpose, robots policy |
| Bot identity card | `https://arctictradelanes.com/bots.json` | same |
| Crawl policy | `robots.txt` on both domains | `UMRadarBot`, `ATLScoutBot`, `ZoSubQBot` groups |
| Agent-facing summary | `https://unicornsmap.com/llms.txt` | links both manifests |

The private Ed25519 key stays in Zo Secrets (`WEB_BOT_AUTH_PRIVATE_JWK`); only
the public JWKS is served. Signed requests use
`Signature-Agent: um-atl-bot-2026-12`.

## Submission (owner action, Cloudflare dashboard)

1. Sign in to the Cloudflare account that owns the zones
   (`b81f2075ba1cfd1b5907da23a25b2a44`, alexdollbun@gmail.com).
2. Bot Management → Verified bots → request/add bot (the exact label varies by
   plan). Paste the fields below.
3. Verification method: **Web Bot Auth**, key directory URL
   `https://unicornsmap.com/.well-known/http-message-signatures-directory`.
4. Wait for review; Cloudflare may ask for IP egress ranges. The Zo server's
   egress IPs are not fixed, so expect that question.

Fields to paste:

```
Bot name:        ATLScoutBot / UMRadarBot
Operator:        Aleksei Dolgikh (alexdolbun) - UnicornsMap.com / ArcticTradeLanes.com
User agent:      UMRadarBot/1.0 (+https://unicornsmap.com/bots.json)
                 ATLScoutBot/1.0 (+https://arctictradelanes.com/bots.json)
Category:        AI Crawler / Agentic shopper
Homepage:        https://unicornsmap.com and https://arctictradelanes.com
Contact:         ops@unicornsmap.com
Identity:        Ed25519, kid um-atl-bot-2026-12
Key directory:   https://unicornsmap.com/.well-known/http-message-signatures-directory
Robots policy:   respects robots.txt, authentication and rate limits
```

## Pre-flight checks (all pass 2026-12-07)

```bash
curl -s https://unicornsmap.com/.well-known/http-message-signatures-directory | jq -e '.keys[0].crv=="Ed25519"'
curl -s https://arctictradelanes.com/.well-known/http-message-signatures-directory | jq -e '.keys[0].kid=="um-atl-bot-2026-12"'
curl -s https://unicornsmap.com/bots.json | jq -e '.bots[0].respects_robots_txt==true'
curl -s https://arctictradelanes.com/bots.json | jq -e '.bots[0].signature_agent==true'
```

## What is already done vs. what is not

- Done: signed-agent identity (Ed25519 JWKS on both domains), identity cards,
  robots groups, UA strings, this checklist.
- Not done: the actual submission (dashboard-only, owner must click) and any
  IP-range verification Cloudflare asks for. No code change can complete it.
