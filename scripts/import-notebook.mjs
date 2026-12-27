// The visitor's notebook, from its paintings to the pieces the site uses.
//
//   node scripts/import-notebook.mjs
//
//   plates-art/notebook/stamps-a.png  -> public/notebook/marks/  one ink stamp to a
//   plates-art/notebook/stamps-b.png     habitat, as a mask: the page inks it
//   plates-art/notebook/things.png    -> public/notebook/  the notebook shut, a brass
//                                        corner, a strip of tape, the ribbon
//   plates-art/notebook/leather.png   -> public/notebook/leather.webp  tiles
//
// The garden it lies in is a room like any other: front-garden.png in the repo
// root, encode-rooms.mjs.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MARKS } from "../src/data/marks.js";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
await mkdir(at("public/notebook/marks"), { recursive: true });
let total = 0;
const report = (name, { width, height, size }) => {
  total += size;
  console.log(`${name.padEnd(24)} ${`${width}x${height}`.padEnd(9)} ${(size / 1000).toFixed(1)} KB`);
};

// Three by three on each sheet, named by the habitat they stand for.
const SHEETS = {
  "stamps-a.png": ["water", "ground", "fire", "rock", "dark", "poison", "fighting", "flying", "bug"],
  "stamps-b.png": ["fairy", "dragon", "ghost", "psychic", "steel", "ice", "electric", "normal", "none"],
};
const MARK = 256;
// The same stamps once more in one strip, for where they stand 20 to 34 pixels
// wide: bolder, or the engraving fades to grey.
const SMALL = 72;
const strip = [];

for (const [sheet, keys] of Object.entries(SHEETS)) {
  const { data, info } = await sharp(at(`plates-art/notebook/${sheet}`)).flatten({ background: "#fff" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  for (const [i, key] of keys.entries()) {
    const x0 = Math.round(((i % 3) * W) / 3);
    const y0 = Math.round((Math.floor(i / 3) * H) / 3);
    const cell = { l: W, t: H, r: 0, b: 0 };
    for (let y = y0; y < y0 + Math.floor(H / 3); y++) {
      for (let x = x0; x < x0 + Math.floor(W / 3); x++) {
        if (data[y * W + x] > 110) continue;
        cell.l = Math.min(cell.l, x);
        cell.r = Math.max(cell.r, x);
        cell.t = Math.min(cell.t, y);
        cell.b = Math.max(cell.b, y);
      }
    }
    // The ring is the widest thing in its cell, so what holds the ink holds it.
    const width = cell.r - cell.l + 1;
    const height = cell.b - cell.t + 1;
    if (Math.abs(width - height) > 14) throw new Error(`${key}: ${width}x${height} is not a round stamp`);
    const alpha = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const light = data[(cell.t + y) * W + cell.l + x];
        // White paper to nothing and full black to full ink, with the breath of
        // grey the painter leaves on the paper taken out.
        alpha[(y * width + x) * 4 + 3] = Math.max(0, Math.min(255, Math.round(((228 - light) / 200) * 255)));
      }
    }
    const mark = sharp(alpha, { raw: { width, height, channels: 4 } });
    report(`marks/${key}.webp`, await mark.clone().resize(MARK, MARK, { fit: "fill" }).webp({ quality: 40, alphaQuality: 60, effort: 6 }).toFile(at(`public/notebook/marks/${key}.webp`)));
    const small = await mark.resize(SMALL - 2, SMALL - 2, { fit: "fill" }).raw().toBuffer();
    for (let p = 3; p < small.length; p += 4) small[p] = Math.min(255, Math.round(small[p] * 1.7));
    strip.push({ input: small, raw: { width: SMALL - 2, height: SMALL - 2, channels: 4 }, left: MARKS.indexOf(key) * SMALL + 1, top: 1 });  }
}

const blank = sharp({ create: { width: SMALL * MARKS.length, height: SMALL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
report("marks/small.webp", await blank.composite(strip).webp({ quality: 40, alphaQuality: 60, effort: 6 }).toFile(at("public/notebook/marks/small.webp")));

// Each thing in its own quarter of the sheet, and how large the page needs it.
const THINGS = {
  "shut.webp": [[60, 0, 660, 1024], { height: 300 }],
  "corner.webp": [[900, 0, 300, 310], { width: 150 }],
  "tape.webp": [[760, 320, 680, 190], { width: 320 }],
  "ribbon.webp": [[980, 520, 200, 470], { width: 84 }],
};
const things = await sharp(at("plates-art/notebook/things.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
// Anything fainter than this is the painter's breath on an empty ground.
const FLOOR = 24;
for (let i = 3; i < things.data.length; i += 4) things.data[i] = Math.max(0, Math.round(((things.data[i] - FLOOR) * 255) / (255 - FLOOR)));
for (const [name, [[left, top, width, height], size]] of Object.entries(THINGS)) {
  const piece = await sharp(things.data, { raw: things.info })
    .extract({ left, top, width: Math.min(width, things.info.width - left), height: Math.min(height, things.info.height - top) })
    .png()
    .toBuffer();
  const trimmed = await sharp(piece).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 }).png().toBuffer();
  report(name, await sharp(trimmed).resize(size).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(at(`public/notebook/${name}`)));
}

report("leather.webp", await sharp(at("plates-art/notebook/leather.png")).removeAlpha().resize(512, 512).webp({ quality: 70, effort: 6 }).toFile(at("public/notebook/leather.webp")));
console.log(`${(total / 1000).toFixed(0)} KB in all`);
