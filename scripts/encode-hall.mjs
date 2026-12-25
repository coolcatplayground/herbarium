// Encodes the Exhibition Hall's painting into the web copy its pages stand in.
//
//   node scripts/encode-hall.mjs      then: npm run og, for the share card
//
// The other rooms go through encode-room.ps1 and come out as JPEG. This one
// holds eighteen habitats at once, all leaves and gravel, and at the rooms'
// weight a JPEG turns that to porridge. WebP carries it at about the same
// weight (JPEG q62: 326 KB, PSNR 28.9; WebP q72: 350 KB, 31.2).
//
// The original, exhibition-hall.png, stays in the repo root like every other
// piece of source art, and out of git.
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const { width, height, size } = await sharp(here("exhibition-hall.png"))
  .resize({ width: 1600, withoutEnlargement: true })
  .webp({ quality: 72, effort: 6 })
  .toFile(here("public/rooms/exhibition-hall.webp"));

console.log(`exhibition-hall.webp  ${width}x${height}  ${(size / 1000).toFixed(0)} KB`);
