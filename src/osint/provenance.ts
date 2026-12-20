import { readFileSync } from "node:fs";

/**
 * OSINT provenance ledger (2026-12-20).
 *
 * Every ATL register already carries its own source fields, but they were only
 * visible one record at a time (or not at all). This module reads the shipped
 * files -- the same bytes the site serves -- and derives one honest summary per
 * register: how many records carry a source, how many carry more than one, how
 * many hosts those sources resolve to, which records are georeferenced and on
 * what coordinate basis, and which carry a verification date.
 *
 * What it deliberately does NOT do:
 *   - it never scores "truth": one URL is not independent confirmation, and two
 *     URLs on one publisher are not two sources;
 *   - it never invents a date: a register without per-record verification shows
 *     its register-level as-of date, and rows without a date stay undated;
 *   - it reads local files only, so the desk can never disagree with the data
 *     the site serves in the same deployment.
 */

export const AUDIT_DATE = "2026-12-20";
const STALE_DAYS = 365;

export type SourceRef = { url: string; text: string; host: string };

export type CoordinateBand = "exact" | "site" | "settlement" | "derived" | "schematic" | "none";

export const BAND_LABELS: Record<CoordinateBand, string> = {
  exact: "Address or building point",
  site: "Facility, port or site",
  settlement: "Settlement or city",
  derived: "Derived centroid (region seat, area mean)",
  schematic: "Schematic (route anchor, corridor)",
  none: "No coordinate-basis field",
};

export type RegisterAudit = {
  id: string;
  title: string;
  href: string;
  file: string;
  asOf: string;
  records: number;
  sourced: number;
  multiRef: number;
  multiHost: number;
  sourceRefs: number;
  hosts: number;
  georef: number;
  precise: number;
  dated: number;
  newest: string;
  oldest: string;
  stale: number;
  grade: "A" | "B" | "C" | "-";
  bands: Record<CoordinateBand, number>;
  topHosts: [string, number][];
  note: string;
};

export type OsintQuality = {
  schema: "atl-osint-quality/1";
  auditDate: string;
  staleAfterDays: number;
  totals: {
    registers: number;
    records: number;
    sourced: number;
    multiRef: number;
    multiHost: number;
    sourceRefs: number;
    hosts: number;
    georef: number;
    precise: number;
    dated: number;
    stale: number;
  };
  bands: Record<CoordinateBand, number>;
  domains: [string, number][];
  registers: RegisterAudit[];
  rubric: { id: string; test: string }[];
  limits: string[];
};

/* ------------------------------------------------------------------ */
/* source parsing: strings, arrays of strings, arrays of {url,...}      */
/* ------------------------------------------------------------------ */

