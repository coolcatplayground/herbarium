// What goes on inside the cell in Case 01's animation, without any drawing:
// pigment is built along the ribbons, falls apart unless a sugar is clipped on,
// waits at the gates and is let into the vacuole.
//
// Everything is measured on the painting. `u` runs from the living part of the
// cell (0) into the vacuole (1.5), `v` along the skin between them (0 to 1). On
// a wide stage u goes to the right, on an upright one it goes up, so one set of
// rules serves both; only the ribbons lie differently in the two paintings.

import { atWork } from "../../data/storyTools.js";

const trace = (points) => points.map(([x, y]) => [x * 1.5, 1 - y]);
const upright = (points) => points.map(([x, y]) => [(1 - y) * 1.5, x]);

export const PLATES = {
  wide: {
    // the bright edges of three ribbons, read off the painting
    tracks: [
      trace([[-0.02, 0.306], [0.03, 0.262], [0.06, 0.232], [0.09, 0.213], [0.12, 0.211], [0.15, 0.216], [0.18, 0.219], [0.205, 0.213], [0.23, 0.195], [0.255, 0.184], [0.274, 0.2]]),
      trace([[-0.02, 0.362], [0.03, 0.328], [0.06, 0.307], [0.09, 0.302], [0.115, 0.304], [0.14, 0.312], [0.17, 0.321], [0.2, 0.319], [0.225, 0.302], [0.24, 0.28], [0.263, 0.272]]),
      trace([[-0.02, 0.47], [0.02, 0.428], [0.045, 0.398], [0.07, 0.389], [0.1, 0.391], [0.13, 0.399], [0.16, 0.406], [0.185, 0.409], [0.21, 0.4], [0.235, 0.368], [0.25, 0.335]]),
    ],
    fixers: [[0.535, 0.735], [0.5, 0.5], [0.545, 0.275]],
    gates: [0.22, 0.36, 0.5, 0.64, 0.78],
    // who starts work first: the ribbons, the fixers, the gates
    first: [[1, 0, 2], [1, 0, 2], [2, 3, 1, 4, 0]],
    // where a rival stands beside the fork in its ribbon, and which way goes what it makes
    rival: [0.052, -0.05],
    away: [0.1, -0.022],
    helper: 1,
    skin: [0.735, 0.085],
  },
  tall: {
    // two are enough on a phone, further apart
    tracks: [
      upright([[0.54, 1.03], [0.575, 0.98], [0.6, 0.955], [0.612, 0.93], [0.61, 0.9], [0.605, 0.88], [0.613, 0.864], [0.632, 0.845], [0.643, 0.825], [0.656, 0.804], [0.685, 0.78], [0.716, 0.764], [0.733, 0.745]]),
      upright([[0.695, 1.03], [0.72, 0.985], [0.745, 0.955], [0.77, 0.93], [0.783, 0.9], [0.79, 0.87], [0.787, 0.84], [0.783, 0.815], [0.787, 0.795], [0.8, 0.775], [0.82, 0.755], [0.846, 0.735]]),
    ],
    fixers: [[0.53, 0.78], [0.49, 0.5], [0.53, 0.22]],
    gates: [0.17, 0.39, 0.61, 0.83],
    first: [[0, 1], [1, 0, 2], [1, 2, 0, 3]],
    rival: [0.03, -0.092],
    away: [0.1, -0.05],
    helper: 1.3,
    skin: [0.735, 0.085],
  },
};

// where along a ribbon the three makers sit
export const MAKERS = [0.26, 0.52, 0.78];
// how much of what comes by a rival takes, while it is at work
const SHARE = 0.55;

