import { describe, expect, it } from "vitest";
import { SIZE, within } from "./pictures";
import { between, holding, magnify } from "./views";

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

describe("the lens", () => {
  const view = [760, 520, 1 / 1024], aspect = 2.1;
  // which spot of the painting lies at c, a place on the stage from 0 to 1, counted from below
  const at = ([x, y, k], [cx, cy]) => [x + ((cx - 0.5) * aspect) / k, y - (cy - 0.5) / k];

  it("shows, closer, what is behind the middle of its glass", () => {
    const c = [0.63, 0.7], near = magnify(view, c, 1.9, aspect);
    expect(at(near, c)[0]).toBeCloseTo(at(view, c)[0]);
    expect(at(near, c)[1]).toBeCloseTo(at(view, c)[1]);
    expect(near[2]).toBeCloseTo(view[2] * 1.9);
  });
  it("can hold any spot of a scene in its middle", () => {
    const c = [0.3, 0.25], v = holding([840, 640], c, 0.9 / 1024, aspect);
    expect(at(v, c)[0]).toBeCloseTo(840);
    expect(at(v, c)[1]).toBeCloseTo(640);
  });
  it("does the same where a picture counts its height upwards", () => {
    const c = [0.63, 0.7], up = [0.4, 0.1, 1.2], spot = ([x, y, k]) => [x + ((c[0] - 0.5) * aspect) / k, y + (c[1] - 0.5) / k], near = magnify(up, c, 1.9, aspect, 1);
    spot(near).forEach((x, i) => expect(x).toBeCloseTo(spot(up)[i]));
    spot(holding([0.7, -0.2], c, 3, aspect, 1)).forEach((x, i) => expect(x).toBeCloseTo([0.7, -0.2][i]));
  });
  it("goes from the one to the other without a jerk, and arrives", () => {
    const a = holding([840, 640], [0.3, 0.25], 0.9 / 1024, aspect), b = [978, 500, 1.5 / 1024];
    between(a, b, 0).forEach((x, i) => expect(x).toBeCloseTo(a[i]));
    between(a, b, 1).forEach((x, i) => expect(x).toBeCloseTo(b[i]));
    let last = a;
    for (let t = 0.02; t <= 1; t += 0.02) {
      const v = between(a, b, t);
      expect(Math.abs(v[0] - last[0])).toBeLessThan(Math.abs(b[0] - a[0]) / 12);
      last = v;
    }
    between([1, 2, 0.001], [5, 6, 0.001], 0.5).forEach((x, i) => expect(x).toBeCloseTo([3, 4, 0.001][i]));
  });
});
