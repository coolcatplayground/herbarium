// Turns the paintings of a case's room into what the page loads.
//
//   node scripts/import-room.mjs [names]       reads plates-art/room/, writes public/room/
//
// Painted by Codex, all of them seen straight from above:
//   lens.png     the brass hand lens; its glass is a hole
//   slide.png    an antique glass slide: a paper label, and a hole in a brass ring
//   desk.png     the open case file on the workbench; only folder and paper are taken from it
//   wood.png     the workbench with nothing on it
//   things.png   what lies about there, eight things in a grid
//   ways.png     three things that stand for the three guesses of Case 03
//   ways-petal.png, ways-drought.png     the same for Cases 01 and 02
//   extras.png   one rose stem with a red and a blue bud, a petal without colour, a brass knob
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const from = (f) => fileURLToPath(new URL(`../plates-art/room/${f}.png`, import.meta.url)), to = (f) => fileURLToPath(new URL(`../public/room/${f}`, import.meta.url));
await mkdir(to("."), { recursive: true });
const only = process.argv.slice(2);
async function write(name, img, webp, avif) {
  if (only.length && !only.includes(name)) return;
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true }), again = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
  const [w, a] = await Promise.all([again().webp({ quality: webp, alphaQuality: 92, effort: 6 }).toFile(to(`${name}.webp`)), avif && again().avif({ quality: avif, effort: 6, chromaSubsampling: "4:4:4" }).toFile(to(`${name}.avif`))]);
  console.log(`${name.padEnd(10)} ${info.width}x${info.height}  ${(w.size / 1000).toFixed(0)} KB${a ? `, or ${(a.size / 1000).toFixed(0)} KB` : ""}`);
}
// round a painted thing lies a faint haze, which goes
async function clean(name, low = 24, high = 210) {
  const { data, info } = await sharp(from(name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) {
    const k = Math.min(1, Math.max(0, (data[i] - low) / (high - low)));
    data[i] = Math.round(255 * k * k * (3 - 2 * k));
  }
  return sharp(data, { raw: info });
}
const cut = async (img, [x0, y0, x1, y1], size) => sharp(await sharp(await img.png().toBuffer()).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize(size).png().toBuffer());

// ---- the lens. Its glass came out 396 wide and 401.5 high (from its middle at 495, 492), so it
// is widened a little; then the middle is at LENS.at and the glass reaches as far as LENS.glass
// (components/room/Lens.jsx counts in the same numbers).
{
  const wide = Math.round(1254 * (401.5 / 396)), even = await sharp(await (await clean("lens")).png().toBuffer()).resize({ width: wide, height: 1254, fit: "fill" }).png().toBuffer();
  await write("lens", sharp(even).resize({ width: Math.round(wide * 0.72) }), 84, 60);
}

// ---- the slide, from edge to edge of its glass
await write("slide", await cut(sharp(from("slide")), [70, 110, 2102, 614], { width: 1016 }), 84, 62);

// ---- the desk
await write("wood", sharp(from("wood")).removeAlpha().resize({ width: 1440 }), 70, 48);
// folder and paper, to be stretched round whatever is written on it: 64 from every side stay as they are
await write("folder", sharp(from("desk")).removeAlpha().extract({ left: 193, top: 114, width: 1123, height: 784 }), 82, 58);
{
  const all = await clean("things"), buffer = await all.png().toBuffer(), W = 1536, H = 1024;
  // each thing is an island of its own (the shavings are three): nothing of its neighbours comes along
  const THINGS = { twig: [446, 125, [53, 125, 446, 411]], fern: [600, 280, [451, 80, 757, 491]], pencil: [970, 300, [950, 81, 990, 495]], knife: [1330, 300, [1290, 78, 1377, 495]], twine: [100, 750, [53, 582, 383, 923]], shavings: [0, 0, [420, 584, 730, 912]], stamp: [960, 700, [859, 567, 1063, 928]], ink: [1330, 700, [1179, 593, 1491, 921]] };
  const alpha = await sharp(buffer).extractChannel(3).raw().toBuffer(), island = new Uint8Array(W * H);
  let n = 0;
  const boxes = [];
  for (let s = 0; s < W * H; s++) {
    if (island[s] || alpha[s] < 30) continue;
    const stack = [s], box = [W, H, 0, 0];
    island[s] = ++n;
    while (stack.length) {
      const q = stack.pop(), x = q % W, y = (q / W) | 0;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy, k = Y * W + X;
        if (X >= 0 && Y >= 0 && X < W && Y < H && !island[k] && alpha[k] >= 30) { island[k] = n; stack.push(k); }
      }
    }
    boxes[n] = box;
  }
  const raw = await sharp(buffer).raw().toBuffer();
  for (const [name, [, , box]] of Object.entries(THINGS)) {
    const mine = boxes.map((b, i) => b && b[0] >= box[0] - 8 && b[1] >= box[1] - 8 && b[2] <= box[2] + 8 && b[3] <= box[3] + 8 && i).filter(Boolean), own = Buffer.from(raw);
    for (let i = 0; i < W * H; i++) if (!mine.includes(island[i])) own[i * 4 + 3] = 0;
    const [x0, y0, x1, y1] = [Math.max(0, box[0] - 4), Math.max(0, box[1] - 4), box[2] + 5, box[3] + 5];
    await write(name, sharp(await sharp(own, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).png().toBuffer()), 84);
  }
}