// The skin of the vacuole breathes a little. The painting's shader draws it with
// this same line (see `skin` in shaders.js): change one, change both.
export function skinAt([base, bulge], v, t) {
  return base + bulge * (v - 0.5) * (v - 0.5) * 4 + 0.006 * Math.sin(v * 9 + t * 0.7) + 0.004 * Math.sin(v * 17 - t * 0.9 + 1.3);
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

// How awake whoever is i-th in line is: they wake with a start and then warm up, so every
// stretch of a slider puts somebody to work.
const awakeAt = (level, n, i) => (i < atWork(level, n) ? 0.55 + 0.45 * smooth(level * n - i) : 0);
const up = (x) => x.awake > 0.5;

// The same numbers in the same order every time, so a picture of any moment can
// be taken again.
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A track, walked at an even pace.
function road(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = at.at(-1);
  const spot = (s) => {
    const d = clamp(s) * length;
    let i = 1;
    while (i < at.length - 1 && at[i] < d) i++;
    const f = (d - at[i - 1]) / (at[i] - at[i - 1]);
    // a curve through the points rather than a line from one to the next
    const p = (k) => points[clamp(k, 0, points.length - 1)];
    const [a, b, c, e] = [p(i - 2), p(i - 1), p(i), p(i + 1)];
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * f * f * f));
  };
  return { length, spot };
}

export class CellLife {
  // `scale` is how much larger than on a computer everything is drawn: on a
  // phone there is room for fewer pieces, each carrying more of the colour.
  constructor({ plate = "wide", scale = 1, grains = 900, seed = 11 } = {}) {
    this.plate = PLATES[plate];
    this.scale = scale;
    this.pace = scale ** -1.15;
    this.most = Math.round(34 * this.pace);
    this.roads = this.plate.tracks.map(road);
    this.grains = { most: grains, n: 0, data: new Float32Array(grains * 10) };
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.random = dice(this.seed);
    this.time = 0;
    this.pieces = [];
    this.due = 0;
    this.turn = 0;
    this.ink = [];
    this.grains.n = 0;
    this.makers = this.roads.flatMap((r, track) =>
      MAKERS.map((s, i) => {
        const [u, v] = r.spot(s);
        return { u, v, kind: (i + track) % 3, track, work: 0, turn: (this.random() - 0.5) * 0.5, seed: this.random() };
      })
    );
    // an `awake` below nothing: whether they are is only known with the first step
    const place = (k) => (_, i) => ({ rank: this.plate.first[k].indexOf(i), awake: -1 });
    this.lines = this.roads.map(place(0));
    this.fixers = this.plate.fixers.map(([u, v], i) => ({ ...place(1)(null, i), u, v, at: [u, v], work: 0, seed: this.random() }));
    // with dice of their own, so that a story without them goes as if they were not there
    const own = dice(this.seed + 1);
    this.rivals = this.roads.map((r, i) => {
      const [u, v] = r.spot(MAKERS[1] - 0.04), [du, dv] = this.plate.rival;
      return { u: u + du, v: v + dv, kind: (i + 2) % 3, awake: 0, work: 0, seed: own() };
    });
    this.gates = this.plate.gates.map((v, i) => ({ ...place(2)(null, i), v, u: skinAt(this.plate.skin, v, 0), swing: 0, work: 0, rest: this.random(), guest: null }));
    this.let = 0; // pieces let in per second, lately
    this.count = { made: 0, lost: 0, kept: 0, moved: 0, taken: 0 };
  }

  between(a, b) {
    return a + (b - a) * this.random();
  }

  grain(u, v, speed, size, life, tone, glow = 0) {
    const g = this.grains;
    if (g.n >= g.most) return;
    const a = this.between(0, Math.PI * 2), k = speed * this.between(0.3, 1);
    g.data.set([u, v, Math.cos(a) * k, Math.sin(a) * k, life, life, size, tone, glow, this.random()], g.n * 10);
    g.n++;
  }

