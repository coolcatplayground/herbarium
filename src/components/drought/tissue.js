// The water tissue of a cactus, close enough to see single cells, without any
// drawing. The rule everything follows from: a wall keeps its length. When the
// cells give up their water and the tissue draws together, the two ends of a wall
// come closer, and what is too long between them has to go somewhere. A thin,
// elastic wall lays itself in even folds. A stiff one cannot: it stays where it
// is, what lives inside pulls away from it, and in the end it cracks.
//
// Places are given as (a, b): `a` is the way from the skin inwards, `b` runs along
// the skin. On a wide stage the skin is on the right, on an upright one on top.
// Everything is in stage heights.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How far the tissue draws together when it is empty: more across the ribs than
// along them, as in the painting of the three cacti.
export const DRAWN = { in: 0.4, along: 0.26 };
const SPACE = 0.3; // from one water cell to the next
export const GREEN = 0.3; // how deep the green layer under the skin is

// Each cell is what lies nearer to its own point than to any other. A corner
// remembers which neighbour is across the edge that begins there.
function shares(points, [l, r, b, t]) {
  return points.map(([x, y], i) => {
    let poly = [[l, b, -1], [r, b, -2], [r, t, -3], [l, t, -4]];
    points.forEach(([u, v], j) => {
      if (j === i || Math.abs(u - x) > SPACE * 2.6 || Math.abs(v - y) > SPACE * 2.6) return;
      const mx = (x + u) / 2, my = (y + v) / 2, side = ([p, q]) => (p - mx) * (u - x) + (q - my) * (v - y), next = [];
      for (let k = 0; k < poly.length; k++) {
        const c = poly[k], d = poly[(k + 1) % poly.length], sc = side(c), sd = side(d);
        if (sc <= 0) next.push(c);
        if (sc <= 0 !== sd <= 0) {
          const f = sc / (sc - sd), cut = [c[0] + (d[0] - c[0]) * f, c[1] + (d[1] - c[1]) * f];
          next.push([...cut, sc <= 0 ? j : c[2]]);
        }
      }
      poly = next;
    });
    return poly;
  });
}
const middle = (poly) => [0, 1].map((k) => poly.reduce((s, c) => s + c[k], 0) / poly.length);

const WAVES = 14, SHORT = 5; // points along the wall of a water cell, and of a green one

export class Tissue {
  // `reach` is how far inwards and along the skin there have to be cells
  constructor({ reach = [4.4, 0.86], seed = 4 } = {}) {
    const random = dice(seed), between = (a, b) => a + (b - a) * random();
    this.reach = reach;
    // two rows of green cells standing upright on the skin, then the tank
    let points = [];
    // (and one more on the other side of the skin's edge, so that the outer one is whole)
    for (let row = -1; row < 2; row++) for (let b = -reach[1] - 0.1; b < reach[1] + 0.1; b += 0.094) points.push([0.075 + row * 0.15 + between(-0.006, 0.006), b + (row % 2 ? 0 : 0.047) + between(-0.006, 0.006)]);
    const green = points.length;
    for (let i = 0, a = GREEN + SPACE * 0.44; a < reach[0]; i++, a += SPACE * 0.87) for (let b = -reach[1]; b < reach[1] + SPACE; b += SPACE) points.push([a + between(-0.05, 0.05), b + (i % 2 ? SPACE / 2 : 0) + between(-0.05, 0.05)]);
    const box = [-0.16, reach[0] + 0.2, -reach[1] - 0.3, reach[1] + 0.3];
    // evened out twice, so that no cell is squeezed into a corner; the green ones stay in line
    for (let k = 0; k < 2; k++) points = shares(points, box).map((poly, i) => (i < green ? points[i] : middle(poly).map((x, c) => mix(points[i][c], x, 0.8))));

    // corners and walls belong to the cells on every side of them
    const corners = new Map(), walls = new Map();
    this.cells = shares(points, box).map((poly, i) => {
      const sides = poly.map(([a, b, across], k) => {
        const before = poly[(k + poly.length - 1) % poly.length][2], name = [i, across, before].sort((p, q) => p - q).join();
        if (!corners.has(name)) corners.set(name, { a, b, i: corners.size });
        return { name, across };
      });
      const around = sides.map(({ name, across }, k) => {
        const from = corners.get(name).i, to = corners.get(sides[(k + 1) % sides.length].name).i, id = across < 0 ? `${i}:${across}:${k}` : [Math.min(i, across), Math.max(i, across)].join();
        let w = walls.get(id);
        if (!w) {
          w = { from, to, i: walls.size, green: i < green && across < green, thin: i < green || (across >= 0 && across < green), edge: across < 0, seed: random(), turn: random() < 0.5 ? 1 : -1, late: random(), order: random() };
          walls.set(id, w);
        }
        return { w, back: w.from !== from };
      });
      return { i, green: i < green, around, seed: random(), at: points[i], lost: 0 };
    });
    this.corners = [...corners.values()];
    this.walls = [...walls.values()];
    for (const w of this.walls) {
      const p = this.corners[w.from], q = this.corners[w.to];
      w.long = Math.hypot(q.a - p.a, q.b - p.b);
      w.n = w.thin ? SHORT : WAVES;
      // as many folds as fit, each about as wide as the next
      w.folds = clamp(Math.round(w.long / (0.05 + 0.014 * w.late)), 2, 5);
      w.line = new Float32Array((w.n + 1) * 4); // x, y, and which way is across
      w.torn = 0;
    }
    this.place = new Float32Array(this.corners.length * 2);
    // room for everything that is ever drawn in one picture
    this.most = { body: 11000, wall: 13000, knot: 900 };
    this.body = new Float32Array(this.most.body * 13);
    this.bodyIndex = new Uint16Array(this.most.body * 3);
    this.wall = new Float32Array(this.most.wall * 8);
    this.wallIndex = new Uint16Array(this.most.wall * 3);
    this.knots = new Float32Array(this.most.knot * 4);
    this.poke = { x: 0, y: 0, w: 0, want: 0 };
    this.count = { body: 0, bodyIndex: 0, wall: 0, wallIndex: 0, knot: 0 };
    this.shown = [];
  }

