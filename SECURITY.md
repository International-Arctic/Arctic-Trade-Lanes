# Security policy

ArcticTradeLanes.com publishes open Arctic GIS data. The payment rail is x402 (USDC on Base) and is currently an alpha contract: a well-formed `x402-payment` header unlocks a payload, but on-chain settlement proof is not wired yet. Treat paid responses as an alpha contract, not a cryptographic receipt.

## Reporting

Do not open a public issue for a vulnerability. Email `partners@arctictradelanes.com` with:

- the affected URL, endpoint or file,
- what an attacker could do,
- reproduction steps or a proof of concept.

You can expect an acknowledgement within a few days and a fix or a written assessment before any public disclosure. Please give us time to patch before publishing.

## In scope

- `arctictradelanes.com` pages, APIs and the x402 endpoints (`/api/x402/*`, `/.well-known/x402.json`)
- leaks of keys, wallet secrets or personal data in this repository
- injection, cache poisoning or denial of service against the static/SSR server

## Out of scope

- The absence of on-chain settlement verification (known alpha limitation, documented above)
- Rate limits or pricing opinions
- Third-party services (GitHub, Cloudflare, Bankr)

Never send private keys, seed phrases or KYC documents by email. The settlement address is public: `0x211D91beD006f7bB3Eaf97496260a8F905298Cea` (USDC on Base).