  // one more piece on the next ribbon
  begin() {
    let track = this.turn++ % this.roads.length;
    while (!up(this.lines[track])) track = this.turn++ % this.roads.length;
    this.pieces.push({
      state: "track", track, s: 0, pace: this.between(0.94, 1.06), u: 0, v: 0, du: 0, dv: 0, z: this.between(-1, 1),
      turn: this.between(0, 6.28), spin: this.between(-0.5, 0.5), tip: [this.between(0, 6.28), this.between(0, 6.28)],
      rings: [1, 0, 0], lit: 0, plain: 0, sugar: 0, alpha: 0, broken: 0, age: 0, p: 0, seed: this.random(), off: this.between(-1, 1),
    });
    this.count.made++;
  }

  // levels: how far each stage is turned up, and how far the rival line is open, 0 to 1.
  // With `rest`, whoever a stage has no work for goes to sleep: ribbon by ribbon, helper
  // by helper, gate by gate.
  step(dt, { make, keep, move, rival = 0, rest = false }) {
    this.time += dt;
    this.ink.length = 0;
    for (const [crew, level] of [[this.lines, make], [this.fixers, keep], [this.gates, move]]) {
      for (const x of crew) {
        const to = rest ? awakeAt(level, crew.length, x.rank) : 1;
        x.awake = x.awake < 0 ? to : x.awake + (to - x.awake) * (1 - Math.exp(-dt * 5));
      }
    }
    this.open = Math.max(1, this.gates.filter(up).length);
    this.rate = rest ? 7.4 : 9.4; // so many a second with every gate at work
    const { plate, scale } = this, t = this.time, skin = (v) => skinAt(plate.skin, v, t);

    this.due += dt * (0.12 + 6.6 * make) * this.pace;
    if (!this.lines.some(up)) this.due = 0;
    while (this.due > 1) {
      this.due -= 1;
      this.begin();
    }

    for (const m of this.makers) m.work *= Math.exp(-dt * 5);
    for (const r of this.rivals) {
      r.work *= Math.exp(-dt * 4);
      r.awake += (rival - r.awake) * (1 - Math.exp(-dt * 3));
    }
    for (const [i, f] of this.fixers.entries()) {
      f.work *= Math.exp(-dt * 5);
      f.u = f.at[0] + 0.014 * Math.sin(t * 0.43 + i * 2.1);
      f.v = f.at[1] + 0.018 * Math.sin(t * 0.37 + i * 1.3);
    }
    for (const g of this.gates) {
      g.u = skin(g.v);
      g.work *= Math.exp(-dt * 3.5);
      g.rest -= dt;
      const ajar = !rest ? 0.05 + 0.95 * smooth(move * 1.35) : up(g) ? 0.3 + 0.7 * g.awake : 0;
      if (!g.guest) g.swing += (-ajar * smooth(1 - g.rest * 3) - g.swing) * (1 - Math.exp(-dt * 7));
    }

    // how many wait at each gate
    const wait = this.gates.map(() => 0);
    for (const p of this.pieces) if (p.state === "held") wait[p.gate]++;
    // whoever stands at a gate that is shut goes to an open one when there is room
    for (const [i, g] of this.gates.entries()) {
      if (!up(g) || wait[i] > 1) continue;
      const near = (p) => Math.abs(p.v - g.v), next = this.pieces.filter((p) => p.state === "held" && !up(this.gates[p.gate])).sort((a, b) => near(a) - near(b))[0];
      if (!next) continue;
      wait[next.gate]--;
      wait[(next.gate = i)]++;
    }

    for (const p of this.pieces) {
      p.age += dt;
      p.turn += p.spin * dt;
      if (p.state === "track") this.along(p, dt, make, keep, rival);
      else if (p.state === "taken") this.aside(p, dt);
      else if (p.state === "raw" || p.state === "wanted" || p.state === "held") this.drift(p, dt, skin, wait, move);
      else if (p.state === "gate") this.through(p, dt, skin);
      else if (p.state === "ink") {
        p.p += dt / 0.7;
        p.u += p.du * dt;
        p.v += p.dv * dt;
        p.du *= Math.exp(-dt * 2.4);
        p.alpha = 1 - smooth(p.p);
      } else {
        // falling apart: the rings let go of each other and turn to dust
        const was = p.p;
        p.p += dt / 1.1;
        p.u += p.du * dt;
        p.v += p.dv * dt;
        p.broken = smooth(p.p);
        p.alpha = 1 - smooth((p.p - 0.25) / 0.6);
        if (was === 0) this.grain(p.u, p.v, 0, 8, 1.4, 0, 1);
        for (let k = Math.floor(was * 46); k < Math.floor(p.p * 46) && k < 38; k++) {
          const a = this.between(0, 6.28), r = Math.sqrt(this.random()) * (0.014 + 0.03 * p.p) * scale;
          this.grain(p.u + Math.cos(a) * r, p.v + Math.sin(a) * r, 0.045, 0.35 + 1.5 * this.random() ** 2, this.between(1, 3.4), p.sugar > 0.5 && k % 3 === 0 ? 1 : 0);
        }
      }
    }

    this.jostle(dt);
    this.pieces = this.pieces.filter((p) => p.state !== "gone" && !((p.state === "ink" || p.state === "dust") && p.p >= 1));

    // The queue has an end. Pigment that finds no way in does not last for ever
    // in a real cell either.
    const held = this.pieces.filter((p) => p.state === "held");
    if (held.length > this.most) held.slice(0, held.length - this.most).forEach((p) => this.fall(p));

    const g = this.grains, D = g.data;
    for (let i = 0; i < g.n; i++) {
      const o = i * 10;
      D[o + 4] -= dt;
      if (D[o + 4] <= 0) {
        g.n--;
        if (i < g.n) D.copyWithin(o, g.n * 10, g.n * 10 + 10);
        i--;
        continue;
      }
      const slow = Math.exp(-dt * 1.7), w = D[o + 9] * 40;
      D[o + 2] = D[o + 2] * slow + dt * 0.05 * Math.sin(D[o + 1] * 21 + t * 0.9 + w);
      D[o + 3] = D[o + 3] * slow + dt * 0.05 * Math.cos(D[o] * 23 - t * 0.8 + w);
      D[o] += D[o + 2] * dt;
      D[o + 1] += D[o + 3] * dt;
    }
    this.let += (0 - this.let) * (1 - Math.exp(-dt / 1.6));
  }

