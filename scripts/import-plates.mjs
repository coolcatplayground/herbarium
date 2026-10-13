// Turns the painted plate originals in plates-art/<slug>.png into the site's
// plates, plain and shiny, exactly where render-plates.mjs writes the drawn
// ones:
//
//   npm run plates:import            every original in plates-art/
//   npm run plates:import oddish     just the ones named
//
// The originals are painted by Codex image generation (from each plate
// module's brief, with its drawn plate as the reference). A plate has to
// stand in the glass case on a transparent ground, so three things happen to
// each:
//
//   1. Its ground is made transparent. They are painted on one already, and
//      that alpha is used; one that arrives on paper has the paper taken off
//      by colour-to-alpha (paint is whatever is darker than the paper, its
//      colour unblended from it, so a wash or a shadow keeps its look).
//   2. It is mounted the way the drawn plates are: scaled to fill 94% of the
//      frame's width at most, centred, with its foot on the same ground line
//      (97.5% down), so painted and drawn plates line up in the gallery.
//   3. The shiny copy is the same painting recoloured with the specimen's
//      shiny palette (plates-src/shiny-palettes.json, with the curator's
//      corrections) — the same arithmetic the drawn plates use, run per pixel.
//
// render-plates.mjs leaves any slug with an original here alone, so a code
// render never overwrites a painting.
import { readdir, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { paletteFor, hexToRgb, rgbToHex, rgbToLab, labToRgb, shift } from "../plates-src/shiny.mjs";
import { figSplit } from "./plate-measure.mjs";

const ART = new URL("../plates-art/", import.meta.url);
const OUT = { plain: new URL("../public/plates/", import.meta.url), shiny: new URL("../public/plates/shiny/", import.meta.url) };
const CARD_OUT = { plain: new URL("../public/plates/card/", import.meta.url), shiny: new URL("../public/plates/card/shiny/", import.meta.url) };
for (const u of [...Object.values(OUT), ...Object.values(CARD_OUT)]) await mkdir(u, { recursive: true });

// the same output as the drawn plates (see render-plates.mjs for why)
const W = 1500, H = 1125;
const AVIF = { quality: 80, chromaSubsampling: "4:4:4", effort: 6 };
const CARD_PX = 640;
const cardOf = (png) =>
  sharp(png).resize(CARD_PX, null, { kernel: "lanczos3" }).webp({ quality: 88, alphaQuality: 92, effort: 6, smartSubsample: true }).toBuffer();

const readJson = async (url) => (existsSync(url) ? JSON.parse(await readFile(url, "utf8")) : {});
const derived = await readJson(new URL("../plates-src/shiny-palettes.json", import.meta.url));
const overrides = await readJson(new URL("../plates-src/shiny-overrides.json", import.meta.url));

// ── 1. the paper comes off ───────────────────────────────────────────────
// Only what is DARKER than the paper is paint: paper grain runs both ways
// round its average, and counting the lighter half as paint turned the sheet
// to speckle. A highlight lighter than the paper is real, though — the flecks
// on a tuber — so a small pocket of "paper" the edge cannot reach is kept, as
// painted.
function unpaper(data, w, h) {
  const n = w * h;
  const corners = [];
  for (const [cx, cy] of [[0, 0], [w - 24, 0], [0, h - 24], [w - 24, h - 24]])
    for (let y = cy; y < cy + 24; y++) for (let x = cx; x < cx + 24; x++) corners.push((y * w + x) * 3);
  const med = (c) => { const v = corners.map((i) => data[i + c]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const B = [med(0), med(1), med(2)];

  const FLOOR = 0.04;
  const alpha = new Float32Array(n);
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0;
    for (let c = 0; c < 3; c++) {
      const d = (B[c] - data[i * 3 + c]) / B[c];
      if (d > a) a = d;
    }
    raw[i] = a;
    alpha[i] = a <= FLOOR ? 0 : Math.min(1, (a - FLOOR) / (1 - FLOOR));
  }

  const LOW = 0.12, POCKET = Math.round(n * 0.002);
  const seen = new Uint8Array(n);
  const stack = [];
  const visit = (i) => { if (!seen[i] && alpha[i] < LOW) { seen[i] = 1; stack.push(i); } };
  const flood = () => {
    const region = [];
    while (stack.length) {
      const i = stack.pop();
      region.push(i);
      const x = i % w;
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < n - w) visit(i + w);
    }
    return region;
  };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  flood();
  const keep = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (seen[s] || alpha[s] >= LOW) continue;
    visit(s);
    const region = flood();
    if (region.length <= POCKET) for (const i of region) keep[i] = 1;
  }

  const out = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const q = i * 4;
    if (keep[i]) {
      for (let c = 0; c < 3; c++) out[q + c] = data[i * 3 + c];
      out[q + 3] = 255;
      continue;
    }
    const a = alpha[i];
    for (let c = 0; c < 3; c++) {
      const col = a > 0 ? B[c] - (B[c] - data[i * 3 + c]) / Math.max(a, raw[i]) : B[c];
      out[q + c] = Math.max(0, Math.min(255, Math.round(col)));
    }
    out[q + 3] = Math.round(a * 255);
  }
  return out;
}

