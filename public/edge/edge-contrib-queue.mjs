/**
 * Pure helpers for the /edge contribution loop (2026-12-14).
 *
 * Kept out of edge-contrib.js so they can be unit-tested in Bun without a DOM:
 *   - the offline result queue (a result earned offline is retried, never lost)
 *   - link-aware pacing (2G/3G/save-data get a slower loop and a byte budget)
 *   - cross-tab totals (tabs merge by maximum, never by sum)
 *
 * No browser globals are referenced here; edge-contrib.js passes in readings.
 */

export const PENDING_CAP = 32;

/** Insert a result into the pending queue; a retry replaces the old copy. */
export function pendingPush(queue, item, cap = PENDING_CAP) {
  const max = Number.isFinite(cap) && cap >= 1 ? Math.floor(cap) : PENDING_CAP;
  const out = Array.isArray(queue) ? queue.filter((x) => x && x.task_id) : [];
  if (!item || !item.task_id) return out;
  const next = out.filter((x) => x.task_id !== item.task_id);
  next.push({ ...item, at: Number(item.at) || Date.now() });
  while (next.length > max) next.shift();
  return next;
}

/** Remove results that were accepted by the pool. */
export function pendingDrop(queue, ids) {
  const sent = new Set(Array.isArray(ids) ? ids : ids ? [ids] : []);
  return (Array.isArray(queue) ? queue : []).filter((x) => x && !sent.has(x.task_id));
}

/** Oldest first, so a reconnect flushes in the order the work was done. */
export function pendingOrder(queue) {
  return [...(Array.isArray(queue) ? queue : [])].sort((a, b) => (Number(a?.at) || 0) - (Number(b?.at) || 0));
}

/**
 * How hard the loop may push on this link.
 *  - 4G/5G: 400 ms between jobs, no size limit
 *  - 3G: 1.2 s, skip a single job above 512 KB
 *  - 2G/slow-2G or save-data: 4 s, skip above 128-256 KB
 *  - satellite-ish latency (RTT >= 120 ms): 1 s, skip above 512 KB; a
 *    high-latency path (RTT >= 400 ms, GEO or a congested cell) gets 3 s and
 *    256 KB, because every round trip is paid twice
 *  - offline: nothing at all until `online`
 * Save-data on wifi is not throttled (the reading is a metered-link signal).
 * RTT is a hint, never an identification of the operator or orbit.
 */
export function pacingFor({ effectiveType = "", saveData = false, type = "", online = true, rtt = 0 } = {}) {
  if (online === false) return { delayMs: 4000, skipAboveBytes: 0, why: "offline: waiting for the network" };
  const et = String(effectiveType || "").toLowerCase();
  const wifi = /wifi|ethernet/.test(String(type || ""));
  if (saveData && !wifi) {
    const skipAboveBytes = et === "3g" || et === "4g" ? 256 * 1024 : 128 * 1024;
    return { delayMs: 4000, skipAboveBytes, why: "save-data: slow loop, skip large jobs" };
  }
  if (et === "slow-2g" || et === "2g") return { delayMs: 4000, skipAboveBytes: 128 * 1024, why: "2G: slow loop, small jobs only" };
  if (et === "3g") return { delayMs: 1200, skipAboveBytes: 512 * 1024, why: "3G: slower loop, medium jobs" };
  const ms = Number(rtt) || 0;
  if (ms >= 400) return { delayMs: 3000, skipAboveBytes: 256 * 1024, why: "high latency (GEO satellite or congested path): fewer, smaller jobs" };
  if (ms >= 120) return { delayMs: 1000, skipAboveBytes: 512 * 1024, why: "satellite-ish latency: slower loop, medium jobs" };
  return { delayMs: 400, skipAboveBytes: Infinity, why: "full speed" };
}

/** Merge totals across tabs: a shared counter only ever moves forward. */
export function mergeTotals(local = {}, remote = {}) {
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
  const out = {};
  for (const k of ["tasks", "bytes", "credits"]) {
    const v = Math.max(num(local?.[k]), num(remote?.[k]));
    if (v || local?.[k] !== undefined || remote?.[k] !== undefined) out[k] = v;
  }
  return out;
}

/** One-line reading of the link, for the counts row. */
export function linkLabel({ online = true, effectiveType = "", downlink = 0, rtt = 0, saveData = false } = {}) {
  if (online === false) return "offline";
  const bits = [String(effectiveType || "online").toUpperCase()];
  if (downlink) bits.push(`${downlink} Mbps`);
  if (rtt) bits.push(`${rtt} ms`);
  if (saveData) bits.push("save-data");
  return bits.join(" · ");
}
