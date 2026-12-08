#!/usr/bin/env node
/**
 * Field-notes moderation CLI for the homepage contribution queue (2026-12-08).
 *
 *   node scripts/moderate-intake.mjs list [--all]     pending (default) or every submission
 *   node scripts/moderate-intake.mjs show <id>         one submission, contact redacted
 *   node scripts/moderate-intake.mjs approve <id>      publish it on the public wall
 *   node scripts/moderate-intake.mjs reject <id>       keep it private forever
 *   node scripts/moderate-intake.mjs export            rebuild public/data/field-notes.json
 *
 * <id> may be any unique prefix of the submission UUID. Decisions are stored in
 * a sidecar (moderation.json) -- the intake NDJSON is never rewritten. The public
 * export whitelists fields: contact, IP hash and user agent never leave this box.
 */
import fs from "node:fs";
import path from "node:path";

const DIR = process.env.ATL_INTAKE_DIR || "/home/workspace/ArcticTradeLanes.com/_private-intake";
const SRC = path.join(DIR, "contributions.ndjson");
const MOD = path.join(DIR, "moderation.json");
const OUT = process.env.ATL_FIELD_NOTES_OUT || new URL("../public/data/field-notes.json", import.meta.url).pathname;
const MAX_PUBLIC = 200;

const readRows = () =>
  fs.existsSync(SRC)
    ? fs.readFileSync(SRC, "utf8").split("\n").filter(Boolean).map((l, i) => { try { return JSON.parse(l); } catch { return { id: `bad-${i}`, _bad: true }; } })
    : [];
const readMod = () => { try { return JSON.parse(fs.readFileSync(MOD, "utf8")); } catch { return {}; } };
const writeMod = (m) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(MOD, JSON.stringify(m, null, 2) + "\n", { mode: 0o600 }); };

function find(rows, prefix) {
  if (!prefix) return null;
  const hits = rows.filter((r) => String(r.id || "").startsWith(prefix));
  if (hits.length > 1) { console.error(`ambiguous id prefix ${prefix}: ${hits.length} matches`); process.exit(2); }
  return hits[0] || null;
}
const oneLine = (s, n = 90) => { const v = String(s || "").replace(/\s+/g, " ").trim(); return v.length > n ? v.slice(0, n - 1) + "…" : v; };

function exportPublic() {
  const mod = readMod();
  const notes = readRows()
    .filter((r) => !r._bad && !r.test && mod[r.id]?.status === "approved" && r.publish === true)
    .map((r) => ({
      id: r.id,
      type: ["business", "event", "port", "correction"].includes(r.type) ? r.type : "business",
      name: String(r.name || "").slice(0, 160),
      details: String(r.details || "").slice(0, 2000),
      ...(r.url ? { url: String(r.url).slice(0, 500) } : {}),
      ...(r.location ? { location: String(r.location).slice(0, 160) } : {}),
      ...(r.date ? { date: String(r.date).slice(0, 10) } : {}),
      lang: String(r.lang || "en").slice(0, 5),
      ...(r.credit ? { credit: String(r.credit).slice(0, 80) } : {}),
      submittedAt: r.ts || undefined,
      approvedAt: mod[r.id].at,
    }))
    .filter((n) => n.name && n.details)
    .sort((a, b) => String(b.approvedAt).localeCompare(String(a.approvedAt)))
    .slice(0, MAX_PUBLIC);
  const body = { updated: notes[0]?.approvedAt || null, count: notes.length, notes };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(body, null, 2) + "\n");
  console.log(`exported ${notes.length} note(s) -> ${OUT}`);
}

const [cmd, arg] = process.argv.slice(2);
const rows = readRows();
const mod = readMod();

if (cmd === "list" || !cmd) {
  const all = process.argv.includes("--all");
  const shown = rows.filter((r) => all || !mod[r.id]);
  console.log(`${shown.length} ${all ? "total" : "pending"} submission(s)  [${DIR}]`);
  for (const r of shown) {
    console.log(`${String(r.id).slice(0, 8)}  ${(mod[r.id]?.status || r.status || "pending").padEnd(8)}  ${(r.publish === true ? "PUB" : "---").padEnd(3)} ${String(r.type).padEnd(10)} ${String(r.lang || "en").padEnd(2)}  ${String(r.ts || "").slice(0, 10)}  ${oneLine(r.name, 48)}  ${oneLine(r.details, 60)}`);
  }
} else if (cmd === "show") {
  const r = find(rows, arg);
  if (!r) { console.error(`no submission ${arg}`); process.exit(1); }
  const { contact, ipHash, ua, ...safe } = r;
  console.log(JSON.stringify({ ...safe, contact: contact ? "«redacted»" : undefined, status: mod[r.id]?.status || r.status }, null, 2));
} else if (cmd === "approve" || cmd === "reject") {
  const r = find(rows, arg);
  if (!r) { console.error(`no submission ${arg}`); process.exit(1); }
  mod[r.id] = { status: cmd === "approve" ? "approved" : "rejected", at: new Date().toISOString(), by: "cli" };
  writeMod(mod);
  console.log(`${cmd}d ${String(r.id).slice(0, 8)} (${r.type}) ${oneLine(r.name, 60)}`);
  if (cmd === "approve") exportPublic();
} else if (cmd === "export") {
  exportPublic();
} else {
  console.error("usage: moderate-intake.mjs list [--all] | show <id> | approve <id> | reject <id> | export");
  process.exit(2);
}