// ── 2. mounted like the drawn plates ─────────────────────────────────────
const FILL_W = 0.94, TOP = 0.06, GROUND = 0.975, MAX_UP = 1.25;
async function mounted(rgba, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (rgba[(y * w + x) * 4 + 3] > 26) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) throw new Error("nothing painted");
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const k = Math.min((FILL_W * W) / bw, ((GROUND - TOP) * H) / bh, MAX_UP);
  const sw = Math.round(bw * k), sh = Math.round(bh * k);
  const part = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: bw, height: bh })
    .resize(sw, sh, { kernel: "lanczos3" })
    .png()
    .toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: part, left: Math.round((W - sw) / 2), top: Math.round(GROUND * H) - sh }])
    .png({ compressionLevel: 1 })
    .toBuffer();
}

// ── 3. the shiny copy ────────────────────────────────────────────────────
// The palette is read off the official artwork, and a painting's colours are
// its own: Oddish's tuber is a muted #547995 in the artwork and a bright
// cobalt here, so only the painting's darkest blues fell within the palette's
// reach and the shiny tuber came out in green and blue patches. So the palette
// is re-anchored first: the painting's main colours are found (k-means in Lab),
// each takes the change of the palette colour nearest it, and every shade of a
// painted part then moves together. A colour nothing in the palette is near —
// a moon, a shadow — is left out and stays as painted.
const REANCHOR = 40; // how far a painted colour may sit from its palette colour
const HUE_GAP = 35; // and how far round the colour wheel, in degrees
function hueGap(p, q) {
  // a near-grey has no hue to disagree with
  if (Math.hypot(p[1], p[2]) < 10 || Math.hypot(q[1], q[2]) < 10) return 0;
  const g = Math.abs(Math.atan2(p[2], p[1]) - Math.atan2(q[2], q[1])) * (180 / Math.PI);
  return Math.min(g, 360 - g);
}
function reanchored(rgba, palette, fig = null) {
  const pairs = palette.map(([n, s, w]) => [rgbToLab(hexToRgb(n)), rgbToLab(hexToRgb(s)), w]);
  const d = (p, q) => Math.sqrt((0.5 * (p[0] - q[0])) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2);
  const pts = [];
  const step = Math.max(1, Math.floor(rgba.length / 4 / 40000));
  for (let q = 0; q < rgba.length; q += 4 * step) {
    if (rgba[q + 3] < 200 || fig?.[q / 4]) continue;
    const lab = rgbToLab([rgba[q], rgba[q + 1], rgba[q + 2]]);
    if (lab[0] < 30 && Math.hypot(lab[1], lab[2]) < 16) continue; // ink, as mapColour leaves it
    pts.push(lab);
  }
  if (pts.length < 50) return palette;
  // seeded from the palette's own colours, plus a spread of the painting's
  let centres = [...pairs.map(([n]) => n), ...Array.from({ length: 6 }, (_, i) => pts[Math.floor(((i + 0.5) * pts.length) / 6)])];
  let members = [];
  for (let it = 0; it < 14; it++) {
    members = centres.map(() => []);
    for (const p of pts) {
      let best = 0, bd = Infinity;
      centres.forEach((c, i) => { const dd = d(p, c); if (dd < bd) { bd = dd; best = i; } });
      members[best].push(p);
    }
    centres = centres.map((c, i) => (members[i].length ? [0, 1, 2].map((j) => members[i].reduce((a, p) => a + p[j], 0) / members[i].length) : c));
  }
  const out = [];
  centres.forEach((c, i) => {
    const share = members[i].length / pts.length;
    if (share < 0.01) return;
    // Near, and the same kind of colour: the sepia ink and the brown of a
    // shadow sit close enough to Oddish's dark leaf green to borrow its change
    // otherwise, and that turn of hue made them red.
    let near = null, nd = Infinity;
    for (const pr of pairs) {
      if (hueGap(c, pr[0]) > HUE_GAP) continue;
      const dd = d(c, pr[0]);
      if (dd < nd) { nd = dd; near = pr; }
    }
    if (!near || nd > REANCHOR) return;
    out.push([rgbToHex(labToRgb(c)), rgbToHex(labToRgb(shift(c, near[0], near[1]))), +share.toFixed(4)]);
  });
  return out.length ? out : palette;
}

