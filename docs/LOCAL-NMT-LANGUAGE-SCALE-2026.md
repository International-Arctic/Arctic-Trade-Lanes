# Local NMT language scale: 22 → 100+ languages with QVAC-family models

Status: plan + CI gate (2026-12-12). This document records what exists, what the
engine catalog claims, and what is deliberately not done yet.

## What QVAC ships (local-first NMT)

QVAC is Tether's local-first AI SDK (`@qvac/sdk`, Apache-2.0). Its translation
plugin `@qvac/translation-nmtcpp` runs neural machine translation fully offline
through two backends:

| Backend | Model family | Languages | Accelerator |
|---|---|---|---|
| Bergamot | Mozilla Firefox Translations (Marian, SSRU decoder, 32k shared SPM vocab) | en↔ ar cs es fr it ja pt ru zh | CPU only |
| IndicTrans2 | GGML weights | en↔ 22 Indic languages | Vulkan / Metal / OpenCL / CUDA |
| NLLB-200 | `nmtcpp-translation` plugin | 200+ language pairs (FLORES-200 set, 202 languages) | CPU, GPU when the backend allows |

Plus the TranslatePsy releases on Hugging Face:

- `qvac/TranslatePsy-EuroNano` (~36 MB INTGEMM) — English ↔ de es fr it pt fi cs nl sv.
- `qvac/TranslatePsy-AfriNano` — English ↔ 8 African languages.
- `qvac/TranslatePsy-AfriSLM` (0.8B–4B, Apache-2.0) — 19 Sub-Saharan African
  languages; the 0.8B model is reported to match or beat systems up to 152× larger
  on FLORES-200 / BOUQuET / SMOL.

The SDK supports **pivot translation** (v0.8.0+): a pair without a direct model is
chained through a pivot language (English by default).

## The 100+ language math

For N languages with every direction you need N×(N−1) models. With an English
pivot you need 2×(N−1). 100 languages = 198 pivot pairs (99 target models + 99
source models), 101 languages = 200. Every one of those pair models is a small
INTGEMM bundle (tens of MB), so the whole catalog is cacheable on a phone and
served from OPFS/IndexedDB or R2 after the first download.

## Current ATL coverage (measured)

`node scripts/language-coverage.mjs` resolves the 22 served locales against the
catalog in `data/qvac-nmt-catalog.json`:

| Coverage | Locales |
|---|---|
| source | en |
| direct | all other 21 served locales (best engine varies: bergamot, euro-nano, indictrans2, nllb-200) |
| pivot via en | none |
| unsupported | none |

`--plan` prints the engines by declared capacity (NLLB-200 202, IndicTrans2 22,
AfriSLM 20, EuroNano 10, Bergamot 9, AfriNano 8), so the 100+ target is met by
the NLLB-200 path while the smaller engines stay the preferred fast path for
their languages.
The catalog enumerates the ISO 639-1 subset of FLORES-200 (115 codes) as NLLB-200's declared languages, so `language-expansion.mjs` currently sees 105 unserved candidates -- 22 served + 78 is already 100, and the remaining work is packs, not models.

IndicTrans2 is catalogued for the whole `hi` family (hi bn mr ta te gu kn ml pa
ur or as ne si + more), which is how the served count grows past 22 without a new
pipeline: add a locale to `LOCALES` in `src/api/seoMiddleware.ts` and its x402 pack,
then the gate lists it as direct or pivot.

## CI/CD contract

- `scripts/language-coverage.mjs` is the gate. `--min 21` enforces today's count of
  directly served locales; `--target 100` enforces the declared 100+ language
  capacity; `--gaps` turns red when a served locale loses every direct engine.
- `.github/workflows/language-packs.yml` runs all three on every PR, plus
  `x402-i18n-qa.mjs --strict-leak`, validates `data/qvac-nmt-catalog.json`, and
  writes both the coverage table and the engine plan to the job summary.
- `scripts/language-expansion.mjs` ranks every catalog language ATL does not serve yet by engine depth (how many engines can reach it) and drafts a per-locale issue (`--markdown`): pack, pay/receipt pages, `LOCALES` row, home-extras copy, coverage check. `--require 78` keeps the expansion path from silently shrinking below the 100+ reachable set.
- `scripts/locale-pack-draft.mjs` is the contributor on-ramp: `--locale bn` writes
  `drafts/locales/bn/` with `x402-i18n.json` (61 keys), `home-extras.json` (284 keys)
  and a README carrying the engines that can produce bn plus the promotion checklist.
  Drafts are never served (the server reads only `public/x402/i18n/<lc>.json` and the
  home-extras dictionary) and `--check` validates every draft against the English key
  set in CI. `--status` lists served locales and drafts, `--list-engines <lc>` the
  local NMT engines for one language.

## Contribution invitation (OSS)

The language layer is meant to be extended from outside:

- [github.com/UnicornsMap-com](https://github.com/UnicornsMap-com) and
  [github.com/International-Arctic](https://github.com/International-Arctic) take
  language packs, x402 pack translations, tool schemas, GIS/OSINT data and CI
  improvements.
- A new language = one row in `data/qvac-nmt-catalog.json` (or a new x402 pack in
  `public/x402/i18n/`), and the gate immediately says whether it is served
  directly, by pivot, or not at all. `node scripts/language-expansion.mjs --markdown`
  prints ready-to-file issue drafts for the 105 catalog languages that are not
  served yet.
- Community NMT fine-tunes (including the abliterated/uncensored families) can be
  declared in the catalog the same way; the gate only checks coverage, never
  downloads weights.

## Deliberately not done

- No QVAC package is installed in the ATL runtime; the catalog records what would
  be loaded, not what is loaded.
- Browser (WASM/WebGPU) deployment of Bergamot is unverified here; the plugin's
  documented paths are Node, Bare and Expo, with Metal/Vulkan native backends.
- IndicTrans2 GPU acceleration requires a Vulkan/Metal/OpenCL/CUDA device; CPU
  fallback is the default in a Cloudflare-style edge runtime.
- Page content for new locales still needs a native pack (home-extras, x402 pack);
  a translation model does not replace human or QA review.
