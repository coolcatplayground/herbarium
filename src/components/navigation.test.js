import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { HABITATS } from "../data/habitatMap";
import graftingCases from "../data/graftingCases";

const pub = (p) => existsSync(new URL(`../../public/${p}`, import.meta.url));
const source = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

// The bar shows pictures it doesn't check for, and a missing one is only a dark
// square that nobody reports.
describe("the bar across the top", () => {
  it("has a picture for every room it opens a window onto", () => {
    const rooms = [...source("./NavHeader.jsx").matchAll(/room: "([\w-]+)"/g)].map((m) => m[1]);
    expect(rooms).toHaveLength(6);
    for (const r of rooms) expect(pub(`rooms/peek/${r}.webp`), r).toBe(true);
  });

  it("has a medallion for every habitat", () => {
    for (const h of HABITATS) expect(pub(`habitats/peek/${h.key}.webp`), h.key).toBe(true);
  });

  it("names cases the bench really has", () => {
    const bench = source("../pages/GraftingBench.jsx");
    for (const c of Object.values(graftingCases)) {
      expect(bench, c.caseKey).toMatch(new RegExp(`\\n  ${c.caseKey}: \\{\\n[^}]*caseNumber: "${c.caseNumber}"`));
    }
  });
});

it("the frame round a habitat's banner is on the shelf", () => {
  const [, file] = source("./PictureFrame.jsx").match(/\}(frames\/[\w-]+\.webp)/);
  expect(pub(file), file).toBe(true);
});
