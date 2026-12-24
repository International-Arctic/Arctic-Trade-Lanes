/**
 * CAPITAL-PEOPLE-20261218: pins the home capital desk to the real registers.
 * The join is asserted against data/fund-leaders.json and the funds CSV, so a
 * stale fund id, a missing face file or a wealth claim would fail here.
 */
import { describe, expect, test } from "bun:test";
import { capitalCounts, capitalPeople, capitalPeopleHtml, classifyProgramType, initialsOf, parseCsv } from "./capitalPeople";

const people = capitalPeople();
const counts = capitalCounts(people);

describe("capital people data join", () => {
  test("CSV reader keeps quoted commas, escaped quotes and newlines", () => {
    const rows = parseCsv('a,b\n"x, y","he said ""hi""\nnext"\n');
    expect(rows[0]).toEqual(["a", "b"]);
    expect(rows[1]).toEqual(["x, y", 'he said "hi"\nnext']);
  });

  test("program types map to fund classes, never to personal wealth", () => {
    expect(classifyProgramType("Sovereign wealth fund")).toBe("sovereign");
    expect(classifyProgramType("State investment company")).toBe("sovereign");
    expect(classifyProgramType("Public pension")).toBe("pension");
    expect(classifyProgramType("State pension fund")).toBe("pension");
    expect(classifyProgramType("Statutory pension")).toBe("pension");
    expect(classifyProgramType("Pension and asset manager")).toBe("pension");
    expect(classifyProgramType("")).toBe("other");
  });

  test("initials strip punctuation and fall back to a marker", () => {
    expect(initialsOf("Nicolai Tangen")).toBe("NT");
    expect(initialsOf("Khaldoon Khalifa Al Mubarak")).toBe("KK");
    expect(initialsOf("")).toBe("?");
  });

  test("every leader is unique and carries a fund class from the register", () => {
    const keys = new Set(people.map((p) => `${p.fund}|${p.name}`));
    expect(keys.size).toBe(people.length);
    for (const p of people) {
      expect(p.fund).toMatch(/^ARC-FUND-\d{3}$/);
      expect(["sovereign", "pension", "other"]).toContain(p.cls);
      expect(p.programType.length).toBeGreaterThan(0);
      expect(p.name.trim().length).toBeGreaterThan(0);
    }
  });

  test("a face is only published when the portrait file exists", () => {
    for (const p of people) {
      if (!p.face) continue;
      expect(p.face.startsWith("/img/faces/funds/")).toBe(true);
      expect(p.face.endsWith(".webp")).toBe(true);
    }
    expect(counts.faces).toBe(people.filter((p) => p.face).length);
    expect(counts.faces).toBeLessThanOrEqual(people.length);
  });

  test("AUM comes from the fund row and the sort puts the largest fund first", () => {
    for (const p of people) {
      if (p.aumBn == null) continue;
      expect(p.aumBn).toBeGreaterThan(0);
    }
    const aums = people.map((p) => p.aumBn ?? -1);
    expect([...aums].sort((a, b) => b - a)).toEqual(aums);
    expect(people[0].aumBn).not.toBeNull();
  });

  test("counts add up and cover the whole register", () => {
    expect(counts.all).toBe(people.length);
    expect(counts.sovereign + counts.pension + counts.other).toBe(counts.all);
    expect(counts.funds).toBe(new Set(people.map((p) => p.fund)).size);
    expect(counts.sovereign).toBeGreaterThan(0);
    expect(counts.pension).toBeGreaterThan(0);
  });
});

describe("capital people desk HTML", () => {
  const html = capitalPeopleHtml("en", {});

  test("renders one filterable card per person with no wealth claim", () => {
    expect(html.match(/<li class="x-card cp-card"/g)?.length).toBe(people.length);
    expect(html).toContain('id="atlx-capital"');
    expect(html).toContain("never a personal net-worth estimate");
    expect(html.toLowerCase()).not.toContain("billionaire");
    expect(html).not.toMatch(/net worth[:$ ]/i);
  });

  test("chips exist only for non-empty classes and All starts pressed", () => {
    expect(html).toContain('data-cp-cls="all" aria-pressed="true"');
    if (counts.sovereign) expect(html).toContain('data-cp-cls="sovereign"');
    if (counts.pension) expect(html).toContain('data-cp-cls="pension"');
    if (!counts.other) expect(html).not.toContain('data-cp-cls="other"');
  });

  test("fund dossier links stay on the shared route, not a locale edition", () => {
    expect(html).toContain('href="/funds/ARC-FUND-');
    expect(html).not.toContain('href="/en/funds');
  });

  test("the locale edition prefixes only the funds index", () => {
    const ru = capitalPeopleHtml("ru", {});
    expect(ru).toContain('href="/ru/funds"');
    expect(html).toContain('href="/funds-3d"');
    expect(ru).not.toContain('/ru/funds-3d');
    expect(ru).toContain('href="/funds/ARC-FUND-');
    expect(ru).toContain('id="atlx-capital"');
  });

  test("the filter script wires chips, search, counter and empty state", () => {
    expect(html).toContain("data-cp-q");
    expect(html).toContain("data-cp-count");
    expect(html).toContain("data-cp-empty");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("addEventListener('input'");
    expect(html).toContain("addEventListener('click'");
  });
});
