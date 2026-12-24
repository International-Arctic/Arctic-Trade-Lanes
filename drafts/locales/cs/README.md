# cs locale pack (draft, not served)

Czech editions of the two locale files. Promoted 2026-12-13: `cs` is served
(`LOCALES`, `HOME_LOCALES`) and both files below mirror what the server reads.

## Local NMT engines that can produce cs

- `bergamot` (pair, ~17-42 MB per direction (intgemm))
- `euro-nano` (any, ~36 MB quantized)
- `nllb-200` (pair, NLLB-200 family GGML weights, quantized)

## Files

| draft | promote to |
| --- | --- |
| `x402-i18n.json` | `public/x402/i18n/cs.json` |
| `home-extras.json` | one `cs` entry in `src/home/home-extras.i18n.json` |

## Promotion checklist

- [ ] Translate every value (keep `{placeholders}`, product names and prices as in English)
- [ ] `node scripts/x402-i18n-qa.mjs --strict-leak` (no key may stay identical to English)
- [ ] `node scripts/language-coverage.mjs --min 21` shows `cs` direct
- [ ] Add `"cs"` to `LOCALES` in `src/api/seoMiddleware.ts`
- [ ] Add `pages/cs/x402/pay.html` + `pages/cs/receipt.html`
- [ ] `node scripts/locale-status.mjs` reports cs complete
- [ ] Open a PR against International-Arctic/Arctic-Trade-Lanes (see CONTRIBUTING.md)

Machine QA on the promoted pack is the release gate -- a draft is never a locale.
