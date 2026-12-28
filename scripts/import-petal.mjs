// Turns the paintings behind Case 01's animation into what the page loads.
//
//   node scripts/import-petal.mjs      reads plates-art/petal/, writes public/petal/
//
// Painted by Codex:
//   cell-wide.png, cell-tall.png   the inside of one petal cell, for a wide and an upright stage
//   helpers.png                    three makers, the sugar-fixer, half a gate and a bubble, on clear ground
// and, from what the site already has:
//   plates-art/cases/rose.png      the spray, larger than the console's own copy because the view goes into it
//   grafting-bench.png             the room it stands in, far out of focus
//
// Every picture is written twice: AVIF, and WebP for a browser that cannot show it.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
await mkdir(at("public/petal"), { recursive: true });

async function write(name, img, avif, webp) {
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const again = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  const a = await again().avif({ quality: avif, effort: 6, chromaSubsampling: "4:4:4" }).toFile(at(`public/petal/${name}.avif`));
  const w = await again().webp({ quality: webp, alphaQuality: 90, effort: 6 }).toFile(at(`public/petal/${name}.webp`));
  console.log(`${name}  ${info.width}x${info.height}  ${(a.size / 1000).toFixed(0)} KB, or ${(w.size / 1000).toFixed(0)} KB`);
}

const pixels = async (img) => img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
function bounds({ data, info: { width } }, x0, x1, y0, y1) {
  const b = [x1, y1, x0, y0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (data[(y * width + x) * 4 + 3] < 24) continue;
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  }
  return { left: b[0], top: b[1], width: b[2] - b[0] + 1, height: b[3] - b[1] + 1 };
}

// ---- the inside of the cell
for (const name of ["cell-wide", "cell-tall"]) {
  if (existsSync(at(`plates-art/petal/${name}.png`))) await write(name, sharp(at(`plates-art/petal/${name}.png`)).removeAlpha(), 80, 90);
}

// ---- the helpers: each trimmed, then centred in a square of one sheet
{
  const sheet = await pixels(sharp(at("plates-art/petal/helpers.png")));
  const w = sheet.info.width / 3, h = sheet.info.height / 2, S = 320, inner = 304;
  const cells = await Promise.all([0, 1, 2, 3, 4, 5].map(async (i) => {
    const x = Math.round((i % 3) * w), y = Math.round(Math.floor(i / 3) * h);
    const box = bounds(sheet, x, Math.round(x + w), y, Math.round(y + h)), long = Math.max(box.width, box.height);
    const cut = await sharp(at("plates-art/petal/helpers.png")).extract(box).resize({ width: Math.round((box.width / long) * inner), height: Math.round((box.height / long) * inner) }).png().toBuffer({ resolveWithObject: true });
    return { input: cut.data, left: (i % 3) * S + Math.round((S - cut.info.width) / 2), top: Math.floor(i / 3) * S + Math.round((S - cut.info.height) / 2) };
  }));
  await write("helpers", sharp(await sharp({ create: { width: S * 3, height: S * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).png().toBuffer()), 62, 84);
}

// ---- the spray, and where its petals are: red for the left bloom, green for the right
{
  const src = await pixels(sharp(at("plates-art/cases/rose.png")));
  const box = bounds(src, 0, src.info.width, 0, src.info.height);
  const { data, info } = await pixels(sharp(at("plates-art/cases/rose.png")).extract(box));
  const { width, height } = info, mask = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    // petals are the only thing here without a colour of their own
    const petal = i / width < height * 0.5 ? Math.min(1, Math.max(0, (30 - (Math.max(r, g, b) - Math.min(r, g, b))) / 14)) : 0;
    mask[i * 3 + (i % width < width * 0.49 ? 0 : 1)] = Math.round(a * petal);
  }
  await write("spray", sharp(data, { raw: info }), 62, 84);
  await write("spray-mask", sharp(mask, { raw: { width, height, channels: 3 } }).resize({ width: 640 }), 55, 70);
}

// ---- the open door behind the rose, as a lens focused on the rose would see it.
// A lens mixes light, not paint: blurred as light, the bright spots stay bright.
{
  const room = sharp(at("grafting-bench.png")).removeAlpha(), { width: W, height: H } = await room.metadata();
  const part = { left: Math.round(W * 0.4), top: Math.round(H * 0.015), width: Math.round(W * 0.58), height: Math.round(H * 0.58) };
  const { data, info } = await room.extract(part).resize({ width: 640 }).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, n = 3;
  let light = Float32Array.from(data, (x) => (x / 255) ** 2.6);
  // three plain averages after each other come out as round as a lens would have it
  const average = (from, r, across) => {
    const to = new Float32Array(from.length), [long, wide, step, row] = across ? [w, h, n, w * n] : [h, w, w * n, n];
    for (let j = 0; j < wide; j++) for (let c = 0; c < n; c++) {
      const at = (i) => from[j * row + Math.min(long - 1, Math.max(0, i)) * step + c];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < long; i++) {
        to[j * row + i * step + c] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    return to;
  };
  for (let k = 0; k < 3; k++) light = average(average(light, 9, true), 9, false);
  const back = Uint8Array.from(light, (x) => Math.round(x ** (1 / 2.6) * 255));
  await write("bench", sharp(back, { raw: info }), 62, 78);
}
