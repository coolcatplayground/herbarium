import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { FRAME, GROUND, LIGHT, ZONES, casts, easeInk, mount, paperFilter, place, soften, softenPath, splitFig, temper, temperColour, volumeFilter } from "./mount.mjs";
import { svgDocument } from "./lib.mjs";
import { hexToRgb, rgbToLab } from "./shiny.mjs";

const chroma = (hex) => { const [, a, b] = rgbToLab(hexToRgb(hex)); return Math.hypot(a, b); };

describe("the collection's palette, tempered", () => {
  it("leaves a muted colour exactly as drawn", () => {
    for (const hex of ["#5aa656", "#3f3226", "#f3ece0", "#8aa7b7", "#ffffff"]) expect(temperColour(hex)).toBe(hex);
  });

  it("brings a candy colour down toward a pigment, keeping its hue and its rank", () => {
    const red = "#e8101c", deeper = temperColour(red);
    expect(chroma(deeper)).toBeLessThan(chroma(red));
    expect(chroma(deeper)).toBeGreaterThan(52); // still the most vivid thing on the plate
    const hue = (h) => { const [, a, b] = rgbToLab(hexToRgb(h)); return Math.atan2(b, a); };
    expect(Math.abs(hue(deeper) - hue(red))).toBeLessThan(0.05);
  });

  it("never touches a mask or a filter", () => {
    const svg = '<mask id="m"><rect fill="#ff0000"/></mask><filter id="f"><feFlood flood-color="#ff0000"/></filter><path fill="#ff0000"/>';
    const out = temper(svg);
    expect(out).toContain('<mask id="m"><rect fill="#ff0000"/></mask>');
    expect(out).toContain('flood-color="#ff0000"');
    expect(out).not.toContain('<path fill="#ff0000"/>');
  });
});

describe("the painted finish", () => {
  it("weights its texture by pigment, so a white stays bare paper", () => {
    // out = D·(1 + p·P − p/2) − p·P + p/2: at D = 1 the P terms cancel
    const f = volumeFilter("v", 1);
    const [, k1, k2, k3, k4] = f.match(/in="opaque" in2="pigment" operator="arithmetic" k1="([-\d.]+)" k2="([-\d.]+)" k3="([-\d.]+)" k4="([-\d.]+)"/).map(Number);
    // what the filter does to one channel D under pigment noise P
    const out = (D, P) => k1 * D * P + k2 * D + k3 * P + k4;
    for (const P of [0, 0.5, 1]) expect(out(1, P)).toBeCloseTo(1, 6);
    // and a dark pigment does move
    expect(Math.abs(out(0.2, 1) - out(0.2, 0))).toBeGreaterThan(0.1);
  });

  // Rendered for real: a flat lit square should carry no stipple at all, and
  // only the shaded side of a dome should — the even speckle of the first
  // version read as dirt.
  it("stipples only where the surface turns from the light", async () => {
    const dome = '<circle cx="200" cy="200" r="150" fill="#e8e0c8"/>';
    const render = async (L) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><defs>${volumeFilter("f", 1, L)}</defs><g filter="url(#f)">${dome}</g></svg>`;
      return (await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
    };
    const [withDots, without] = await Promise.all([render(LIGHT), render({ ...LIGHT, stipple: null })]);
    // pixels the stipple darkened, in a band left (lit) and right (shaded) of centre
    const dotted = (x0, x1) => { let n = 0; for (let y = 150; y < 250; y++) for (let x = x0; x < x1; x++) { const i = (y * 400 + x) * 4; if (without[i] - withDots[i] > 12) n++; } return n; };
    const lit = dotted(90, 150), shaded = dotted(250, 330);
    expect(shaded).toBeGreaterThan(30);
    expect(lit).toBeLessThan(shaded / 4);
  });

  it("throws warm light back into the shaded edge, as the ground does", () => {
    const f = volumeFilter("v", 1);
    expect(f).toContain('result="bounceIn"');
    // merged into the result (the stipple may follow it)
    expect(f).toMatch(/<feMerge>[^]*<feMergeNode in="bounceIn"\/>[^]*<\/feMerge>/);
  });

  it("is laid under the light, so the shading sits on the paint", () => {
    expect(volumeFilter("v", 1)).toMatch(/<feMerge><feMergeNode in="painted"\/>/);
  });

  // Rendered for real, because this went wrong once in a way no reading of
  // the filter showed: worked on the alpha channel too, the finish took every
  // contact shadow, glow and ripple almost to nothing.
  it("keeps a translucent shadow exactly as transparent as it was drawn", async () => {
    const opacity = 0.24;
    const alphaAt = async (filter) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><defs>${filter}</defs><g filter="url(#f)"><rect x="40" y="40" width="320" height="320" fill="#1c140c" fill-opacity="${opacity}"/></g></svg>`;
      const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let sum = 0, n = 0;
      for (let y = 180; y < 220; y++) for (let x = 180; x < 220; x++) { sum += data[(y * info.width + x) * 4 + 3]; n++; }
      return sum / n / 255;
    };
    expect(await alphaAt(volumeFilter("f", 1))).toBeCloseTo(opacity, 1);
    expect(await alphaAt(paperFilter("f", 1))).toBeCloseTo(opacity, 1);
  });
});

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

