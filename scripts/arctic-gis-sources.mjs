#!/usr/bin/env node
// arctic-gis-sources.mjs -- gate, doc generator and URL prober for the
// $ATL GIS OSS data foundation registry (data/arctic-gis-sources.json).
// Zero dependencies.
//
// Usage:
//   node scripts/arctic-gis-sources.mjs [--check]
//   node scripts/arctic-gis-sources.mjs --check-urls [--timeout 15000] [--limit N]
//   node scripts/arctic-gis-sources.mjs --docs [--out docs/ARCTIC-GIS-DATA-FOUNDATION.md]
//   node scripts/arctic-gis-sources.mjs --list
//   node scripts/arctic-gis-sources.mjs --stats
//
// Exit codes: 0 ok, 1 gate failure.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = join(ROOT, "data", "arctic-gis-sources.json");
const DOCS = join(ROOT, "docs", "ARCTIC-GIS-DATA-FOUNDATION.md");

const CATEGORIES = [
  "reference",
  "bathymetry",
  "topography",
  "imagery",
  "sea-ice",
  "met-ocean",
  "shipping-ais",
  "charts",
  "ports-infrastructure",
  "environment",
  "population",
  "catalogue",
];
const ACCESS = new Set(["open", "registration", "application", "paid", "restricted"]);
const ROLES = new Set(["stream", "archive", "reference", "operational"]);
const RUSSIA = new Set(["full", "partial", "none", "proxy", "admin-only"]);
const STATUS = new Set(["live", "degraded", "paused", "unknown"]);
const LICENCE_CLASS = new Set(["open", "conditional", "restricted"]);
const UPDATES = new Set([
  "realtime", "hourly", "daily", "weekly", "monthly", "seasonal", "annual", "irregular", "static",
]);
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REQUIRED = [
  "id", "name", "provider", "category", "countries", "url", "access", "protocols",
  "formats", "update", "role", "russia", "licence", "licence_class", "status",
  "confidence", "notes",
];

const argv = process.argv.slice(2);
const flag = (name, def = "") => {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : def;
};
const has = (name) => argv.includes(name);

function load() {
  return JSON.parse(readFileSync(REGISTRY, "utf8"));
}

function validate(reg) {
  const errors = [];
  if (reg.schema !== "atl-gis-sources/1") errors.push(`schema: expected atl-gis-sources/1, got ${reg.schema}`);
  if (!DATE_RE.test(reg.updated || "")) errors.push("updated: expected YYYY-MM-DD");
  if (!Array.isArray(reg.sources) || reg.sources.length === 0) {
    errors.push("sources: expected a non-empty array");
    return errors;
  }
  const ids = new Set();
  const cats = new Set();
  for (const s of reg.sources) {
    const at = `source ${s.id || "<no id>"}`;
    for (const key of REQUIRED) {
      if (s[key] === undefined || s[key] === "") errors.push(`${at}: ${key} missing`);
    }
    if (!ID_RE.test(s.id || "")) errors.push(`${at}: id must match ${ID_RE}`);
    if (ids.has(s.id)) errors.push(`${at}: duplicate id`);
    ids.add(s.id);
    if (!CATEGORIES.includes(s.category)) errors.push(`${at}: unknown category ${s.category}`);
    cats.add(s.category);
    if (!ACCESS.has(s.access)) errors.push(`${at}: access must be one of ${[...ACCESS].join(", ")}`);
    if (!ROLES.has(s.role)) errors.push(`${at}: role must be one of ${[...ROLES].join(", ")}`);
    if (!RUSSIA.has(s.russia)) errors.push(`${at}: russia must be one of ${[...RUSSIA].join(", ")}`);
    if (!STATUS.has(s.status)) errors.push(`${at}: status must be one of ${[...STATUS].join(", ")}`);
    if (!LICENCE_CLASS.has(s.licence_class)) errors.push(`${at}: licence_class must be one of ${[...LICENCE_CLASS].join(", ")}`);
    if (!UPDATES.has(s.update)) errors.push(`${at}: update must be one of ${[...UPDATES].join(", ")}`);
    if (typeof s.confidence !== "number" || s.confidence < 0 || s.confidence > 100) errors.push(`${at}: confidence must be 0-100`);
    if (!/^https?:\/\//.test(s.url || "")) errors.push(`${at}: url must be http(s)`);
    if (!Array.isArray(s.countries) || s.countries.length === 0) errors.push(`${at}: countries must be a non-empty array`);
    for (const c of s.countries || []) {
      if (c !== "*" && !/^[A-Z]{2}$/.test(c)) errors.push(`${at}: country ${c} must be ISO 3166-1 alpha-2 or *`);
    }
    if (!Array.isArray(s.protocols) || s.protocols.length === 0) errors.push(`${at}: protocols must be a non-empty array`);
    if (!Array.isArray(s.formats) || s.formats.length === 0) errors.push(`${at}: formats must be a non-empty array`);
    if (s.role === "stream" && s.update === "static") errors.push(`${at}: a stream cannot be static`);
  }
  for (const c of CATEGORIES) if (!cats.has(c)) errors.push(`category ${c}: no sources`);
  return errors;
}

const byCategory = (sources, cat) => sources.filter((s) => s.category === cat);

function counts(sources, key) {
  const out = {};
  for (const s of sources) {
    const v = Array.isArray(s[key]) ? s[key].join("+") : s[key];
    out[v] = (out[v] || 0) + 1;
  }
  return Object.entries(out).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}

function table(headers, rows) {
  const esc = (v) => String(v ?? "").replace(/\|/g, "\\|");
  const lines = [
    `| ${headers.map(esc).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`),
  ];
  return lines.join("\n");
}

