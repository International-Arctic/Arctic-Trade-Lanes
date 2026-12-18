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
};

type HorizonFile = {
  schema: string;
  as_of: string;
  window: { from: number; to: number };
  categories: Record<HorizonCategory, { label: string; desc: string }>;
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

/** A URL-level slice of the register: a year, a category, or both. */
/** A URL-level slice of the register: a year, a category, or both. */
export type HorizonFilter = { year?: number; cat?: HorizonCategory };

/** Validates raw query values (?hz_year=2029&hz_cat=route); anything unknown is ignored. */
export function parseHorizonFilter(q: { year?: string | null; cat?: string | null }): HorizonFilter {
  const out: HorizonFilter = {};
  const w = horizonWindow();
  const y = Number(q.year);
  if (q.year && Number.isInteger(y) && y >= w.from && y <= w.to) out.year = y;
  if (q.cat && (CATEGORY_ORDER as string[]).includes(q.cat)) out.cat = q.cat as HorizonCategory;
  return out;
}

export function horizonFilterActive(f: HorizonFilter): boolean {
  return f.year !== undefined || f.cat !== undefined;
}

/** The entries a filter keeps; an empty filter keeps all of them. */
export function horizonFiltered(f: HorizonFilter = {}): HorizonEntry[] {
  return horizonEntries().filter((e) => (f.year === undefined || Number(e.date.slice(0, 4)) === f.year) && (f.cat === undefined || e.cat === f.cat));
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
    statuses: f.statuses,
    entries: f.entries,
  };
}