describe("parts that shade each other", () => {
  it("lets a solid part cast, and not a freckle, a wash, a glow or a shadow", () => {
    expect(casts('<path d="M10,10 C40,10 60,80 10,90 Z" fill="#5aa656"/>')).toBe(true);
    expect(casts('<circle cx="0" cy="0" r="20" fill="#c83a2a"/>')).toBe(true);
    expect(casts('<ellipse cx="0" cy="0" rx="4" ry="3" fill="#ffffff"/>')).toBe(false); // a freckle
    expect(casts('<path d="M0,0 L60,0 L60,60 Z" fill="#5aa656" fill-opacity="0.3"/>')).toBe(false); // a wash
    expect(casts('<ellipse cx="0" cy="0" rx="40" ry="30" fill="#1c140c" filter="url(#wide)"/>')).toBe(false); // a shadow
    expect(casts('<path d="M0,0 L60,0 L60,60 Z" fill="none" stroke="#3f3226"/>')).toBe(false); // a line
  });

  // Rendered whole, because twice now a change to the specimen's finish has
  // quietly erased the quarter-opacity contact shadow every plate stands on.
  it("leaves the ground shadow a plate stands on as strong as it was drawn", async () => {
    const opacity = 0.24;
    const doc = { size: 800, defs: "", body: `<ellipse cx="300" cy="740" rx="220" ry="18" fill="#1c140c" fill-opacity="${opacity}"/><rect x="260" y="480" width="80" height="260" fill="#5aa656"/>` };
    // with its footprint, so the contact line is drawn too — under the stalk
    const m = mount(doc, { spec: { solid: [260, 480, 340, 740], any: [80, 480, 520, 758], foot: [260, 340] }, fig: null });
    expect(m.body).toMatch(/<ellipse cx="[\d.]+" cy="767"[^>]*filter="url\(#mount-touch\)"/);
    const [vx, vy, vw, vh] = m.view, W = 400, s = W / vw;
    const { data, info } = await sharp(Buffer.from(svgDocument(m)), { density: 72 * s }).resize(W, Math.round(vh * s)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const p = m.placed.spec;
    // the shadow's far left, well clear of the stalk
    const x = Math.round((p.tx + p.k * 120 - vx) * s), y = Math.round((p.ty + p.k * 740 - vy) * s);
    expect(data[(y * info.width + x) * 4 + 3] / 255).toBeCloseTo(opacity, 1);
  });
});

describe("softening a specimen", () => {
  it("bows a straight stroke very slightly, the same way every run", () => {
    const d = softenPath("M10,10 l20,0");
    // bowed by 8% of its 20-unit length, to one side or the other
    expect(d).toMatch(/^M10,10 Q20,(8\.4|11\.6) 30,10$/);
    expect(softenPath("M10,10 l20,0")).toBe(d);
  });

  it("rounds a polygon's corners and keeps it closed", () => {
    const d = softenPath("M0,0 L100,0 L50,80 Z");
    expect(d.match(/Q/g)).toHaveLength(3);
    expect(d.trim().endsWith("Z")).toBe(true);
  });

  it("rounds a corner by no more than its limit, so a point stays a point", () => {
    // a long thin spike: its tip is rounded by at most 11 units down each side
    const d = softenPath("M0,0 L5,-200 L10,0");
    const [, y] = d.match(/L([\d.-]+),([\d.-]+) Q5,-200/).slice(1).map(Number);
    expect(y).toBeLessThan(-188);
  });

  it("leaves a path drawn with curves exactly as drawn", () => {
    expect(softenPath("M0,0 C10,10 20,20 30,30")).toBe("M0,0 C10,10 20,20 30,30");
  });

  it("gives a stroke it bows no fill, so the sliver it now encloses is not painted black", () => {
    const out = soften('<path d="M0,0 L40,0" stroke="#000"/><path d="M0,0 L40,0 L20,30 Z" fill="#4e9a44"/>');
    expect(out).toContain('<path fill="none" d="M0,0 Q');
    expect(out).not.toMatch(/fill="none"[^>]*fill="#4e9a44"/);
  });

  it("joins and ends every line round", () => {
    expect(soften("<path/>")).toMatch(/^<g stroke-linejoin="round" stroke-linecap="round">/);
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

  it("lights the specimen, and gives the fig. 2 only the paper's grain", () => {
    const m = mount(doc, boxes);
    const [specGroup, figGroup] = m.body.split("\n");
    expect(specGroup).toContain('filter="url(#mount-volume)"');
    expect(figGroup).toContain('filter="url(#mount-paper)"');
    expect(figGroup).not.toContain("mount-volume");
    // the paper filter neither moves a line nor lights anything
    const paper = m.defs.match(/<filter id="mount-paper"[\s\S]*?<\/filter>/)[0];
    expect(paper).not.toMatch(/feDisplacementMap|feDiffuseLighting/);
  });

  it("lights every plate the same, whatever scale it was mounted at", () => {
    const blur = (k) => +volumeFilter("v", k).match(/stdDeviation="([\d.]+)" result="broad"/)[1];
    const depth = (k) => +volumeFilter("v", k).match(/surfaceScale="([\d.]+)"/)[1];
    // in the drawing's own units the light shrinks as the drawing grows, so
    // after the mount's scale it lands the same size on every plate
    expect(blur(2) * 2).toBeCloseTo(blur(1), 1);
    expect(depth(0.5) * 0.5).toBeCloseTo(depth(1), 1);
  });

  it("softens the specimen and leaves the fig. 2's ruled lines straight", () => {
    const ruled = { ...doc, body: '<path d="M0,0 L100,0 L50,80 Z"/><!-- fig. 2 --><path d="M600,700 L760,700"/>' };
    const [specGroup, figGroup] = mount(ruled, boxes).body.split("\n");
    expect(specGroup).toContain("Q");
    expect(figGroup).toContain('d="M600,700 L760,700"');
  });

  it("centres a plate that has no fig. 2", () => {
    const alone = mount({ ...doc, body: "<path/>" }, { spec: boxes.spec, fig: null });
    const s = after(alone.placed.spec, boxes.spec.solid);
    expect((s[0] + s[2]) / 2).toBeCloseTo(ZONES.alone.cx, 6);
  });
});
