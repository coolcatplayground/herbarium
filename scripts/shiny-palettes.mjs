// Derives plates-src/shiny-palettes.json: for every drawn plate, the colour
// pairs that turn its specimen's official artwork into its shiny artwork.
//
//   npm run sprites          once, so the artwork is on disk
//   npm run plates:shiny     this, then `npm run plates:draw -- --shiny`
//
// The palettes are committed, so rendering a shiny plate never needs the
// sprites — only deriving the palette again does. A palette can be corrected
// by hand in plates-src/shiny-overrides.json (pairs to add, colours to keep),
// which is never touched by a re-run of this script; see plates-src/shiny.mjs
// for how a palette is applied.
import { readdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import sharp from "sharp";
import { derivePalette } from "../plates-src/shiny.mjs";

const SRC = new URL("../plates-src/", import.meta.url);
const SPRITES = new URL("../public/sprites/", import.meta.url);
const OUT = new URL("../plates-src/shiny-palettes.json", import.meta.url);
const SAMPLE_PX = 180;

const res = await fetch("https://pokeapi.co/api/v2/type/grass");
if (!res.ok) throw new Error(`PokéAPI returned ${res.status}`);
const ids = Object.fromEntries(
  (await res.json()).pokemon.map((p) => [p.pokemon.name, Number(p.pokemon.url.split("/").filter(Boolean).pop())]),
);

// Both artworks at the same size, as raw RGBA, so pixel i of one is pixel i
// of the other.
async function raw(file) {
  const { data } = await sharp(fileURLToPath(file))
    .resize(SAMPLE_PX, SAMPLE_PX, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

const only = process.argv.slice(2);
const previous = existsSync(OUT) ? JSON.parse(await readFile(OUT, "utf8")) : {};
const palettes = only.length ? { ...previous } : {};
const skipped = [];

for (const file of (await readdir(SRC)).sort()) {
  if (!file.endsWith(".mjs") || file.endsWith(".test.mjs")) continue;
  const plate = await import(pathToFileURL(fileURLToPath(new URL(file, SRC))).href);
  if (!plate.slug || !plate.draw) continue;
  if (only.length && !only.includes(plate.slug)) continue;
  const id = ids[plate.slug];
  const normal = new URL(`${id}.png`, SPRITES);
  const shiny = new URL(`${id}-shiny.png`, SPRITES);
  if (!id || !existsSync(normal) || !existsSync(shiny)) {
    skipped.push(plate.slug);
    continue;
  }
  const [a, b] = await Promise.all([raw(normal), raw(shiny)]);
  const pixels = [];
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 250 || b[i + 3] < 250) continue;
    pixels.push([[a[i], a[i + 1], a[i + 2]], [b[i], b[i + 1], b[i + 2]]]);
  }
  palettes[plate.slug] = derivePalette(pixels);
  console.log(`  ${plate.slug.padEnd(26)} ${palettes[plate.slug].length} pairs`);
}

const sorted = Object.fromEntries(Object.entries(palettes).sort(([x], [y]) => x.localeCompare(y)));
await writeFile(OUT, JSON.stringify(sorted, null, 1) + "\n");
console.log(`shiny palettes: ${Object.keys(sorted).length} written${skipped.length ? `; no shiny artwork for ${skipped.join(", ")}` : ""}`);