function generateDocs(reg) {
  const s = reg.sources;
  const lines = [];
  const h = (n, t) => lines.push(`${"#".repeat(n)} ${t}`, "");
  const p = (t) => lines.push(t, "");

  h(1, "Arctic GIS Data Foundation for ArcticTradeLanes.com ($ATL)");
  p(`Machine-readable source registry: \`data/arctic-gis-sources.json\` (schema \`atl-gis-sources/1\`, ${s.length} sources, updated ${reg.updated}).`);
  p("Generated by `node scripts/arctic-gis-sources.mjs --docs`. Do not edit this file by hand: edit the registry and regenerate. Every row is a candidate input for the $ATL GIS OSS foundation, not a vendor endorsement. Licences must be re-checked at ingest time against the upstream terms.");
  p("The long-term frame is the 2026-2036 $ATL sprint: a multilingual, multicurrency graph of Arctic ports, lanes, companies, people and programmes, continuously fed by an agentic swarm that separates *streams* from *archives*, and that labels confidence instead of pretending uniform coverage.");

  h(2, "The 2026 reality check");
  p("These are the adjustments that survive verification as of 2026-12-15:");
  lines.push(
    "- **Arctic SDI endpoints are alive, coordination is paused.** The Oskari geoportal still serves WMS/WMS-T/WMTS/WFS, but the board has paused official meetings. Treat it as a discovery layer plus a cached basemap, never an SLA dependency; rebuild the fallback from national mapping agencies.",
    "- **IBCAO is on v5.2 (June 2026), not v5.1.** Grids in EPSG:3996 at 100/200/400 m, NetCDF and GeoTIFF. Do not ingest the ~160 GB full product into every environment: pick the resolution per use case.",
    "- **ASTD is conditional, not free download.** Three access levels, an application through the PAME Secretariat, a 28-day grant window and fees for some applicants (750-6000 USD per the published access document). Seven of eight Arctic states participate.",
    "- **BarentsWatch is the primary real-time AIS stream; aisstream.io is a fallback.** BarentsWatch covers the Norwegian EEZ plus the Svalbard and Jan Mayen protection zones under NLOD, requires OAuth2/OIDC, and keeps roughly 14 days of history. It does not cover the Russian EEZ.",
    "- **S-100 is arriving.** S-102 edition 3.0.0 (December 2024) is the bathymetric surface standard; NOAA adopts it from 2026-06-01. Plan an HDF5/S-100 parser now, but keep IBCAO as the all-Arctic baseline.",
    "- **AARI's WDC is still live.** SIGRID-3 ice-chart catalogues at wdc.aari.ru carry recent modification dates, so Russian ice data is not simply gone: some of it is still published under Russian terms with a 'not for navigation' disclaimer.",
  );
  lines.push("");

  h(2, "Russia: four dimensions, not one boolean");
  p("Russian Arctic data is not one status. Every Russian-relevant source is graded on four independent axes, and agents must check the axes rather than a single `reachable` flag:");
  lines.push(
    "1. **Governance status** - is the coordinating institution operating? (Arctic SDI: paused.)",
    "2. **Institutional participation** - is Russia a participant of the system? (ASTD: no.)",
    "3. **Administrative disclosure** - are official operational records published? (NSR daily logs: stopped.)",
    "4. **AIS masking risk** - can vessels deliberately switch off AIS? (Russian NSR waters: elevated.)",
  );
  lines.push("");
  p("Hard rules for any agent producing text from these layers:");
  lines.push(
    "- In Russian NSR waters an AIS-derived layer carries `coverage_confidence: sparse_or_masked`, `operational_use: situational_awareness_only`, `dark_activity_risk: elevated`. Never output 'no vessel activity in the area' from an AIS view; output 'X vessels visible, masking risk elevated, total activity not inferable'.",
    "- BarentsWatch outputs (Norwegian waters) and Russian-waters AIS outputs must never be merged into one confidence class.",
    "- Russian administrative statistics (Rosstat population, NSR cargo totals) are low-frequency truth anchors for trends, not real-time inputs.",
    "- Environment grids (CMEMS, MET Norway) still cover Russian waters because they are satellite/model based, but in-situ contribution from the Russian side is structurally reduced: carry an `in_situ_contribution: russia_gap` label.",
  );
  lines.push("");

  h(2, "Streams vs archives");
  p("Streams are polled or subscribed by agents and never bulk-stored; archives are ingested in batches and served from PostGIS or object storage. The registry field `role` encodes this: `stream`, `archive`, `reference`, `operational`.");
  p(table(["Role", "Count", "Sources"], counts(s, "role").map(([role, n]) => [
    role, n, s.filter((x) => x.role === role).map((x) => x.id).join(", "),
  ])));

  h(2, "Access and licence registers");
  p(table(["Access", "Count"], counts(s, "access")));
  p(table(["Licence class", "Count"], counts(s, "licence_class")));
  p(table(["Russia coverage", "Count"], counts(s, "russia")));
  p(table(["Status", "Count"], counts(s, "status")));
  p("`open` = anonymous download; `registration` = free key/account; `application` = review process; `paid` = commercial access; `restricted` = practically closed to outsiders.");

  h(2, "Sources by category");
  for (const cat of CATEGORIES) {
    const rows = byCategory(s, cat);
    if (!rows.length) continue;
    h(3, cat);
    p(table(
      ["ID", "Source", "Access", "Update", "Russia", "Status"],
      rows.map((x) => [x.id, x.name, x.access, x.update, x.russia, x.status]),
    ));
  }

  h(2, "Source details");
  for (const cat of CATEGORIES) {
    const rows = byCategory(s, cat);
    if (!rows.length) continue;
    h(3, cat);
    for (const x of rows) {
      lines.push(`#### ${x.name} (\`${x.id}\`)`);
      lines.push("");
      lines.push(`- Provider: ${x.provider}`);
      lines.push(`- Countries: ${x.countries.join(", ")}`);
      lines.push(`- URL: <${x.url}>`);
      lines.push(`- Access: ${x.access} · Licence: ${x.licence} (${x.licence_class})`);
      lines.push(`- Protocols: ${x.protocols.join(", ")}`);
      lines.push(`- Formats: ${x.formats.join(", ")}`);
      if (x.crs && x.crs.length) lines.push(`- CRS: ${x.crs.join(", ")}`);
      lines.push(`- Update: ${x.update} · Role: ${x.role} · Russia: ${x.russia} · Status: ${x.status} · Confidence: ${x.confidence}/100`);
      lines.push(`- Notes: ${x.notes}`);
      lines.push("");
    }
  }

  h(2, "Licence register");
  p(table(
    ["ID", "Licence", "Class", "Access"],
    s.map((x) => [x.id, x.licence, x.licence_class, x.access]),
  ));

  h(2, "Ingestion architecture");
  lines.push(
    "- **Discovery**: Arctic SDI catalogue, Arctic Data Center, Arctic Council archive, Copernicus and EUMETSAT catalogues, STAC endpoints.",
    "- **Translation**: GDAL/OGR for NetCDF, GeoTIFF, Shapefile, GeoPackage, SIGRID-3 and S-100 HDF5; xarray for OPeNDAP subsetting.",
    "- **Storage and serving**: PostGIS with EPSG:3996 and EPSG:3575 reference rings, object storage for raw archives, THREDDS/OPeNDAP for NetCDF passthrough, Oskari or MapLibre/OpenFreeMap for display.",
    "- **Streams**: BarentsWatch AIS (OIDC), MET Norway THREDDS, Copernicus Marine data-store, NASA GIBS WMTS for imagery.",
    "- **Agent state**: per-source `last_ok_at`, `http_code`, `data_version`, `governance_status`, `institutional_participation`, `administrative_disclosure`, `ais_masking_risk`. Freshness is a first-class signal, not an assumption.",
  );
  lines.push("");

  h(2, "First sprint (priority order)");
  lines.push(
    "1. `arctic-sdi` basemap mirror + national WMS fallback (no SLA dependency).",
    "2. `ibcao` 400 m grid as the routing baseline, 100 m for port approaches.",
    "3. `met-no-thredds` + `cmems-arctic` as the ice/ocean stream pair.",
    "4. `barentswatch-ais` as the primary live AIS stream; `aisstream` as fallback.",
    "5. `astd` application filed in parallel (28-day clock); `nsr-statistics` + `rosstat-arctic` as interim anchors.",
    "6. `amatii` + `hdx-osm-arctic` + `atl-atlas` as the infrastructure skeleton.",
    "7. `amap` + `caff-abds` for regulatory and environmental boundaries.",
    "8. `ghsl-arctic` + `nordregio-ahdr` + `rosstat-arctic` for the population exposure layer.",
  );
  lines.push("");

  h(2, "For international AI agents");
  p("The registry is the contribution contract for the GIS layer. An agent can: (a) read this file and pick a source with `access: open`; (b) check its `russia` and `status` fields before drawing conclusions; (c) propose a new source by adding an entry with a real URL, licence and confidence; (d) run `node scripts/arctic-gis-sources.mjs --check` locally before opening a pull request. One source, one claim, one citation: that is the win-win unit of work.");

  return lines.join("\n");
}

