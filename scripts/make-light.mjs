// The light copies: the same pictures as AVIF, about half the weight at the
// same sharpness, and in the sizes screens really ask for.
//
//   npm run light [-- <folder with the original PNGs>] [-- --all]
//
// Run it after adding or repainting a habitat, a room or a plate. It makes what
// is missing or older than its picture; --all makes everything again. It starts
// from the original PNG where it finds one (the repo root, or the folder given)
// and from the web copy where the original is gone.
//
// The WebP and JPEG copies stay: a browser that cannot show AVIF gets those (see
// components/Picture.jsx), so each of these needs one beside it.
//
//   public/habitats/avif/<key>-<width>.avif
//   public/rooms/avif/<name>.avif, and <name>-tall-<focus>.avif for a phone
//   public/plates/card/avif/<slug>-<width>.avif
//   public/concepts/<id>.avif, public/staff/<id>.avif, public/map/lens.avif
import sharp from "sharp";
import { existsSync } from "node:fs";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";
import { CARD_WIDTHS, HABITAT_WIDTHS, ROOMS, TALL, roomFile } from "../src/data/light.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = (p) => path.join(root, "public", p);
const args = process.argv.slice(2);
const again = args.includes("--all");
const folders = [root, ...args.filter((a) => !a.startsWith("--")).map((a) => path.resolve(a))];
const original = (name, web) => folders.map((f) => path.join(f, `${name}.png`)).find(existsSync) ?? pub(web);
const list = async (folder, ext) => (await readdir(pub(folder))).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length));

// [what, web copy it must not be older than, out, () => sharp pipeline, quality]
const jobs = [];
const add = (kind, web, out, make, quality) => jobs.push({ kind, web, out, make, quality });

for (const key of await list("habitats", ".jpg")) {
  const from = original(`habitat-${key === "none" ? "grass" : key}`, `habitats/${key}.jpg`);
  for (const width of HABITAT_WIDTHS) add("habitats", `habitats/${key}.jpg`, `habitats/avif/${key}-${width}.avif`, () => sharp(from).resize({ width }), 60);
}

for (const { image, focus } of ROOMS) {
  const name = image.match(/([\w-]+)\.\w+$/)[1];
  const from = original(name, image);
  add("rooms", image, roomFile(image), () => sharp(from).resize({ width: 1600, withoutEnlargement: true }), 58);
  if (!focus) continue;
  // What a phone sees of the room, and no more: a strip TALL times as wide as it
  // is high, taken where `focus` stands. object-position with the same focus then
  // shows exactly the part it would have shown of the whole painting.
  add("rooms for a phone", image, roomFile(image, focus), async () => {
    const { data, info } = await sharp(from).resize({ width: 1600, withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
    const width = Math.round(info.height * TALL);
    return sharp(data).extract({ left: Math.round((info.width - width) * (parseFloat(focus) / 100)), top: 0, width, height: info.height });
  }, 58);
}

for (const slug of await list("plates/card", ".webp"))
  for (const width of CARD_WIDTHS) {
    // From the full plate, which is a better original than its card.
    const full = existsSync(pub(`plates/${slug}.avif`)) ? pub(`plates/${slug}.avif`) : pub(`plates/card/${slug}.webp`);
    add("plate cards", `plates/card/${slug}.webp`, `plates/card/avif/${slug}-${width}.avif`, () => sharp(full).resize(width, null, { kernel: "lanczos3" }), 62);
  }

for (const id of await list("concepts", ".jpg")) add("concepts", `concepts/${id}.jpg`, `concepts/${id}.avif`, () => sharp(original(`${id}-concept`, `concepts/${id}.jpg`)), 62);
for (const id of (await list("staff", ".webp")).filter((n) => !n.endsWith("-face"))) add("the staff", `staff/${id}.webp`, `staff/${id}.avif`, () => sharp(existsSync(path.join(root, `plates-art/staff/${id}.png`)) ? path.join(root, `plates-art/staff/${id}.png`) : pub(`staff/${id}.webp`)).flatten({ background: "#000" }).resize({ width: 640 }), 60);
add("the map's lens", "map/lens.webp", "map/lens.avif", () => sharp(pub("map/plan.webp")).resize(760, 760), 55);

const fresh = async ({ web, out }) => !again && existsSync(pub(out)) && (await stat(pub(out))).mtimeMs >= (await stat(pub(web))).mtimeMs;

// Half the processor: this is the slowest encoder there is, and somebody may be
// using the computer.
sharp.concurrency(1);
const sum = {};
const queue = [...jobs];
await Promise.all(
  Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, async () => {
    for (let job; (job = queue.shift()); ) {
      const s = (sum[job.kind] ??= { made: 0, kept: 0, kb: 0 });
      if (await fresh(job)) s.kept++;
      else {
        await mkdir(path.dirname(pub(job.out)), { recursive: true });
        await writeFile(pub(job.out), await (await job.make()).avif({ quality: job.quality, effort: 5 }).toBuffer());
        s.made++;
      }
      const { size } = await stat(pub(job.out));
      s.kb += size / 1000;
    }
  }),
);
for (const [kind, s] of Object.entries(sum)) console.log(`${kind}: ${s.made} made, ${s.kept} kept, ${s.kb.toFixed(0)} KB in all`);
