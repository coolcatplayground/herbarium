// Cutting a plate that was painted on white out of its paper.
//
// Taking the paper off by colour alone (unpaper, in scripts/import-plates.mjs) leaves
// every pale colour half see-through, and white not there at all. On paper nobody can
// tell. In the glass cases, whose back wall is grey, Mega Meganium's white petals were
// holes with an outline, and Exeggcute's eggs went dark.
//
// The paintings have an ink line round everything. What the paper reaches from the edge
// of the plate is ground, and what lies behind a line is the specimen, solid. A shadow
// belongs to the ground: it sets in softly, where a line is steep. What a line cannot
// tell is left to the plate this one replaces, which was cut out by its painter: whether
// a white spot that is shut in on all sides is a petal or the paper between two stems.
// The few things that have no line, a seed head or a pond, are listed in LOOSE.
import { rgbToLab } from "../plates-src/shiny.mjs";

const PAPER = 0.1; // how far from white still passes for paper
const SHADE = 0.62; // the darkest a shadow gets
const SOFT = 0.045; // and how much darker it may get from one pixel to the next
const PLAIN = 46; // a shadow has next to no colour: brightest minus darkest channel
const BALL = 2; // half the width of an opening the paper gets through
const FULL = 0.3; // how far from white paint without a line is as thick as it gets
const DUST = 0.04; // the grain of the paper itself, on the ground
const WHITE = 0.025; // paper shut in between hairs is no darker than this

// What has no line, on a plate of 1500 by 1125: [left, top, right, bottom, gap], an
// ellipse, or with `true` at the end the whole box. A gap in the paint up to twice as
// wide as `gap` belongs to it: the white between the hairs, a ring on the water.
export const LOOSE = {
  jumpluff: [[232, 32, 838, 636, 8], [10, 448, 468, 902, 8], [588, 462, 1046, 918, 8]],
  lombre: [[96, 900, 1030, 1112, 14], [1030, 806, 1480, 1112, 2, true]],
  lotad: [[20, 540, 1044, 1100, 4], [1036, 740, 1468, 1060, 2, true]],
  whimsicott: [[1206, 590, 1480, 836, 1, true]],
};

// Boxes, [left, top, right, bottom], in which pure white is paper even where the old plate
// was thick: between the curls of a seed head and the rows of its hairs one looks through.
export const HOLES = {
  "shaymin-sky": [[20, 140, 1100, 660]],
  whimsicott: [[40, 60, 1030, 880]],
};

