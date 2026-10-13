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
//   - one light, from the upper left, gives every specimen the same volume,
//     and one finish — softened lines, a painted surface, a tempered palette —
//     makes the collection read as the work of one hand.
//
// The drawing itself is untouched: the renderer measures the specimen and the
// fig. 2 (split at the plate's fig. 2 marker), and wraps each in a transform.
// Scales are capped, because scaling a drawing scales its ink too, and a line
// twice as heavy as its neighbours' is its own kind of inconsistency.
import { hexToRgb, labToRgb, rgbToHex, rgbToLab } from "./shiny.mjs";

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
//
// And it is painted. A third of the plates were drawn as clean vector fills
// and sat beside the watercoloured ones like a different set. So every
// specimen gets the same finish: pigment that has dried a little unevenly —
// a slow mottle (`mottle` its frequency) — and the tooth of the paper under
// it, a fine grain (`grain`). Watercolour white is bare paper, so the
// texture is weighted by how much pigment a colour carries: none in a white,
// most in the deep shades — out = D − paint·(P − ½)·(1 − D) for each channel D
// and pigment noise P. Uniform, it read as dirt on every white. It is worked
// on the colour alone, made opaque, and the drawing's own transparency put
// back after: run on the alpha channel too, it took a contact shadow drawn at
// a quarter opacity down to almost nothing, and every glow and ripple with it.
// Daylight is warm and the shade it leaves is cool — lit by the blue of the
// sky rather than the sun — and that contrast is most of what reads as
// daylight rather than lamplight: `warm` tints the lit side, `cool` the shade.
// The ground throws a little of that warm light back up into the shade, so
// along the edge turned from the sun there is a faint glow (`bounce`, within
// `rim` of the edge, as far as the surface is `away` from the light) — the
// reflected light every illustrator puts on a round thing's dark side. The
// pigment varies a little in hue as well as tone (`hue`), as a wash does.
// (A sepia shade, as first used, made every specimen look lit indoors.)
export const LIGHT = { broad: 34, fine: 5, mix: 0.82, depth: 10, azimuth: 225, elevation: 50, shade: 1.45, glow: 1.25, smooth: 2.5, wobble: 0.012, sway: 6, mottle: 0.013, grain: 0.42, grainShare: 0.35, paint: 0.55, warm: [1, 0.95, 0.84], cool: [0.1, 0.11, 0.19], hue: 0.25, rim: 7, away: 2.2, bounce: 1.4, bounceColour: "#f6dcae", stipple: { freq: 0.55, gain: 1.7, cut: 0.8, sharp: 26, opacity: 0.3, colour: "#2a2420" } };

