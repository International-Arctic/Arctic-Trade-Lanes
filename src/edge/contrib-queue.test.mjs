import { describe, expect, test } from "bun:test";
import {
  PENDING_CAP,
  linkLabel,
  mergeTotals,
  pacingFor,
  pendingDrop,
  pendingOrder,
  pendingPush,
} from "../../public/edge/edge-contrib-queue.mjs";

describe("pending queue", () => {
  test("a result is kept and a retry replaces the old copy", () => {
    let q = pendingPush([], { task_id: "t1", output: { a: 1 } });
    q = pendingPush(q, { task_id: "t2", output: { b: 2 } });
    q = pendingPush(q, { task_id: "t1", output: { a: 3 } });
    expect(q.length).toBe(2);
    expect(q.find((x) => x.task_id === "t1").output).toEqual({ a: 3 });
  });

  test("garbage in, empty queue out; the cap drops the oldest", () => {
    expect(pendingPush(null, { task_id: "x" })).toEqual([{ task_id: "x", at: expect.any(Number) }]);
    expect(pendingPush([{ task_id: "x" }], null)).toEqual([{ task_id: "x" }]);
    let q = [];
    for (let i = 0; i < 5; i++) q = pendingPush(q, { task_id: `t${i}`, at: i + 1 }, 3);
    expect(q.map((x) => x.task_id)).toEqual(["t2", "t3", "t4"]);
    expect(PENDING_CAP).toBeGreaterThan(0);
  });

  test("sent results are dropped, the rest survive", () => {
    const q = [{ task_id: "a" }, { task_id: "b" }, { task_id: "c" }];
    expect(pendingDrop(q, ["a", "c"]).map((x) => x.task_id)).toEqual(["b"]);
    expect(pendingDrop(q, "b").map((x) => x.task_id)).toEqual(["a", "c"]);
    expect(pendingDrop(null, ["a"])).toEqual([]);
  });

  test("flush order is oldest first", () => {
    const q = [{ task_id: "b", at: 20 }, { task_id: "a", at: 10 }, { task_id: "c" }];
    expect(pendingOrder(q).map((x) => x.task_id)).toEqual(["c", "a", "b"]);
  });
});

describe("link-aware pacing", () => {
  test("4G and 5G run at full speed", () => {
    for (const et of ["4g", "5g", ""]) {
      const p = pacingFor({ effectiveType: et });
      expect(p.delayMs).toBe(400);
      expect(p.skipAboveBytes).toBe(Infinity);
    }
  });

  test("3G slows down and skips only large jobs; 2G is stricter", () => {
    const g3 = pacingFor({ effectiveType: "3g" });
    const g2 = pacingFor({ effectiveType: "2g" });
    expect(g3.delayMs).toBe(1200);
    expect(g3.skipAboveBytes).toBe(512 * 1024);
    expect(g2.delayMs).toBe(4000);
    expect(g2.skipAboveBytes).toBe(128 * 1024);
    expect(g2.skipAboveBytes).toBeLessThan(g3.skipAboveBytes);
    expect(pacingFor({ effectiveType: "slow-2g" }).skipAboveBytes).toBe(128 * 1024);
  });

  test("save-data throttles a metered link but not wifi/ethernet", () => {
    expect(pacingFor({ effectiveType: "4g", saveData: true, type: "cellular" })).toMatchObject({ delayMs: 4000, skipAboveBytes: 256 * 1024 });
    expect(pacingFor({ effectiveType: "2g", saveData: true, type: "cellular" }).skipAboveBytes).toBe(128 * 1024);
    expect(pacingFor({ effectiveType: "4g", saveData: true, type: "wifi" }).delayMs).toBe(400);
  });

  test("offline never runs a job", () => {
    const p = pacingFor({ online: false, effectiveType: "5g" });
    expect(p.skipAboveBytes).toBe(0);
    expect(p.why).toContain("offline");
  });

  test("satellite latency paces on round-trip time, never on a provider name", () => {
    expect(pacingFor({ effectiveType: "4g", rtt: 50 })).toMatchObject({ delayMs: 400, skipAboveBytes: Infinity });
    expect(pacingFor({ effectiveType: "4g", rtt: 150 })).toMatchObject({ delayMs: 1000, skipAboveBytes: 512 * 1024 });
    const geo = pacingFor({ effectiveType: "4g", rtt: 620 });
    expect(geo).toMatchObject({ delayMs: 3000, skipAboveBytes: 256 * 1024 });
    expect(JSON.stringify(geo)).not.toMatch(/starlink|kuiper|oneweb|viasat|inmarsat/i);
    /* A strict 2G reading still wins over a high RTT: the smaller budget is safer. */
    expect(pacingFor({ effectiveType: "2g", rtt: 620 }).skipAboveBytes).toBe(128 * 1024);
  });
});

describe("cross-tab totals and link label", () => {
  test("totals merge by maximum, never by sum", () => {
    expect(mergeTotals({ tasks: 5, bytes: 100, credits: 9 }, { tasks: 7, bytes: 50, credits: 12 })).toEqual({ tasks: 7, bytes: 100, credits: 12 });
    expect(mergeTotals({ tasks: 1 }, { tasks: -3 })).toEqual({ tasks: 1 });
    expect(mergeTotals({}, { tasks: 2 })).toEqual({ tasks: 2 });
  });

  test("the label reads the link, not the hardware", () => {
    expect(linkLabel({ effectiveType: "3g", downlink: 1.5, rtt: 300 })).toBe("3G · 1.5 Mbps · 300 ms");
    expect(linkLabel({ online: false })).toBe("offline");
    expect(linkLabel({ saveData: true })).toBe("ONLINE · save-data");
  });
});