const URL_RE = /^https?:\/\/\S+$/i;
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:\/\S*)?$/i;
/** File extensions that look like a TLD: a bare "report-2025.pdf" is a file, not a host. */
const FILE_EXT = new Set(["pdf", "csv", "json", "xml", "html", "htm", "txt", "md", "jpg", "jpeg", "png", "gif", "svg", "webp", "zip", "gz", "xls", "xlsx", "doc", "docx", "pptx", "mp4", "kml", "geojson", "shp", "ts", "tsx", "js", "css", "yaml", "yml", "sql"]);
export function isDomainToken(s: string): boolean {
  if (!DOMAIN_RE.test(s)) return false;
  const host = s.split("/")[0].split(":")[0];
  const tld = host.slice(host.lastIndexOf(".") + 1).toLowerCase();
  return !FILE_EXT.has(tld);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function cleanUrl(raw: string): string {
  let s = raw.trim().replace(/[)\].,;:'"]+$/g, "");
  if (/^https?:\/\//i.test(s)) return s;
  if (isDomainToken(s)) return "https://" + s.replace(/^\/+/, "");
  return "";
}

/**
 * One source field -> zero or more source references.
 *
 * CSV fields are space-separated free text ("https://a https://b"), JSON fields
 * are arrays of strings or of objects with a `url` (public assets, universities).
 * A field with no link still returns one text-only entry, so "has a source
 * field" is never under-counted.
 */
export function parseSources(v: unknown): SourceRef[] {
  const out: SourceRef[] = [];
  const seen = new Set<string>();
  const push = (text: string, url?: string) => {
    const u = url !== undefined ? cleanUrl(url) : cleanUrl(text);
    const label = String(text || u).replace(/\s+/g, " ").trim();
    const key = u || "text:" + label.toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ url: u, text: label || u, host: u ? hostOf(u) : "" });
  };
  const textField = (s: string) => {
    for (const tok of s.split(/\s+/)) {
      if (!tok) continue;
      const bare = tok.replace(/[)\].,;:'"]+$/g, "");
      if (URL_RE.test(tok) || isDomainToken(bare)) push(tok);
    }
  };
  if (typeof v === "string") {
    textField(v);
    if (!out.length && v.trim()) push(v);
  } else if (Array.isArray(v)) {
    for (const item of v) {
      if (typeof item === "string") textField(item);
      else if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        const url = typeof o.url === "string" ? o.url : typeof o.href === "string" ? o.href : "";
        const label = typeof o.publisher === "string" ? o.publisher : typeof o.title === "string" ? o.title : url;
        if (url) push(label || url, url);
        else if (label) push(label);
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* coordinate basis                                                    */
/* ------------------------------------------------------------------ */

/**
 * The band a record's coordinates sit on, from the fields the registers publish.
 * `geo_precision` (funds) and `position_quality` (atlas) are the two vocabularies;
 * a centroid marker always wins over a claimed precision.
 */
export function coordinateBand(p: Record<string, unknown>): CoordinateBand {
  const s = (k: string) => String(p[k] ?? "").trim().toLowerCase();
  const gp = s("geo_precision");
  const pq = s("position_quality");
  const gq = s("geo_quality");
  const loc = p.location && typeof p.location === "object" ? (p.location as Record<string, unknown>) : null;
  const lp = loc ? String(loc.precision ?? "").trim().toLowerCase() : "";
  const marker = [gp, pq, lp, gq].join(" ");
  const explicit = gp + " " + lp;
  if (/building|street|address|exact/.test(explicit)) return "exact";
  if (/area|facility|port|site|harbou?r|airport|mine|station/.test(explicit)) return "site";
  if (/settlement|city|town/.test(explicit)) return "settlement";
  if (/centroid|admin_seat_fan|clone/.test(marker)) return "derived";
  if (/schematic|route_anchor|route|corridor/.test(marker)) return "schematic";
  if (/settlement|city|town/.test(pq)) return "settlement";
  if (/facility|port|site|harbou?r|airport|mine|station/.test(pq)) return "site";
  return "none";
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const ISO_DATE = /(\d{4}-\d{2}-\d{2})/;

function isoDate(v: unknown): string {
  if (typeof v !== "string" && typeof v !== "number") return "";
  const m = ISO_DATE.exec(String(v));
  return m ? m[1] : "";
}

function daysBetween(a: string, b: string): number {
  const t1 = Date.parse(a + "T00:00:00Z");
  const t2 = Date.parse(b + "T00:00:00Z");
  if (!Number.isFinite(t1) || !Number.isFinite(t2)) return 0;
  return Math.round((t2 - t1) / 86400000);
}

function readJson(rel: string): unknown {
  return JSON.parse(readFileSync(new URL("../../" + rel, import.meta.url), "utf8"));
}

/** RFC 4180 CSV: quoted fields, embedded commas and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n" || c === "\r") {
      row.push(field);
      field = "";
      if (c === "\r" && text[i + 1] === "\n") i++;
      if (c === "\n" || c === "\r") {
        rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

function csvObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

type Row = {
  sources: SourceRef[];
  band: CoordinateBand;
  georef: boolean;
  verified: string;
  confidence: number | null;
};

function summarise(id: string, title: string, href: string, file: string, asOf: string, rows: Row[], note: string, allHosts?: Map<string, number>, gradeable = true): RegisterAudit {
  const bands: Record<CoordinateBand, number> = { exact: 0, site: 0, settlement: 0, derived: 0, schematic: 0, none: 0 };
  const hosts = new Map<string, number>();
  const dates: string[] = [];
  let sourced = 0, multiRef = 0, multiHost = 0, sourceRefs = 0, georef = 0, precise = 0, dated = 0;
  for (const r of rows) {
    const refs = r.sources;
    if (refs.length) sourced++;
    sourceRefs += refs.length;
    const rowHosts = new Set(refs.map((x) => x.host).filter(Boolean));
    if (refs.length >= 2) multiRef++;
    if (rowHosts.size >= 2) multiHost++;
    for (const h of rowHosts) { hosts.set(h, (hosts.get(h) || 0) + 1); if (allHosts) allHosts.set(h, (allHosts.get(h) || 0) + 1); }
    if (r.georef) georef++;
    if (r.georef && (r.band === "exact" || r.band === "site")) precise++;
    bands[r.band]++;
    if (r.verified) {
      dated++;
      dates.push(r.verified);
    }
  }
  dates.sort();
  const newest = dates.length ? dates[dates.length - 1] : "";
  const oldest = dates.length ? dates[0] : "";
  const stale = dates.filter((d) => daysBetween(d, AUDIT_DATE) > STALE_DAYS).length;
  const topHosts = [...hosts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);
  const n = rows.length || 1;
  const sourcedShare = sourced / n;
  const multiShare = sourced ? multiHost / sourced : 0;
  const grade: "A" | "B" | "C" | "-" = !gradeable ? "-" : sourcedShare >= 0.75 && multiShare >= 0.5 ? "A" : sourcedShare >= 0.5 && multiShare >= 0.25 ? "B" : "C";
  return {
    id, title, href, file, asOf,
    records: rows.length, sourced, multiRef, multiHost, sourceRefs, hosts: hosts.size,
    georef, precise, dated, newest, oldest, stale, grade, bands, topHosts, note,
  };
}

/* ------------------------------------------------------------------ */
/* the registers                                                       */
/* ------------------------------------------------------------------ */

function atlasRows(): { rows: Row[]; asOf: string } {
  const gj = readJson("atlas.4326.geojson") as { features?: { properties?: Record<string, unknown> }[] };
  let asOf = "";
  try {
    const man = readJson("atlas.manifest.json") as Record<string, unknown>;
    asOf = isoDate(man.as_of ?? man.generated ?? man.updated);
  } catch { asOf = ""; }
  const rows = (gj.features || []).map((f) => {
    const p = f.properties || {};
    return {
      sources: parseSources(p.sources),
      band: coordinateBand(p),
      georef: true,
      verified: isoDate(p.verified),
      confidence: Number.isFinite(Number(p.confidence)) ? Number(p.confidence) : null,
    } satisfies Row;
  });
  return { rows, asOf };
}

function fundRows(): { rows: Row[]; asOf: string } {
  const text = readFileSync(new URL("../../dataset/arctic_pension_sovereign_funds.csv", import.meta.url), "utf8");
  const rows = csvObjects(text).map((r) => ({
    sources: parseSources(r.sources),
    band: coordinateBand({ geo_precision: r.geo_precision, geo_quality: r.geo_quality }),
    georef: Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude)),
    verified: isoDate(r.last_verified),
    confidence: Number.isFinite(Number(r.confidence)) ? Number(r.confidence) : null,
  }) satisfies Row);
  const dates = rows.map((r) => r.verified).filter(Boolean).sort();
  return { rows, asOf: dates[dates.length - 1] || "" };
}

function fundAssetRows(): { rows: Row[]; asOf: string } {
  const d = readJson("data/fund-arctic-assets.json") as { as_of?: string; entries?: Record<string, unknown>[] };
  const rows = (d.entries || []).map((e) => {
    const hq = e.hq && typeof e.hq === "object" ? (e.hq as Record<string, unknown>) : null;
    const lat = hq ? Number(hq.lat) : NaN;
    const lng = hq ? Number(hq.lng) : NaN;
    return {
      sources: parseSources(e.sources),
      band: coordinateBand({ geo_precision: hq?.precision }),
      georef: Number.isFinite(lat) && Number.isFinite(lng),
      verified: "",
      confidence: null,
    } satisfies Row;
  });
  return { rows, asOf: String(d.as_of || "") };
}

function publicAssetRows(): { rows: Row[]; asOf: string } {
  const d = readJson("data/arctic-public-assets.json") as { as_of?: string; assets?: Record<string, unknown>[] };
  const rows = (d.assets || []).map((a) => {
    const loc = a.location && typeof a.location === "object" ? (a.location as Record<string, unknown>) : null;
    const lat = loc ? Number(loc.lat) : NaN;
    const lon = loc ? Number(loc.lon) : NaN;
    return {
      sources: parseSources(a.sources),
      band: coordinateBand({ location: loc }),
      georef: Number.isFinite(lat) && Number.isFinite(lon),
      verified: isoDate(loc),
      confidence: null,
    } satisfies Row;
  });
  return { rows, asOf: String(d.as_of || "") };
}

function universityRows(): { rows: Row[]; asOf: string } {
  const d = readJson("data/arctic-universities.json") as { as_of?: string; universities?: Record<string, unknown>[] };
  const rows = (d.universities || []).map((u) => {
    const src = Array.isArray(u.sources) ? [...(u.sources as unknown[])] : [];
    const people = Array.isArray(u.people) ? (u.people as Record<string, unknown>[]) : [];
    for (const p of people) if (typeof p.source === "string") src.push({ url: p.source, publisher: p.source_publisher || "person page" });
    const loc = u.location && typeof u.location === "object" ? (u.location as Record<string, unknown>) : null;
    return {
      sources: parseSources(src),
      band: coordinateBand({ location: loc }),
      georef: loc ? Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lon)) : false,
      verified: isoDate(loc?.retrieved) || isoDate((Array.isArray(u.sources) ? u.sources : []).map((s) => (s && typeof s === "object" ? (s as Record<string, unknown>).retrieved : "")).join(" ")),
      confidence: null,
    } satisfies Row;
  });
  return { rows, asOf: String(d.as_of || "") };
}

