/**
 * EDGE-UX-20261218: pins the device-class layer every funds page carries.
 * The register must stay readable on a phone at 390px, on a handheld in
 * landscape, on a TV wall, on paper and offline -- without JavaScript.
 */
import { describe, expect, test } from "bun:test";
import { FUNDS_EDGE_HEAD, edgeCss, fundsEdgeBoot } from "./edgeUx";
import { fundPage, fundsPage } from "../pages/fundsMap";

const css = edgeCss();

describe("funds device-class layer", () => {
  test("carries one block per device class", () => {
    for (const block of [
      "@media (max-width:600px)",
      "@media (pointer:coarse)",
      "@media (min-width:1600px)",
      "@media (max-height:640px) and (orientation:landscape)",
      "@media (prefers-reduced-motion:reduce)",
      "@media (prefers-contrast:more)",
      "@media print",
      "@media (min-width:601px) and (max-width:1100px)",
      "@media (min-width:2200px)",
      "@media (max-width:340px)",
      "@media (prefers-reduced-data:reduce)",
      "@media (update:slow)",
      "@media (monochrome)",
      "@supports(padding:max(0px))",
    ]) {
      expect(css).toContain(block);
    }
  });

  test("touch targets are 44px and focus is visible for remotes and keyboards", () => {
    expect(css).toMatch(/@media \(pointer:coarse\)\{[\s\S]*min-height:44px/);
    expect(css).toContain(":focus-visible{outline:3px solid");
  });

  test("the head links the manifest once and boots the offline worker", () => {
    expect(FUNDS_EDGE_HEAD.match(/rel="manifest"/g)?.length).toBe(1);
    expect(FUNDS_EDGE_HEAD).toContain('name="theme-color"');
    expect(FUNDS_EDGE_HEAD).toContain('name="color-scheme"');
    expect(fundsEdgeBoot()).toContain("/atl-edge.js");
  });

  test("the register and every fund page carry the head, the CSS and the boot exactly once", () => {
    for (const html of [fundsPage("en"), fundPage("ARC-FUND-001") || ""]) {
      expect(html.length).toBeGreaterThan(1000);
      expect(html.match(/rel="manifest"/g)?.length).toBe(1);
      expect(html.match(/\/atl-edge\.js/g)?.length).toBe(1);
      expect(html).toContain("@media (max-width:600px)");
      expect(html).toContain("@media (min-width:1600px)");
      expect(html).toContain("@media print");
    }
  });
});
