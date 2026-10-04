import { describe, it, expect } from "vitest";
import { FRAME, GROUND, ZONES, easeInk, mount, place, splitFig, volumeFilter } from "./mount.mjs";

// Every plate is set out the same way: the frame is the case's shape, the
// specimen fills one zone left of centre, the fig. 2 a smaller one on the
// right, and both stand on one ground line. These pin that arrangement.

const room = { left: 8, right: 792, top: 208 };
const after = (p, [x0, y0, x1, y1]) => [p.tx + p.k * x0, p.ty + p.k * y0, p.tx + p.k * x1, p.ty + p.k * y1];

describe("splitting a plate at its fig. 2", () => {
  it("separates the specimen from the fig. 2, keeping the marker with the fig", () => {
    const { spec, fig } = splitFig("<a/><!-- fig. 2 --><b/>");
    expect(spec).toBe("<a/>");
    expect(fig).toBe("<!-- fig. 2 --><b/>");
  });

  it("keeps a fig. 2 closed inside the drawing as part of the composition", () => {
    const body = "<a/><!-- fig. 2 --><b/><!-- /fig. 2 --><c/>";
    expect(splitFig(body)).toEqual({ spec: body, fig: "" });
  });

  it("treats a plate with no fig. 2 as specimen throughout", () => {
    expect(splitFig("<a/>")).toEqual({ spec: "<a/>", fig: "" });
  });
});

describe("placing a part", () => {
  it("stands it on the ground line, centred in its zone", () => {
    const p = place([100, 500, 300, 700], [90, 490, 310, 712], ZONES.spec, room);
    const [x0, , x1, y1] = after(p, [100, 500, 300, 700]);
    expect(y1).toBeCloseTo(GROUND, 6);
    expect((x0 + x1) / 2).toBeCloseTo(ZONES.spec.cx, 6);
  });

  it("scales it to fill the zone by whichever side binds", () => {
    const wide = place([0, 600, 400, 700], [0, 600, 400, 700], ZONES.spec, room);
    expect(wide.k * 400).toBeCloseTo(ZONES.spec.w, 6);
    const tall = place([0, 300, 200, 700], [0, 300, 200, 700], ZONES.spec, room);
    expect(tall.k * 400).toBeCloseTo(ZONES.spec.h, 6);
  });

  it("never scales past its limits, which would change the weight of its ink", () => {
    expect(place([0, 690, 20, 700], [0, 690, 20, 700], ZONES.spec, room).k).toBe(ZONES.spec.k[1]);
    // just over the zone, and still inside the frame at the lower limit
    expect(place([0, 600, 760, 700], [0, 600, 760, 700], ZONES.spec, room).k).toBe(ZONES.spec.k[0]);
  });

  it("shrinks further rather than let a glow or a shadow leave the frame", () => {
    const p = place([200, 500, 300, 700], [-400, 480, 300, 712], ZONES.spec, room);
    expect(after(p, [-400, 480, 300, 712])[0]).toBeGreaterThanOrEqual(room.left - 1e-9);
  });
});

describe("mounting a plate", () => {
  const doc = { size: 800, view: [0, 300, 800, 300], defs: "", body: '<path fill="#4e9a44"/><!-- fig. 2 --><path fill="#6a90d8"/>' };
  const boxes = {
    spec: { solid: [100, 400, 500, 760], any: [80, 390, 520, 780] },
    fig: { solid: [600, 600, 760, 760], any: [590, 590, 770, 770] },
  };

  it("replaces the plate's own crop with the standard frame", () => {
    expect(mount(doc, boxes).view).toEqual(FRAME);
  });

  it("puts the specimen left of centre and the fig. 2 right, clear of each other", () => {
    const { spec, fig } = mount(doc, boxes).placed;
    const s = after(spec, boxes.spec.any), f = after(fig, boxes.fig.any);
    expect(s[2]).toBeLessThan(f[0]);
    expect((s[0] + s[2]) / 2).toBeLessThan(400);
    expect(after(spec, boxes.spec.solid)[3]).toBeCloseTo(after(fig, boxes.fig.solid)[3], 6);
  });

  it("keeps the fig. 2 marker, which the shiny plates read", () => {
    expect(mount(doc, boxes).body).toContain("<!-- fig. 2 -->");
  });

  it("eases the ink of a scaled part, so its lines change by √k rather than k", () => {
    expect(easeInk('<path stroke-width="1.2"/>', 1.44)).toBe('<path stroke-width="1"/>');
    expect(easeInk('<path style="stroke-width:2.5"/>', 0.64)).toBe('<path style="stroke-width:3.13"/>');
    // a mask's stroke cuts a shape, and is geometry, not ink
    expect(easeInk('<mask id="m"><path stroke-width="9"/></mask>', 1.44)).toBe('<mask id="m"><path stroke-width="9"/></mask>');
  });

  it("lights the specimen and leaves the fig. 2 flat, as a diagram", () => {
    const m = mount(doc, boxes);
    const [specGroup, figGroup] = m.body.split("\n");
    expect(specGroup).toContain('filter="url(#mount-volume)"');
    expect(figGroup).not.toContain("filter=");
    expect(m.defs).toContain('<filter id="mount-volume"');
  });

  it("lights every plate the same, whatever scale it was mounted at", () => {
    const blur = (k) => +volumeFilter("v", k).match(/stdDeviation="([\d.]+)" result="broad"/)[1];
    const depth = (k) => +volumeFilter("v", k).match(/surfaceScale="([\d.]+)"/)[1];
    // in the drawing's own units the light shrinks as the drawing grows, so
    // after the mount's scale it lands the same size on every plate
    expect(blur(2) * 2).toBeCloseTo(blur(1), 1);
    expect(depth(0.5) * 0.5).toBeCloseTo(depth(1), 1);
  });

  it("centres a plate that has no fig. 2", () => {
    const alone = mount({ ...doc, body: "<path/>" }, { spec: boxes.spec, fig: null });
    const s = after(alone.placed.spec, boxes.spec.solid);
    expect((s[0] + s[2]) / 2).toBeCloseTo(ZONES.alone.cx, 6);
  });
});
