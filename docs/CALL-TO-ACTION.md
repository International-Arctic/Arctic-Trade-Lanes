# Open call: build the Arctic trade map with us

ArcticTradeLanes.com is an open GIS OSINT map of Arctic trade — ports, shipyards, industrial sites,
energy and logistics projects, and the sea lanes that connect them (Northern Sea Route, Polar Silk
Road, Arctic-8). The data lives in this repository. Anyone can add to it through a fork and a pull
request, and every row is expected to carry its provenance.

This is a working map, not a manifesto. What follows is what is true today, how to contribute, and
what we will not accept.

## What is live today

| Surface | URL |
|---|---|
| Map + OSINT | https://arctictradelanes.com |
| Pricing | https://arctictradelanes.com/pricing |
| Agent discovery | https://arctictradelanes.com/.well-known/x402.json |
| Atlas (EPSG:3996) | https://arctictradelanes.com/atlas.3996.geojson |

`atlas.geojson` in this repository holds **1,317 features** at the time of writing. Count it
yourself — `jq '.features | length' atlas.geojson` — rather than trusting a number in a README.

## How to contribute

1. **Fork**, then add or correct one unit: a port, a shipyard, a plant, a terminal, a lane.
2. **Carry provenance.** Every row needs at least two sources, one of them official or
   institutional (port authority, statistical office, company filing, regulator). Put the URLs in the
   row's `sources` field and the check date in `checked`.
3. **Open a pull request.** One unit per PR is fine and preferred. Issues for gaps are equally
   welcome.
4. **Local knowledge counts.** If you live in Kirkenes, Narvik, Nuuk, Tiksi or Busan and you know a
   site is missing or mislabelled, that correction is worth more than ten scraped rows.

Machine-readable formats we accept: GeoJSON (WGS84 `[lon, lat]`), a CSV with a `lat`/`lon` column, or
a JSON array with the same fields. `docs/` has the schema notes.

## What we do not accept

The map is a map. It is not a channel for doing business with people who are not allowed to be
dealt with, and the rules below are not negotiable — a PR that breaks them is closed, not argued.

- **No designated entities as business-development targets.** Entities under US, EU, UK or UN
  sanctions are not to be solicited, partnered with, or listed as an opportunity in this repository.
  Some Russian Arctic projects fall in this category; the correct treatment is to record the physical
  infrastructure as geography and to leave commercial contact out of it entirely.
- **No arms, munitions or defence exports.** Weapons systems, their manufacturers and their export
  brokers do not belong in a trade map, whatever their industrial footprint.
- **No claim that sanctions do not apply.** They do, they change, and the list of who is designated
  is public. Anyone telling you otherwise is not doing you a favour.
- **No unverified numbers presented as fact.** Capacities in MW, investment figures, job counts and
  completion dates all need a source and a date, or they are marked as unverified in the row.
- **No promises about future token value.** See below.

## Commercial rails

- **Free** — the atlas and the map; 10 route runs per day per IP.
- **Pro** — $49/month, or **5 USDC per run** settled on Base.
- **Enterprise** — custom scope and SLA.

**Payment-rail status, stated plainly:** the paid endpoint today takes a placeholder
`x402-payment` header, which is *not* the x402 specification. The real standard is an
`X-PAYMENT` header carrying a signed authorization, verified and settled through a facilitator
before any data is returned — implemented and running in a sibling project (ReplySweep's
`/api/x402/draft`). Porting that handshake here is an open, welcome contribution. Until it is
ported, treat a paid response as a working alpha contract, not a cryptographic receipt.

## $ATL

`$ATL` is **design-stage: unminted, no contract address, not on sale.** There is no token to buy
today, and no contribution to this repository entitles anyone to tokens, revenue, or a future
allocation. If someone offers you `$ATL`, it is fraud. If and when a token exists, its terms will be
published before it exists, not after.

## Founder

**Aleksei Dolgikh** — [@alexdolbun](https://x.com/alexdolbun)

Investor Activist · Scout VCs · High-Load Engineer with 10+ years of enterprise experience — from
SCADA systems and hardware engineering in a 7-person team to QAA of large bank and pension systems in
a 100-person team, hundreds of people hired personally, ready to create teams of winners — across all
7 layers and ~400 protocols of the OSI model · Geographical Information Systems (GIS) Bachelor,
2012–2016

- X — https://x.com/alexdolbun
- LinkedIn — https://linkedin.com/in/alexdolbun/
- CoinMarketCap — https://coinmarketcap.com/community/profile/alexdolbun/

This is attributed founder background, not a claim about the map, a customer result, or an
endorsement.

## Русский

Карта открыта для вклада: форк, одна единица за пул-реквест, два источника на строку — один
официальный. Мы не принимаем в качестве «возможностей» компании под санкциями, оборонную
продукцию и её экспортёров, а также непроверенные цифры без источника. Токен `$ATL` не выпущен:
контрактного адреса нет, купить его нельзя, и участие в репозитории не даёт прав на будущие
токены.
