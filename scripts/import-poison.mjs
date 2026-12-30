// Turns the paintings behind Case 03's animation into what the page loads.
//
//   node scripts/import-poison.mjs [names]      reads plates-art/poison/, writes public/poison/
//                                                (all of them, or only those named)
//
// Painted by Codex:
//   flower.png   the poisonous flower on the floor of a forest
//   meadow.png   a milkweed meadow out of focus, behind the three animals
//   bee.png, bug.png, worm.png   the animals, with room for the poison but none in it
//   leaf.png     the caterpillar's leaf without the caterpillar
//   cell.png     inside a cell of the bee's kidney
//   nerve.png    the wall of a nerve cell
//   skin.png     a cut through the caterpillar's skin
//   guests.png   four insects on one milkweed plant
//   bee-shut.png, worm-shut.png, bug-open.png   the same animals, the first two seen from
//                outside only, the bug with its side opened: what a lens shows is what is under the skin
//   parts.png    the enzyme's jaw, two halves of a pump, the poison, another poison, crumbs, two beads
//
// Every picture is written twice: AVIF, and WebP for a browser that cannot show it.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const from = (f) => fileURLToPath(new URL(`../plates-art/poison/${f}`, import.meta.url)), to = (f) => fileURLToPath(new URL(`../public/poison/${f}`, import.meta.url));
await mkdir(to("."), { recursive: true });

const only = process.argv.slice(2);
async function write(name, img, avif, webp) {
  if (only.length && !only.includes(name)) return;
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true }), again = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  const [a, w] = await Promise.all([again().avif({ quality: avif, effort: 6, chromaSubsampling: "4:4:4" }).toFile(to(`${name}.avif`)), again().webp({ quality: webp, alphaQuality: 92, effort: 6 }).toFile(to(`${name}.webp`))]);
  console.log(`${name.padEnd(7)} ${info.width}x${info.height}  ${(a.size / 1000).toFixed(0)} KB, or ${(w.size / 1000).toFixed(0)} KB`);
}

// ---- what fills the whole picture
await Promise.all([["flower", 58, 82], ["cell", 52, 78], ["nerve", 54, 80], ["skin", 54, 80], ["guests", 58, 82]].map(([name, avif, webp]) => write(name, sharp(from(`${name}.png`)).removeAlpha(), avif, webp)));
// out of focus anyway, so half of it is enough
await write("meadow", sharp(from("meadow.png")).removeAlpha().resize({ width: 768 }), 56, 80);

// ---- what stands in it. Around a painted thing there is a faint haze, which goes.
async function clean(name) {
  const { data, info } = await sharp(typeof name === "string" ? from(`${name}.png`) : name).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) {
    const k = Math.min(1, Math.max(0, (data[i] - 24) / 200));
    data[i] = Math.round(255 * k * k * (3 - 2 * k));
  }
  return sharp(data, { raw: info });
}
await Promise.all(["bee", "bug"].map(async (name) => write(name, await clean(name), 60, 84)));
{
  const { data, info } = await sharp(from("parts.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) {
    const k = Math.min(1, Math.max(0, (data[i] - 210) / 36));
    data[i] = Math.round(255 * k * k * (3 - 2 * k));
  }
  await write("parts", sharp(await sharp(data, { raw: info }).resize({ width: 1152 }).png().toBuffer()), 62, 86);
}

// ---- the same animals the other way round. Each was painted over the picture it belongs
// to, so only the window in its side is taken from it, and all else is the same to the pixel.
async function over(first, second, [x0, y0, x1, y1]) {
  const [a, b] = await Promise.all([first, second].map((f) => sharp(from(`${f}.png`)).ensureAlpha().raw().toBuffer())), W = 1536, H = 1024, apart = Buffer.alloc(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4;
    apart[y * W + x] = Math.min(255, Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]));
  }
  const one = { raw: { width: W, height: H, channels: 1 } }, wide = await sharp(apart, one).blur(9).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < W * H; i++) apart[i] = wide[i] > 34 ? 255 : 0;
  const soft = await sharp(apart, one).blur(7).extractChannel(0).raw().toBuffer(), out = Buffer.from(a);
  for (let i = 0; i < W * H; i++) {
    const k = Math.min(1, Math.max(0, (soft[i] - 20) / 130));
    for (let c = 0; c < 4; c++) out[i * 4 + c] = a[i * 4 + c] + (b[i * 4 + c] - a[i * 4 + c]) * k;
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}
const SHUT = { bee: await over("bee", "bee-shut", [790, 270, 1275, 585]), worm: await over("worm", "worm-shut", [300, 330, 1060, 640]) }, BUG = await over("bug", "bug-open", [570, 210, 1120, 450]);
await Promise.all([write("bee-shut", await clean(SHUT.bee), 60, 84), write("bug-open", await clean(BUG), 60, 84)]);

