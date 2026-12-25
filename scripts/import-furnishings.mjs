// What stands about in three of the rooms, cut from its paintings into the
// pieces the pages use.
//
//   node scripts/import-furnishings.mjs [key|library|letter]
//
//   plates-art/key/signs.png          -> public/key/        eight answers: four ages, four forms
//   plates-art/key/regions.png        -> public/key/        nine lands, in the order of the generations
//   plates-art/library/books.png      -> public/library/    fifteen spines, book-01 to book-15
//   plates-art/library/bookends.png   -> public/library/    what each shelf is about, alive
//   plates-art/library/shelf.png      -> public/library/    the empty shelf the stylesheet cuts in nine
//   plates-art/letter/things.png      -> public/letter/     seal, clip, sprig, paw, envelope, pen
//
// Every painting is a grid of separate things on a transparent ground. A leaf may
// reach over into the next cell, so nothing is cut along the grid: each thing is
// found by what is joined to it, and goes to the cell its middle lies in.
import sharp from "sharp";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const only = process.argv[2];
let total = 0;
const report = (name, { width, height, size }) => {
  total += size;
  console.log(`${name.padEnd(34)} ${`${width}x${height}`.padEnd(10)} ${(size / 1000).toFixed(0)} KB`);
};

// The painter leaves a breath of colour on the empty ground. Anything fainter
// than `floor` goes, and the soft edge of a shadow starts from nothing again.
async function open(file, floor = 20) {
  const { data, info } = await sharp(at(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] <= floor ? 0 : Math.round(((data[i] - floor) * 255) / (255 - floor));
  return { data, W: info.width, H: info.height };
}

// Everything that hangs together, as [left, top, right, bottom] with its pixels.
function islands({ data, W, H }) {
  const owner = new Int32Array(W * H).fill(-1);
  const found = [];
  const stack = [];
  for (let start = 0; start < W * H; start++) {
    if (owner[start] >= 0 || !data[start * 4 + 3]) continue;
    const id = found.length;
    const box = { id, l: W, t: H, r: 0, b: 0, area: 0 };
    owner[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p - x) / W;
      box.area++;
      box.l = Math.min(box.l, x);
      box.r = Math.max(box.r, x);
      box.t = Math.min(box.t, y);
      box.b = Math.max(box.b, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (owner[q] >= 0 || !data[q * 4 + 3]) continue;
        owner[q] = id;
        stack.push(q);
      }
    }
    found.push(box);
  }
  return { owner, found: found.filter((f) => f.area > 12) };
}

// One thing on its own, everything else on the sheet left out.
function lift({ data, W }, owner, parts) {
  const box = parts.reduce((a, p) => ({ l: Math.min(a.l, p.l), t: Math.min(a.t, p.t), r: Math.max(a.r, p.r), b: Math.max(a.b, p.b) }), { l: 1e9, t: 1e9, r: 0, b: 0 });
  const mine = new Set(parts.map((p) => p.id));
  const width = box.r - box.l + 1;
  const height = box.b - box.t + 1;
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (box.t + y) * W + box.l + x;
      if (mine.has(owner[p])) data.copy(out, (y * width + x) * 4, p * 4, p * 4 + 4);
    }
  }
  return { image: sharp(out, { raw: { width, height, channels: 4 } }), out, width, height };
}

async function grid(file, cols, rows) {
  const sheet = await open(file);
  const { owner, found } = islands(sheet);
  const cells = Array.from({ length: cols * rows }, () => []);
  for (const f of found) {
    const c = Math.floor(((f.l + f.r) / 2 / sheet.W) * cols);
    const r = Math.floor(((f.t + f.b) / 2 / sheet.H) * rows);
    cells[r * cols + c].push(f);
  }
  const empty = cells.findIndex((c) => !c.length);
  if (empty >= 0) throw new Error(`${file}: nothing in cell ${empty + 1}`);
  return cells.map((parts) => lift(sheet, owner, parts));
}

// The spines were painted with a label for a year, not for a title. All fifteen
// stand on one line with their bands at the same heights, so the whole sheet is
// rebound at once: rows of plain cloth are taken out, and the middle of the paper
// is drawn longer by as many. Eight rows are blended at each join.
const CLOTH = [[312, 350], [622, 672], [715, 732], [796, 808]];
const PAPER = [392, 580];
function rebind({ data, W, H }) {
  const row = (y) => data.subarray(y * W * 4, (y + 1) * W * 4);
  const mix = (a, b, t) => Buffer.from(a.map((v, i) => Math.round(v * (1 - t) + b[i] * t)));
  const spare = CLOTH.reduce((n, [a, b]) => n + b - a, 0);
  const rows = [];
  for (let y = 0; y < H; y++) {
    const gap = CLOTH.find(([a, b]) => y >= a - 8 && y < b);
    if (y === PAPER[0]) {
      const length = PAPER[1] - PAPER[0];
      for (let j = 0; j < length + spare; j++) {
        const from = PAPER[0] + (j * length) / (length + spare);
        rows.push(mix(row(Math.floor(from)), row(Math.floor(from) + 1), from % 1));
      }
      y = PAPER[1] - 1;
    } else if (!gap) rows.push(row(y));
    else if (y < gap[0]) rows.push(mix(row(y), row(y + gap[1] - gap[0]), (y - gap[0] + 9) / 9));
  }
  return { data: Buffer.concat(rows), W, H };
}

