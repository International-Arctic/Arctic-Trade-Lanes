# ATL edge model card

Status: 2026-12-12 · no weights bundled · no model calls made by the site itself.

## What runs in the browser

| Layer | Implementation | Needs a model? |
|---|---|---|
| Capability probe | `/edge/edge-core.mjs` `detectCapabilities()` | no |
| Device benchmark | `benchMatmul()` (float32 matmul) | no |
| Offline search | BM25 over an embedded corpus, persisted in IndexedDB | no |
| Chat | OpenAI-compatible fetch to an engine **you** run | yes, yours |

## The ladder

`manifest.json` maps device memory floors to the smallest model family that plausibly fits.
Browser `deviceMemory` is capped (often at 8 GB), so the tier is a floor, not a measurement
of real RAM. Unknown memory always selects the smallest tier.

## Where weights come from

1. **Hugging Face** is the primary source.
2. **Pirate Face** mirrors Apache-2.0/MIT models as checksum-verified BitTorrent magnets, so a
   model survives the original host disappearing; its web-seed is the Hugging Face URL while
   that URL lives.
3. **QVAC** (Tether) distributes models peer-to-peer over Holepunch and can delegate inference
   to a stronger peer on the same network.

Always check a model's licence before use. ATL does not redistribute weights.

## What this is not

- Not a claim that a specific model was benchmarked here.
- Not an automatic downloader.
- Not a compute marketplace: hardware contribution is opt-in and none is enabled by this page.
