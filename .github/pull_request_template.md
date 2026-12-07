## What changed

<!-- One or two sentences. Link the issue if there is one. -->

## Evidence

<!-- For data changes: two source URLs, one official/institutional. -->

- Source 1:
- Source 2:

## Byte / latency budget

- [ ] No new runtime dependency
- [ ] No paid basemap (Mapbox / Google / MapTiler / Stadia / Carto)
- [ ] Static HTML or data only, or the added JS is justified in the issue
- [ ] Measured before/after size and TTFB if the page changed

## Safety

- [ ] No API keys, tokens, wallet secrets or private personal data
- [ ] Additive change; existing pages, routes and pins untouched
- [ ] Every touched TS/JS file passes `bun build --no-bundle <file>` (or `bunx tsc --noEmit --skipLibCheck <file>`)
- [ ] Homepage still returns 200 after deploy

## Screenshots

<!-- For UI changes, before/after at 430px and 1440px. -->
