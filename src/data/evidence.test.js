import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { BOX, CASE, PAINTING, THINGS } from "./evidence";
import { ROOMS } from "./light";

const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
const inside = ([x, y], [l, t, r, b]) => x >= l && x <= r && y >= t && y <= b;

describe("the Evidence Room", () => {
  it("has its painting, and a light copy of all of it", () => {
    expect(existsSync(new URL(`../../public/${PAINTING.image}`, import.meta.url))).toBe(true);
    expect(ROOMS).toContainEqual({ image: PAINTING.image });
  });

  it("keeps everything there is to look at inside the painting, each with its own few words", () => {
    for (const { id, name, at, note, says } of THINGS) {
      const [l, t, r, b] = at;
      expect(l >= 0 && t >= 0 && r <= PAINTING.width && b <= PAINTING.height && r - l >= 80 && b - t >= 44, id).toBe(true);
      expect(inside(note, [l - 8, t, r + 8, b]), id).toBe(true);
      expect(name, id).toMatch(/^The /);
      // a slip of paper, not a letter
      expect(says.length, id).toBeLessThan(90);
      expect(says, id).toMatch(/[.!?]$/);
    }
    expect(new Set(THINGS.map((t) => t.id)).size).toBe(THINGS.length);
    expect(new Set(THINGS.map((t) => t.says)).size).toBe(THINGS.length);
  });

  it("puts nothing on top of the box", () => {
    const [l, t, r, b] = BOX.at, middle = [(l + r) / 2, (t + b) / 2];
    for (const { id, at } of THINGS) expect(inside(middle, at), id).toBe(false);
  });

  it("leads only to pages that exist", () => {
    for (const { way } of THINGS) if (way) expect(app).toContain(`path="${way.to}"`);
  });

  it("announces the case by its name, and keeps the box sealed", () => {
    expect(CASE.name).toBe("Bloom of Silence");
    expect(CASE.sealed).toMatch(/^Sealed/);
    expect(new Set([CASE.sealed, ...CASE.pressed]).size).toBe(CASE.pressed.length + 1);
  });
});
