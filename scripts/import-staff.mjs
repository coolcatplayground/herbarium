// The staff, from their paintings to the web copies.
//
//   node scripts/import-staff.mjs      then: npm run light
//
//   plates-art/staff/<id>.png    -> public/staff/<id>.webp       the portrait on the Curator's Note
//                                   public/staff/<id>-face.webp  the round one, where they speak
//                                                                (head of security doesn't)
//   plates-art/staff/pieces.png  -> public/map/<id>-1.webp, -2   at their posts on the map: two
//                                                                moments of the same cat, one frame
//                                                                for both, so nothing jumps
//   plates-art/staff/walk.png    -> public/map/<id>-walk-1, -2, <id>-sits   on their way, and
//                                                                there (strolls.js)
//   plates-art/staff/peek-*.png  -> public/staff/visit/<id>-shut, -open, -blink   looking over
//                                                                the edge of the window
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
await mkdir(at("public/staff"), { recursive: true });
const report = (name, { width, height, size }) => console.log(`${name.padEnd(20)} ${`${width}x${height}`.padEnd(9)} ${(size / 1000).toFixed(1)} KB`);

// Where the face is on each portrait: left, top, and the side of the square.
const FACES = { claude: [372, 104, 440], codex: [296, 72, 440], suno: [292, 20, 440] };
for (const id of ["security", ...Object.keys(FACES)]) {
  const portrait = sharp(at(`plates-art/staff/${id}.png`)).flatten({ background: "#000" });
  report(`staff/${id}.webp`, await portrait.clone().resize({ width: 640 }).webp({ quality: 80, effort: 6 }).toFile(at(`public/staff/${id}.webp`)));
  if (!FACES[id]) continue;
  const [left, top, side] = FACES[id];
  report(`staff/${id}-face.webp`, await portrait.extract({ left, top, width: side, height: side }).resize(144, 144).webp({ quality: 80, effort: 6 }).toFile(at(`public/staff/${id}-face.webp`)));
}

const { data, info } = await sharp(at("plates-art/staff/pieces.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const FLOOR = 40;
for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.round(((data[i] - FLOOR) * 255) / (255 - FLOOR)));
const cell = [W / 3, H / 2];
for (const [col, id] of ["claude", "codex", "suno"].entries()) {
  const box = { l: 1e9, t: 1e9, r: 0, b: 0 };
  for (const row of [0, 1]) {
    for (let y = 0; y < cell[1]; y++) {
      for (let x = 0; x < cell[0]; x++) {
        if (!data[((row * cell[1] + y) * W + col * cell[0] + x) * 4 + 3]) continue;
        box.l = Math.min(box.l, x);
        box.r = Math.max(box.r, x);
        box.t = Math.min(box.t, y);
        box.b = Math.max(box.b, y);
      }
    }
  }
  const side = Math.max(box.r - box.l, box.b - box.t) + 1;
  const left = Math.round(col * cell[0] + Math.max(0, Math.min(cell[0] - side, (box.l + box.r - side) / 2)));
  for (const row of [0, 1]) {
    const top = Math.round(row * cell[1] + Math.max(0, Math.min(cell[1] - side, (box.t + box.b - side) / 2)));
    const piece = sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left, top, width: side, height: side });
    report(`map/${id}-${row + 1}.webp`, await piece.resize(150, 150).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(at(`public/map/${id}-${row + 1}.webp`)));
  }
}

