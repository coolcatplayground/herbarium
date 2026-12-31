// What passes through one pore in the skin of a cactus, without any drawing: water
// that slips out while it is open, carbon dioxide that comes in, is put away as
// beads of acid in the green cells, and is used up there once the sun shines.
//
// Places are in the pixels of the painting (skin.png from its 424th row down).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// read off the painting
export const PORE = { x: 897, top: 48, lip: 160, chamber: [897, 240, 118, 74] };
// the clear middle of every green cell in the upper row: centre, half width, half height
export const STORES = [
  [30, 320, 34, 96], [162, 320, 38, 100], [303, 320, 44, 100], [442, 318, 42, 100], [578, 318, 39, 100], [700, 322, 32, 92],
  [835, 402, 37, 33], [972, 402, 41, 33], [1097, 322, 25, 94], [1212, 318, 41, 100], [1343, 318, 38, 100], [1478, 318, 43, 100],
];
const BEAD = 15; // from one bead to the next

function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Beads lie on the floor of their cell and pile up from there.
const SPOTS = STORES.map(([x, y, w, h], c) => {
  const random = dice(c + 31), spots = [];
  for (let row = 0; row < 16; row++) {
    const v = y + h * 0.86 - row * BEAD * 0.88, half = w * Math.sqrt(Math.max(0, 1 - ((v - y) / h) ** 2)) - BEAD * 0.42;
    if (v < y - h * 0.5) break;
    const n = Math.floor((half * 2) / BEAD) + 1;
    if (half < 0) continue;
    for (let i = 0; i < n; i++) spots.push([x + (i - (n - 1) / 2) * BEAD + (random() - 0.5) * 4, v + (random() - 0.5) * 3, 0.8 + 0.4 * random()]);
  }
  return spots;
});
export const ROOM = SPOTS.map((s) => s.length);

export class PoreLife {
  // `banks` is whether it puts away what comes in; an ordinary leaf uses it at once
  constructor({ reach = [0, 1536], light = false, seed = 9, banks = true } = {}) {
    this.banks = banks;
    // only the cells that can be seen take part
    this.stores = STORES.map((_, i) => i).filter((i) => STORES[i][0] > reach[0] - 20 && STORES[i][0] < reach[1] + 20);
    this.room = this.stores.reduce((s, i) => s + ROOM[i], 0);
    this.light = light;
    this.seed = seed;
    this.most = light ? 520 : 900;
    this.data = new Float32Array((this.most + 420) * 6);
    this.reset(0);
  }

  // `acid` is how full the stores are, 0 to 1
  reset(acid = 0) {
    this.random = dice(this.seed);
    this.time = 0;
    this.grains = [];
    this.due = { out: 0, in: 0, spend: 0 };
    this.beads = STORES.map(() => []);
    let left = Math.round(acid * this.room);
    while (left-- > 0) this.lay(this.next(), 1);
    this.passed = { out: 0, in: 0 };
    this.n = 0;
  }

  between(a, b) {
    return a + (b - a) * this.random();
  }

  get stock() {
    return this.stores.reduce((s, i) => s + this.beads[i].length, 0) / this.room;
  }

  // the store that is emptiest, for how much fits in
  next() {
    let best = this.stores[0], least = 9;
    for (const i of this.stores) {
      const k = (this.beads[i].length + (this.coming?.[i] ?? 0)) / ROOM[i] + this.random() * 0.12;
      if (k < least) [least, best] = [k, i];
    }
    return best;
  }

  lay(c, grown = 0) {
    if (this.beads[c].length < ROOM[c]) this.beads[c].push({ grown });
  }

