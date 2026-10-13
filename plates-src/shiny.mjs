// The shiny plates: each drawn plate recoloured the way its specimen's shiny
// form is recoloured.
//
// Nobody picks the shiny colours by hand. A specimen's official artwork and
// its shiny artwork are the same drawing with the paint changed, so laid over
// each other pixel for pixel they say exactly what each colour becomes: the
// green body turns olive, the pink bud turns gold, the black line stays black.
// `derivePalette` boils that down to a dozen colour pairs, and `recolour`
// moves every colour in a plate by the pair it most resembles.
//
// What a pair carries across is the change, not the colour. A plate's leaf is
// not painted in the artwork's exact green, and neither are its lights and
// shades, so each is turned by the same hue, scaled by the same chroma and
// lifted by the same lightness as the artwork colour nearest it. A colour
// that resembles nothing in the specimen — the soil, the water in a fig. 2,
// the ink — is left alone, and so is anything inside a <mask> or a <filter>,
// where a colour is a number rather than a paint.
//
//   scripts/shiny-palettes.mjs  derives plates-src/shiny-palettes.json from
//                               the local sprites (npm run sprites)
//   npm run plates:draw -- --shiny   renders public/plates/shiny/<slug>.webp

// ── colour ──────────────────────────────────────────────────────────────────

export function hexToRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

export function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const WHITE = [0.95047, 1, 1.08883];
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
const fi = (t) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));

export function rgbToLab([r, g, b]) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / WHITE[0];
  const y = (0.2126 * R + 0.7152 * G + 0.0722 * B) / WHITE[1];
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / WHITE[2];
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function labToRgb([L, a, b]) {
  const fy = (L + 16) / 116;
  const x = fi(fy + a / 500) * WHITE[0];
  const y = fi(fy) * WHITE[1];
  const z = fi(fy - b / 200) * WHITE[2];
  return [
    gam(3.2406 * x - 1.5372 * y - 0.4986 * z),
    gam(-0.9689 * x + 1.8758 * y + 0.0415 * z),
    gam(0.0557 * x - 0.204 * y + 1.057 * z),
  ];
}

const chroma = ([, a, b]) => Math.hypot(a, b);

// Lightness counts for half: a plate shades one colour from light to dark,
// and every shade of it should find the same pair.
const dist2 = (p, q) => (0.5 * (p[0] - q[0])) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

// ── deriving a palette ──────────────────────────────────────────────────────

// `pixels` is a list of [normalRgb, shinyRgb] for the same point of the two
// artworks. Returns up to `k` pairs [normalHex, shinyHex, share], largest
// first, by k-means over the normal colours: each cluster's pair is its mean
// normal colour and the mean shiny colour of the same pixels.
export function derivePalette(pixels, k = 12, iterations = 16) {
  const pts = pixels.map(([n, s]) => [rgbToLab(n), rgbToLab(s)]);
  if (!pts.length) return [];
  // Seeded by farthest point, from the most common colour, so the result is
  // the same every run and small but distinct regions (an eye-catching bud)
  // still get a centre of their own.
  const centres = [pts[0][0]];
  while (centres.length < k) {
    let best = null, bestD = -1;
    for (const [n] of pts) {
      const d = Math.min(...centres.map((c) => dist2(n, c)));
      if (d > bestD) { bestD = d; best = n; }
    }
    if (bestD < 9) break;
    centres.push(best);
  }
  let groups = [];
  for (let it = 0; it < iterations; it++) {
    groups = centres.map(() => []);
    for (const p of pts) {
      let bi = 0, bd = Infinity;
      centres.forEach((c, i) => { const d = dist2(p[0], c); if (d < bd) { bd = d; bi = i; } });
      groups[bi].push(p);
    }
    groups.forEach((g, i) => { if (g.length) centres[i] = [0, 1, 2].map((j) => g.reduce((s, p) => s + p[0][j], 0) / g.length); });
  }
  const mean = (g, side) => [0, 1, 2].map((j) => g.reduce((s, p) => s + p[side][j], 0) / g.length);
  return groups
    .filter((g) => g.length >= Math.max(3, pts.length * 0.004))
    .map((g) => [rgbToHex(labToRgb(mean(g, 0))), rgbToHex(labToRgb(mean(g, 1))), +(g.length / pts.length).toFixed(4)])
    .sort((a, b) => b[2] - a[2]);
}

// ── applying it ─────────────────────────────────────────────────────────────

// Carry one colour through one pair's change.
export function shift(c, n, s) {
  const L = Math.max(0, Math.min(100, c[0] + (s[0] - n[0])));
  const Cn = chroma(n), Cs = chroma(s);
  // A grey has no hue to turn, so a grey that became a colour (or stayed a
  // grey) moves by the plain difference instead.
  if (Cn < 8) return [L, c[1] + (s[1] - n[1]), c[2] + (s[2] - n[2])];
  const turn = Math.atan2(s[2], s[1]) - Math.atan2(n[2], n[1]);
  const scale = Math.min(3, Cs / Cn);
  const h = Math.atan2(c[2], c[1]) + turn;
  const C = chroma(c) * scale;
  return [L, C * Math.cos(h), C * Math.sin(h)];
}