// ---- out for a walk ----
const sheet = async (name) => {
  const { data, info } = await sharp(at(`plates-art/staff/${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.round(((data[i] - FLOOR) * 255) / (255 - FLOOR)));
  return { data, W: info.width, H: info.height };
};
// The box of what is painted in a cell, within the cell.
function boxOf({ data, W }, left, top, w, h) {
  const box = { l: w, t: h, r: 0, b: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[((top + y) * W + left + x) * 4 + 3] < 60) continue;
    box.l = Math.min(box.l, x);
    box.r = Math.max(box.r, x + 1);
    box.t = Math.min(box.t, y);
    box.b = Math.max(box.b, y + 1);
  }
  return box;
}
const cut = (s, left, top, side) =>
  sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    (() => {
      const [l, t] = [Math.max(0, left), Math.max(0, top)], w = Math.min(s.W, left + side) - l, h = Math.min(s.H, top + side) - t, px = Buffer.alloc(w * h * 4);
      for (let y = 0; y < h; y++) s.data.copy(px, y * w * 4, ((t + y) * s.W + l) * 4, ((t + y) * s.W + l + w) * 4);
      return { input: px, raw: { width: w, height: h, channels: 4 }, left: l - left, top: t - top };
    })(),
  ]);

const walks = await sheet("walk");
const c3 = [Math.floor(walks.W / 3), Math.floor(walks.H / 3)];
for (const [col, id] of ["claude", "codex", "suno"].entries()) {
  const boxes = [0, 1, 2].map((row) => boxOf(walks, col * c3[0], row * c3[1], ...c3));
  // one size for all three, so that nobody grows when they sit down
  const side = Math.max(...boxes.flatMap((b) => [b.r - b.l, b.b - b.t])) + 8;
  for (const [row, name] of ["walk-1", "walk-2", "sits"].entries()) {
    const b = row < 2 ? { l: Math.min(boxes[0].l, boxes[1].l), r: Math.max(boxes[0].r, boxes[1].r), b: Math.max(boxes[0].b, boxes[1].b) } : boxes[2];
    const left = Math.round(col * c3[0] + (b.l + b.r - side) / 2), top = Math.round(row * c3[1] + b.b + 4 - side);
    const piece = await cut(walks, left, top, side).png().toBuffer();
    report(`map/${id}-${name}.webp`, await sharp(piece).resize(150, 150).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(at(`public/map/${id}-${name}.webp`)));
  }
}

// Three looks of the same cat. Painted side by side they are never quite in the same
// place, and a head that shifts with every blink is a puppet's: so the first look stays,
// and from the others only what changes is laid over it, the mouth or the eyes, each in
// an ellipse [middle x, middle y, half width, half height] of the finished 512 pixels.
const LOOKS = JSON.parse(await (await import("node:fs/promises")).readFile(at("scripts/visit-looks.json"), "utf8"));
await mkdir(at("public/staff/visit"), { recursive: true });
for (const [file, cats] of [["peek-a", ["claude", "codex"]], ["peek-b", ["suno", "security"]]]) {
  const s = await sheet(file), [w, h] = [Math.floor(s.W / 3), Math.floor(s.H / 2)];
  for (const [row, id] of cats.entries()) {
    const boxes = [0, 1, 2].map((col) => boxOf(s, col * w, row * h, w, h));
    const side = Math.round(Math.max(boxes[0].r - boxes[0].l, boxes[0].b - boxes[0].t) * 1.04);
    const grab = async (col, dx = 0, dy = 0) => (await sharp(await cut(s, Math.round(col * w + (boxes[0].l + boxes[0].r - side) / 2) + dx, row * h + boxes[0].b - side + dy, side).png().toBuffer()).resize(512, 512).raw().toBuffer({ resolveWithObject: true })).data;
    const base = await grab(0);
    const save = async (px, look) => report(`staff/visit/${id}-${look}.webp`, await sharp(px, { raw: { width: 512, height: 512, channels: 4 } }).webp({ quality: 84, alphaQuality: 92, effort: 6 }).toFile(at(`public/staff/visit/${id}-${look}.webp`)));
    await save(base, "shut");
    for (const [col, look] of [[1, "open"], [2, "blink"]]) {
      // where does the head lie in this one? Tried in steps, on what does not change
      const ellipses = LOOKS[id][look], inside = (x, y, grow = 1) => Math.min(...ellipses.map(([cx, cy, rx, ry]) => ((x - cx) / (rx * grow)) ** 2 + ((y - cy) / (ry * grow)) ** 2));
      let best = null;
      for (const step of [8, 4, 2, 1]) {
        const from = best ?? { dx: 0, dy: 0 };
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const at2 = { dx: from.dx + dx * step, dy: from.dy + dy * step };
          const px = await grab(col, at2.dx, at2.dy);
          let sum = 0, n = 0;
          for (let y = 60; y < 470; y += 5) for (let x = 60; x < 452; x += 5) {
            const i = (y * 512 + x) * 4;
            if (base[i + 3] < 200 || px[i + 3] < 200 || inside(x, y, 1.25) < 1) continue;
            sum += Math.abs(base[i] - px[i]) + Math.abs(base[i + 1] - px[i + 1]) + Math.abs(base[i + 2] - px[i + 2]);
            n++;
          }
          const off = n ? sum / n : 1e9;
          if (!best || off < best.off) best = { ...at2, off };
        }
      }
      const px = await grab(col, best.dx, best.dy), out = Buffer.from(base);
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
        const d = Math.sqrt(inside(x, y));
        if (d >= 1) continue;
        const k = Math.min(1, (1 - d) / 0.28) * (Math.min(base[(y * 512 + x) * 4 + 3], px[(y * 512 + x) * 4 + 3]) > 200 ? 1 : 0);
        for (let c = 0; c < 3; c++) out[(y * 512 + x) * 4 + c] = Math.round(base[(y * 512 + x) * 4 + c] * (1 - k) + px[(y * 512 + x) * 4 + c] * k);
      }
      await save(out, look);
      console.log(`   moved by ${best.dx}, ${best.dy}; difference elsewhere ${best.off.toFixed(1)}`);
    }
  }
}
