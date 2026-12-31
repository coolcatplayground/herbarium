// Turns the paintings behind Case 02's animation into what the page loads.
//
//   node scripts/import-drought.mjs [names]      reads plates-art/drought/, writes public/drought/
//
// Painted by Codex:
//   whole.png   the cactus before it is cut open
//   land.png    the dry plain, without a sky: the page draws sky and weather
//   skin.png    a slice through the skin, with room for a pore
//   leaf.png    the same through an ordinary leaf, its pore in the same place
//   parts.png   one of the two cells that open the pore, a heap of sand, a tuft of grass, a drop
//   cells-a.png, cells-b.png   a water cell: full, (half full, not used: a cell holds no air), slack, dead
// and from what the case already has:
//   plates-art/cases/cactus.png   the cactus cut open: full, half empty, nearly empty
//
// The four cacti are measured too: where their body begins and ends at every
// height, spines left out. With that one can be bent into the next, and the plant
// shrinks instead of being swapped. The numbers go to components/drought/bodies.json.
//
// Every picture is written twice: AVIF, and WebP for a browser that cannot show it.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
await mkdir(at("public/drought"), { recursive: true });

const only = process.argv.slice(2); // names, or nothing for all of them
async function write(name, img, avif, webp) {
  if (only.length && !only.includes(name)) return;
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const again = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  const a = await again().avif({ quality: avif, effort: 6, chromaSubsampling: "4:4:4" }).toFile(at(`public/drought/${name}.avif`));
  const w = await again().webp({ quality: webp, alphaQuality: 92, effort: 6 }).toFile(at(`public/drought/${name}.webp`));
  console.log(`${name}  ${info.width}x${info.height}  ${(a.size / 1000).toFixed(0)} KB, or ${(w.size / 1000).toFixed(0)} KB`);
}
const pixels = async (img) => img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const clear = { r: 0, g: 0, b: 0, alpha: 0 };

// ---- the four cacti in one row
// where each stands in its painting, with all its spines
const STATES = [
  ["whole", "plates-art/drought/whole.png", { left: 190, top: 80, width: 650, height: 870 }],
  ["full", "plates-art/cases/cactus.png", { left: 2, top: 90, width: 622, height: 840 }],
  ["half", "plates-art/cases/cactus.png", { left: 636, top: 140, width: 484, height: 790 }],
  ["empty", "plates-art/cases/cactus.png", { left: 1136, top: 184, width: 388, height: 746 }],
];
{
  const GAP = 16, row = [], bodies = {};
  let x = GAP;
  for (const [name, file, box] of STATES) {
    const cut = await pixels(sharp(at(file)).extract(box)), { data, info: { width: w, height: h } } = cut;
    // spines that reach the edge of the cutting end softly instead of being chopped
    for (let j = 0; j < h; j++) for (let i = 0; i < 9; i++) for (const k of [i, w - 1 - i]) data[(j * w + k) * 4 + 3] = Math.round(data[(j * w + k) * 4 + 3] * Math.max(0, (i - 1) / 8));
    // open the outline: what is thinner than a spine cluster falls away
    const solid = new Uint8Array(w * h), R = 11;
    for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3] > 200 ? 1 : 0;
    const pass = (src, want) => {
      const out = new Uint8Array(w * h), mid = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        let v = want;
        for (let k = -R; k <= R && v === want; k++) if ((src[j * w + Math.min(w - 1, Math.max(0, i + k))] ?? 0) !== want) v = 1 - want;
        mid[j * w + i] = v;
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        let v = want;
        for (let k = -R; k <= R && v === want; k++) if (mid[Math.min(h - 1, Math.max(0, j + k)) * w + i] !== want) v = 1 - want;
        out[j * w + i] = v;
      }
      return out;
    };
    const open = pass(pass(solid, 1), 0), rows = [];
    for (let j = 0; j < h; j++) {
      let a = -1, b = -1;
      for (let i = 0; i < w; i++) if (open[j * w + i]) { if (a < 0) a = i; b = i; }
      rows.push(a < 0 ? null : [a, b]);
    }
    const wide = Math.max(...rows.map((r) => (r ? r[1] - r[0] : 0))), broad = rows.map((r) => (r && r[1] - r[0] > wide * 0.42 ? 1 : 0));
    const top = broad.indexOf(1), foot = broad.lastIndexOf(1);
    // middle and half width at 25 heights, evened out a little
    const raw = Array.from({ length: 25 }, (_, k) => rows[Math.round(top + ((foot - top) * k) / 24)]).map(([a, b]) => [(a + b) / 2, (b - a) / 2]);
    const even = raw.map((_, k) => [0, 1].map((c) => { const l = raw.slice(Math.max(0, k - 1), k + 2).map((r) => r[c]); return l.reduce((p, q) => p + q) / l.length; }));
    bodies[name] = { left: x, wide: w, high: h, top, foot, lines: even.map(([m, s]) => [Math.round((x + m) * 10) / 10, Math.round(s * 10) / 10]) };
    row.push({ input: await sharp(data, { raw: cut.info }).png().toBuffer(), left: x, top: GAP });
    bodies[name].top += GAP;
    bodies[name].foot += GAP;
    x += w + GAP;
    console.log(name, `body from ${top} to ${foot}, ${wide} wide`);
  }
  const size = { width: x, height: Math.max(...STATES.map(([, , b]) => b.height)) + GAP * 2 };
  await write("cacti", sharp(await sharp({ create: { ...size, channels: 4, background: clear } }).composite(row).png().toBuffer()), 60, 84);
  await writeFile(at("src/components/drought/bodies.json"), `${JSON.stringify({ ...size, ...bodies }).replace(/"(whole|full|half|empty)":/g, '\n  "$1":').replace(/\}\}$/, "}\n}")}\n`);
}

