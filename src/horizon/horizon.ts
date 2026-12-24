/**
 * Arctic horizon 2026-2036 (2026-12-18).
 *
 * Dated Arctic events with a public source each -- icebreaker programmes,
 * working routes, capital events and market/liquidity events -- from
 * data/arctic-horizon.json. Every entry names the countries it concerns and,
 * where a fund is documented in it, the fund's ARC-FUND id.
 *
 * Nothing here is a forecast of returns or a holding of any fund: a fund page
 * shows the entries recorded for its country (plus its own explicit links) as
 * context, and says so.
 */

import { readFileSync } from "node:fs";

export type HorizonCategory = "icebreaker" | "route" | "financial" | "liquidity";
/** Who can act on an event: an individual investor, a company/desk, or a government. */
export type HorizonAudience = "retail" | "b2b" | "b2g";

export type HorizonEntry = {
  id: string;
  cat: HorizonCategory;
  date: string;
  precision: "day" | "month" | "year";
  date_end?: string;
  status: string;
  title: string;
  summary: string;
  countries: string[];
  funds: string[];
  sources: string[];
  amount?: string;
  /** who can act on the event: an individual investor, a company, a government */
  audience?: HorizonAudience[];
  /** one line on how each audience reaches the event */
  access?: string;
};

type HorizonFile = {
  schema: string;
  as_of: string;
  window: { from: number; to: number };
  categories: Record<HorizonCategory, { label: string; desc: string }>;
  audiences?: Record<HorizonAudience, { label: string; desc: string }>;
  statuses: Record<string, string>;
  entries: HorizonEntry[];
};

const DATA_URL = new URL("../../data/arctic-horizon.json", import.meta.url);

export const CATEGORY_LABEL: Record<HorizonCategory, string> = {
  icebreaker: "Icebreakers",
  route: "Working routes",
  financial: "Financial",
  liquidity: "Liquidity",
};

export const CATEGORY_ORDER: HorizonCategory[] = ["icebreaker", "route", "financial", "liquidity"];

export const AUDIENCE_LABEL: Record<HorizonAudience, string> = {
  retail: "Retail",
  b2b: "B2B",
  b2g: "B2G",
};

export const AUDIENCE_ORDER: HorizonAudience[] = ["retail", "b2b", "b2g"];

/** The published definition of each audience, from the data file. */
export function audienceDefs(): Record<HorizonAudience, { label: string; desc: string }> {
  return file().audiences ?? {
    retail: { label: "Retail", desc: "An individual investor can act directly." },
    b2b: { label: "B2B", desc: "A company, fund or trading desk can act." },
    b2g: { label: "B2G", desc: "A government, agency or state procurement can act." },
  };
}
let memo: HorizonFile | null = null;

function file(): HorizonFile {
  if (!memo) memo = JSON.parse(readFileSync(DATA_URL, "utf8")) as HorizonFile;
  return memo;
}

export function horizonAsOf(): string {
  return file().as_of;
}

export function horizonWindow(): { from: number; to: number } {
  return file().window;
}

export function horizonEntries(): HorizonEntry[] {
  return file().entries;
}

export function horizonCounts(): Record<HorizonCategory, number> {
  const out = { icebreaker: 0, route: 0, financial: 0, liquidity: 0 };
  for (const e of horizonEntries()) out[e.cat]++;
  return out;
}

export function horizonByYear(): Map<number, HorizonEntry[]> {
  const out = new Map<number, HorizonEntry[]>();
  for (const e of horizonEntries()) {
    const y = Number(e.date.slice(0, 4));
    if (!out.has(y)) out.set(y, []);
    out.get(y)!.push(e);
  }
  return out;
}

export function horizonForFund(country: string, fundId: string): HorizonEntry[] {
  return horizonEntries().filter((e) => e.funds.includes(fundId) || e.countries.includes(country));
}

