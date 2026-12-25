// Turns the Case Files' paintings into what the consoles show.
//
//   node scripts/import-case-art.mjs      reads plates-art/cases/, writes public/cases/
//
// Three originals, painted by Codex on transparent ground:
//   rose.png      two blooms with petals in neutral grey, for the sliders to colour
//   cactus.png    one cactus three times over: full, half empty, nearly empty
//   insects.png   a bee, a milkweed bug and a monarch caterpillar, side by side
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

// ---- the rose: a picture, and a mask of each bloom's petals to lay a colour on
{
  const src = await pixels(sharp(from("rose.png")));
  const box = bounds(src.data, src.info);
  const { data, info } = await pixels(image(src.data, src.info).extract(box).resize({ width: 960 }));
  const { width, height } = info;
  const masks = { left: Buffer.alloc(width * height * 4, 255), right: Buffer.alloc(width * height * 4, 255) };
  for (let i = 0; i < width * height; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    // Petals are the only thing here without a colour of their own.
    const colour = Math.max(r, g, b) - Math.min(r, g, b);
    const petal = i / width < height * 0.5 ? Math.min(1, Math.max(0, (30 - colour) / 14)) : 0;
    const left = i % width < width * 0.49;
    masks.left[i * 4 + 3] = left ? Math.round(a * petal) : 0;
    masks.right[i * 4 + 3] = left ? 0 : Math.round(a * petal);
    // Lifted towards white, or every colour laid over them would come out darker
    // than the one the model worked out.
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.min(255, Math.round(data[i * 4 + c] * (1 + 0.14 * petal)));
  }
  report("rose.webp", await image(data, info).webp({ quality: 84, alphaQuality: 90 }).toFile(to("rose.webp")));
  for (const side of ["left", "right"]) {
    report(`rose-${side}.webp`, await image(masks[side], info).webp({ quality: 10, alphaQuality: 80 }).toFile(to(`rose-${side}.webp`)));
  }
}

// ---- everything else is cut apart and trimmed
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
await cut("insects.png", ["detox", "insensitivity", "sequestration"], [0.33, 0.66]);
