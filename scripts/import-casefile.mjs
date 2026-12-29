// The Reading Room's case files: one painted box file becomes all of them.
//
//   node scripts/import-casefile.mjs
//
//   plates-art/library/file.png   -> public/library/files/<cloth>/   cover, lid, tray and front, in every cloth
//                                 -> public/library/files/label.webp  the empty paper label, to be cut in nine
//   plates-art/library/shelf.png  -> public/library/board.webp        the board between two rows
//   public/plates/<name>.avif     -> public/library/files/plants/     the plant on a cover, without the small
//                                                                     figure beside it
//
// The file is painted once, in red, with an empty window and an empty label. Other
// cloths are the same painting with its red turned: gold, brass and paper stay as
// they are. A new case needs no new painting, only a cloth that no neighbour has.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { CLOTHS, COVER_WIDTHS } from "../src/data/caseCloths.js";
import cases from "../src/data/graftingCases.js";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
let total = 0;
const save = async (img, name, options) => {
  const kind = name.endsWith(".avif") ? "avif" : "webp";
  const { width, height, size } = await img[kind]({ quality: kind === "avif" ? 56 : 78, effort: kind === "avif" ? 5 : 6, ...options }).toFile(at(`public/library/${name}`));
  total += size;
  console.log(`${name.padEnd(34)} ${`${width}x${height}`.padEnd(10)} ${(size / 1000).toFixed(0)} KB`);
};

// ---- the painting, without the air around it
const [L, T, W, H] = [23, 22, 1044, 1403];
const { data: red } = await sharp(at("plates-art/library/file.png")).ensureAlpha().extract({ left: L, top: T, width: W, height: H }).raw().toBuffer({ resolveWithObject: true });
const copy = (d) => Buffer.from(d), i4 = (x, y) => (y * W + x) * 4;
// a rectangle taken from somewhere else in the same painting, its edge blended in
// (`outer`: up to the very edge of the painting on the right, with nothing left over)
function patch(d, from, [x0, y0, w, h], soft = 8, outer = false) {
  const src = copy(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = smooth(Math.min(x + 1, outer ? soft : w - x, y + 1, h - y) / soft), s = from(x, y), a = i4(x0 + x, y0 + y), b = i4(s[0], s[1]);
    for (let c = 0; c < 4; c++) d[a + c] = Math.round(src[a + c] * (1 - k) + src[b + c] * k);
  }
}
// there and back again, so that a small piece of cloth covers a large place without a seam
const fold = (v, n) => { const m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };

// ---- the four parts, all in red
// the clasp holds the closed file only
const open = copy(red);
patch(open, (x, y) => [940 + x, 850 + y], [940, 600, W - 940, 196], 10, true);
const RIM = [122, 78, 956, 1324]; // what lies inside the gold lines: left, top, right, bottom
const PAPER = [210, 480, 620, 420]; // plain paper in the window
const CLOTH = [200, 1274, 660, 58]; // plain cloth under the label
function fill(d, colour) {
  for (let y = RIM[1]; y < RIM[3]; y++) for (let x = RIM[0]; x < RIM[2]; x++) {
    const a = i4(x, y), edge = Math.min(x - RIM[0], RIM[2] - 1 - x, y - RIM[1], RIM[3] - 1 - y), c = colour(x, y, edge, a);
    for (let k = 0; k < 3; k++) d[a + k] = clamp(Math.round(c[k]), 0, 255);
  }
}
// the inside of the lid: paper, pasted in
const lid = copy(open);
fill(lid, (x, y, edge) => {
  const b = i4(PAPER[0] + fold(x, PAPER[2]), PAPER[1] + fold(y, PAPER[3])), k = edge < 3 ? 0.72 : 1 - 0.1 * (1 - smooth(edge / 46));
  return [0, 1, 2].map((c) => (red[b + c] + (255 - red[b + c]) * 0.3) * k);
});
// the box: dark in there, a little light from above, and its walls throw a shadow
const tray = copy(open);
fill(tray, (x, y, edge) => {
  const u = (x - RIM[0]) / (RIM[2] - RIM[0]), v = (y - RIM[1]) / (RIM[3] - RIM[1]);
  const glow = Math.exp(-(((u - 0.5) / 0.5) ** 2) - ((v - 0.2) / 0.55) ** 2), wall = 0.35 + 0.65 * smooth((edge - 2) / 54), grain = 1 + 0.05 * Math.sin(y * 0.9 + Math.sin(x * 0.05) * 3);
  return [30 + 48 * glow, 23 + 33 * glow, 17 + 18 * glow].map((c) => c * wall * grain);
});
// its front wall: the foot of the cover without the label, and a gold edge on top
const TOP = 960;
const front = copy(open);
patch(front, (x, y) => [CLOTH[0] + fold(x, CLOTH[2]), CLOTH[1] + fold(y, CLOTH[3])], [134, TOP - 40, 800, 354], 14);
for (let x = 0; x < W; x++) for (let y = 0; y < 13; y++) {
  const a = i4(x, TOP + y), b = i4(200 + fold(x, 640), 983 + y);
  for (let c = 0; c < 3; c++) front[a + c] = red[b + c];
}

