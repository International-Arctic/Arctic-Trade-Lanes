# Credits.com executive network → people layer (2026-12-11)

Additive OSINT note. **Credits.com is not a unicorn**; no valuation or funding figure is asserted.

## What was added
- $UM-Radar worker pack `CREDITS-COM-OSINT-20261211` (additive block, rollback = delete the block) with 5 people and 4 organisations:
  - People: Igor Chugunov (CEO, co-founder), Artur Semenov (CTO, co-founder), Lubov Puzanova (COO, co-founder; Head of EU Markets), Andrey Kuznetsov (COO), Ivan Ivanov (CCO).
  - Organisations: Credits.com, CS Software Solutions Ltd (UK 11422172, dissolved 2023), Security and Exchange International Co Inc (Canada, FINTRAC MSB C100000279), Software C Sp. z o.o. (Poland, KRS 0001128184).
- Portraits published on credits.com were uploaded to the $UM-Radar CDN and referenced by the nodes.
- Locales in the pack: en, ru, uk, pl (+ az for Ms. Puzanova). Currencies: EUR/PLN first, then USD, GBP, CAD, RUB, UAH, AED, CNY, HKD, USDC.

## Why ATL needs no code change
The ATL people layer at `/people-map` reads the shared contract `https://unicornsmap.com/v1/map/people.json` (`um-people-v1`, see `src/pages/peopleMap.ts`). Once the UM worker is promoted, these rows appear automatically. Arctic relevance is computed from the row text/state; the Credits cohort is a Baltic/Eastern-European fintech network (Warsaw HQ, Serbia, Baku, Barcelona), not an Arctic Council state cohort.

## Placement policy
- City-centroid pins only where a city is public (Warsaw, Barcelona, Baku, London, Markham).
- Country-centroid pins, clearly labelled, for Serbia (no city published).
- Ivan Ivanov is not pinned: no public location, never guessed.

## Status
- `node --check` clean; local `wrangler dev` QA 200 on the people feed and dossier pages with correct hreflang.
- **Not deployed** in this pass: standing $UM-Radar law requires `UM PROMOTE <slug>` after the gate run. Ready command: `cd /home/workspace/unicornsmap-com && bash scripts/deploy-worker.sh`.
- Full dossier: `/home/workspace/credits-com-osint/CREDITS-COM-OSINT-2026-12-11.md`.

## Sources
credits.com team/contacts/terms/cryptocurrency pages; Companies House 11422172 (overview, officers, PSC); Elucidate directory entry for FINTRAC C100000279; public LinkedIn profiles. See the dossier for the full numbered list.
