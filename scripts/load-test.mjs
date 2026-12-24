#!/usr/bin/env bun
/**
 * Zero-dependency load tester (2026-12-15).
 *
 * Fires N concurrent workers at one URL for a fixed duration and reports
 * throughput plus latency percentiles and status codes. Built for the ATL
 * service so a high-load check is one command, and small enough to run
 * against a laptop or a phone-hosted dev server without installing anything.
 *
 *   bun scripts/load-test.mjs --url http://localhost:51927/ --c 50 --s 10
 *   bun scripts/load-test.mjs --url http://localhost:51927/api/edge/pool.json --c 20 --s 5 --warm 3
 *
 * Options:
 *   --url    absolute URL (required; may repeat, comma-separated)
 *   --c      concurrency per URL (default 20)
 *   --s      seconds per URL (default 5)
 *   --warm   warm-up requests before measuring (default 2)
 *   --header extra request header, 'Name: value' (repeatable; e.g. the x402-payment unlock)
 *   --json   print one JSON object per URL instead of a table
 */
const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
}
const urls = args
  .flatMap((a, i) => (a === "--url" && args[i + 1] ? args[i + 1].split(",") : []))
  .filter(Boolean);
const concurrency = Math.max(1, parseInt(arg("c", "20"), 10) || 20);
const seconds = Math.max(1, parseInt(arg("s", "5"), 10) || 5);
const warm = Math.max(0, parseInt(arg("warm", "2"), 10) || 0);
const asJson = args.includes("--json");
const headers = args.flatMap((a, i) => (a === "--header" && args[i + 1] ? [args[i + 1]] : [])).reduce((h, raw) => {
  const at = raw.indexOf(":");
  if (at > 0) h[raw.slice(0, at).trim()] = raw.slice(at + 1).trim();
  return h;
}, {});

if (!urls.length) {
  console.error("usage: bun scripts/load-test.mjs --url <url[,url]> [--c 20] [--s 5] [--warm 2] [--json]");
  process.exit(2);
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[i];
}

async function one(url) {
  for (let i = 0; i < warm; i++) {
    try { await fetch(url, { headers }); } catch { /* warm-up failures show in the run */ }
  }
  const lat = [];
  const status = {};
  let bytes = 0;
  const end = performance.now() + seconds * 1000;
  async function worker() {
    while (performance.now() < end) {
      const t0 = performance.now();
      try {
        const r = await fetch(url, { headers });
        const body = await r.arrayBuffer();
        bytes += body.byteLength;
        const key = String(r.status);
        status[key] = (status[key] || 0) + 1;
      } catch {
        status.err = (status.err || 0) + 1;
      }
      lat.push(performance.now() - t0);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  lat.sort((a, b) => a - b);
  const okCount = Object.entries(status).filter(([k]) => k.startsWith("2")).reduce((n, [, v]) => n + v, 0);
  return {
    url,
    concurrency,
    seconds,
    requests: lat.length,
    ok: okCount,
    rps: Number((lat.length / seconds).toFixed(1)),
    mbps: Number((bytes / 1048576 / seconds).toFixed(2)),
    p50: Number(pct(lat, 50).toFixed(1)),
    p90: Number(pct(lat, 90).toFixed(1)),
    p95: Number(pct(lat, 95).toFixed(1)),
    p99: Number(pct(lat, 99).toFixed(1)),
    max: Number((lat[lat.length - 1] || 0).toFixed(1)),
    status,
  };
}

for (const url of urls) {
  const r = await one(url);
  if (asJson) {
    console.log(JSON.stringify(r));
  } else {
    console.log(`\n${r.url}  (c=${r.concurrency}, ${r.seconds}s)`);
    console.log(`  ${r.rps} req/s · ${r.requests} requests · ${r.ok} ok · ${r.mbps} MB/s`);
    console.log(`  p50 ${r.p50} ms · p90 ${r.p90} ms · p95 ${r.p95} ms · p99 ${r.p99} ms · max ${r.max} ms`);
    console.log(`  status ${JSON.stringify(r.status)}`);
  }
}
