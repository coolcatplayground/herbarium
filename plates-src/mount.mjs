// Mounting: every plate set out on the same sheet, the same way.
//
// A plate is drawn on its own 800-unit board, at whatever size the drawing
// wanted, and cropped by hand. Shown in the glass case that left the specimens
// at every scale — a corm filling its case, a circlet of ivy a third the size
// beside it — standing at different heights, with the odd leaf cut off by the
// crop. The concept fixes one arrangement for all of them, and this is where
// it is enforced, by measurement rather than by eye:
//
//   - the frame is the case's own shape, so a plate fills the case exactly
//     and every one is shown at the same scale;
//   - the specimen is scaled to fill one zone, left of centre;
//   - the fig. 2 is scaled to fill a smaller zone on the right;
//   - both stand on one ground line;
//   - one light, from the upper left, gives every specimen the same volume.
//
// The drawing itself is untouched: the renderer measures the specimen and the
// fig. 2 (split at the plate's fig. 2 marker), and wraps each in a transform.
// Scales are capped, because scaling a drawing scales its ink too, and a line
// twice as heavy as its neighbours' is its own kind of inconsistency.

// The case shows a plate in a box of about 4:3 (SpecimenCase.jsx: 78% of the
// cavity's width, its height less a 4% floor) — so a 4:3 frame fills it.
export const FRAME = [0, 200, 800, 600];
export const GROUND = 766;
const MARGIN = 8; // nothing closer than this to the frame's edge
const GAP = 22; // nor this close between specimen and fig. 2

export const ZONES = {
  spec: { cx: 290, w: 530, h: 520, k: [0.7, 1.45] },
  fig: { cx: 676, w: 190, h: 210, k: [0.7, 1.3] },
  // a plate with no fig. 2 stands in the middle
  alone: { cx: 400, w: 540, h: 520, k: [0.7, 1.45] },
};

// The specimen and the fig. 2, as separate bodies. A fig. 2 that is closed
// again inside the drawing (Venusaur's sits between its fronds) is part of
// the composition, so that plate is mounted whole.
export function splitFig(body) {
  const open = body.indexOf("<!-- fig. 2 -->");
  const close = body.indexOf("<!-- /fig. 2 -->");
  if (open < 0 || close > open) return { spec: body, fig: "" };
  return { spec: body.slice(0, open), fig: body.slice(open) };
}

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

// How to place one measured part: `solid` is the bounding box of what reads
// as the object, `any` of everything it paints (shadows, glows, fluff). The
// part is anchored at the centre of its solid base, scaled to fill the zone,
// and shrunk further if anything it paints would leave the room it has.
// Returns the scale and the board position its anchor lands on.
export function place(solid, any, zone, room) {
  const [x0, y0, x1, y1] = solid;
  const ax = (x0 + x1) / 2, ay = y1;
  let k = clamp(Math.min(zone.w / (x1 - x0), zone.h / (y1 - y0)), zone.k);
  const L = ax - any[0], R = any[2] - ax, T = ay - any[1];
  if (L > 0) k = Math.min(k, (zone.cx - room.left) / L);
  if (R > 0) k = Math.min(k, (room.right - zone.cx) / R);
  if (T > 0) k = Math.min(k, (GROUND - room.top) / T);
  return { k, ax, ay, tx: zone.cx - k * ax, ty: GROUND - k * ay };
}

const r2 = (n) => Math.round(n * 100) / 100;
const transform = (p) => `translate(${r2(p.tx)} ${r2(p.ty)}) scale(${r2(p.k)})`;

// Scaling a part scales its ink. Left alone, a specimen enlarged by half came
// out with outlines half again as heavy as its neighbours'; corrected fully,
// a stem drawn as a thick stroke would thin as its plant grew. So the weight
// is eased by the square root: a part scaled k has its strokes divided by √k,
// and its lines change by √k instead of k. A stroke inside a mask, clip path
// or pattern is geometry rather than ink, and is left as drawn.
export function easeInk(part, k) {
  const f = 1 / Math.sqrt(k);
  if (Math.abs(f - 1) < 0.01) return part;
  const ease = (s) =>
    s
      .replace(/stroke-width="([\d.]+)"/g, (_, v) => `stroke-width="${r2(v * f)}"`)
      .replace(/stroke-width:\s*([\d.]+)/g, (_, v) => `stroke-width:${r2(v * f)}`);
  return part
    .split(/(<mask\b[\s\S]*?<\/mask>|<clipPath\b[\s\S]*?<\/clipPath>|<pattern\b[\s\S]*?<\/pattern>)/)
    .map((p, i) => (i % 2 ? p : ease(p)))
    .join("");
}