export function volumeFilter(id, k, L = LIGHT) {
  const flat = Math.sin((L.elevation * Math.PI) / 180); // how a level surface is lit
  const u = (v) => r2(v / k);
  return `<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${r2(L.wobble * k * 1000) / 1000}" numOctaves="2" seed="7" result="noise"/>
<feDisplacementMap in="SourceGraphic" in2="noise" scale="${u(L.sway)}" xChannelSelector="R" yChannelSelector="G" result="drawn"/>
<feTurbulence type="fractalNoise" baseFrequency="${r2(L.mottle * k * 1000) / 1000}" numOctaves="2" seed="23" result="m0"/>
<feColorMatrix in="m0" type="matrix" values="1 0 0 0 0  ${r2(1 - L.hue)} ${L.hue} 0 0 0  ${r2(1 - L.hue)} 0 ${L.hue} 0 0  0 0 0 0 1" result="mottle"/>
<feTurbulence type="fractalNoise" baseFrequency="${r2(L.grain * k * 1000) / 1000}" numOctaves="2" seed="41" result="g0"/>
<feColorMatrix in="g0" type="matrix" values="0 1 0 0 0  0 1 0 0 0  0 1 0 0 0  0 0 0 0 1" result="grain"/>
<feComposite in="mottle" in2="grain" operator="arithmetic" k1="0" k2="${r2(1 - L.grainShare)}" k3="${L.grainShare}" k4="0" result="pigment"/>
<feColorMatrix in="drawn" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="opaque"/>
<feComposite in="opaque" in2="pigment" operator="arithmetic" k1="${L.paint}" k2="${1 - L.paint / 2}" k3="${-L.paint}" k4="${L.paint / 2}" result="p0"/>
<feComposite in="p0" in2="drawn" operator="in" result="painted"/>
<feGaussianBlur in="drawn" stdDeviation="${u(L.broad)}" result="broad"/>
<feGaussianBlur in="drawn" stdDeviation="${u(L.fine)}" result="fine"/>
<feComposite in="broad" in2="fine" operator="arithmetic" k1="0" k2="${L.mix}" k3="${r2(1 - L.mix)}" k4="0" result="height"/>
<feDiffuseLighting in="height" surfaceScale="${u(L.depth)}" diffuseConstant="1" lighting-color="#ffffff" result="lit0"><feDistantLight azimuth="${L.azimuth}" elevation="${L.elevation}"/></feDiffuseLighting>
<feGaussianBlur in="lit0" stdDeviation="${u(L.smooth)}" result="lit"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 ${L.cool[0]}  0 0 0 0 ${L.cool[1]}  0 0 0 0 ${L.cool[2]}  ${-L.shade} 0 0 0 ${r2(L.shade * flat)}" result="shade"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 ${L.warm[0]}  0 0 0 0 ${L.warm[1]}  0 0 0 0 ${L.warm[2]}  ${L.glow} 0 0 0 ${r2(-L.glow * flat)}" result="glow"/>
<feComposite in="shade" in2="drawn" operator="in" result="shadeIn"/>
<feComposite in="glow" in2="drawn" operator="in" result="glowIn"/>
<feColorMatrix in="drawn" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="dA"/>
<feGaussianBlur in="dA" stdDeviation="${u(L.rim)}" result="dB"/>
<feComposite in="dA" in2="dB" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="rim"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${-L.away} 0 0 0 ${r2(L.away * flat)}" result="away"/>
<feComposite in="rim" in2="away" operator="arithmetic" k1="${L.bounce}" k2="0" k3="0" k4="0" result="b0"/>
<feFlood flood-color="${L.bounceColour}"/>
<feComposite in2="b0" operator="in" result="bounceIn"/>
${fineSurface(L, k, flat)}
<feMerge><feMergeNode in="painted"/><feMergeNode in="shadeIn"/><feMergeNode in="glowIn"/><feMergeNode in="bounceIn"/>${L.stipple ? '<feMergeNode in="stippleIn"/>' : ""}</feMerge>
</filter>`;
}

// The finest level of the finish: stipple. Shade built from fine ink dots, the
// way a scientific botanical plate is shaded — none where the surface faces
// the light, gathering where it turns away. A fine noise is thresholded
// against how far each point is in shade, so the dots appear with the shadow
// rather than lying over everything as a texture; spread evenly, as first
// tried, they read as dirt. (A lit micro-relief was tried as well, and gave
// every surface — a glossy apple included — the look of orange peel.)
function fineSurface(L, k, flat) {
  const f = (v) => r2(v * k * 1000) / 1000;
  let s = "";
  if (L.stipple) {
    const S = L.stipple;
    s += `<feTurbulence type="fractalNoise" baseFrequency="${f(S.freq)}" numOctaves="1" seed="83" result="sn"/>
<feColorMatrix in="sn" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="snA"/>
<feColorMatrix in="lit" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 0 0 0 ${r2(flat)}" result="shA"/>
<feComposite in="snA" in2="shA" operator="arithmetic" k1="0" k2="1" k3="${S.gain}" k4="${-S.cut}" result="sv"/>
<feComponentTransfer in="sv" result="sd"><feFuncA type="linear" slope="${S.sharp}" intercept="0"/></feComponentTransfer>
<feFlood flood-color="${S.colour}" flood-opacity="${S.opacity}"/>
<feComposite in2="sd" operator="in" result="s0"/>
<feComposite in="s0" in2="drawn" operator="in" result="stippleIn"/>
`;
  }
  return s;
}