// ---- the same in another cloth
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function toLab(r, g, b) {
  [r, g, b] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => clamp(srgb(Math.max(0, v)), 0, 255));
}
const RED = 22; // the hue of the painted cloth, in degrees
function dye(d, { hue, strong = 1, light = 1 }) {
  const out = copy(d);
  if (hue === undefined) return out;
  for (let p = 0; p < d.length; p += 4) {
    const [r, g, b] = [d[p], d[p + 1], d[p + 2]], [l, x, y] = toLab(r, g, b), chroma = Math.hypot(x, y), h = (Math.atan2(y, x) * 180) / Math.PI;
    // red is cloth and leather; from orange on it is worn edge, brass, gold and paper
    const cloth = chroma < 0.012 ? 0 : 1 - smooth((Math.abs(h - RED) - 16) / 22);
    if (cloth <= 0) continue;
    const turned = ((hue + (h - RED) * 0.5) * Math.PI) / 180, [r2, g2, b2] = toRgb(l * light, Math.cos(turned) * chroma * strong, Math.sin(turned) * chroma * strong);
    out[p] = Math.round(r + (r2 - r) * cloth);
    out[p + 1] = Math.round(g + (g2 - g) * cloth);
    out[p + 2] = Math.round(b + (b2 - b) * cloth);
  }
  return out;
}

const raw = (d) => sharp(d, { raw: { width: W, height: H, channels: 4 } });
const only = process.argv[2];
if (only !== "plants") for (const [name, cloth] of Object.entries(CLOTHS)) {
  await mkdir(at(`public/library/files/${name}`), { recursive: true });
  const cover = dye(red, cloth);
  await save(raw(cover).resize({ width: 480 }), `files/${name}/cover.webp`);
  for (const width of COVER_WIDTHS) await save(raw(cover).resize({ width }), `files/${name}/cover-${width}.avif`);
  // the lid opens to the left, so inside it is the other way round
  await save(raw(dye(lid, cloth)).flop().resize({ width: 620 }), `files/${name}/lid.webp`);
  await save(raw(dye(tray, cloth)).resize({ width: 620 }), `files/${name}/tray.webp`);
  // on the shelf only a strip of it is ever seen, behind a cover that opens a little
  await save(raw(dye(tray, cloth)).resize({ width: 320 }), `files/${name}/tray-small.webp`);
  await save(sharp(await raw(dye(front, cloth)).png().toBuffer()).extract({ left: 0, top: TOP, width: W, height: H - TOP }).resize({ width: 800 }), `files/${name}/front.webp`);
}
const LABEL = [170, 1061, 704, 196];
await save(raw(red).extract({ left: LABEL[0], top: LABEL[1], width: LABEL[2], height: LABEL[3] }).resize({ width: 500 }), "files/label.webp");
await save(sharp(at("plates-art/library/shelf.png")).extract({ left: 88, top: 839, width: 1360, height: 116 }), "board.webp");

