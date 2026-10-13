// Parts that plates share beyond the organ model: leaf blades, lobed or
// entire, and the painting of them.
import { r1, smooth, mix, mulberry32, INK } from "./lib.mjs";

// Resample a polyline to n points evenly spaced along its length, with the
// tangent and left-hand normal at each.
export function resample(pts, n = 160) {
  // densify through a Catmull-Rom first, so a few control points make a curve
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  dense.push(pts.at(-1));
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const L = cum.at(-1);
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (L * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    out.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * u, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * u]);
  }
  const frames = out.map((p, i) => {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(n - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return { p, t: [tx / l, ty / l], n: [ty / l, -tx / l] };
  });
  return { frames, length: L };
}

// A leaf blade along a spine. `width(u)` is the half-width at u (0 base, 1
// tip). With `lobes`, the margin is cut into teeth that lean toward the tip,
// as the lobes of a pinnatifid leaf do; `depth` is how far the cut goes in.
// `teeth: "round"` gives lobes like a fern or an oak; the default is sharp,
// saw-like teeth — and sharp, narrow and radiating reads as the wrong plant.
// `sideVeins` gives an entire (unlobed) leaf its pinnate veins, arching from
// the midrib toward the margin and forward.
export function blade(spinePts, { width, lobes = 0, depth = 0.45, lean = 0.9, start = 0.08, rand = null, n = 260, teeth = "sharp", sideVeins = 0 }) {
  const { frames, length } = resample(spinePts, n);
  const tooth = (u) => {
    if (!lobes || u < start) return 1;
    const f = ((u - start) / (1 - start)) * lobes;
    const k = Math.floor(f), frac = f - k;
    // rises to a point at 0.78 of the lobe, then drops back sharply to the sinus
    const pr = teeth === "round"
      ? Math.pow(Math.sin(Math.PI * Math.min(1, frac)), 0.5)
      : frac < 0.78 ? Math.pow(frac / 0.78, 0.75) : Math.pow((1 - frac) / 0.22, 1.3);
    return 1 - depth + depth * pr;
  };
  // A leaf's tip is pointed but never a needle: the two edges meet round a
  // tip a few units across rather than at a mathematical point, which is
  // what made every leaf in the collection look cut from tin. The rounding
  // is a circle of radius TIP at the very end, eased back into the drawn
  // width over the next two radii.
  const TIP = Math.max(1.5, Math.min(5, length * 0.016));
  const tipCap = (u) => {
    const s = (1 - u) * length;
    if (s < TIP) return Math.sqrt(TIP * TIP - (TIP - s) * (TIP - s));
    return TIP * Math.max(0, 1 - (s - TIP) / (2 * TIP));
  };
  const side = (sgn) =>
    frames.map(({ p, t, n: nn }, i) => {
      const u = i / (frames.length - 1);
      const w = Math.max(width(u), tipCap(u));
      const m = w * tooth(u);
      const jit = rand ? (rand() - 0.5) * 0.6 : 0;
      const push = (m - w * (1 - depth)) * lean * (lobes ? 1 : 0);
      return [p[0] + nn[0] * m * sgn + t[0] * push + jit, p[1] + nn[1] * m * sgn + t[1] * push + jit];
    });
  // And no tooth or lobe ends in a corner: the edge is eased by a short
  // moving average, which rounds every peak and sinus by a few hundredths of
  // a lobe and leaves the outline otherwise where it was drawn.
  const ease = (pts) =>
    pts.map((q, i) => {
      if (i < 3 || i > pts.length - 4) return q;
      const w = [1, 2, 3, 4, 3, 2, 1];
      let x = 0, y = 0;
      for (let k = -3; k <= 3; k++) { x += pts[i + k][0] * w[k + 3]; y += pts[i + k][1] * w[k + 3]; }
      return [x / 16, y / 16];
    });
  const left = ease(side(1)), right = ease(side(-1));
  const d = smooth(left) + smooth([...right].reverse(), false, { move: false }) + " Z";
  // a vein from the midrib out to each lobe tip
  const veins = [];
  // each vein's geometry too, by side (0 left, 1 right), for the finer
  // network paintBlade draws between neighbouring veins
  const veinPts = [];
  const addVein = (side, a, m, b) => {
    veins.push(`M${r1(a[0])},${r1(a[1])} Q${r1(m[0])},${r1(m[1])} ${r1(b[0])},${r1(b[1])}`);
    veinPts.push({ side, a, m, b });
  };
  if (lobes) {
    for (let k = 0; k < lobes; k++) {
      const uS = start + ((k + 0.1) / lobes) * (1 - start);
      const uT = start + ((k + 0.78) / lobes) * (1 - start);
      const iS = Math.round(uS * (frames.length - 1)), iT = Math.round(uT * (frames.length - 1));
      [left, right].forEach((edge, side) => {
        const a = frames[iS].p, b = edge[iT];
        const mid = [(a[0] + b[0]) / 2 + frames[iS].t[0] * 4, (a[1] + b[1]) / 2 + frames[iS].t[1] * 4];
        addVein(side, a, mid, [b[0] - (b[0] - a[0]) * 0.12, b[1] - (b[1] - a[1]) * 0.12]);
      });
    }
  }
  if (!lobes && sideVeins) {
    for (let k = 1; k <= sideVeins; k++) {
      const u = 0.08 + (k / (sideVeins + 1)) * 0.84;
      const iA = Math.round(u * (frames.length - 1));
      const iB = Math.min(frames.length - 1, Math.round((u + 0.1) * (frames.length - 1)));
      [left, right].forEach((edge, side) => {
        const a0 = frames[iA].p, e = edge[iB], mid = [(a0[0] * 0.55 + e[0] * 0.45), (a0[1] * 0.55 + e[1] * 0.45)];
        const tgt = [a0[0] + (e[0] - a0[0]) * 0.86, a0[1] + (e[1] - a0[1]) * 0.86];
        addVein(side, a0, [mid[0] - frames[iA].t[0] * 3, mid[1] - frames[iA].t[1] * 3], tgt);
      });
    }
  }
  return { d, left, right, spine: frames.map((f) => f.p), frames, length, veins, veinPts };
}