  // open: how far the pore is open; out: how strongly the air pulls water through it;
  // take: how fast carbon dioxide is taken in; use: how fast the stores are emptied
  step(dt, { open = 0, out = 0, take = 0, use = 0 }) {
    this.time += dt;
    const t = this.time, add = (g) => this.grains.length < this.most && this.grains.push(g), many = this.light ? 0.6 : 1;

    this.due.out += dt * out * open * 105 * many;
    while (this.due.out > 1) {
      this.due.out -= 1;
      const a = this.between(0, 6.28), r = Math.sqrt(this.random());
      add({ kind: 0, x: PORE.chamber[0] + Math.cos(a) * r * PORE.chamber[2] * 0.8, y: PORE.chamber[1] + Math.sin(a) * r * PORE.chamber[3] * 0.8, u: 0, v: 0, age: 0, life: this.between(2.6, 4.6), size: this.between(0.55, 1.25), w: this.between(0, 50), stage: 0, a: 0 });
    }
    this.due.in += dt * take * open * (this.light ? 16 : 27);
    while (this.due.in > 1) {
      this.due.in -= 1;
      add({ kind: 1, x: PORE.x + this.between(-330, 330), y: this.between(-250, -40), u: 0, v: 0, age: 0, life: 9, size: this.between(0.9, 1.15), w: this.between(0, 50), stage: 0, a: 0, to: null });
    }
    // a few are always about in the air
    if (this.grains.filter((g) => g.kind === 1 && g.idle).length < (this.light ? 7 : 16)) add({ kind: 1, idle: true, x: PORE.x + this.between(-760, 760), y: this.between(-300, 10), u: 0, v: 0, age: 0, life: this.between(5, 11), size: this.between(0.75, 1.05), w: this.between(0, 50), stage: 9, a: 0 });

    const sparks = [];
    this.coming = STORES.map(() => 0);
    for (const g of this.grains) if (g.to !== null && g.to !== undefined) this.coming[g.to]++;
    for (const g of this.grains) {
      g.age += dt;
      const s1 = Math.sin(g.y * 0.021 + t * 0.9 + g.w), s2 = Math.cos(g.x * 0.019 - t * 0.7 + g.w);
      let tu = s1 * 16, tv = s2 * 16, pull = 2;
      if (g.kind === 0) {
        if (g.stage === 0) {
          // gathers under the pore and slips through
          const dx = PORE.x + s1 * 7 - g.x, dy = PORE.lip - 34 - g.y, d = Math.hypot(dx, dy) + 1;
          tu = (dx / d) * (60 + 70 * open);
          tv = (dy / d) * (60 + 70 * open);
          pull = 3;
          if (g.y < PORE.lip - 14 && Math.abs(g.x - PORE.x) < 40) {
            g.stage = 1;
            g.age = 0;
            this.passed.out++;
          } else if (g.age > 5) g.age = g.life + 9;
        } else {
          // and is gone with the wind
          const up = clamp((PORE.top + 20 - g.y) / 200);
          tu = 14 + 74 * up + s1 * 34 + s2 * 18 * up;
          tv = -96 - 18 * up + s2 * 26;
          pull = 2.4;
        }
        g.a = g.stage === 0 ? clamp(g.age * 3) * clamp(5 - g.age) : clamp((g.life - g.age) * 0.9);
      } else if (g.kind === 1 && g.idle) {
        tu = 9 + s1 * 15;
        tv = s2 * 13;
        // the skin is closed to it, except for the pore
        if (g.y > PORE.top - 26) tv -= 30;
        g.a = Math.min(clamp(g.age * 0.8), clamp((g.life - g.age) * 0.8)) * 0.8;
      } else if (g.kind === 1) {
        const [tx, ty] = g.stage === 0 ? [PORE.x + s1 * 6, PORE.top - 6] : g.stage === 1 ? [PORE.x + s1 * 5, PORE.lip + 46] : this.goal(g), dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy) + 0.001;
        const speed = g.stage === 0 ? 62 + 150 / (1 + d / 90) : g.stage === 1 ? 120 : 95 + d * 0.5;
        tu = (dx / d) * speed + s1 * 10 * (g.stage === 2 ? 0.3 : 1);
        tv = (dy / d) * speed + s2 * 10 * (g.stage === 2 ? 0.3 : 1);
        pull = 4;
        if (g.stage === 0 && open < 0.2) {
          // too late: it drifts off again
          g.idle = true;
          g.stage = 9;
          g.life = g.age + 1.6;
        } else if (g.stage === 0 && d < 20) g.stage = 1;
        else if (g.stage === 1 && d < 26) {
          g.stage = 2;
          g.to = this.next();
          this.passed.in++;
        } else if (g.stage === 2 && d < 9) {
          if (this.banks) this.lay(g.to, 0.35);
          else for (let i = 0; i < 3; i++) sparks.push({ kind: 3, x: g.x, y: g.y, u: 0, v: 0, du: this.between(-50, 50), dv: this.between(-60, 10), age: 0, life: this.between(0.7, 1.3), size: this.between(0.6, 1), w: 0, stage: 0, a: 0 });
          g.age = 99;
          g.to = null;
        }
        g.a = clamp(g.age * 1.4) * clamp(9.5 - g.age);
        if (g.age > 8 && g.stage > 0 && g.age < 90) g.age = 8;
      } else {
        // a spark of sugar, up into the green grains
        tu = g.du;
        tv = g.dv;
        g.a = clamp((g.life - g.age) * 2) * clamp(g.age * 9);
      }
      const k = 1 - Math.exp(-dt * pull);
      g.u += (tu - g.u) * k;
      g.v += (tv - g.v) * k;
      g.x += g.u * dt;
      g.y += g.v * dt;
    }
    this.grains = this.grains.filter((g) => g.age < g.life || (g.kind === 1 && !g.idle && g.age < 90)).concat(sparks);

    // by day the beads go, one after another, each with a spark
    this.due.spend += dt * use * this.room * 0.3;
    while (this.due.spend > 1) {
      this.due.spend -= 1;
      const full = this.stores.filter((i) => this.beads[i].length);
      if (!full.length) break;
      const c = full[Math.floor(this.random() * full.length)], n = this.beads[c].length - 1, [x, y] = SPOTS[c][n], side = x < STORES[c][0] ? -1 : 1;
      this.beads[c].pop();
      for (let i = 0; i < 2; i++) add({ kind: 3, x, y, u: 0, v: 0, du: side * this.between(20, 60), dv: this.between(-60, 10), age: 0, life: this.between(0.7, 1.3), size: this.between(0.5, 0.9), w: 0, stage: 0, a: 0 });
    }
    for (const i of this.stores) for (const b of this.beads[i]) b.grown = Math.min(1, b.grown + dt * 3);

    // for the drawing: place, size, kind, how clear, a number of its own
    let n = 0;
    const D = this.data, put = (...v) => (n + 1) * 6 <= D.length && D.set(v, n++ * 6);
    for (const i of this.stores) this.beads[i].forEach((b, k) => { const [x, y, s] = SPOTS[i][k]; put(x, y + 0.6 * Math.sin(t * 1.3 + k), 13.6 * s * b.grown, 2, 1, (k * 0.37 + i * 0.21) % 1); });
    for (const g of this.grains) if (g.a > 0.01) put(g.x, g.y, (g.kind === 0 ? 7.6 : g.kind === 1 ? 17 : 6.5) * g.size, g.kind, g.a, (g.w * 0.02) % 1);
    this.n = n;
  }

  goal(g) {
    const n = Math.min(this.beads[g.to].length, SPOTS[g.to].length - 1);
    return SPOTS[g.to][Math.max(0, n)];
  }
}