// mapColour's arithmetic (shiny.mjs), with the same hue check as above made
// per pixel: a pair moves only colours of its own kind. A drawn plate has a
// handful of flat fills, each plainly one colour or another; a painting has
// every shade between, and without the check the brown of the ink at a
// tuber's foot took the turn of the nearest green.
const NEAR = 22, FAR = 22, SPREAD = 14;
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function mapPainted(src, pairs) {
  const c = rgbToLab(src);
  if (c[0] < 30 && Math.hypot(c[1], c[2]) < 16) return src; // ink
  let dmin = Infinity, sw = 0;
  const acc = [0, 0, 0];
  for (const [n, s, w] of pairs) {
    if (hueGap(c, n) > HUE_GAP) continue;
    const dd = Math.sqrt((0.5 * (c[0] - n[0])) ** 2 + (c[1] - n[1]) ** 2 + (c[2] - n[2]) ** 2);
    dmin = Math.min(dmin, dd);
    const g = Math.max(w, 0.002) ** 0.25 * Math.exp(-(dd * dd) / (2 * SPREAD * SPREAD));
    if (g < 1e-9) continue;
    const t = shift(c, n, s);
    for (let j = 0; j < 3; j++) acc[j] += g * t[j];
    sw += g;
  }
  const reach = 1 - smoothstep(NEAR, NEAR + FAR, dmin);
  if (!sw || reach <= 0) return src;
  return labToRgb(c.map((v, j) => v + reach * (acc[j] / sw - v))).map((v) => Math.max(0, Math.min(255, Math.round(v))));
}

// Box blur, twice over (close enough to a Gaussian), in place.
function blur(a, r) {
  const t = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += a[y * W + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) {
        t[y * W + x] = s / (2 * r + 1);
        s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = 0; y < H; y++) {
        a[y * W + x] = s / (2 * r + 1);
        s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x];
      }
    }
  }
}