function capitalRows(): { rows: Row[]; asOf: string } {
  const d = readJson("data/arctic-capital-2026.json") as {
    meta?: Record<string, unknown>;
    people?: Record<string, unknown>[];
    orgs?: Record<string, unknown>[];
    liquidity_events?: Record<string, unknown>[];
    ports?: Record<string, unknown>[];
  };
  const rows: Row[] = [];
  const add = (r: Record<string, unknown>, georef = false, band: CoordinateBand = "none") => rows.push({
    sources: parseSources(r.sources),
    band,
    georef,
    verified: "",
    confidence: Number.isFinite(Number(r.confidence)) ? Number(r.confidence) : null,
  });
  for (const p of d.people || []) add(p);
  for (const o of d.orgs || []) add(o);
  for (const e of d.liquidity_events || []) add(e);
  for (const p of d.ports || []) add(p, Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)), "site");
  return { rows, asOf: String(d.meta?.generated || "") };
}

function gisSourceRows(): { rows: Row[]; asOf: string } {
  const d = readJson("data/arctic-gis-sources.json") as { updated?: string; sources?: Record<string, unknown>[] };
  const rows = (d.sources || []).map((s) => ({
    sources: parseSources(s.url),
    band: "none" as CoordinateBand,
    georef: false,
    verified: isoDate(s.checked ?? s.verified ?? s.updated),
    confidence: null,
  }) satisfies Row);
  return { rows, asOf: String(d.updated || "") };
}

