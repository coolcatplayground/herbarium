// Encodes the painted rooms into the web copies their pages stand in.
//
//   node scripts/encode-rooms.mjs [name…]     then: node scripts/make-peeks.mjs
//
// Drop <name>.png in the repo root, where every piece of source art lives, out of
// git. All of them come out as WebP: at the weight a room may have, a JPEG turns
// leaves and gravel to porridge. The quality steps down until the file fits.
//
// After repainting the Exhibition Hall also run npm run og: the share card is cut
// from it.
import sharp from "sharp";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const MAX_KB = 350;

// One per page. A list rather than a glob: it is also the record of which room
// belongs to which page. The Gallery's own hall, herbarium-hall.jpg, is older and
// still comes from encode-room.ps1.
const ROOMS = [
  "exhibition-hall", // the Exhibition Hall and every habitat room
  "mounting-room", // a specimen's face: the table its sheet is lying on
  "reading-room", // the Reading Room
  "grafting-bench", // the Grafting Bench
  "propagation-bench", // the Propagation Bench
  "curator-room", // the Curator's Note
  "key-hall", // the Determination Key, and a wrong address
  "front-garden", // the visitor's notebook
  "evidence-room", // the Evidence Room, where the painting is the page
];

for (const name of process.argv.length > 2 ? process.argv.slice(2) : ROOMS) {
  const src = here(`${name}.png`);
  if (!existsSync(src)) {
    console.log(`${name}: no ${name}.png in the repo root, left as it is`);
    continue;
  }
  const room = sharp(await sharp(src).resize({ width: 1600, withoutEnlargement: true }).toBuffer());
  for (let quality = 78; ; quality -= 2) {
    const out = await room.webp({ quality, effort: 6 }).toBuffer();
    if (out.length / 1000 > MAX_KB && quality > 60) continue;
    await writeFile(here(`public/rooms/${name}.webp`), out);
    console.log(`${name}.webp  q${quality}  ${(out.length / 1000).toFixed(0)} KB`);
    break;
  }
}