// A mask without its outermost r cells, seen as a square.
function eroded(mask, w, h, r) {
  let out = Uint8Array.from(mask, (v) => (v ? 1 : 0));
  for (const [along, across, at] of [[w, h, (i, a) => a * w + i], [h, w, (i, a) => i * w + a]]) {
    const next = new Uint8Array(w * h);
    for (let a = 0; a < across; a++) for (let i = r; i < along - r; i++) {
      let all = 1;
      for (let j = i - r; all && j <= i + r; j++) all = out[at(j, a)];
      next[at(i, a)] = all;
    }
    out = next;
  }
  return out;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// `rgba` is the plate as it was painted, mounted. `old` is the one it replaces, on a coarser
// grid: { w, h, alpha, own }, own being its colours in Lab as they are, not as seen on
// paper; place(x, y) finds a pixel of the new plate on that grid.
// `loose` and `holes` are the plate's entries in LOOSE and HOLES, if it has any.
export function cutOut(rgba, W, H, old, place, loose = [], holes = []) {
  const n = W * H, { w, h } = old;
  const solid = Uint8Array.from(old.alpha, (a) => (a > 230 ? 1 : 0)), deep = eroded(solid, w, h, 6);
  const cellOf = (i) => { const [x, y] = place(i % W, Math.floor(i / W)); return clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1); };

  // as seen on white, and how far from it
  const seen = new Uint8ClampedArray(n * 3), far = new Float32Array(n), plain = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let lo = 255, hi = 0;
    for (let c = 0; c < 3; c++) {
      const v = 255 + ((rgba[i * 4 + c] - 255) * rgba[i * 4 + 3]) / 255;
      seen[i * 3 + c] = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    far[i] = 1 - lo / 255;
    plain[i] = hi - lo < PLAIN ? 1 : 0;
  }

  // how thick the old plate was here, where it had the same colour
  const thick = (i) => {
    const [x, y] = place(i % W, Math.floor(i / W)), x0 = Math.floor(x), y0 = Math.floor(y);
    let a = 0;
    const lab = [0, 0, 0];
    for (const [cx, cy, k] of [[x0, y0, (x0 + 1 - x) * (y0 + 1 - y)], [x0 + 1, y0, (x - x0) * (y0 + 1 - y)], [x0, y0 + 1, (x0 + 1 - x) * (y - y0)], [x0 + 1, y0 + 1, (x - x0) * (y - y0)]]) {
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
      const p = cy * w + cx;
      a += (k * old.alpha[p]) / 255;
      for (let c = 0; c < 3; c++) lab[c] += (k * old.alpha[p] * old.own[p * 3 + c]) / 255;
    }
    if (a < 0.01) return 0;
    const now = rgbToLab([seen[i * 3], seen[i * 3 + 1], seen[i * 3 + 2]]);
    const apart = Math.hypot(0.5 * (now[0] - lab[0] / a), now[1] - lab[1] / a, now[2] - lab[2] / a);
    return a * clamp((36 - apart) / 16, 0, 1);
  };

  const been = new Uint8Array(n), ground = new Uint8Array(n), paper = far.map((v) => (v < PAPER ? 1 : 0));
  const flood = (seeds, open) => {
    const region = [], stack = [];
    const visit = (i, from) => { if (!been[i] && open(i, from)) { been[i] = 1; stack.push(i); } };
    for (const s of seeds) visit(s, s);
    while (stack.length) {
      const i = stack.pop(), x = i % W;
      region.push(i);
      if (x > 0) visit(i - 1, i);
      if (x < W - 1) visit(i + 1, i);
      if (i >= W) visit(i - W, i);
      if (i < n - W) visit(i + W, i);
    }
    return region;
  };
  // The ground spreads as a ball five pixels wide would roll over `open`, starting from
  // `seeds`: a line as fine as a hair has gaps, and through one of them the white of
  // Meganium's fringe ran out.
  const roll = (seeds, open) => {
    const wide = eroded(open, W, H, BALL);
    let rim = flood(seeds, (i) => wide[i]);
    for (const i of rim) ground[i] = 1;
    for (let step = 0; step <= BALL; step++) {
      const next = [];
      for (const i of rim) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < n && open[j] && !ground[j]) { ground[j] = been[j] = 1; next.push(j); }
      rim = next;
    }
  };
  const edge = [];
  for (let x = BALL; x < W - BALL; x++) edge.push(BALL * W + x, (H - 1 - BALL) * W + x);
  for (let y = BALL; y < H - BALL; y++) edge.push(y * W + BALL, y * W + W - 1 - BALL);
  roll(edge, paper);

  for (const [l, t, r, b] of holes) for (let y = t; y < b; y++) for (let x = l; x < r; x++) {
    const s = y * W + x;
    if (been[s] || far[s] >= WHITE) continue;
    let rim = flood([s], (i) => far[i] < WHITE);
    if (rim.length < 30) continue;
    for (const i of rim) ground[i] = 1;
    for (let step = 0; step < 3; step++) {
      const next = [];
      for (const i of rim) for (const j of [i - 1, i + 1, i - W, i + W]) if (paper[j] && !ground[j]) { ground[j] = been[j] = 1; next.push(j); }
      rim = next;
    }
  }

  // What is left and white, because the ball did not fit or because it is shut in: petal,
  // glint, or paper? Paper is pure white in its middle or has nothing in common with
  // the old plate; paint has a tint, and mostly has.
  const pockets = [];
  for (let s = 0; s < n; s++) {
    if (been[s] || !paper[s]) continue;
    const region = flood([s], (i) => paper[i]), share = (test) => region.reduce((k, i) => k + (test(i) ? 1 : 0), 0) / region.length;
    if (region.length < 12 || share((i) => deep[cellOf(i)]) >= 0.5) continue;
    const same = share((i) => thick(i) > 0.5), tint = Float32Array.from(region, (i) => far[i]).sort()[region.length >> 1];
    if (same >= 0.5 || (same > 0.02 && (region.length < 40 || tint > 0.03))) continue;
    pockets.push(region);
  }
  for (const region of pockets) for (const i of region) ground[i] = 1;

  // and from all of it the shadows, which set in softly
  const shade = (i, from) => plain[i] && far[i] >= PAPER && far[i] < SHADE && Math.abs(far[i] - far[from]) < SOFT;
  const shores = [];
  for (let i = W; i < n - W; i++) if (ground[i] && !(ground[i + 1] && ground[i - 1] && ground[i - W] && ground[i + W])) shores.push(i);
  been.fill(0);
  for (const i of flood(shores, (i, from) => i === from || shade(i, from))) ground[i] = 1;

  // a speck of shadow the paper did not get to is still shadow
  been.set(ground);
  for (let s = 0; s < n; s++) {
    if (been[s]) continue;
    const region = flood([s], () => true);
    if (region.length < 3000 && region.every((i) => far[i] < SHADE && plain[i])) for (const i of region) ground[i] = 1;
  }

  // paint without a line is as thick as it is strong, and closed over its gaps
  const own = new Float32Array(n).fill(-1);
  for (const [l, top, r, b, gap, box] of loose) {
    const w1 = r - l, h1 = b - top, strong = new Float32Array(w1 * h1);
    for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) strong[y * w1 + x] = clamp((far[(top + y) * W + l + x] - DUST) / (FULL - DUST), 0, 1);
    let closed = strong;
    for (const pick of [Math.max, Math.min]) for (const [along, across, at] of [[w1, h1, (i, k) => k * w1 + i], [h1, w1, (i, k) => i * w1 + k]]) {
      const next = new Float32Array(w1 * h1);
      for (let k = 0; k < across; k++) for (let i = 0; i < along; i++) {
        let v = closed[at(i, k)];
        for (let j = i - gap; j <= i + gap; j++) v = pick(v, j < 0 || j >= along ? 0 : closed[at(j, k)]);
        next[at(i, k)] = v;
      }
      closed = next;
    }
    for (let y = 2; y < h1 - 2; y++) for (let x = 2; x < w1 - 2; x++) {
      if (!box && ((x - w1 / 2) / (w1 / 2)) ** 2 + ((y - h1 / 2) / (h1 / 2)) ** 2 > 1) continue;
      let sum = 0;
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) sum += closed[(y + j) * w1 + x + k];
      own[(top + y) * W + l + x] = Math.max(strong[y * w1 + x], sum / 25);
    }
  }

  const out = Buffer.from(rgba);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    // the ground and its shadow: as much paint as the colour needs, and no dust
    let a = Math.max(0, (far[i] - DUST) / (1 - DUST));
    if (own[i] >= 0) a = Math.max(a, own[i]);
    else if (!ground[i]) {
      // solid, but for the soft rim of the line, two pixels wide at most
      let rim = false, most = far[i];
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
        const px = x + k, py = y + j;
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        if (ground[py * W + px]) rim ||= Math.abs(j) + Math.abs(k) < 3;
        else most = Math.max(most, far[py * W + px]);
      }
      a = rim && most > 0 ? Math.max(far[i], far[i] / most) : 1;
    }
    out[i * 4 + 3] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = out[i * 4 + 3] ? clamp(Math.round(255 + (seen[i * 3 + c] - 255) / Math.max(a, far[i])), 0, 255) : 255;
  }
  return out;
}