// The fine venation between a leaf's main veins. A real leaf is a mesh: the
// side veins are joined by tertiary veins running across between them like
// the rungs of a ladder, each a little bowed, and the spaces those leave are
// finer still. Drawn with only its main veins, every leaf in the collection
// read as a diagram of a leaf rather than a leaf. Rungs are spaced by the
// distance between the two veins they join, so a broad leaf gets more of
// them than a narrow one, and their exact places are jittered by `rand`.
//
// And a level finer: inside each cell the rungs leave, the smallest veinlets
// branch off a rung toward the next and stop short of it, dividing the
// surface into the tiny islands (areoles) that give a real leaf its fine
// texture under a lens. Returned apart from the rungs, to be drawn fainter.
export function tertiaryVeins(veinPts, rand) {
  const q = ({ a, m, b }, t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * m[i] + t * t * b[i]);
  const R = () => (rand ? rand() : 0.5);
  const tertiary = [], quaternary = [];
  for (const side of [0, 1]) {
    const vs = veinPts.filter((v) => v.side === side);
    for (let i = 0; i + 1 < vs.length; i++) {
      const A = vs[i], B = vs[i + 1];
      const gap = Math.hypot(q(A, 0.5)[0] - q(B, 0.5)[0], q(A, 0.5)[1] - q(B, 0.5)[1]);
      const n = Math.max(2, Math.min(7, Math.round(Math.hypot(A.b[0] - A.a[0], A.b[1] - A.a[1]) / Math.max(6, gap * 0.55))));
      const rungs = [];
      for (let j = 1; j <= n; j++) {
        const t = j / (n + 1) + (R() - 0.5) * 0.06;
        const p = q(A, t), r = q(B, Math.min(0.97, t + 0.04));
        const bow = (0.08 + R() * 0.1) * (side ? -1 : 1);
        const c = [(p[0] + r[0]) / 2 - (r[1] - p[1]) * bow, (p[1] + r[1]) / 2 + (r[0] - p[0]) * bow];
        tertiary.push(`M${r1(p[0])},${r1(p[1])} Q${r1(c[0])},${r1(c[1])} ${r1(r[0])},${r1(r[1])}`);
        rungs.push({ p, c, r });
      }
      // veinlets: from a point on one rung toward the next, ending partway
      const at = ({ p, c, r }, t) => [0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t * t * r[k]);
      for (let j = 0; j + 1 < rungs.length; j++) {
        const count = 1 + (R() < 0.5 ? 1 : 0);
        for (let v = 0; v < count; v++) {
          const s = at(rungs[j], 0.25 + R() * 0.5), e0 = at(rungs[j + 1], 0.25 + R() * 0.5);
          const reach = 0.45 + R() * 0.35;
          const e = [s[0] + (e0[0] - s[0]) * reach, s[1] + (e0[1] - s[1]) * reach];
          const kink = (R() - 0.5) * 0.5;
          const m = [(s[0] + e[0]) / 2 - (e[1] - s[1]) * kink, (s[1] + e[1]) / 2 + (e[0] - s[0]) * kink];
          quaternary.push(`M${r1(s[0])},${r1(s[1])} Q${r1(m[0])},${r1(m[1])} ${r1(e[0])},${r1(e[1])}`);
          // and now and then a fork at its end, as veinlets do
          if (R() < 0.4) {
            const f = [e[0] + (e[0] - m[0]) * 0.6 + (e[1] - s[1]) * 0.25, e[1] + (e[1] - m[1]) * 0.6 - (e[0] - s[0]) * 0.25];
            quaternary.push(`M${r1(e[0])},${r1(e[1])} L${r1(f[0])},${r1(f[1])}`);
          }
        }
      }
    }
  }
  return { tertiary, quaternary };
}

