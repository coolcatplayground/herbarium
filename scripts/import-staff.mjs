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