  along(p, dt, make, keep, rival) {
    // on a ribbon that has gone to sleep everything stands still, half made
    const road = this.roads[p.track], was = p.s, go = smooth((this.lines[p.track].awake - 0.1) / 0.4);
    p.s += (go * dt * p.pace * (0.2 + 0.1 * make)) / (road.length / 0.42);
    const [u, v] = road.spot(p.s), k = p.off * 0.006;
    p.du = (u - p.u) / Math.max(dt, 1e-3);
    p.dv = (v - p.v) / Math.max(dt, 1e-3);
    p.u = u;
    p.v = v + k + 0.011 * this.scale;
    p.alpha = smooth(p.s * 14) * (0.3 + 0.7 * go);
    // the fork: from here a half-made piece may go the other way
    if (rival > 0 && was < MAKERS[1] - 0.04 && p.s >= MAKERS[1] - 0.04 && this.random() < rival * SHARE) {
      Object.assign(p, { state: "taken", p: 0, from: [p.u, p.v] });
      this.count.taken++;
      return;
    }
    MAKERS.forEach((s, i) => {
      if (was < s && p.s >= s) {
        this.makers[p.track * MAKERS.length + i].work = 1;
        if (i === 2) this.grain(p.u, p.v, 0, 3.4, 0.5, 0, 1);
      }
    });
    // one ring arrives ready, the second is built, the third closes between
    // them, and only then does it take on a colour
    p.rings[1] = smooth((p.s - MAKERS[0]) * 12);
    p.rings[2] = smooth((p.s - MAKERS[1]) * 12);
    p.lit = smooth((p.s - MAKERS[2]) * 9);
    if (p.s < 1) return;
    const speed = Math.hypot(p.du, p.dv) || 1, run = 0.13, fan = this.between(-1.1, 0.35), [x, y] = [p.du / speed, p.dv / speed];
    // they leave the ribbon in a fan
    p.du = (x * Math.cos(fan) - y * Math.sin(fan)) * run;
    p.dv = (x * Math.sin(fan) + y * Math.cos(fan)) * run;
    // the fixers can only keep up with so many
    const kept = this.random() < clamp((0.03 + keep) / (0.03 + make));
    p.state = kept ? "wanted" : "raw";
    p.life = kept ? 9 : this.between(1.3, 3);
    p.age = 0;
    // to whichever fixer has the least to do
    const busy = this.fixers.map(() => 0);
    for (const q of this.pieces) if (q.state === "wanted") busy[q.fixer]++;
    p.fixer = this.fixers.map((f, i) => [busy[i] * 0.2 + Math.hypot(f.u - p.u, f.v - p.v) * 0.3 + this.between(0, 0.22) + (up(f) ? 0 : 9), i]).sort((a, b) => a[0] - b[0])[0][1];
  }

