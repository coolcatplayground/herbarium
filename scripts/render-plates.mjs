// Renders every drawn plate in plates-src/ to public/plates/<slug>.webp.
//
//   npm run plates:draw            all of them, plain and shiny
//   npm run plates:draw bulbasaur  just the ones named
//   npm run plates:draw -- --plain or --shiny
//                                  only one of the two sets
//
// The shiny set is recoloured by the palettes in plates-src/shiny-palettes.json
// and written to public/plates/shiny/ (see shiny.mjs). Then `npm run plates`
// (or a build) indexes them, and the site shows each plate in place of that
// specimen's sprite.
//
// Every plate is mounted before it is rendered: its specimen and fig. 2 are
// measured and set into the one standard frame (see plates-src/mount.mjs), so
// the drawing modules never carry a crop of their own.
//
// Rendered at three times the output size and scaled down, so fine ink and
// stipple keep their weight instead of breaking up; saved with alpha, because
// a plate stands in the glass case on a transparent ground.
import { readdir, writeFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import sharp from "sharp";
import { svgDocument } from "../plates-src/lib.mjs";
import { recolour, paletteFor } from "../plates-src/shiny.mjs";
import { mount, splitFig } from "../plates-src/mount.mjs";

const SRC = new URL("../plates-src/", import.meta.url);
const OUTPUT_PX = 1100; // the longer side
const SUPERSAMPLE = 3;

const args = process.argv.slice(2);
const sets = args.includes("--plain") ? ["plain"] : args.includes("--shiny") ? ["shiny"] : ["plain", "shiny"];
const only = args.filter((a) => !a.startsWith("--"));
const OUT = {
  plain: new URL("../public/plates/", import.meta.url),
  shiny: new URL("../public/plates/shiny/", import.meta.url),
};
for (const s of sets) await mkdir(OUT[s], { recursive: true });

// The derived palettes, and the curator's corrections to them in
// shiny-overrides.json: pairs to add, and colours to keep (see shiny.mjs).
const readJson = async (name) => {
  const url = new URL(name, SRC);
  return existsSync(url) ? JSON.parse(await readFile(url, "utf8")) : {};
};
const derived = await readJson("shiny-palettes.json");
const overrides = await readJson("shiny-overrides.json");

// The bounding boxes of what a part paints, in board units: `solid` is what
// reads as the object (a contact shadow or a faint glow does not), `any` is
// everything. Rendered with room round the board, so a ground line drawn past
// its edge is measured, not clipped.
async function measure(defs, body, size) {
  const PAD = 200, S = 0.4, span = size + 2 * PAD;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-PAD} ${-PAD} ${span} ${span}" width="${span * S}" height="${span * S}"><defs>${defs}</defs>${body}</svg>`;
  const { data, info } = await sharp(Buffer.from(svg), { density: 72 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = (threshold) => {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * 4 + 3] <= threshold) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : [x0 / S - PAD, y0 / S - PAD, (x1 + 1) / S - PAD, (y1 + 1) / S - PAD];
  };
  return { solid: box(80), any: box(6) };
}

const files = (await readdir(SRC)).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
for (const file of files) {
  const plate = await import(pathToFileURL(fileURLToPath(new URL(file, SRC))).href);
  if (!plate.slug || !plate.draw) continue; // a shared module, not a plate
  if (only.length && !only.includes(plate.slug)) continue;
  const doc = plate.draw();
  const size = doc.size || 800;
  const { spec, fig } = splitFig(doc.body);
  const mounted = mount(doc, {
    spec: await measure(doc.defs, spec, size),
    fig: fig ? await measure(doc.defs, fig, size) : null,
  });
  const [, , vw, vh] = mounted.view;
  const scale = OUTPUT_PX / Math.max(vw, vh);
  const report = [];
  for (const set of sets) {
    const { palette, keep } = paletteFor(plate.slug, derived, overrides);
    if (set === "shiny" && !derived[plate.slug]?.length) continue; // no shiny artwork to follow
    const svg = set === "shiny" ? recolour(svgDocument(mounted), palette, { keep }) : svgDocument(mounted);
    const webp = await sharp(Buffer.from(svg), { density: 72 * scale * SUPERSAMPLE })
      .resize(Math.round(vw * scale), Math.round(vh * scale), { kernel: "lanczos3" })
      .webp({ quality: 90, alphaQuality: 95, effort: 6, smartSubsample: true })
      .toBuffer();
    await writeFile(new URL(`${plate.slug}.webp`, OUT[set]), webp);
    report.push(`${set} ${Math.round(webp.length / 1024)} KB`);
  }
  const { spec: ps, fig: pf } = mounted.placed;
  console.log(`  ${plate.slug.padEnd(24)} ${String(plate.no).padStart(4, "0")}  ×${ps.k.toFixed(2)}${pf ? ` fig ×${pf.k.toFixed(2)}` : ""}  ${report.join(", ")}`);
}