// ---- the plants on the covers
await mkdir(at("public/library/files/plants"), { recursive: true });
for (const plant of Object.keys(cases)) {
  const { data, info } = await sharp(at(`public/plates/${plant}.avif`)).flatten({ background: "#ffffff" }).raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info;
  // whatever hangs together, seen from a little further away: the largest piece is the
  // plant, and everything else in its neighbourhood is painted over
  const Z = 5, mw = Math.floor(w / Z), mh = Math.floor(h / Z), owner = new Int32Array(mw * mh).fill(-1), size = [];
  const ink = (x, y) => { let n = 0; for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) { const p = ((y * Z + j) * w + x * Z + i) * 3; n += Math.min(data[p], data[p + 1], data[p + 2]) < 226; } return n > 2; };
  const dark = Uint8Array.from({ length: mw * mh }, (_, p) => ink(p % mw, Math.floor(p / mw)));
  for (let s = 0; s < dark.length; s++) {
    if (!dark[s] || owner[s] >= 0) continue;
    const id = size.length, stack = [s];
    owner[s] = id;
    size.push(0);
    while (stack.length) {
      const p = stack.pop(), x = p % mw, y = (p - x) / mw;
      size[id]++;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = p + j * mw + i; if (x + i >= 0 && x + i < mw && y + j >= 0 && y + j < mh && dark[q] && owner[q] < 0) { owner[q] = id; stack.push(q); } }
    }
  }
  const plant_ = size.indexOf(Math.max(...size));
  let l = w, r = 0, t = h, b = 0;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const o = owner[y * mw + x];
    if (o === plant_) { l = Math.min(l, x * Z); r = Math.max(r, x * Z + Z); t = Math.min(t, y * Z); b = Math.max(b, y * Z + Z); }
    else if (o >= 0 && size[o] > 12) for (let j = -2 * Z; j < 3 * Z; j++) for (let i = -2 * Z; i < 3 * Z; i++) { const px = x * Z + i, py = y * Z + j; if (px >= 0 && py >= 0 && px < w && py < h && owner[Math.min(mh - 1, Math.floor(py / Z)) * mw + Math.min(mw - 1, Math.floor(px / Z))] !== plant_) data.fill(255, (py * w + px) * 3, (py * w + px) * 3 + 3); }
  }
  // its white ground becomes clear, so that it can lie on any paper
  const clear = Buffer.alloc(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const [r3, g3, b3] = [data[p * 3], data[p * 3 + 1], data[p * 3 + 2]], a = clamp((250 - Math.min(r3, g3, b3)) / 60);
    if (a > 0.012) [r3, g3, b3].forEach((v, c) => { clear[p * 4 + c] = clamp(Math.round((v - 255 * (1 - a)) / a), 0, 255); });
    clear[p * 4 + 3] = a > 0.012 ? Math.round(255 * a) : 0;
  }
  // and only what hangs together with the plant stays: the small figure's shadow is
  // fainter than ink at its end, and two crumbs of it were left on the paper
  const stays = new Uint8Array(w * h), next = [];
  const keep = (x, y) => { const p = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !stays[p] && clear[p * 4 + 3]) { stays[p] = 1; next.push(p); } };
  for (let y = 0; y < mh * Z; y++) for (let x = 0; x < mw * Z; x++) { const o = owner[Math.floor(y / Z) * mw + Math.floor(x / Z)]; if (o === plant_ || (o >= 0 && size[o] <= 12)) keep(x, y); }
  while (next.length) { const p = next.pop(), x = p % w, y = (p - x) / w; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) keep(x + i, y + j); }
  for (let p = 0; p < w * h; p++) if (!stays[p]) clear[p * 4 + 3] = 0;
  for (const kind of ["webp", "avif"]) await save(sharp(clear, { raw: { width: w, height: h, channels: 4 } }).extract({ left: l, top: t, width: Math.min(r, w) - l, height: Math.min(b, h) - t }).resize({ width: 480, height: 480, fit: "inside" }), `files/plants/${plant}.${kind}`, kind === "avif" ? { quality: 60 } : { quality: 82, alphaQuality: 70 });
}
console.log(`together ${(total / 1000).toFixed(0)} KB`);
