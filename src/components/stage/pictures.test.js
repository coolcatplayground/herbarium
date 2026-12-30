import { describe, expect, it } from "vitest";
import { SIZE, within } from "./pictures";

// What a camera sees of a painting, from its upper to its lower edge.
const seen = (y, zoom, wave) => {
  const at = within(y, zoom, wave), half = SIZE[1] / 2 / zoom;
  return [at - half, at + half];
};

describe("a camera", () => {
  it("never looks past the upper or lower edge of its painting", () => {
    for (const zoom of [1, 1.03, 1.05, 1.06, 1.2, 1.5, 3]) {
      for (let y = -200; y <= SIZE[1] + 200; y += 8) {
        const [top, foot] = seen(y, zoom);
        expect(top, `${y} at ${zoom}`).toBeGreaterThanOrEqual(-1e-6);
        expect(foot, `${y} at ${zoom}`).toBeLessThanOrEqual(SIZE[1] + 1e-6);
      }
    }
  });

  it("leaves room for what the water moves", () => {
    const [top, foot] = seen(2000, 1.03, 1);
    expect(foot).toBeLessThanOrEqual(SIZE[1] - 4.2 + 1e-6);
    expect(top).toBeGreaterThan(0);
  });

  it("stays where its scene has put it, as long as it sees nothing but the painting", () => {
    expect(within(540, 1.5)).toBe(540);
    expect(within(516, 1.03, 1)).toBe(516);
  });

  it("looks at the middle when the whole height is in sight", () => {
    expect(within(528, 1)).toBe(SIZE[1] / 2);
    expect(within(528, 0.9)).toBe(SIZE[1] / 2);
  });
});