  // Everything where it is with `full` of the water still there. `aspect` is the
  // width of the stage, `tall` says which way the skin lies.
  shape({ full, stiff = 0, tear = 0, time = 0, aspect, tall, light = false }) {
    const dry = (1 - full) * (1 - stiff), sag = tear * stiff, [w2, h2] = [aspect / 2, 0.5], deep = tall ? h2 : w2;
    const by = 1 - DRAWN.in * dry, byGreen = 1 - 0.05 * dry, across = 1 - DRAWN.along * dry;
    const { place, corners, walls, cells, poke } = this;
    corners.forEach((c, i) => {
      // the skin is where it is; the tissue behind it follows as it draws together
      const a = Math.min(c.a, GREEN) * byGreen + Math.max(0, c.a - GREEN) * by, k = smooth((c.a - GREEN * 0.4) / 0.35), wob = 0.0035 * Math.sin(time * 0.7 + i * 2.4);
      let p = deep - a + wob + sag * 0.02 * Math.sin(i * 7.7), q = c.b * mix(1 - 0.1 * dry, across, k) + 0.0035 * Math.cos(time * 0.6 + i * 1.7) + sag * 0.02 * Math.cos(i * 5.3);
      let x = tall ? q : p, y = tall ? p : q;
      if (poke.w > 0.002) {
        const dx = x - poke.x, dy = y - poke.y, r = Math.hypot(dx, dy) + 1e-4, s = (poke.w * 0.05 * Math.exp(-((r / 0.17) ** 2)) * Math.min(1, r / 0.05)) / r;
        x += dx * s;
        y += dy * s;
      }
      place[i * 2] = x;
      place[i * 2 + 1] = y;
    });

    const inside = (x, y, m) => Math.abs(x) < w2 + m && Math.abs(y) < h2 + m;
    const n = this.count;
    n.body = n.bodyIndex = n.wall = n.wallIndex = n.knot = 0;
    const seen = new Uint8Array(corners.length);
    for (const w of walls) {
      const ax = place[w.from * 2], ay = place[w.from * 2 + 1], bx = place[w.to * 2], by2 = place[w.to * 2 + 1];
      w.shown = !w.edge && (inside(ax, ay, 0.36) || inside(bx, by2, 0.36));
      if (!w.shown) continue;
      const dx = bx - ax, dy = by2 - ay, d = Math.hypot(dx, dy) + 1e-6, nx = -dy / d, ny = dx / d;
      // what is too long for the way between its ends goes into the folds
      const slack = Math.max(0, w.long / d - 1), fold = w.thin ? 0.35 : 1;
      const high = ((1.85 * d) / (w.folds * Math.PI)) * Math.sqrt(slack) * (0.8 + 0.4 * w.seed) * fold;
      const round = w.thin ? 0.004 * w.turn : 0.013 * (w.seed - 0.5) * (0.4 + 0.6 * full) * (1 - stiff);
      // cracks come one after another
      w.torn = w.thin ? 0 : smooth((tear * 1.25 - w.order * 0.95) / 0.22);
      const sharp = 0.55 + 0.4 * dry;
      for (let k = 0; k <= w.n; k++) {
        const u = k / w.n, env = Math.min(1, Math.sin(Math.PI * u) * 2.1), s = Math.sin(u * Math.PI * w.folds);
        const wave = Math.asin(sharp * s) / Math.asin(sharp);
        // where it is torn, the loose ends curl away
        const curl = w.torn * 0.03 * w.turn * Math.max(0, 1 - Math.abs(u - 0.5) * 2.6) * (u < 0.5 ? 1 : -1);
        const off = high * w.turn * wave * env + round * Math.sin(Math.PI * u) + curl;
        w.line[k * 4] = ax + dx * u + nx * off;
        w.line[k * 4 + 1] = ay + dy * u + ny * off;
      }
      // and which way is across, at every point
      for (let k = 0; k <= w.n; k++) {
        const i = Math.max(0, k - 1) * 4, j = Math.min(w.n, k + 1) * 4, tx = w.line[j] - w.line[i], ty = w.line[j + 1] - w.line[i + 1], l = Math.hypot(tx, ty) + 1e-6;
        w.line[k * 4 + 2] = -ty / l;
        w.line[k * 4 + 3] = tx / l;
      }
      seen[w.from] = Math.max(seen[w.from], w.thin ? 1 : 2);
      seen[w.to] = Math.max(seen[w.to], w.thin ? 1 : 2);
      // the wall itself, a ribbon
      const thick = (w.green ? 0.0024 : w.thin ? 0.0036 : mix(0.0044, 0.0088, stiff)) * (tall ? 1.25 : 1), first = n.wall;
      if (n.wall + (w.n + 1) * 2 > this.most.wall) continue;
      for (let k = 0; k <= w.n; k++) for (const s of [-1, 1]) {
        const o = n.wall++ * 8, t = thick * 1.5;
        this.wall[o] = w.line[k * 4] + w.line[k * 4 + 2] * s * t;
        this.wall[o + 1] = w.line[k * 4 + 1] + w.line[k * 4 + 3] * s * t;
        this.wall[o + 2] = s * 1.5;
        this.wall[o + 3] = k / w.n;
        this.wall[o + 4] = w.line[k * 4 + 2];
        this.wall[o + 5] = w.line[k * 4 + 3];
        this.wall[o + 6] = w.torn;
        this.wall[o + 7] = w.green ? 1 : w.thin ? 0.5 : 0;
      }
      for (let k = 0; k < w.n; k++) {
        const v = first + k * 2;
        this.wallIndex.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], n.wallIndex);
        n.wallIndex += 6;
      }
    }
    corners.forEach((c, i) => {
      if (!seen[i] || n.knot >= this.most.knot || !inside(place[i * 2], place[i * 2 + 1], 0.05)) return;
      const thick = (seen[i] === 1 ? 0.0036 : mix(0.0062, 0.0105, stiff)) * (tall ? 1.25 : 1);
      this.knots.set([place[i * 2], place[i * 2 + 1], thick, seen[i] === 1 ? 1 : 0], n.knot++ * 4);
    });

    // what is inside: a bag of water in every cell, a little smaller than its walls
    this.shown.length = 0;
    for (const c of cells) {
      if (c.around.some(({ w }) => w.edge) || !c.around.some(({ w }) => w.shown)) continue;
      if (!c.around.every(({ w }) => w.shown)) {
        // on the rim of the picture: its far walls were left out, so nobody sees it either
        const [x, y] = this.spot(c, deep, by, byGreen, across, dry, tall);
        if (!inside(x, y, 0.02)) continue;
      }
      let sum = 0;
      for (const { w } of c.around) sum += w.shown ? w.n : 0;
      if (sum < 6 || n.body + sum + 1 > this.most.body) continue;
      const centre = n.body++, ring = n.body;
      let gx = 0, gy = 0, m = 0, torn = 0, walls = 0;
      for (const { w, back } of c.around) {
        if (!w.shown) continue;
        torn += w.torn;
        walls++;
        const thick = (w.green ? 0.0016 : w.thin ? 0.003 : mix(0.0036, 0.0095, stiff)) * (tall ? 1.25 : 1), into = back ? -1 : 1;
        for (let k = 0; k < w.n; k++) {
          const at = (back ? w.n - k : k) * 4, o = n.body++ * 13, u = k / w.n, corner = Math.max(0, 1 - Math.min(u, 1 - u) / 0.22);
          // walls run around a cell against the clock, so inside is to the left
          const h = thick * (1 + 1.9 * corner * corner);
          const x = w.line[at] + w.line[at + 2] * h * into, y = w.line[at + 1] + w.line[at + 3] * h * into;
          this.body[o] = x;
          this.body[o + 1] = y;
          gx += x;
          gy += y;
          m++;
        }
      }
      gx /= m;
      gy /= m;
      // one crack it may live with, not with a third of its walls gone
      c.lost = smooth((torn / walls - 0.2) / 0.3);
      let far = 0;
      for (let k = 0; k < m; k++) far += Math.hypot(this.body[(ring + k) * 13] - gx, this.body[(ring + k) * 13 + 1] - gy);
      far /= m;
      // behind stiff walls it pulls itself together into a lump
      const lump = c.green ? 0 : stiff * smooth((1 - full) * 1.5), size = 1 - lump * (0.36 + 0.14 * c.seed) - 0.1 * c.lost * stiff;
      let halfX = 0.001, halfY = 0.001;
      for (let k = 0; k < m; k++) {
        const o = (ring + k) * 13, dx = this.body[o] - gx, dy = this.body[o + 1] - gy, r = Math.hypot(dx, dy) + 1e-6, to = mix(r, far * (0.98 + 0.05 * Math.sin(k * 0.55 + c.seed * 40)), lump * 0.85) * size;
        this.body[o] = gx + (dx / r) * to;
        this.body[o + 1] = gy + (dy / r) * to;
        halfX = Math.max(halfX, Math.abs(this.body[o] - gx));
        halfY = Math.max(halfY, Math.abs(this.body[o + 1] - gy));
      }
      for (let k = 0; k < m; k++) {
        const o = (ring + k) * 13, i = (ring + ((k + m - 1) % m)) * 13, j = (ring + ((k + 1) % m)) * 13, tx = this.body[j] - this.body[i], ty = this.body[j + 1] - this.body[i + 1], l = Math.hypot(tx, ty) + 1e-6;
        this.body[o + 2] = 1;
        this.body[o + 3] = ty / l;
        this.body[o + 4] = -tx / l;
        this.bodyIndex.set([centre, ring + k, ring + ((k + 1) % m)], n.bodyIndex);
        n.bodyIndex += 3;
      }
      this.body.set([gx, gy, 0, 0, 0], centre * 13);
      for (let k = centre; k < ring + m; k++) this.body.set([c.seed, c.green ? 1 : 0, c.lost, far, gx, gy, halfX, halfY], k * 13 + 5);
      this.shown.push({ x: gx, y: gy, r: far, green: c.green, seed: c.seed, cell: c });
      if (light && this.shown.length > 120) break;
    }
  }

  spot(c, deep, by, byGreen, across, dry, tall) {
    const a = Math.min(c.at[0], GREEN) * byGreen + Math.max(0, c.at[0] - GREEN) * by, p = deep - a, q = c.at[1] * mix(1 - 0.1 * dry, across, smooth((c.at[0] - GREEN * 0.4) / 0.35));
    return tall ? [q, p] : [p, q];
  }

  // a finger on the cells: they give way, and come back
  press(dt) {
    const p = this.poke;
    p.w += (p.want - p.w) * (1 - Math.exp(-dt * (p.want > p.w ? 9 : 3)));
    p.want *= Math.exp(-dt * 2.4);
  }
}