// The collection's palette, tempered. A few plates were painted in candy
// colours — a glossy red, a fire-engine orange — at three times the
// saturation of their neighbours, which no watercolour reaches. Only the
// extremes are touched: chroma above `from` is compressed by `keep`, so a
// muted green is exactly as drawn and a scarlet becomes a deep pigment red.
// Applied to the finished document, plain and shiny alike, leaving masks and
// filters, whose colours are coverage and arithmetic, alone.
export const TEMPER = { from: 52, keep: 0.5 };

export function temperColour(hex, T = TEMPER) {
  const lab = rgbToLab(hexToRgb(hex));
  const C = Math.hypot(lab[1], lab[2]);
  if (C <= T.from) return hex;
  const f = (T.from + (C - T.from) * T.keep) / C;
  return rgbToHex(labToRgb([lab[0], lab[1] * f, lab[2] * f]));
}

export function temper(svg) {
  const cache = new Map();
  const map = (hex) => {
    const key = hex.toLowerCase();
    if (!cache.has(key)) cache.set(key, temperColour(key));
    return cache.get(key);
  };
  return svg
    .split(/(<mask\b[\s\S]*?<\/mask>|<filter\b[\s\S]*?<\/filter>)/)
    .map((p, i) => (i % 2 ? p : p.replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, map)))
    .join("");
}

// Parts that shade each other. Lit as one silhouette, a specimen's parts
// sat flat on one another: a leaf over a bulb, a petal over its neighbour,
// with nothing to say which was in front. Each solid part now casts a soft
// shadow, down and to the right of the light, onto whatever was drawn
// beneath it — and only onto that: the shadows are clipped to the specimen's
// own silhouette, since a part at the edge throws its shadow onto the
// ground far below, not onto the air beside it. The shadow is cool, as the
// light's is.
//
// Only solid parts of some size cast: a fill under half opacity is a wash
// or a glow, a part with its own filter is already a shadow or a blur, and a
// freckle or a dot given a shadow stands up off the surface like a stud.
// And only the opaque body of a part casts (alpha above 0.85): a glow drawn
// as one gradient with no opacity of its own, Morelull's, threw a grey disc.
export const CAST = { blur: 3.2, dx: 2.6, dy: 3.4, colour: "#1b2033", opacity: 0.34, min: 16, big: 30 };

export function castFilter(id, k, C = CAST) {
  const u = (v) => r2(v / k);
  return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
<feComponentTransfer in="SourceAlpha" result="solid"><feFuncA type="linear" slope="6.67" intercept="-5.67"/></feComponentTransfer>
<feGaussianBlur in="solid" stdDeviation="${u(C.blur)}"/>
<feOffset dx="${u(C.dx)}" dy="${u(C.dy)}" result="b"/>
<feFlood flood-color="${C.colour}" flood-opacity="${C.opacity}"/>
<feComposite in2="b" operator="in" result="sh"/>
<feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>`;
}

// The silhouette the cast shadows are clipped to: everything drawn, at full
// strength. Copying each part's own transparency, as it first did, masked a
// quarter-opacity ground shadow down to a quarter of a quarter. A shadow that
// falls on the ground shadow or on water is, after all, a shadow on the ground.
const SILHOUETTE = `<filter id="mount-white" color-interpolation-filters="sRGB"><feFlood flood-color="#ffffff"/><feComposite in2="SourceAlpha" operator="in"/><feComponentTransfer><feFuncA type="linear" slope="40"/></feComponentTransfer></filter>`;

const num = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}="(-?[\\d.]+)"`)); return m ? +m[1] : null; };