const save = async (image, to, quality = 82) =>
  report(to, await image.webp({ quality, alphaQuality: 90, effort: 6 }).toFile(at(`public/${to}`)));

const jobs = {
  async key() {
    await mkdir(at("public/key"), { recursive: true });
    // Each stands on a ground of the same size, the ages on one line so that the
    // seedling is seen to be small.
    const names = ["age-sprout", "age-young", "age-grown", "age-single", "form-standard", "form-mega", "form-alola", "form-hisui"];
    const things = await grid("plates-art/key/signs.png", 4, 2);
    for (const [i, { image, width, height }] of things.entries()) {
      const age = i < 3;
      const scale = age ? 300 / things[2].height : Math.min(316 / width, 300 / height);
      const piece = await image.resize({ width: Math.round(width * scale) }).png().toBuffer({ resolveWithObject: true });
      const ground = sharp({ create: { width: 340, height: 320, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
      const top = age ? 310 - piece.info.height : Math.round((320 - piece.info.height) / 2);
      await save(ground.composite([{ input: piece.data, left: Math.round((340 - piece.info.width) / 2), top }]), `key/${names[i]}.webp`, 84);
    }
    for (const [i, { image }] of (await grid("plates-art/key/regions.png", 3, 3)).entries()) {
      await save(image.resize(320, 320, { fit: "fill" }), `key/land-${i + 1}.webp`, 78);
    }
  },

  async library() {
    await mkdir(at("public/library"), { recursive: true });
    const sheet = rebind(await open("plates-art/library/books.png", 40));
    const { owner, found } = islands(sheet);
    const books = found.filter((f) => f.b - f.t > sheet.H / 2).sort((a, b) => a.l - b.l);
    if (books.length !== 15) throw new Error(`expected fifteen books, found ${books.length}`);
    const measured = [];
    for (const [i, f] of books.entries()) {
      const { image, out, width, height } = lift(sheet, owner, [f]);
      // The paper label is the only pale stretch down the middle of a spine; the
      // cloth beside it, above and below, is what the binding is coloured.
      const pale = (y) => {
        let n = 0;
        for (let x = Math.round(width * 0.3); x < width * 0.7; x++) {
          const p = (y * width + x) * 4;
          if (out[p] > 190 && out[p + 1] > 160 && out[p + 2] > 120 && out[p] - out[p + 2] < 90) n++;
        }
        return n > width * 0.3;
      };
      let from = Math.round(height * 0.45);
      let to = from;
      while (pale(from - 1)) from--;
      while (pale(to + 1)) to++;
      const cloth = [[], [], []];
      for (const y0 of [0.06, 0.69]) {
        for (let y = Math.round(height * y0); y < height * (y0 + 0.02); y++) {
          for (let x = Math.round(width * 0.2); x < width * 0.8; x++) for (let c = 0; c < 3; c++) cloth[c].push(out[(y * width + x) * 4 + c]);
        }
      }
      const name = `book-${String(i + 1).padStart(2, "0")}`;
      measured.push({
        width,
        height,
        label: [Number(((from / height) * 100).toFixed(1)), Number((((to - from) / height) * 100).toFixed(1))],
        cloth: `#${cloth.map((v) => v.sort((a, b) => a - b)[v.length >> 1].toString(16).padStart(2, "0")).join("")}`,
      });
      await save(image, `library/${name}.webp`, 84);
    }
    await writeFile(at("src/data/spines.json"), `${JSON.stringify(measured, null, 2)}\n`);
    if (existsSync(at("plates-art/library/bookends.png"))) {
      const names = ["rose", "cactus", "bellflower", "mushrooms"];
      for (const [i, { image, height }] of (await grid("plates-art/library/bookends.png", 4, 1)).entries()) {
        await save(image.resize({ height: Math.min(height, 520) }), `library/${names[i]}.webp`, 84);
      }
    }
    if (existsSync(at("plates-art/library/shelf.png"))) {
      await save(sharp(at("plates-art/library/shelf.png")).removeAlpha(), "library/shelf.webp", 80);
    }
  },

  async letter() {
    await mkdir(at("public/letter"), { recursive: true });
    const names = ["seal", "clip", "sprig", "paw", "envelope", "pen"];
    const tall = [260, 260, 420, 220, 300, 360];
    for (const [i, { image, height }] of (await grid("plates-art/letter/things.png", 3, 2)).entries()) {
      await save(image.resize({ height: Math.min(height, tall[i]) }), `letter/${names[i]}.webp`, 84);
    }
  },
};

for (const [name, job] of Object.entries(jobs)) if (!only || only === name) await job();
console.log(`${(total / 1000).toFixed(0)} KB in all`);