// Nothing that grows is ruled. Drawn in code, a specimen came out stiff: a
// spine, a hair or a vein was a dead-straight stroke, a leaflet or a scale a
// polygon with knife-point corners, and an outline met itself at a mitred
// spike. So before it is lit, every specimen is softened:
//
//   - a single straight stroke is bowed very slightly, one way or the other
//     as its own position decides, the way a hair or a spine is never ruled;
//   - a run of straight strokes — a polygon, a zigzag — has each corner
//     rounded into a curve, by a share of its shorter side, so a point stays
//     a point but is no longer a needle;
//   - every outline joins and ends round.
//
// Paths drawn with curves are left as drawn: their curves were meant. The
// fig. 2 is not softened at all, since a diagram's straight lines are rulers
// and axes, and nor is anything inside a mask, clip path or pattern, where a
// shape is geometry that something else has to line up with.
const BOW = 0.08; // a straight stroke bows by this share of its length
const ROUND = 0.32; // a corner is rounded by this share of its shorter side…
const ROUND_MAX = 11; // …and by no more than this, in the drawing's units

const fmt = (n) => String(Math.round(n * 10) / 10);
const pt = ([x, y]) => `${fmt(x)},${fmt(y)}`;
const toward = (v, a, t) => [v[0] + (a[0] - v[0]) * t, v[1] + (a[1] - v[1]) * t];
// which way a stroke bows, decided by where it is, so it is the same every run
const side = ([x, y], [u, v]) => (((Math.round(x * 7 + u * 13) ^ Math.round(y * 11 + v * 17)) & 1) === 0 ? 1 : -1);

