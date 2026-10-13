// Where a plate's parts sit, shared by render-plates.mjs (which mounts and
// renders the drawn plates) and import-plates.mjs (which needs to know where
// a painted plate's fig. 2 begins, to keep it out of the shiny recolouring).
import { pathToFileURL, fileURLToPath } from "node:url";
import sharp from "sharp";
import { mount, splitFig, FRAME } from "../plates-src/mount.mjs";

// The bounding boxes of what a part paints, in board units: `solid` is what
// reads as the object (a contact shadow or a faint glow does not), `any` is
// everything. Rendered with room round the board, so a ground line drawn past
// its edge is measured, not clipped.
export async function measure(defs, body, size) {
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
  // `foot` is how wide it stands: the solid pixels in the last few units above
  // its lowest point, which is where it meets the ground.
  const footprint = () => {
    let bottom = -1;
    for (let y = info.height - 1; y >= 0 && bottom < 0; y--) {
      for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 80) { bottom = y; break; }
    }
    if (bottom < 0) return null;
    let x0 = Infinity, x1 = -1;
    for (let y = Math.max(0, bottom - 3); y <= bottom; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * 4 + 3] <= 80) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
    return [x0 / S - PAD, (x1 + 1) / S - PAD];
  };
  return { solid: box(80), any: box(6), foot: footprint() };
}

// Across the plate's width, as fractions: where the specimen ends and where
// its fig. 2 begins, as the drawn plate mounts them. Null for a plate with no
// fig. 2.
export async function figSplit(slug) {
  const url = new URL(`../plates-src/${slug}.mjs`, import.meta.url);
  const plate = await import(pathToFileURL(fileURLToPath(url)).href);
  const doc = plate.draw();
  const size = doc.size || 800;
  const parts = splitFig(doc.body);
  if (!parts.fig) return null;
  const spec = await measure(doc.defs, parts.spec, size);
  const fig = await measure(doc.defs, parts.fig, size);
  const { placed } = mount(doc, { spec, fig });
  if (!placed.fig) return null;
  const [fx, , fw] = FRAME;
  return {
    specRight: (placed.spec.tx + placed.spec.k * spec.any[2] - fx) / fw,
    figLeft: (placed.fig.tx + placed.fig.k * fig.any[0] - fx) / fw,
  };
}
