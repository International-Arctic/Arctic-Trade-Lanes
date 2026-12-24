import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fundLeaders, leadersAsOf, leadersFor, leadersJson } from "./leaders";

const CSV = readFileSync(new URL("../../dataset/arctic_pension_sovereign_funds.csv", import.meta.url), "utf8")
  .split(/\r?\n/)
  .slice(1)
  .filter(Boolean)
  .map((line) => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || [];
    return { id: cells[0]?.replace(/,$/, "").replace(/^"|"$/g, ""), lat: Number(cells[4]?.replace(/,$/, "")), lng: Number(cells[5]?.replace(/,$/, "")) };
  });

describe("fund leadership pins", () => {
  test("every pin names a mapped fund at its published headquarters", () => {
    const byId = new Map(CSV.map((r) => [r.id, r]));
    expect(fundLeaders().length).toBeGreaterThan(0);
    for (const l of fundLeaders()) {
      expect(byId.has(l.fund)).toBe(true);
      expect(l.name.trim().length).toBeGreaterThan(1);
      expect(l.title.trim().length).toBeGreaterThan(1);
      expect(l.lat).toBe(byId.get(l.fund)!.lat);
      expect(l.lng).toBe(byId.get(l.fund)!.lng);
    }
  });

  test("no contact or private field is carried", () => {
    const keys = new Set(fundLeaders().flatMap((l) => Object.keys(l)));
    for (const banned of ["email", "phone", "address", "birth", "personal"]) expect(keys.has(banned)).toBe(false);
  });

  test("lookup by fund and the machine view agree with the file", () => {
    const ids = [...new Set(fundLeaders().map((l) => l.fund))];
    expect(ids.length).toBe(48);
    for (const id of ids) expect(leadersFor(id)).toEqual(fundLeaders().filter((l) => l.fund === id));
    expect(leadersFor("ARC-FUND-999")).toEqual([]);
    const j = leadersJson();
    expect(j.schema).toBe("atl-fund-leaders/1");
    expect(j.count).toBe(fundLeaders().length);
    expect(j.as_of).toBe(leadersAsOf());
  });
});