// ---- the three guesses of each case, all standing on one line and drawn to one scale
const WAYS = {
  ways: [196, 672, { "way-break": [46, 446], "way-lock": [522, 1006], "way-keep": [1052, 1500] }],
  "ways-petal": [116, 778, { "way-pigment": [36, 486], "way-sap": [486, 970], "way-plant": [996, 1524] }],
  "ways-drought": [157, 672, { "way-carry": [32, 464], "way-night": [480, 1014], "way-shut": [1056, 1490] }],
};
for (const [sheet, [top, height, things]] of Object.entries(WAYS)) {
  if (only.length && !Object.keys(things).some((name) => only.includes(name))) continue;
  const buffer = await (await clean(sheet, 16, 200)).png().toBuffer();
  for (const [name, [x0, x1]] of Object.entries(things)) await write(name, sharp(await sharp(buffer).extract({ left: x0, top, width: x1 - x0, height }).resize({ height: 440 }).png().toBuffer()), 84);
}

// ---- Case 01: the two answers to its last question (the second is the grafted rose of the
// guesses), a petal that is given its colour by the page, and the knob on its plates
{
  const buffer = await (await clean("extras", 16, 200)).png().toBuffer();
  for (const [name, [x0, y0, x1, y1], height] of [["theory-one", [14, 100, 496, 954], 440], ["petal", [507, 255, 989, 751], 240], ["knob", [1030, 264, 1484, 731], 176]]) await write(name, sharp(await sharp(buffer).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize({ height }).png().toBuffer()), 86);
}

// ---- the cases as they hang on the bench: a tall piece of each case's own first picture. Two
// of them are photographs of the stage (roses and cactus are coloured and lit there), the
// third is the painting itself.
{
  const PANELS = { pigment: ["room/panel-pigment", [34, 60, 803, 1021]], succulence: ["room/panel-succulence", [34, 90, 803, 1051]], toxinResistance: ["poison/flower", [576, 0, 1395, 1024]] };
  for (const [key, [file, [x0, y0, x1, y1]]] of Object.entries(PANELS)) {
    const picture = sharp(fileURLToPath(new URL(`../plates-art/${file}.png`, import.meta.url))).removeAlpha().extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize({ width: 760 });
    await write(`../cases/panel-${key}`, picture, 80, 56);
  }
  // Two in a row leave the third by itself. It is hung across the whole row then, and shows
  // more of its painting.
  await write("../cases/panel-toxinResistance-wide", sharp(fileURLToPath(new URL("../plates-art/poison/flower.png", import.meta.url))).removeAlpha().extract({ left: 0, top: 118, width: 1536, height: 768 }), 80, 54);
}