/* ------------------------------------------------------------------ */
/* the audit                                                           */
/* ------------------------------------------------------------------ */

let memo: OsintQuality | null = null;

export function osintQuality(): OsintQuality {
  if (memo) return memo;
  const a = atlasRows();
  const f = fundRows();
  const fa = fundAssetRows();
  const pa = publicAssetRows();
  const un = universityRows();
  const cap = capitalRows();
  const gis = gisSourceRows();

  const allHosts = new Map<string, number>();
  const registers = [
    summarise("atlas", "Arctic economic atlas", "/arctic-economic-atlas", "atlas.4326.geojson", a.asOf, a.rows,
      "Ports, shipyards, vessels, industry, rail, funds, cities and lanes; a record without a source field is base geometry, not a verified claim.", allHosts),
    summarise("funds", "Pension and sovereign funds", "/funds", "dataset/arctic_pension_sovereign_funds.csv", f.asOf, f.rows,
      "Every institution row carries source URLs, a last-verified date and an HQ coordinate basis.", allHosts),
    summarise("fund-assets", "Fund Arctic assets", "/funds", "data/fund-arctic-assets.json", fa.asOf, fa.rows,
      "One entry per institution: HQ point precision and the nearest atlas infrastructure node.", allHosts),
    summarise("public-assets", "Arctic public assets", "/public-assets", "data/arctic-public-assets.json", pa.asOf, pa.rows,
      "State and public bodies with disclosed assets; sources are objects with a publisher.", allHosts),
    summarise("universities", "Arctic universities", "/arctic-universities", "data/arctic-universities.json", un.asOf, un.rows,
      "Institutions, their named responsible people and the challenges they host.", allHosts),
    summarise("arctic-capital", "Arctic capital roster", "/arctic-capital", "data/arctic-capital-2026.json", cap.asOf, cap.rows,
      "Commercial players and liquidity events; ports are the only rows with coordinates.", allHosts),
    summarise("gis-sources", "GIS source register", "/arctic-economic-atlas", "data/arctic-gis-sources.json", gis.asOf, gis.rows,
      "Basemap and geodata providers the mapping stack is allowed to read from.", allHosts, false),
  ];

  const domains = allHosts;

  const sum = (k: keyof RegisterAudit) => registers.reduce((acc, r) => acc + (r[k] as number), 0);
  const bands: Record<CoordinateBand, number> = { exact: 0, site: 0, settlement: 0, derived: 0, schematic: 0, none: 0 };
  for (const r of registers) for (const k of Object.keys(bands) as CoordinateBand[]) bands[k] += r.bands[k];

  const out: OsintQuality = {
    schema: "atl-osint-quality/1",
    auditDate: AUDIT_DATE,
    staleAfterDays: STALE_DAYS,
    totals: {
      registers: registers.length,
      records: sum("records"),
      sourced: sum("sourced"),
      multiRef: sum("multiRef"),
      multiHost: sum("multiHost"),
      sourceRefs: sum("sourceRefs"),
      hosts: domains.size,
      georef: sum("georef"),
      precise: sum("precise"),
      dated: sum("dated"),
      stale: sum("stale"),
    },
    bands,
    domains: [...domains.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])),
    registers,
    rubric: [
      { id: "sourced", test: "A record counts as sourced when its source field holds at least one link or one text reference." },
      { id: "multi-ref", test: "Two or more distinct source references on one record." },
      { id: "multi-host", test: "Those references resolve to two or more distinct hostnames -- the stricter count." },
      { id: "precise", test: "Georeferenced on an address/building or facility/site basis; settlement and derived points are excluded." },
      { id: "dated", test: "A per-record verification date exists; a register-level as-of date is shown separately and never copied onto rows." },
      { id: "stale", test: `A verification date older than ${STALE_DAYS} days before the audit date.` },
    ],
    limits: [
      "A source reference is not independent confirmation: one publisher cited twice is one publisher.",
      "Host counts group every subdomain under its registrable-looking hostname as written; mirrors and syndication can share a host.",
      "Confidence labels are the register's own (VERIFIED / LIKELY / ...), not this desk's verdict.",
      "Coordinate bands describe the published basis field, not measured accuracy in metres.",
      "Counts are per record, so one record with three links contributes one to every record-level metric and three to source references.",
    ],
  };
  memo = out;
  return out;
}