// ---- the caterpillar and its leaf, each on its own: it grows, the leaf does not. Along
// its belly it is cut out roughly, and there everything green is the leaf's.
for (const [name, picture] of [["worm", from("worm.png")], ["worm-shut", SHUT.worm]]) {
  const BELLY = [[0, 0], [1536, 0], [1536, 215], [1420, 300], [1352, 330], [1346, 392], [1322, 418], [1290, 424], [1262, 442], [1236, 430], [1218, 452], [1190, 446], [1164, 440], [1152, 484], [1118, 480], [1084, 456], [1050, 476], [1000, 520], [912, 552], [900, 606], [858, 612], [826, 596], [812, 562], [790, 575], [778, 626], [738, 636], [702, 624], [688, 596], [656, 606], [646, 656], [608, 664], [574, 656], [556, 628], [534, 656], [514, 690], [466, 690], [442, 664], [424, 648], [360, 668], [306, 700], [292, 774], [252, 806], [196, 806], [146, 786], [130, 700], [130, 600], [0, 560]];
  const { data, info } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info;
  const inside = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><polygon points="${BELLY.map((p) => p.join()).join(" ")}" fill="#fff"/></svg>`)).flatten({ background: "#000" }).greyscale().raw().toBuffer(), keep = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    keep[i] = a > 24 && inside[i] > 127 && !(g > r + 5 && g > b + 14) ? 255 : 0;
  }
  // single specks go, single holes are filled, and the edge is soft again
  const even = await sharp(keep, { raw: { width: w, height: h, channels: 1 } }).median(5).blur(0.8).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = Math.min(data[i * 4 + 3], Math.max(0, Math.min(255, (even[i] - 60) * 1.7)));
  await write(name, sharp(data, { raw: info }), 60, 84);
}
await write("leaf", await clean("leaf"), 52, 80);

// ---- the three insects once more, small, for the buttons one picks them with
for (const [name, box] of [["bee", [150, 40, 1386, 984]], ["bug", [20, 20, 1500, 960]], ["worm", [0, 60, 1536, 1010]]]) {
  const [x0, y0, x1, y1] = box, sheet = await (await clean(name)).png().toBuffer();
  await write(`${name}-small`, sharp(sheet).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize({ width: 216, height: 144, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }), 60, 82);
}

// ---- what stands on the page until the stage is ready: its first picture, with
// the painting's left edge going on out of focus, just as the stage lets it
{
  const LEFT = 580, { data, info } = await sharp(from("flower.png")).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h, channels: n } = info, W = w + LEFT;
  const wide = Buffer.alloc(W * h * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) {
    const own = x - LEFT, at = Math.round(own < 0 ? 260 * (1 - Math.exp(own / 260)) : own);
    data.copy(wide, (y * W + x) * n, (y * w + at) * n, (y * w + at + 1) * n);
  }
  const raw = { width: W, height: h, channels: n }, soft = await sharp(wide, { raw }).blur(22).raw().toBuffer();
  for (let y = 0; y < h; y++) for (let x = 0; x < LEFT; x++) {
    const t = Math.min(1, (LEFT - x) / 150), k = t * t * (3 - 2 * t), i = (y * W + x) * n;
    for (let c = 0; c < n; c++) wide[i + c] = wide[i + c] * (1 - k) + soft[i + c] * k;
  }
  await write("plain", sharp(wide, { raw }).resize({ width: 1080 }), 46, 66);
}
