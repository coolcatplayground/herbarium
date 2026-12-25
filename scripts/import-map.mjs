// The map in the corner, from its paintings to the web copies.
//
//   node scripts/import-map.mjs
//
//   plates-art/map/plan.png -> public/map/plan.webp    the whole floor plan, unfolded
//                              public/map/lens.webp    a lighter one for the lens,
//                                                      which is on every page
//   plates-art/map/cat.png  -> public/map/cat-*.webp   asleep, and two steps of a walk
//
// src/data/floorPlan.js holds the walls, doors and habitats measured on the plan. A
// new painting needs new numbers there, or the buttons will miss their rooms.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
await mkdir(at("public/map"), { recursive: true });
const report = (name, { width, height, size }) => console.log(`${name}  ${width}x${height}  ${(size / 1000).toFixed(0)} KB`);

const plan = at("plates-art/map/plan.png");
report("plan.webp", await sharp(plan).resize(1254, 1254).webp({ quality: 78, effort: 6 }).toFile(at("public/map/plan.webp")));
report("lens.webp", await sharp(plan).resize(760, 760).webp({ quality: 66, effort: 6 }).toFile(at("public/map/lens.webp")));

// The three cats, cut apart. The two steps keep one frame between them, so the
// walk doesn't jump about.
const { data, info } = await sharp(at("plates-art/map/cat.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const filled = Array.from({ length: W }, (_, x) => {
  for (let y = 0; y < H; y += 2) if (data[(y * W + x) * 4 + 3] > 40) return true;
  return false;
});
const cats = [];
for (let x = 0, start = -1; x <= W; x++) {
  if (filled[x] && start < 0) start = x;
  if (!filled[x] && start >= 0) {
    if (x - start > 60) cats.push([start, x]);
    start = -1;
  }
}
if (cats.length !== 3) throw new Error(`expected three cats, found ${cats.length}`);
const box = ([x0, x1]) => {
  let top = H;
  let bottom = 0;
  for (let y = 0; y < H; y++) {
    for (let x = x0; x < x1; x++) {
      if (data[(y * W + x) * 4 + 3] < 40) continue;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { x0, x1, top, bottom };
};
const [asleep, one, two] = cats.map(box);
const w = Math.max(one.x1 - one.x0, two.x1 - two.x0);
const top = Math.min(one.top, two.top);
const h = Math.max(one.bottom, two.bottom) - top + 1;
async function cut(name, left, y, width, height) {
  const l = Math.max(0, Math.min(W - width, Math.round(left)));
  const img = sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: l, top: y, width, height });
  report(name, await img.resize({ width: 132 }).webp({ quality: 86, alphaQuality: 92 }).toFile(at(`public/map/${name}`)));
}
await cut("cat-asleep.webp", asleep.x0, asleep.top, asleep.x1 - asleep.x0, asleep.bottom - asleep.top + 1);
await cut("cat-walk-1.webp", one.x1 - w, top, w, h);
await cut("cat-walk-2.webp", two.x1 - w, top, w, h);
