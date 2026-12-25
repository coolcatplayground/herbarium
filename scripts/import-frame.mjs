// The picture frame round a habitat's banner, from its painting to the web copy.
//
//   node scripts/import-frame.mjs [name]      plates-art/frames/<name>.png -> public/frames/<name>.webp
//
// The stylesheet cuts it in nine (.framed in tokens.css): corners of 320 pixels
// in the 1536x1024 original, and sides that stretch, so a new frame has to be
// painted plain between its corners.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const name = process.argv[2] ?? "green";
await mkdir(at("public/frames"), { recursive: true });
const { width, height, size } = await sharp(at(`plates-art/frames/${name}.png`))
  .resize(1152)
  .webp({ quality: 82, alphaQuality: 90, effort: 6 })
  .toFile(at(`public/frames/${name}.webp`));
console.log(`${name}.webp  ${width}x${height}  ${(size / 1000).toFixed(0)} KB`);