// A rough size for one self-closing element, in its own units — enough to
// tell a leaf from a freckle, which is all it is asked.
export function partSize(tag) {
  const s = +(tag.match(/scale\((-?[\d.]+)/) || [0, 1])[1];
  if (/^<circle\b/.test(tag)) { const r = num(tag, "r") ?? 0; return [2 * r * s, 2 * r * s]; }
  if (/^<ellipse\b/.test(tag)) return [2 * (num(tag, "rx") ?? 0) * s, 2 * (num(tag, "ry") ?? 0) * s];
  const d = (tag.match(/\bd="([^"]*)"/) || [])[1];
  if (!d || /[a-df-y]/.test(d) || /[AHV]/.test(d)) return [0, 0]; // relative or arcs: unknown
  const v = (d.match(/-?\d*\.?\d+(?:e[+-]?\d+)?/gi) || []).map(Number);
  if (v.length < 4) return [0, 0];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < v.length; i += 2) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]); }
  return [(x1 - x0) * s, (y1 - y0) * s];
}

export function casts(tag, C = CAST) {
  if (!/^<(path|ellipse|circle)\b/.test(tag)) return false;
  const fill = (tag.match(/\bfill="([^"]*)"/) || [])[1];
  if (!fill || fill === "none") return false;
  if (/\b(filter|clip-path|mask)=/.test(tag)) return false;
  for (const a of ["fill-opacity", "opacity"]) { const o = num(tag, a); if (o !== null && o < 0.5) return false; }
  const [w, h] = partSize(tag);
  return Math.min(w, h) >= C.min && Math.max(w, h) >= C.big;
}

export function withCast(part, id) {
  const wrap = (s) => s.replace(/<(?:path|ellipse|circle)\b[^>]*\/>/g, (t) => (casts(t) ? `<g filter="url(#${id})">${t}</g>` : t));
  return part
    .split(/(<mask\b[\s\S]*?<\/mask>|<clipPath\b[\s\S]*?<\/clipPath>|<pattern\b[\s\S]*?<\/pattern>|<defs\b[\s\S]*?<\/defs>)/)
    .map((p, i) => (i % 2 ? p : wrap(p)))
    .join("");
}

// Where a thing meets the ground. Lit from above, a specimen was as bright at
// its foot as at its middle and seemed to hover just over the floor of the
// case. Two things sit it down: the lowest part of it darkens toward the
// ground, which shades it and hides the sky (`fade` of its height, at most
// `reach`, to `depth`), and a tight dark line lies under its footprint, where
// it actually touches (`line`), beneath the broad soft shadow every plate
// draws for itself.
export const GROUNDING = { fade: 0.2, reach: 70, depth: 0.3, colour: "#1b2033", line: 0.5 };

