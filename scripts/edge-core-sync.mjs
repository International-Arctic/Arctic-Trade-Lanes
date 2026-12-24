#!/usr/bin/env node
// Keeps public/edge/edge-core.mjs byte-identical across the repos that serve it.
// ArcticTradeLanes is canonical here; UnicornsMap mirrors it. The edge core is
// plain ESM with no imports, so the two copies must never drift.
//
// Usage:
//   node scripts/edge-core-sync.mjs            # compare, exit 1 on drift
//   node scripts/edge-core-sync.mjs --sync     # copy the canonical copy to the peer
//   node scripts/edge-core-sync.mjs --pull     # take the peer's copy (deliberate direction flip)
//   node scripts/edge-core-sync.mjs --peer PATH
// A missing peer is a skip (exit 0), so this is safe in a single-repo CI checkout.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1] ?? null; };
const flag = (name) => args.includes(name);

const local = resolve(opt("--local") || "public/edge/edge-core.mjs");
const peer = resolve(opt("--peer") || "/home/workspace/unicornsmap-com/public/edge/edge-core.mjs");
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

if (!existsSync(local)) { console.error(`missing local copy: ${local}`); process.exit(2); }
if (!existsSync(peer)) { console.log(`peer not present (${peer}) -- skip`); process.exit(0); }

const a = sha(local), b = sha(peer);
if (a === b) { console.log(`edge-core in sync: ${a}`); process.exit(0); }

if (flag("--sync")) { writeFileSync(peer, readFileSync(local)); console.log(`copied ${local} -> ${peer} (${a})`); process.exit(0); }
if (flag("--pull")) { writeFileSync(local, readFileSync(peer)); console.log(`copied ${peer} -> ${local} (${b})`); process.exit(0); }

console.error(`edge-core DRIFT\n  local ${local}  ${a}\n  peer  ${peer}  ${b}\nRun with --sync (canonical -> peer) or --pull (peer -> canonical).`);
process.exit(1);
