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
