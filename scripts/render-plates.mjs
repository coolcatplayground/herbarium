// Renders every drawn plate in plates-src/ to public/plates/<slug>.avif.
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
// Rendered at twice the output size and scaled down, so fine ink and
// stipple keep their weight instead of breaking up; saved with alpha, because
// a plate stands in the glass case on a transparent ground.
import { readdir, writeFile, mkdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { pathToFileURL, fileURLToPath } from "node:url";
import sharp from "sharp";
import { svgDocument } from "../plates-src/lib.mjs";
import { recolour, paletteFor } from "../plates-src/shiny.mjs";
import { mount, splitFig, temper } from "../plates-src/mount.mjs";
import { measure } from "./plate-measure.mjs";

const SRC = new URL("../plates-src/", import.meta.url);
// 1500 on the longer side: the intro film shows a plate ~510 CSS px wide,
// which is 1000–1500 device pixels on a high-density screen, and at 1100 the
// fine work — veinlets, stipple, a hair — went soft there. Supersampled 3×:
// checked pixel by pixel, thin lines come out cleaner than at 2×, and it
// costs almost nothing, since render time follows the output size and not
// the supersampling (see the note on workers below).
const OUTPUT_PX = 1500; // the longer side
const SUPERSAMPLE = 3;

// Saved as AVIF with full-resolution colour (4:4:4). Lossy WebP, as these
// were, always stores colour at half resolution, and at 500% the finest
// veinlets and the single-pixel stipple were smeared or gone; no WebP quality
// setting fixes that (q98 still left errors of 54 levels). AVIF at q80 4:4:4
// came out a third smaller than WebP q90 with a tenth of its visible errors.
// A browser that cannot show AVIF (Safari before 16.4) falls back to the
// WebP card copy — see plateFallback() in src/data/plates.js.
const AVIF = { quality: 80, chromaSubsampling: "4:4:4", effort: 6 };

const args = process.argv.slice(2);
const sets = args.includes("--plain") ? ["plain"] : args.includes("--shiny") ? ["shiny"] : ["plain", "shiny"];
const only = args.filter((a) => !a.startsWith("--"));
const OUT = {
  plain: new URL("../public/plates/", import.meta.url),
  shiny: new URL("../public/plates/shiny/", import.meta.url),
};
for (const s of sets) await mkdir(OUT[s], { recursive: true });

// A gallery card shows a plate about 200 CSS px wide, so it gets a copy of
// its own at CARD_PX — enough for a 3× screen — rather than the full plate:
// at 1500 px, a scroll through the gallery was 17 MB of plates.
// Cards stay WebP, which every browser shows, so they double as the fallback
// for a browser that cannot show the AVIF plates — the shiny set included.
const CARD_OUT = {
  plain: new URL("../public/plates/card/", import.meta.url),
  shiny: new URL("../public/plates/card/shiny/", import.meta.url),
};
const CARD_PX = 640;
for (const s of sets) await mkdir(CARD_OUT[s], { recursive: true });
const cardOf = (full) =>
  sharp(full).resize(CARD_PX, null, { kernel: "lanczos3" }).webp({ quality: 88, alphaQuality: 92, effort: 6, smartSubsample: true }).toBuffer();

// The derived palettes, and the curator's corrections to them in
// shiny-overrides.json: pairs to add, and colours to keep (see shiny.mjs).
const readJson = async (name) => {
  const url = new URL(name, SRC);
  return existsSync(url) ? JSON.parse(await readFile(url, "utf8")) : {};
};
const derived = await readJson("shiny-palettes.json");
const overrides = await readJson("shiny-overrides.json");

// Several plates at once. A plate renders on essentially one core — the SVG
// renderer works in strips and recomputes the specimen's whole-image filters
// for each, and more threads do not shorten that — so a full render on one
// process took over an hour and a half. Split across worker processes it
// scales with the cores: two plates in parallel finish in the time of one.
// Each worker peaks under 300 MB. PLATES_JOBS overrides the count; 1 renders
// in this process, as before.
const files = (await readdir(SRC)).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
const isWorker = args.includes("--worker");

// A plate that has been painted (plates-art/<slug>.png, imported by
// import-plates.mjs) is not rendered from code: the painting is the plate, and
// a render would overwrite it. --code renders it from its module anyway.
const ART = new URL("../plates-art/", import.meta.url);
const painted = (slug) => !args.includes("--code") && existsSync(new URL(`${slug}.png`, ART));
if (!isWorker) {
  const slugs = [];
  for (const file of files) {
    const plate = await import(pathToFileURL(fileURLToPath(new URL(file, SRC))).href);
    if (plate.slug && plate.draw && (!only.length || only.includes(plate.slug)) && !painted(plate.slug)) slugs.push(plate.slug);
  }
  const jobs = Math.max(1, Math.min(slugs.length, Number(process.env.PLATES_JOBS) || Math.min(6, Math.max(1, cpus().length - 2))));
  if (jobs > 1) {
    const flags = args.filter((a) => a.startsWith("--"));
    const share = Array.from({ length: jobs }, (_, j) => slugs.filter((_, i) => i % jobs === j));
    const codes = await Promise.all(
      share.map(
        (list) =>
          new Promise((done) => {
            const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--worker", ...flags, ...list], { stdio: ["ignore", "inherit", "inherit"] });
            child.on("exit", (code) => done(code ?? 1));
          }),
      ),
    );
    process.exit(codes.some((c) => c !== 0) ? 1 : 0);
  }
}

for (const file of files) {
  const plate = await import(pathToFileURL(fileURLToPath(new URL(file, SRC))).href);
  if (!plate.slug || !plate.draw) continue; // a shared module, not a plate
  if (only.length && !only.includes(plate.slug)) continue;
  if (painted(plate.slug)) continue;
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
    // tempered last, so a shiny colour pushed past the palette is brought back too
    const svg = temper(set === "shiny" ? recolour(svgDocument(mounted), palette, { keep }) : svgDocument(mounted));
    // rendered once, losslessly, then encoded twice: the plate and its card
    const full = await sharp(Buffer.from(svg), { density: 72 * scale * SUPERSAMPLE })
      .resize(Math.round(vw * scale), Math.round(vh * scale), { kernel: "lanczos3" })
      .png({ compressionLevel: 1 })
      .toBuffer();
    const avif = await sharp(full).avif(AVIF).toBuffer();
    await writeFile(new URL(`${plate.slug}.avif`, OUT[set]), avif);
    await rm(new URL(`${plate.slug}.webp`, OUT[set]), { force: true }); // the format it replaced
    await writeFile(new URL(`${plate.slug}.webp`, CARD_OUT[set]), await cardOf(full));
    report.push(`${set} ${Math.round(avif.length / 1024)} KB`);
  }
  const { spec: ps, fig: pf } = mounted.placed;
  console.log(`  ${plate.slug.padEnd(24)} ${String(plate.no).padStart(4, "0")}  ×${ps.k.toFixed(2)}${pf ? ` fig ×${pf.k.toFixed(2)}` : ""}  ${report.join(", ")}`);
}
