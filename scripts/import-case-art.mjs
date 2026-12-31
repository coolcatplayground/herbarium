// Turns the painting of the drying cactus into what Case 02's file shows.
//
//   node scripts/import-case-art.mjs      reads plates-art/cases/, writes public/cases/
//
// Painted by Codex on transparent ground:
//   cactus.png    one cactus three times over: full, half empty, nearly empty
// The rose beside it (rose.png) goes into the stage of Case 01: import-petal.mjs.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const from = (f) => fileURLToPath(new URL(`../plates-art/cases/${f}`, import.meta.url));
const to = (f) => fileURLToPath(new URL(`../public/cases/${f}`, import.meta.url));
await mkdir(to(""), { recursive: true });

const pixels = async (img) => img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const image = (data, { width, height }, channels = 4) => sharp(data, { raw: { width, height, channels } });
const report = (name, { width, height, size }) => console.log(`${name}  ${width}x${height}  ${(size / 1000).toFixed(0)} KB`);

// The box around everything that isn't clear, within one stretch of columns.
function bounds(data, { width, height }, x0 = 0, x1 = width) {
  const b = { left: x1, top: height, right: x0, bottom: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = x0; x < x1; x++) {
      if (data[(y * width + x) * 4 + 3] < 24) continue;
      b.left = Math.min(b.left, x);
      b.right = Math.max(b.right, x);
      b.top = Math.min(b.top, y);
      b.bottom = Math.max(b.bottom, y);
    }
  }
  return { left: b.left, top: b.top, width: b.right - b.left + 1, height: b.bottom - b.top + 1 };
}

// ---- cut apart and trimmed
async function cut(file, names, cuts, scale = 1) {
  const src = await pixels(sharp(from(file)));
  const edges = [0, ...cuts.map((c) => Math.round(c * src.info.width)), src.info.width];
  for (const [i, name] of names.entries()) {
    const box = bounds(src.data, src.info, edges[i], edges[i + 1]);
    report(`${name}.webp`, await image(src.data, src.info).extract(box).resize({ width: Math.round(box.width * scale) }).webp({ quality: 84, alphaQuality: 90 }).toFile(to(`${name}.webp`)));
  }
}
// The three keep one scale, because shrinking is the point.
await cut("cactus.png", ["cactus-full", "cactus-half", "cactus-empty"], [0.41, 0.735], 0.6);