const LIT = "mount-volume";
const CAST_ID = "mount-cast";
const lit = (part, k, solid, G = GROUNDING) => {
  const drawn = soften(easeInk(part, k));
  const [x0, y0, x1, y1] = solid;
  const h = Math.min((y1 - y0) * G.fade, G.reach / k);
  const settle =
    `<linearGradient id="mount-settle" gradientUnits="userSpaceOnUse" x1="0" y1="${r2(y1 - h)}" x2="0" y2="${r2(y1)}"><stop offset="0" stop-color="${G.colour}" stop-opacity="0"/><stop offset="1" stop-color="${G.colour}" stop-opacity="${G.depth}"/></linearGradient>` +
    `<rect x="${r2(x0 - 400)}" y="${r2(y1 - h)}" width="${r2(x1 - x0 + 800)}" height="${r2(h + 400)}" fill="url(#mount-settle)"/>`;
  // The darkening is clipped to the specimen's solid body only. Clipped to
  // the whole silhouette, as first tried, it also fell across the plate's own
  // ground shadow and laid a grey slab under every specimen.
  const mask = (id, f) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="3000" height="3000"><g filter="url(#${f})">${drawn}</g></mask>`;
  return `<g filter="url(#${LIT})">${mask("mount-silhouette", "mount-white")}${mask("mount-body", "mount-solid")}<g mask="url(#mount-silhouette)">${withCast(drawn, CAST_ID)}</g><g mask="url(#mount-body)">${settle}</g></g>`;
};
const lightDefs = (k) =>
  volumeFilter(LIT, k) + castFilter(CAST_ID, k) + SILHOUETTE +
  `<filter id="mount-solid" color-interpolation-filters="sRGB"><feFlood flood-color="#ffffff"/><feComposite in2="SourceAlpha" operator="in"/><feComponentTransfer><feFuncA type="linear" slope="6.67" intercept="-5.67"/></feComponentTransfer></filter>` +
  `<filter id="mount-touch" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="2.4"/></filter>`;

// The line where it touches, in the plate's own coordinates: under the
// footprint the renderer measured, on the ground line.
const touch = (p, foot, G = GROUNDING) => {
  if (!foot) return "";
  const a = p.tx + p.k * foot[0], b = p.tx + p.k * foot[1];
  return `<ellipse cx="${r2((a + b) / 2)}" cy="${GROUND + 1}" rx="${r2((b - a) / 2 + 3)}" ry="3.2" fill="#1c140c" fill-opacity="${G.line}" filter="url(#mount-touch)"/>`;
};

// The fig. 2 is printed on the same paper. Painted beside a flat vector
// diagram, the specimen and its figure read as two media on one sheet. So
// the figure takes the paper's grain, weighted by pigment as the specimen's
// is — and nothing else: no light, no sway, no mottle, so a ruled line stays
// exactly where it was ruled.
export function paperFilter(id, k, L = LIGHT) {
  const p = L.paint * 0.6;
  return `<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${r2(L.grain * k * 1000) / 1000}" numOctaves="2" seed="41" result="g0"/>
<feColorMatrix in="g0" type="matrix" values="0 1 0 0 0  0 1 0 0 0  0 1 0 0 0  0 0 0 0 1" result="grain"/>
<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="opaque"/>
<feComposite in="opaque" in2="grain" operator="arithmetic" k1="${p}" k2="${1 - p / 2}" k3="${-p}" k4="${p / 2}" result="p0"/>
<feComposite in="p0" in2="SourceGraphic" operator="in"/>
</filter>`;
}

const PAPER = "mount-paper";
const printed = (part, k) => `<g filter="url(#${PAPER})">${easeInk(part, k)}</g>`;

// The mounted document, given the measured boxes of the specimen and fig. 2.
export function mount(doc, { spec, fig }) {
  const parts = splitFig(doc.body);
  const [fx, fy, fw] = FRAME;
  const room = { left: fx + MARGIN, right: fx + fw - MARGIN, top: fy + MARGIN };
  let body;
  if (!parts.fig || !fig) {
    const p = place(spec.solid, spec.any, ZONES.alone, room);
    body = `${touch(p, spec.foot)}<g transform="${transform(p)}">${lit(parts.spec, p.k, spec.solid)}</g>`;
    return { size: doc.size, view: FRAME, defs: doc.defs + lightDefs(p.k), body, placed: { spec: p } };
  }
  const pf = place(fig.solid, fig.any, ZONES.fig, room);
  // the specimen may come no nearer the fig. 2 than GAP, wherever it landed
  const figLeft = pf.tx + pf.k * fig.any[0];
  const ps = place(spec.solid, spec.any, ZONES.spec, { ...room, right: Math.min(room.right, figLeft - GAP) });
  body = `${touch(ps, spec.foot)}<g transform="${transform(ps)}">${lit(parts.spec, ps.k, spec.solid)}</g>\n<g transform="${transform(pf)}">${printed(parts.fig, pf.k)}</g>`;
  return { size: doc.size, view: FRAME, defs: doc.defs + lightDefs(ps.k) + paperFilter(PAPER, pf.k), body, placed: { spec: ps, fig: pf } };
}