  // What the rival makes of it has all three rings, and no colour. It goes its own
  // way and is lost to the pigment.
  aside(p, dt) {
    const r = this.rivals[p.track], t = this.time, w = p.seed * 50;
    p.p += dt;
    if (p.p < 0.7) {
      const k = smooth(p.p / 0.62);
      p.u = p.from[0] + (r.u + 0.016 - p.from[0]) * k;
      p.v = p.from[1] + (r.v - p.from[1]) * k;
      return;
    }
    const [du, dv] = this.plate.away;
    if (!p.plain) {
      r.work = 1;
      p.du = du * 0.5;
      p.dv = 0;
    }
    p.plain = Math.min(1, p.plain + dt * 3);
    p.rings[1] = Math.max(p.rings[1], p.plain);
    p.rings[2] = p.plain;
    const k = 1 - Math.exp(-dt * 1.4);
    p.du += (du + 0.02 * Math.sin(t * 0.7 + w) - p.du) * k;
    p.dv += (dv + 0.03 * Math.sin(t * 0.8 + w * 1.3) - p.dv) * k;
    p.u += p.du * dt;
    p.v += p.dv * dt;
    p.alpha = 1 - smooth((p.p - 3.4) / 1.6);
    if (p.p > 5) p.state = "gone";
  }