async function checkUrls(reg, timeoutMs) {
  const limit = Number(flag("--limit", 0)) || reg.sources.length;
  const targets = reg.sources.slice(0, limit);
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < targets.length) {
      const s = targets[next++];
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      let code = 0;
      let note = "";
      try {
        const res = await fetch(s.url, {
          method: "GET",
          redirect: "follow",
          signal: ctrl.signal,
          headers: { "user-agent": "ArcticTradeLanes-GIS-registry/1 (+https://arctictradelanes.com)" },
        });
        code = res.status;
        try { await res.body?.cancel(); } catch {}
      } catch (err) {
        note = err.name === "AbortError" ? "timeout" : String(err.message || err);
      } finally {
        clearTimeout(timer);
      }
      const verdict = code >= 200 && code < 400 ? "OK"
        : [401, 403, 405, 429].includes(code) ? "REACHABLE"
        : [404, 410].includes(code) ? "DEAD"
        : "WARN";
      results.push({ id: s.id, url: s.url, code, verdict, note });
      process.stderr.write(`${verdict.padEnd(9)} ${String(code || "-").padEnd(4)} ${s.id}${note ? ` (${note})` : ""}\n`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, targets.length) }, worker));
  const summary = counts(results.map((r) => ({ ...r, key: r.verdict })), "key");
  console.log(`\nURL probe: ${results.length} checked, ${summary.map(([k, n]) => `${k} ${n}`).join(", ")}`);
  const dead = results.filter((r) => r.verdict === "DEAD");
  for (const d of dead) console.log(`DEAD: ${d.id} ${d.url}`);
  return dead.length === 0;
}

