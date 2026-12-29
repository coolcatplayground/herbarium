// The small pictures: for the navigation, a window onto each room and a medallion
// for each habitat; for the determination key, a card of each habitat.
//
//   node scripts/make-peeks.mjs      after repainting a room or a habitat
//
// Made from the web copies, so they always show what the page itself will.
import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../public/${p}`, import.meta.url));

async function shrink(folder, into, size, options, quality, only = () => true) {
  await mkdir(at(`${folder}/${into}`), { recursive: true });
  let total = 0;
  const files = (await readdir(at(folder))).filter((f) => /\.(jpg|webp)$/.test(f) && only(f.replace(/\.\w+$/, "")));
  for (const f of files) {
    const out = at(`${folder}/${into}/${f.replace(/\.\w+$/, "")}.webp`);
    total += (await sharp(at(`${folder}/${f}`)).resize({ ...size, ...options }).webp({ quality, effort: 6 }).toFile(out)).size;
  }
  console.log(`${folder}/${into}: ${files.length} pictures, ${(total / 1000).toFixed(0)} KB in all`);
}

// Only the rooms that have a tab, and the garden, which has a tile in the phone's menu.
const TABS = ["front-garden", "herbarium-hall", "exhibition-hall", "grafting-bench", "reading-room", "propagation-bench", "evidence-room", "curator-room"];
await shrink("rooms", "peek", { width: 640, height: 360 }, { fit: "cover" }, 74, (name) => TABS.includes(name));
// The liveliest square of each scene, small enough to read as one colour.
await shrink("habitats", "peek", { width: 88, height: 88 }, { fit: "cover", position: "attention" }, 76);
await shrink("habitats", "card", { width: 480, height: 270 }, { fit: "cover" }, 72);