  drift(p, dt, skin, wait, move) {
    const t = this.time, w = p.seed * 50;
    let tu = 0.05, tv = 0, pull = 1.6;
    if (p.state === "raw") {
      tu = 0.095 + 0.03 * Math.sin(t * 0.8 + w);
      tv = (0.48 - p.v) * 0.2 + 0.06 * Math.sin(t * 0.63 + w * 1.7);
      if (p.age > p.life) {
        this.fall(p);
        this.count.lost++;
        return;
      }
    } else if (p.state === "wanted") {
      const f = this.fixers[p.fixer], du = f.u + 0.03 * this.scale - p.u, dv = f.v - 0.004 - p.v, d = Math.hypot(du, dv);
      tu = (du / (d + 0.02)) * 0.2;
      tv = (dv / (d + 0.02)) * 0.2;
      pull = 3.2;
      if (d < 0.03 * this.scale || p.age > p.life) {
        p.state = "held";
        p.since = t;
        p.age = 0;
        f.work = 1;
        this.count.kept++;
        this.grain(p.u, p.v, 0, 6, 0.6, 1, 1);
        for (let i = 0; i < 4; i++) this.grain(p.u, p.v, 0.16, this.between(0.5, 0.9), this.between(0.4, 0.9), 1);
        p.gate = this.gates.map((g, i) => [wait[i] * 0.07 + Math.abs(g.v - p.v) * 0.8 + this.between(0, 0.1) + (up(g) ? 0 : 0.12), i]).sort((a, b) => a[0] - b[0])[0][1];
        wait[p.gate]++;
      }
    } else {
      p.sugar = Math.min(1, p.sugar + dt * 4.5);
      const g = this.gates[p.gate], mouth = g.u - 0.056 * this.plate.helper, du = mouth - p.u, dv = g.v - p.v, d = Math.hypot(du, dv);
      const speed = Math.min(0.24, 0.04 + d * 1.4);
      tu = (du / (d + 0.01)) * speed;
      tv = (dv / (d + 0.01)) * speed;
      pull = 3;
      if (d < 0.03 * this.scale && !g.guest && g.rest <= 0 && up(g)) {
        p.state = "gate";
        p.p = 0;
        g.guest = p;
        p.from = [p.u - g.u, p.v - g.v];
        // a cycle as long as this many gates need to keep the pace
        p.time = clamp(this.open / ((0.3 + this.rate * move) * this.pace), 0.4, 1.5);
        g.wait = clamp(this.open / ((0.12 + this.rate * move) * this.pace) - p.time, 0.02, 9);
        return;
      }
    }
    // the slow stirring every living cell keeps up
    tu += 0.022 * Math.sin(p.v * 13 + t * 0.7 + w);
    tv += 0.022 * Math.cos(p.u * 15 - t * 0.6 + w);
    const k = 1 - Math.exp(-dt * pull);
    p.du += (tu - p.du) * k;
    p.dv += (tv - p.dv) * k;
    p.u += p.du * dt;
    p.v += p.dv * dt;
    // the skin is closed except at the gates
    const edge = skin(p.v) - 0.04 * this.scale;
    if (p.u > edge) p.u += (edge - p.u) * (1 - Math.exp(-dt * 14));
    if (p.v < 0.1) p.dv += dt * 0.6;
    if (p.v > 0.92) p.dv -= dt * 0.6;
  }

  // A gate of this kind never stands open on both sides: it lets a guest in,
  // closes behind it, and opens the other way.
  through(p, dt, skin) {
    const g = this.gates[p.gate];
    p.p += dt / p.time;
    const x = p.p, go = 0.058 * this.plate.helper;
    // it swings, however hurried it is
    g.swing += ((x < 0.42 ? -1 : -1 + 2 * smooth((x - 0.42) / 0.28)) - g.swing) * (1 - Math.exp(-dt * 15));
    g.work += (1 - g.work) * (1 - Math.exp(-dt * 12));
    const enter = smooth(x / 0.45), leave = smooth((x - 0.66) / 0.34);
    p.u = skin(g.v) + p.from[0] * (1 - enter) + go * leave;
    p.v = g.v + p.from[1] * (1 - enter);
    p.turn += (Math.round(p.turn / 6.283) * 6.283 - p.turn) * (1 - Math.exp(-dt * 6));
    if (x < 1) return;
    g.guest = null;
    g.rest = g.wait;
    p.state = "ink";
    p.p = 0;
    p.du = 0.2;
    p.dv = this.between(-0.03, 0.03);
    this.ink.push({ u: p.u, v: p.v, du: 0.62, dv: this.between(-0.16, 0.16) });
    this.let += 1 / 1.6;
    this.count.moved++;
  }

  fall(p) {
    p.state = "dust";
    p.p = 0;
    p.du *= 0.4;
    p.dv *= 0.4;
  }

  // nobody stands on anybody else
  jostle(dt) {
    const near = 0.058 * this.scale, free = this.pieces.filter((p) => p.state === "raw" || p.state === "wanted" || p.state === "held");
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i], b = free[j], du = a.u - b.u, dv = a.v - b.v, d2 = du * du + dv * dv;
        if (d2 > near * near || d2 === 0) continue;
        const d = Math.sqrt(d2), k = ((near - d) / d) * Math.min(1, dt * 7) * 0.5;
        a.u += du * k;
        a.v += dv * k;
        b.u -= du * k;
        b.v -= dv * k;
      }
    }
  }
}
