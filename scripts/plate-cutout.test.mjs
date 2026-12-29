import { describe, expect, it } from "vitest";
import { cutOut, LOOSE } from "./plate-cutout.mjs";
import { rgbToLab } from "../plates-src/shiny.mjs";

// A little plate: on the left a white petal with an ink line that has a hair's gap in it,
// on the right a loop of stem with paper inside, under both a soft shadow.
const W = 200, H = 150, INK = [60, 40, 25], GREEN = [90, 150, 70];
const from = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);
function painted() {
  const px = Buffer.alloc(W * H * 4, 255), old = { w: W, h: H, alpha: new Uint8Array(W * H), own: new Float32Array(W * H * 3) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, petal = from(x, y, 60, 60), loop = from(x, y, 145, 60);
    let c = null;
    if (petal <= 32) c = petal > 29 && !(y === 60 && x < 60) ? INK : [255, 253, 250];
    else if (loop <= 32 && loop > 20) c = loop > 29 || loop < 23 ? INK : GREEN;
    if (c) {
      old.alpha[i] = 255;
      old.own.set(rgbToLab(c), i * 3);
    } else if (y > 100 && y < 140 && x > 20 && x < 180) {
      const dark = 0.4 * Math.sin((Math.PI * (y - 100)) / 40) * Math.sin((Math.PI * (x - 20)) / 160);
      c = [255 * (1 - dark * 0.9), 255 * (1 - dark * 0.95), 255 * (1 - dark)];
      old.alpha[i] = 200 * dark;
    }
    if (c) for (let k = 0; k < 3; k++) px[i * 4 + k] = c[k];
  }
  return cutOut(px, W, H, old, (x, y) => [x, y]);
}

describe("a plate cut out of its paper", () => {
  const out = painted(), at = (x, y) => [...out.subarray((y * W + x) * 4, (y * W + x) * 4 + 4)];

  it("keeps a white petal solid and white, gap in its line or not", () => {
    for (const [x, y] of [[60, 60], [45, 50], [80, 75], [34, 60]]) expect(at(x, y)).toEqual([255, 253, 250, 255]);
  });
  it("lets the paper go, also where a stem closes round it", () => {
    for (const [x, y] of [[5, 5], [102, 60], [145, 60], [150, 50], [195, 145]]) expect(at(x, y)[3]).toBe(0);
  });
  it("leaves the stem and the ink solid", () => {
    expect(at(145, 34)).toEqual([...GREEN, 255]);
    expect(at(60, 30)).toEqual([...INK, 255]);
  });
  it("leaves the shadow as thin as it is", () => {
    const [dark, faint] = [at(100, 120)[3], at(100, 106)[3]];
    expect(dark).toBeGreaterThan(80);
    expect(dark).toBeLessThan(120);
    expect(faint).toBeLessThan(dark);
    for (let y = 101; y < 139; y++) expect(Math.abs(at(100, y)[3] - at(100, y + 1)[3])).toBeLessThan(14);
  });
  it("marks what has no line within the plate", () => {
    for (const [l, t, r, b] of Object.values(LOOSE).flat()) expect(l >= 0 && t >= 0 && r <= 1500 && b <= 1125 && l < r && t < b).toBe(true);
  });
});