const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Where a colour resembles the specimen's own colours it takes their change;
// the further it is from all of them, the less it moves, and past NEAR+FAR it
// is not the specimen's colour at all and stays exactly as drawn.
const NEAR = 22, FAR = 22, SPREAD = 14;

// The ink and the ground shadow are the plate's, not the specimen's: very dark
// and nearly grey. Left to the palette they borrowed the change of whatever
// dark shade the artwork had — Oddish's black-green turned every outline and
// its shadow on the ground a rusty red.
const INKY = { L: 30, chroma: 16 };

export function mapColour(hex, palette) {
  if (!palette?.length) return hex;
  const c = rgbToLab(hexToRgb(hex));
  if (c[0] < INKY.L && chroma(c) < INKY.chroma) return hex;
  const pairs = palette.map(([n, s, w]) => [rgbToLab(hexToRgb(n)), rgbToLab(hexToRgb(s)), w]);
  let dmin = Infinity, sw = 0;
  const acc = [0, 0, 0];
  for (const [n, s, w] of pairs) {
    const d = Math.sqrt(dist2(c, n));
    dmin = Math.min(dmin, d);
    const g = Math.max(w, 0.002) ** 0.25 * Math.exp(-(d * d) / (2 * SPREAD * SPREAD));
    if (g < 1e-9) continue;
    const t = shift(c, n, s);
    for (let j = 0; j < 3; j++) acc[j] += g * t[j];
    sw += g;
  }
  const reach = 1 - smoothstep(NEAR, NEAR + FAR, dmin);
  if (!sw || reach <= 0) return hex;
  const moved = acc.map((v) => v / sw);
  return rgbToHex(labToRgb(c.map((v, j) => v + reach * (moved[j] - v))));
}

// A plate marks where its fig. 2 begins, and where it ends if the specimen
// carries on after it. The fig. 2 is a diagram of the field note's point, not
// part of the specimen, and some say it in colour — the same hydrangea blue in
// acid soil and pink in chalk — so a shiny plate leaves it exactly as drawn.
export const FIG_OPEN = "<!-- fig. 2 -->";
export const FIG_CLOSE = "<!-- /fig. 2 -->";

// Recolour every hex colour in an SVG document except inside the fig. 2, a
// <mask> or a <filter>: a mask's white and black are coverage, not paint, and
// a filter's colours are arithmetic. `keep` lists colours a curator has ruled
// must not move on this plate.
export function recolour(svg, palette, { keep = [] } = {}) {
  if (!palette?.length) return svg;
  const kept = new Set(keep.map((k) => k.toLowerCase()));
  const cache = new Map();
  const map = (hex) => {
    const key = hex.toLowerCase();
    if (kept.has(key)) return hex;
    if (!cache.has(key)) cache.set(key, mapColour(key, palette));
    return cache.get(key);
  };
  const parts = svg.split(/(<!-- fig\. 2 -->[\s\S]*?(?:<!-- \/fig\. 2 -->|$))/);
  // A fig. 2's gradients live up in <defs> with everyone else's, outside the
  // marked stretch, so a gradient only the fig. 2 points at is left alone too.
  const refs = (text) => new Set([...text.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map((m) => m[1]));
  const inFig = refs(parts.filter((_, i) => i % 2).join(""));
  const outside = refs(parts.filter((_, i) => i % 2 === 0).join(""));
  const figOnly = [...inFig].filter((id) => !outside.has(id));
  const esc = (id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const skip = new RegExp(
    `(<mask\\b[\\s\\S]*?<\\/mask>|<filter\\b[\\s\\S]*?<\\/filter>` +
      (figOnly.length ? `|<(linearGradient|radialGradient|pattern)\\b[^>]*\\bid="(?:${figOnly.map(esc).join("|")})"[\\s\\S]*?<\\/\\2>` : "") +
      `)`,
  );
  const paint = (part) => {
    let out = "", rest = part, m;
    while ((m = skip.exec(rest))) {
      out += rest.slice(0, m.index).replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, map) + m[0];
      rest = rest.slice(m.index + m[0].length);
    }
    return out + rest.replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, map);
  };
  return parts.map((part, i) => (i % 2 ? part : paint(part))).join("");
}

// The palette a plate is rendered with: the derived pairs, plus any a curator
// added for a colour the artwork does not cover well (listed first, and close
// to the plate's own colour, so they win where they apply).
export function paletteFor(slug, derived, overrides) {
  const o = (slug !== "_about" && overrides[slug]) || {};
  return { palette: [...(o.add || []), ...(derived[slug] || [])], keep: o.keep || [] };
}