/** A URL-level slice of the register: a year, a category, an investor audience, or a combination. */
export type HorizonFilter = { year?: number; cat?: HorizonCategory; aud?: HorizonAudience };

/** Validates raw query values (?hz_year=2029&hz_cat=route&hz_aud=retail); anything unknown is ignored. */
export function parseHorizonFilter(q: { year?: string | null; cat?: string | null; aud?: string | null }): HorizonFilter {
  const out: HorizonFilter = {};
  const w = horizonWindow();
  const y = Number(q.year);
  if (q.year && Number.isInteger(y) && y >= w.from && y <= w.to) out.year = y;
  if (q.cat && (CATEGORY_ORDER as string[]).includes(q.cat)) out.cat = q.cat as HorizonCategory;
  if (q.aud && (AUDIENCE_ORDER as string[]).includes(q.aud)) out.aud = q.aud as HorizonAudience;
  return out;
}

export function horizonFilterActive(f: HorizonFilter): boolean {
  return f.year !== undefined || f.cat !== undefined || f.aud !== undefined;
}

/** The entries a filter keeps; an empty filter keeps all of them. */
export function horizonFiltered(f: HorizonFilter = {}): HorizonEntry[] {
  return horizonEntries().filter((e) =>
    (f.year === undefined || Number(e.date.slice(0, 4)) === f.year) &&
    (f.cat === undefined || e.cat === f.cat) &&
    (f.aud === undefined || (e.audience || []).includes(f.aud)));
}

/** How many entries each audience can act on (under the other active filters). */
export function horizonAudienceCounts(f: HorizonFilter = {}): Map<HorizonAudience, number> {
  const pool = horizonFiltered({ year: f.year, cat: f.cat });
  const out = new Map<HorizonAudience, number>(AUDIENCE_ORDER.map((a) => [a, 0]));
  for (const e of pool) for (const a of e.audience || []) out.set(a, out.get(a)! + 1);
  return out;
}

/** Every year of the published window, ascending (2026..2036). */
export function horizonYears(): number[] {
  const w = horizonWindow();
  return Array.from({ length: w.to - w.from + 1 }, (_, i) => w.from + i);
}

/** Per-year category counts under the category filter: a bar shows what a click on that year would bring. */
export function horizonYearCounts(f: HorizonFilter = {}): Map<number, Record<HorizonCategory, number>> {
  const out = new Map<number, Record<HorizonCategory, number>>();
  for (const y of horizonYears()) out.set(y, { icebreaker: 0, route: 0, financial: 0, liquidity: 0 });
  for (const e of horizonFiltered({ cat: f.cat })) out.get(Number(e.date.slice(0, 4)))![e.cat]++;
  return out;
}

/** Distinct countries of a set of entries, with how many entries name each. */
export function horizonCountries(entries: HorizonEntry[] = horizonEntries()): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of entries) for (const c of new Set(e.countries)) out.set(c, (out.get(c) || 0) + 1);
  return out;
}

/** Query-only link, so a filter never leaves the current locale edition; the anchor keeps it on the rail. */
export function horizonHref(f: HorizonFilter = {}): string {
  const q: string[] = [];
  if (f.year !== undefined) q.push(`hz_year=${f.year}`);
  if (f.cat) q.push(`hz_cat=${f.cat}`);
  if (f.aud) q.push(`hz_aud=${f.aud}`);
  return q.length ? `?${q.join("&")}#horizon-map` : "#horizon-map";
}

export function horizonDateLabel(e: HorizonEntry): string {
  if (e.precision === "year") return e.date.slice(0, 4);
  if (e.precision === "month") {
    return new Date(`${e.date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  }
  return new Date(`${e.date}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function horizonJson(): Record<string, unknown> {
  const f = file();
  return {
    schema: f.schema,
    as_of: f.as_of,
    window: f.window,
    count: f.entries.length,
    categories: horizonCounts(),
    audiences: Object.fromEntries(horizonAudienceCounts()),
    statuses: f.statuses,
    entries: f.entries,
  };
}
