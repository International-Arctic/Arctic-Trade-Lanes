import { readFileSync } from "node:fs";

/**
 * COMMERCIAL-OFFERS-20261214 -- the machine-readable offer catalog behind
 * /pricing and /api/commercial-offers.json. One file (data/commercial-offers.json) is the
 * single source: a price that appears on the page also appears here, so an
 * agent and a human buyer read the same numbers.
 */
let cache: unknown = null;

export function commercialOffersJson() {
  if (!cache) {
    cache = JSON.parse(
      readFileSync(new URL("../../data/commercial-offers.json", import.meta.url), "utf8"),
    );
  }
  return cache;
}