function softenSubpath(pts, closed) {
  pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  if (closed && pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
  if (pts.length === 1) return `M${pt(pts[0])}`;
  if (pts.length === 2 && !closed) {
    const [a, b] = pts, dx = b[0] - a[0], dy = b[1] - a[1];
    const s = side(a, b) * BOW;
    return `M${pt(a)} Q${pt([(a[0] + b[0]) / 2 - dy * s, (a[1] + b[1]) / 2 + dx * s])} ${pt(b)}`;
  }
  const n = pts.length;
  const corner = (i) => {
    const v = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - v[0], a[1] - v[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
    const r = Math.min(ROUND * Math.min(la, lb), ROUND_MAX);
    return { v, pin: toward(v, a, r / la), pout: toward(v, b, r / lb) };
  };
  if (closed) {
    const cs = pts.map((_, i) => corner(i));
    return `M${pt(cs[0].pout)} ` + cs.slice(1).map((c) => `L${pt(c.pin)} Q${pt(c.v)} ${pt(c.pout)}`).join(" ") + ` L${pt(cs[0].pin)} Q${pt(cs[0].v)} ${pt(cs[0].pout)} Z`;
  }
  const inner = pts.slice(1, -1).map((_, j) => corner(j + 1));
  return `M${pt(pts[0])} ` + inner.map((c) => `L${pt(c.pin)} Q${pt(c.v)} ${pt(c.pout)}`).join(" ") + ` L${pt(pts.at(-1))}`;
}

// One path's data, softened — if it is made of straight strokes only.
export function softenPath(d) {
  if (/[^MLZlz\d\s,.eE+-]/.test(d)) return d; // drawn with curves: as drawn
  const toks = d.match(/[MLZlz]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || [];
  const subs = [];
  let sp = null, cmd = null, cur = [0, 0];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t === "M") { sp = { pts: [], closed: false }; subs.push(sp); cmd = "M"; continue; }
    if (t === "L" || t === "l") { cmd = t; continue; }
    if (t === "Z" || t === "z") { if (sp) sp.closed = true; continue; }
    if (!sp) return d;
    let x = +t, y = +toks[++i];
    if (Number.isNaN(x) || Number.isNaN(y)) return d;
    if (cmd === "l") { x += cur[0]; y += cur[1]; }
    cur = [x, y];
    sp.pts.push(cur);
    if (cmd === "M") cmd = "L";
  }
  return subs.map((s) => softenSubpath(s.pts, s.closed)).join(" ");
}

// A straight stroke drawn with no fill of its own encloses nothing, so the
// default black fill never shows; bowed, it encloses a sliver, and the black
// would. A path the softener opens up therefore gets fill="none" — unless it
// set a fill itself, in which case it was meant to be filled.
const hasOpenSubpath = (d) => d.split(/(?=M)/).some((s) => s.trim() && !/Z\s*$/i.test(s.trim()));

export function soften(part) {
  const ease = (s) =>
    s.replace(/<path\b[^>]*>/g, (tag) => {
      const m = tag.match(/\bd="([^"]*)"/);
      if (!m) return tag;
      const d = softenPath(m[1]);
      if (d === m[1]) return tag;
      const out = tag.replace(m[0], `d="${d}"`);
      return hasOpenSubpath(d) && !/\bfill\s*[=:]/.test(out) ? out.replace(/^<path\b/, '<path fill="none"') : out;
    });
  const body = part
    .split(/(<mask\b[\s\S]*?<\/mask>|<clipPath\b[\s\S]*?<\/clipPath>|<pattern\b[\s\S]*?<\/pattern>)/)
    .map((p, i) => (i % 2 ? p : ease(p)))
    .join("");
  return `<g stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
}

// One light for the whole collection, from the upper left, laid over every
// specimen so it stands as a solid thing rather than a flat cut-out: the
// surface that turns toward the light is lifted, the side that turns away
// falls into a warm shadow. The specimen's own silhouette stands in for its
// height — blurred broadly, it is a dome over each mass; blurred finely, a
// rounded fall-off at every edge. Mostly the broad one: weighted toward the
// edge, a flat leaf came out inflated like a cushion. The lit result is
// smoothed a little, because a height read from an 8-bit silhouette is
// terraced, and lit it showed the terraces as rings.
//
// Only the specimen is lit. A fig. 2 is a diagram and stays flat.
//
// The filter works in the drawing's own units, which the mount scales by k,
// so its blurs and depth are divided by k: every plate is lit the same,
// whatever size it was drawn at. (The renderer evaluates lighting in user
// units, so the look is also the same at any output resolution.)
//
// Before it is lit, the specimen is swayed very slightly by a slow, smooth
// noise (`wobble` is its frequency, `sway` how far it moves a line): enough
// that no line is quite ruler-straight and no curve quite perfect, the way a
// drawing from life never is, and far too little to move a part out of place.
export const LIGHT = { broad: 34, fine: 5, mix: 0.82, depth: 10, azimuth: 225, elevation: 50, shade: 1.45, glow: 1.25, smooth: 2.5, wobble: 0.012, sway: 6 };

export function volumeFilter(id, k, L = LIGHT) {
  const flat = Math.sin((L.elevation * Math.PI) / 180); // how a level surface is lit
  const u = (v) => r2(v / k);
  return `<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${r2(L.wobble * k * 1000) / 1000}" numOctaves="2" seed="7" result="noise"/>
<feDisplacementMap in="SourceGraphic" in2="noise" scale="${u(L.sway)}" xChannelSelector="R" yChannelSelector="G" result="drawn"/>
<feGaussianBlur in="drawn" stdDeviation="${u(L.broad)}" result="broad"/>
<feGaussianBlur in="drawn" stdDeviation="${u(L.fine)}" result="fine"/>
<feComposite in="broad" in2="fine" operator="arithmetic" k1="0" k2="${L.mix}" k3="${r2(1 - L.mix)}" k4="0" result="height"/>
<feDiffuseLighting in="height" surfaceScale="${u(L.depth)}" diffuseConstant="1" lighting-color="#ffffff" result="lit0"><feDistantLight azimuth="${L.azimuth}" elevation="${L.elevation}"/></feDiffuseLighting>
<feGaussianBlur in="lit0" stdDeviation="${u(L.smooth)}" result="lit"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 0 0.05  ${-L.shade} 0 0 0 ${r2(L.shade * flat)}" result="shade"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 1  0 0 0 0 0.98  0 0 0 0 0.9  ${L.glow} 0 0 0 ${r2(-L.glow * flat)}" result="glow"/>
<feComposite in="shade" in2="drawn" operator="in" result="shadeIn"/>
<feComposite in="glow" in2="drawn" operator="in" result="glowIn"/>
<feMerge><feMergeNode in="drawn"/><feMergeNode in="shadeIn"/><feMergeNode in="glowIn"/></feMerge>
</filter>`;
}

const LIT = "mount-volume";
const lit = (part, k) => `<g filter="url(#${LIT})">${soften(easeInk(part, k))}</g>`;

// The mounted document, given the measured boxes of the specimen and fig. 2.
export function mount(doc, { spec, fig }) {
  const parts = splitFig(doc.body);
  const [fx, fy, fw] = FRAME;
  const room = { left: fx + MARGIN, right: fx + fw - MARGIN, top: fy + MARGIN };
  let body;
  if (!parts.fig || !fig) {
    const p = place(spec.solid, spec.any, ZONES.alone, room);
    body = `<g transform="${transform(p)}">${lit(parts.spec, p.k)}</g>`;
    return { size: doc.size, view: FRAME, defs: doc.defs + volumeFilter(LIT, p.k), body, placed: { spec: p } };
  }
  const pf = place(fig.solid, fig.any, ZONES.fig, room);
  // the specimen may come no nearer the fig. 2 than GAP, wherever it landed
  const figLeft = pf.tx + pf.k * fig.any[0];
  const ps = place(spec.solid, spec.any, ZONES.spec, { ...room, right: Math.min(room.right, figLeft - GAP) });
  body = `<g transform="${transform(ps)}">${lit(parts.spec, ps.k)}</g>\n<g transform="${transform(pf)}">${easeInk(parts.fig, pf.k)}</g>`;
  return { size: doc.size, view: FRAME, defs: doc.defs + volumeFilter(LIT, ps.k), body, placed: { spec: ps, fig: pf } };
}