// Per distinct colour (a painting has a few hundred thousand), with a colour
// the curator ruled must not move held still — softly, since a painting has no
// exact fills to match.
//
// Then a second pass for what the palette passed over inside the specimen. A
// painted surface is one colour in many shades, and the hue check lets a pair
// move only its own kind: Applin's red skin went green and the yellow
// highlight on it, too far round the wheel from red, stayed yellow, like a
// bruise. So a clear colour left unmoved but surrounded by paint that did move
// takes the same change as its surroundings (the blurred shift of its
// neighbourhood, in Lab). Dark ink and greys never inherit.
const FILL_R = 80;
function recolourPixels(rgba, palette, keep = [], fig = null) {
  const keepLab = keep.map((k) => rgbToLab(hexToRgb(k)));
  const pairs = palette.map(([n, s, w]) => [rgbToLab(hexToRgb(n)), rgbToLab(hexToRgb(s)), w]);
  const n = W * H;
  const cache = new Map();
  const out = Buffer.from(rgba);
  const wt = new Float32Array(n), dL = new Float32Array(n), dA = new Float32Array(n), dB = new Float32Array(n);
  const clear = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const q = i * 4;
    if (fig?.[i]) continue; // the fig. 2 keeps its own colours
    // A faint pixel is a shadow or a wash on the ground, not the specimen, and
    // its stored colour is extreme (unblended from almost nothing): left to the
    // palette, Oddish's tan ground shadow went pink. Recoloured fully from
    // alpha 96, not at all below 24, and in between by degree.
    const a = out[q + 3];
    if (a < 24) continue;
    const by = Math.min(1, (a - 24) / 72);
    const key = (out[q] << 16) | (out[q + 1] << 8) | out[q + 2];
    let e = cache.get(key);
    if (e === undefined) {
      const src = [out[q], out[q + 1], out[q + 2]];
      const lab = rgbToLab(src);
      const to = mapPainted(src, pairs);
      let hold = 0;
      if (keepLab.length) {
        const d = Math.min(...keepLab.map((k) => Math.hypot(lab[0] - k[0], lab[1] - k[1], lab[2] - k[2])));
        hold = 1 - Math.max(0, Math.min(1, (d - 4) / 6));
      }
      const held = to.map((v, c) => Math.round(v + hold * (src[c] - v)));
      const moved = Math.abs(held[0] - src[0]) + Math.abs(held[1] - src[1]) + Math.abs(held[2] - src[2]) > 3;
      const toLab = rgbToLab(held);
      e = {
        held,
        moved,
        d: [toLab[0] - lab[0], toLab[1] - lab[1], toLab[2] - lab[2]],
        lab,
        clear: hold === 0 && lab[0] > 35 && Math.hypot(lab[1], lab[2]) > 18,
      };
      cache.set(key, e);
    }
    for (let c = 0; c < 3; c++) out[q + c] = Math.round(out[q + c] + by * (e.held[c] - out[q + c]));
    if (e.moved) {
      wt[i] = by;
      dL[i] = by * e.d[0];
      dA[i] = by * e.d[1];
      dB[i] = by * e.d[2];
    }
    if (e.clear) clear[i] = 1;
  }
  for (const arr of [wt, dL, dA, dB]) blur(arr, FILL_R);
  // A clear colour that moved less than its neighbourhood — not at all, or
  // only part of the way, as the shades between the red skin and the yellow
  // highlight did, which left a tan rim — makes up the difference.
  for (let i = 0; i < n; i++) {
    if (!clear[i] || wt[i] < 0.15) continue;
    const q = i * 4;
    const e = cache.get((rgba[q] << 16) | (rgba[q + 1] << 8) | rgba[q + 2]);
    const nbr = [dL[i] / wt[i], dA[i] / wt[i], dB[i] / wt[i]];
    const own = e.moved ? e.d : [0, 0, 0];
    const size = Math.hypot(...nbr);
    const ratio = size ? Math.min(1, Math.hypot(...own) / size) : 1;
    if (ratio >= 1) continue;
    const k = smoothstep(0.15, 0.45, wt[i]) * (1 - ratio);
    const by = Math.min(1, (rgba[q + 3] - 24) / 72);
    const to = labToRgb(e.lab.map((v, j) => v + by * (own[j] + k * (nbr[j] - own[j]))));
    for (let c = 0; c < 3; c++) out[q + c] = Math.max(0, Math.min(255, Math.round(to[c])));
  }
  return out;
}