// ---- the plain and the skin: only the part with something on it
await write("land", sharp(at("plates-art/drought/land.png")).extract({ left: 0, top: 560, width: 1536, height: 464 }), 60, 82);
for (const name of ["skin", "leaf"]) await write(name, sharp(at(`plates-art/drought/${name}.png`)).extract({ left: 0, top: 424, width: 1536, height: 600 }), 62, 84);

// ---- the plain picture for a browser that cannot draw: the plain on a clear morning
{
  const W = 1200, H = 580, k = (W * 1.03) / 1536, land = await sharp(at("plates-art/drought/land.png")).extract({ left: 0, top: 560, width: 1536, height: 464 }).resize({ width: Math.round(1536 * k) }).png().toBuffer({ resolveWithObject: true });
  const sky = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#87b5cc"/><stop offset=".34" stop-color="#c3d3cb"/><stop offset=".56" stop-color="#f7e7c6"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/></svg>`);
  const cut = await sharp(land.data).extract({ left: Math.round((land.info.width - W) / 2), top: 0, width: W, height: land.info.height }).png().toBuffer();
  const img = await sharp(sky).composite([{ input: cut, left: 0, top: H - land.info.height }]).removeAlpha().png().toBuffer();
  console.log("plain", ((await sharp(img).webp({ quality: 74, effort: 6 }).toFile(at("public/drought/plain.webp"))).size / 1000).toFixed(0), "KB");
}

// ---- water cells, two of each kind, and two green ones out of the skin
{
  const S = 320, R = 150, out = [];
  for (const [j, name] of ["cells-a", "cells-b"].entries()) {
    const { data, info } = await pixels(sharp(at(`plates-art/drought/${name}.png`))), W = info.width / 2, H = info.height / 2;
    // full, slack, dead: upper left, lower left, lower right
    for (const [i, [qx, qy]] of [[0, 0], [0, 1], [1, 1]].entries()) {
      const b = [1e9, 1e9, 0, 0];
      for (let y = qy * H; y < (qy + 1) * H; y++) for (let x = qx * W; x < (qx + 1) * W; x++) if (data[(y * info.width + x) * 4 + 3] > 128) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
      const box = { left: b[0], top: b[1], width: b[2] - b[0] + 1, height: b[3] - b[1] + 1 };
      out.push({ input: await sharp(at(`plates-art/drought/${name}.png`)).extract(box).resize({ width: R * 2, height: R * 2, fit: "fill" }).png().toBuffer(), left: i * S + S / 2 - R, top: j * S + S / 2 - R });
    }
    // a green cell with its ring of grains and the wall around it
    const [x, y, w, h] = [[231, 604, 145, 286], [512, 604, 134, 286]][j];
    out.push({ input: await sharp(at("plates-art/drought/skin.png")).removeAlpha().extract({ left: x, top: y, width: w, height: h }).resize({ width: S, height: S, fit: "fill" }).png().toBuffer(), left: 3 * S, top: j * S });
  }
  await write("cells", sharp(await sharp({ create: { width: S * 4, height: S * 2, channels: 4, background: clear } }).composite(out).png().toBuffer()), 60, 84);
}

// ---- the small parts, out of the haze they were painted in
{
  const { data, info } = await pixels(sharp(at("plates-art/drought/parts.png")));
  for (let i = 3; i < data.length; i += 4) {
    const k = Math.min(1, Math.max(0, (data[i] - 233) / 14));
    data[i] = Math.round(255 * k * k * (3 - 2 * k));
    // between the stalks of grass the haze is as solid as they are, but white
    const x = ((i - 3) / 4) % info.width, y = Math.floor((i - 3) / 4 / info.width), [r, g, b] = [data[i - 3], data[i - 2], data[i - 1]];
    const heap = (x >= info.width / 2) !== (y >= info.height / 2);
    if (heap) data[i] *= 1 - Math.min(1, Math.max(0, (Math.min(r, g, b) - 196) / 22)) * Math.min(1, Math.max(0, (40 - (Math.max(r, g, b) - Math.min(r, g, b))) / 16));
  }
  const clean = sharp(data, { raw: info }), W = info.width / 2, H = info.height / 2, whole = await clean.png().toBuffer();
  const bounds = (x0, y0) => {
    const b = [1e9, 1e9, 0, 0];
    for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) if (data[(y * info.width + x) * 4 + 3] > 40) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    return { left: b[0], top: b[1], width: b[2] - b[0] + 1, height: b[3] - b[1] + 1 };
  };
  // where each goes on the sheet: x, y, the room it has
  const PLACES = [[0, 0, 0, 0, 320, 320], [W, 0, 0, 320, 1024, 192], [0, H, 352, 0, 320, 320], [W, H, 704, 0, 192, 192]], out = [];
  for (const [x0, y0, x, y, w, h] of PLACES) {
    const box = bounds(x0, y0), k = Math.min((w - 8) / box.width, (h - 8) / box.height, 1);
    const cut = await sharp(whole).extract(box).resize({ width: Math.round(box.width * k), height: Math.round(box.height * k) }).png().toBuffer({ resolveWithObject: true });
    out.push({ input: cut.data, left: x + Math.round((w - cut.info.width) / 2), top: y + Math.round((h - cut.info.height) / 2) });
    console.log("part", box.width, box.height, "at", k.toFixed(2));
  }
  await write("parts", sharp(await sharp({ create: { width: 1024, height: 512, channels: 4, background: clear } }).composite(out).png().toBuffer()), 60, 84);
}