// Paint a blade: a paler solid under a watercolour wash, graded from base to
// tip, a fleshier margin, veins, a midrib with its highlight, and a pen
// contour with a shadow line.
export function paintBlade(b, { id, palette: P, defs, out, wc = "wc", pen = "pen", shade = 0, margin = 5, veinOpacity = 0.4, midrib = true, ink = 1.6 }) {
  const [x1, y1] = b.spine[0], [x2, y2] = b.spine.at(-1);
  defs.push(
    `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}">` +
      `<stop offset="0" stop-color="${mix(P.deep, P.shade, 0.35 + shade * 0.4)}"/>` +
      `<stop offset="0.45" stop-color="${mix(P.base, P.deep, shade * 0.6)}"/>` +
      `<stop offset="1" stop-color="${mix(P.light, P.base, 0.25 + shade * 0.5)}"/></linearGradient>`,
  );
  defs.push(`<clipPath id="${id}c"><path d="${b.d}"/></clipPath>`);
  out.push(`<path d="${b.d}" fill="${mix(mix(P.base, P.light, 0.3), P.deep, shade * 0.5)}"/>`);
  out.push(`<path d="${b.d}" fill="url(#${id}g)" filter="url(#${wc})"/>`);
  // The fold. A living leaf is never flat: it is creased a little along its
  // midrib, so its two halves face slightly different ways, and under one
  // light one half is lit and the other in shade. Painted level, every leaf
  // in the collection read as cut from card. The light comes from the upper
  // left (as the mount's does); a half is shaded by how squarely it turns
  // away, and the other lifted by as much as it turns toward. A leaf pointing
  // straight at the light shows only a trace of the crease.
  if (b.left && b.spine.length > 4) {
    const mid = b.frames[Math.floor(b.frames.length / 2)];
    const toLight = [-Math.SQRT1_2, -Math.SQRT1_2];
    const facing = mid.n[0] * toLight[0] + mid.n[1] * toLight[1]; // the left half's normal
    const back = [...b.spine].reverse().map(([x, y]) => `L${r1(x)},${r1(y)}`).join(" ");
    const half = (edge) => `${smooth(edge)} ${back} Z`;
    const [lit, shaded] = facing >= 0 ? [b.left, b.right] : [b.right, b.left];
    const turn = Math.abs(facing);
    out.push(`<path d="${half(shaded)}" fill="${P.shade}" fill-opacity="${r1((0.06 + 0.2 * turn) * 100) / 100}" clip-path="url(#${id}c)"/>`);
    out.push(`<path d="${half(lit)}" fill="${P.light}" fill-opacity="${r1(0.12 * turn * 100) / 100}" clip-path="url(#${id}c)"/>`);
  }
  out.push(`<path d="${b.d}" fill="none" stroke="${P.light}" stroke-opacity="0.45" stroke-width="${margin}" clip-path="url(#${id}c)"/>`);
  // the fine network between the main veins, fainter and finer than they are,
  // seeded from the leaf's own id so it is the same every render
  if (b.veinPts?.length > 2 && veinOpacity > 0) {
    const seed = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const { tertiary, quaternary } = tertiaryVeins(b.veinPts, mulberry32(seed));
    if (quaternary.length) out.push(`<path d="${quaternary.join(" ")}" fill="none" stroke="${P.edge}" stroke-opacity="${r1(veinOpacity * 0.32 * 100) / 100}" stroke-width="0.38" stroke-linecap="round" clip-path="url(#${id}c)"/>`);
    if (tertiary.length) out.push(`<path d="${tertiary.join(" ")}" fill="none" stroke="${P.edge}" stroke-opacity="${r1(veinOpacity * 0.5 * 100) / 100}" stroke-width="0.55" stroke-linecap="round" clip-path="url(#${id}c)"/>`);
  }
  // each main vein is a low ridge: a hairline of light along its sunward side.
  // One path for all of them, not one each: every clipped element costs the
  // renderer a pass of its own, and per vein it quadrupled the render time.
  if (b.veins.length) out.push(`<path d="${b.veins.join(" ")}" fill="none" stroke="${P.light}" stroke-opacity="${r1(veinOpacity * 0.9 * 100) / 100}" stroke-width="0.8" stroke-linecap="round" transform="translate(-0.7 -0.7)" clip-path="url(#${id}c)"/>`);
  for (const v of b.veins) out.push(`<path d="${v}" fill="none" stroke="${P.edge}" stroke-opacity="${veinOpacity}" stroke-width="1" stroke-linecap="round"/>`);
  if (midrib) {
    const rib = smooth(b.spine.slice(2, Math.round(b.spine.length * 0.93)));
    out.push(`<path d="${rib}" fill="none" stroke="${P.light}" stroke-opacity="0.75" stroke-width="2.6" stroke-linecap="round"/>`);
    out.push(`<path d="${rib}" fill="none" stroke="${P.edge}" stroke-opacity="0.5" stroke-width="1" stroke-linecap="round" transform="translate(1.2 1)"/>`);
  }
  out.push(`<g filter="url(#${pen})"><path d="${b.d}" fill="none" stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"/>` +
    `<path d="${b.d}" fill="none" stroke="${INK}" stroke-opacity="0.4" stroke-width="${ink * 0.9}" stroke-linejoin="round" transform="translate(1.1 1)" clip-path="url(#${id}c)"/></g>`);
}