// The fig. 2 is a separate study — often a different organism, Amoonguss's
// death cap — and keeps its own colours in the shiny plate, as it does on the
// drawn plates. The painting follows its drawn plate's layout only roughly,
// and a straight cut does not work: Arboliva's last leaf reaches past the left
// edge of its fig. 2 disc, at another height, so there is no clear column
// between them. So the painting is taken apart into its separate shapes, and a
// shape belongs to the fig. 2 when its centre lies past where the drawn plate
// starts it. Faint pixels outside every shape — shadow, haze — go by which side
// of that line they fall. Returns 1 per pixel for the fig. 2.
function figMask(rgba, figFrac) {
  const n = W * H, figX = figFrac * W;
  const label = new Int32Array(n).fill(-1);
  const isFig = [];
  const stack = [];
  for (let s = 0; s < n; s++) {
    if (label[s] >= 0 || rgba[s * 4 + 3] <= 128) continue;
    const id = isFig.length;
    let sumX = 0, count = 0;
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      sumX += i % W;
      count++;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= n || label[j] >= 0 || rgba[j * 4 + 3] <= 128) continue;
        label[j] = id;
        stack.push(j);
      }
    }
    isFig.push(sumX / count > figX);
  }
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = label[i] >= 0 ? (isFig[label[i]] ? 1 : 0) : i % W > figX ? 1 : 0;
  return mask;
}

async function write(set, slug, png) {
  const avif = await sharp(png).avif(AVIF).toBuffer();
  await writeFile(new URL(`${slug}.avif`, OUT[set]), avif);
  await rm(new URL(`${slug}.webp`, OUT[set]), { force: true });
  await writeFile(new URL(`${slug}.webp`, CARD_OUT[set]), await cardOf(png));
  return `${set} ${Math.round(avif.length / 1024)} KB`;
}

const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const slugs = (existsSync(ART) ? await readdir(ART) : [])
  .filter((f) => f.endsWith(".png"))
  .map((f) => f.slice(0, -4))
  .filter((s) => !only.length || only.includes(s));

// The paintings are asked for on a transparent ground, and that alpha is used
// as it comes — only a painting that arrives on paper is unpapered. The
// generator's "opaque" tops out at 250–254, so the alpha is lifted to reach a
// full 255 there; a shadow moves by the same 2%, which no one can see.
const ALPHA_TOP = 248;
function ownAlpha(rgba) {
  const out = Buffer.from(rgba);
  for (let q = 3; q < out.length; q += 4) out[q] = Math.min(255, Math.round((out[q] * 255) / ALPHA_TOP));
  return out;
}
const transparentShare = (rgba) => {
  let clear = 0;
  for (let q = 3; q < rgba.length; q += 4) if (rgba[q] === 0) clear++;
  return clear / (rgba.length / 4);
};

for (const slug of slugs) {
  let figAt = null;
  const file = fileURLToPath(new URL(`${slug}.png`, ART));
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let rgba;
  if (transparentShare(data) > 0.05) rgba = ownAlpha(data);
  else {
    const { data: rgb } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    rgba = unpaper(rgb, info.width, info.height);
  }
  const plain = await mounted(rgba, info.width, info.height);
  const report = [await write("plain", slug, plain)];
  if (derived[slug]?.length) {
    const { palette, keep } = paletteFor(slug, derived, overrides);
    const { data: px } = await sharp(plain).raw().toBuffer({ resolveWithObject: true });
    const fig = await figSplit(slug).catch(() => null);
    figAt = fig ? (fig.specRight + fig.figLeft) / 2 : null;
    const mask = figAt === null ? null : figMask(px, figAt);
    const anchored = reanchored(px, palette, mask);
    const shiny = await sharp(recolourPixels(px, anchored, keep, mask), { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 1 }).toBuffer();
    report.push(await write("shiny", slug, shiny));
  }
  console.log(`  ${slug.padEnd(24)} painted  ${report.join(", ")}${figAt !== null ? `  (fig. 2 past ${Math.round(100 * figAt)}%)` : ""}`);
}
if (!slugs.length) console.log("no painted originals in plates-art/");