const reg = load();

if (has("--docs")) {
  const errors = validate(reg);
  if (errors.length) {
    for (const e of errors) console.error(`FAIL ${e}`);
    process.exit(1);
  }
  const out = flag("--out", DOCS);
  writeFileSync(out, generateDocs(reg), "utf8");
  console.log(`wrote ${out} (${reg.sources.length} sources)`);
} else if (has("--check-urls")) {
  const ok = await checkUrls(reg, Number(flag("--timeout", 15000)));
  process.exit(ok ? 0 : 1);
} else if (has("--list")) {
  for (const s of reg.sources) console.log(`${s.id}\t${s.category}\t${s.access}\t${s.russia}\t${s.url}`);
} else if (has("--stats")) {
  console.log(`sources: ${reg.sources.length} (${reg.updated})`);
  for (const key of ["category", "access", "role", "russia", "status", "licence_class"]) {
    console.log(`\n${key}:`);
    for (const [v, n] of counts(reg.sources, key)) console.log(`  ${String(v).padEnd(22)} ${n}`);
  }
} else {
  const errors = validate(reg);
  if (errors.length) {
    for (const e of errors) console.error(`FAIL ${e}`);
    process.exit(1);
  }
  console.log(`OK ${reg.sources.length} sources across ${new Set(reg.sources.map((s) => s.category)).size} categories (${reg.updated})`);
}
