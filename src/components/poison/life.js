// What becomes of the poison, in every place of Case 03, as plain functions of time:
// no drawing, nothing remembered. `born` is a list of seconds at which a grain sets out.
import { BEE, BUG, CELL, NERVE, SKIN, WORM } from "./places.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, t) => a + (b - a) * t;
const TURN = Math.PI * 2;
// the same number again and again for the same grain
const own = (i, k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;

// along a line of points, 0 to 1, as evenly as the points lie
export function onWay(points, t) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const d = clamp(t) * far.at(-1), i = Math.max(1, far.findIndex((x) => x >= d)), k = (d - far[i - 1]) / (far[i] - far[i - 1] || 1);
  // a smooth curve through the points
  const p = (j) => points[Math.min(points.length - 1, Math.max(0, j))], [a, b, c, e] = [p(i - 2), p(i - 1), p(i), p(i + 1)];
  return [0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * k + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * k * k + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * k ** 3));
}

// ---- the honeybee breaks it
const COME = 1.9, HOLD = 2.3, AWAY = 2.6; // to the enzyme, in its jaws, and off in pieces
// An enzyme has room for one grain at a time, and opens for the next one after `CYCLE`
// seconds. Each grain goes to the one that has been free the longest, and what comes while
// all of them are busy (-1) goes on as it is.
export const CYCLE = HOLD + 0.6;
const shared = new WeakMap();
export function enzymeFor(born) {
  if (!shared.has(born)) {
    const free = CELL.enzymes.map(() => -Infinity);
    shared.set(born, born.map((b) => {
      const j = free.indexOf(Math.min(...free));
      if (b < free[j]) return -1;
      free[j] = b + CYCLE;
      return j;
    }));
  }
  return shared.get(born);
}

// How long after it set out a grain is taken apart, in the bee and close by, and how
// long one that nobody took apart is on its way through the bee.
export const BROKEN = 3.4, THROUGH = 6.4;
export function inBee(now, born) {
  const enzyme = enzymeFor(born), grains = [];
  born.forEach((b, i) => {
    const age = now - b, whole = enzyme[i] < 0;
    if (age < 0 || age > (whole ? THROUGH : BROKEN + 0.9)) return;
    if (age < 0.8) grains.push({ at: onWay(BEE.tongue, age / 0.8), size: 24, outside: true, clear: smooth(age / 0.2) * (1 - smooth((age - 0.6) / 0.2)) });
    else if (age < 1.1) return;
    else if (age < 2.7) grains.push({ at: onWay(BEE.gut, (age - 1.1) / 1.6), size: 34, clear: smooth((age - 1.1) / 0.25) });
    else if (whole) {
      // with the hemolymph up to the head, and from the window on only faintly
      const k = (age - 2.7) / (THROUGH - 2.7), [x, y] = onWay(BEE.on, k), off = Math.sin(k * Math.PI) * 22;
      grains.push({ at: [x + off * (own(i, 9) - 0.5), y + off * (own(i, 10) - 0.5)], size: 34, clear: mix(0.5, 1, smooth((x - 790) / 50)) * (1 - smooth((k - 0.86) / 0.14)), whole });
    } else {
      const k = (age - 2.7) / (BROKEN + 0.9 - 2.7);
      grains.push({ at: onWay(BEE.thread, smooth(k)), size: mix(34, 13, k), clear: 1 - smooth((k - 0.5) / 0.5), pale: smooth((k - 0.2) / 0.5) });
    }
  });
  return grains;
}

// The poison no enzyme knows: into the jaws of the third one, which cannot close on it,
// out again, and on its way.
const TRIED = 2, TRY = [[-110, CELL.lane], [430, CELL.lane + 8], [800, CELL.lane - 26], [CELL.enzymes[2][0] - 14, CELL.enzymes[2][1]]], OFF = [TRY[3], [CELL.enzymes[2][0] - 190, CELL.enzymes[2][1] + 40], [CELL.enzymes[2][0] - 130, CELL.lane], [CELL.enzymes[2][0] + 60, CELL.lane], [1640, CELL.lane]];
const PASSES = 5.2; // seconds for a whole one from edge to edge
export function inCell(now, born, { unknown = [] } = {}) {
  const jaws = CELL.enzymes.map(() => 1), work = CELL.enzymes.map(() => 0), balls = [], crumbs = [], enzyme = enzymeFor(born);
  born.forEach((b, i) => {
    // seen close by, it arrives so that it breaks at the same moment as in the bee
    const age = now - b - (BROKEN - COME - HOLD * 0.6), j = enzyme[i], [x, y] = CELL.enzymes[j] ?? [];
    if (age < 0 || age > Math.max(PASSES, COME + HOLD + AWAY)) return;
    if (j < 0) {
      // nobody has a hand free: between them, nearer to the one and to the other, and on
      const k = age / PASSES;
      if (k < 1) balls.push({ at: [mix(-90, 1650, k), CELL.lane - 10 + (own(i, 1) - 0.5) * 26 + 16 * Math.sin(k * TURN * 1.5 + 1)], turn: age * 0.5, whole: true });
      return;
    }
    if (age > COME + HOLD + AWAY) return;
    if (age < COME) {
      const k = age / COME, from = CELL.lane + (own(i, 1) - 0.5) * 120;
      balls.push({ at: [mix(-70, x, k - 0.09 * Math.sin(k * TURN)), mix(from, y, smooth((k - 0.35) / 0.65)) + 12 * Math.sin(age * 3 + i)], turn: age * 0.7 });
      jaws[j] = Math.min(jaws[j], 1 + 0.35 * smooth((k - 0.6) / 0.4));
      return;
    }
    const held = age - COME, shut = smooth(held / 0.22), done = smooth((held - HOLD * 0.62) / 0.2), let_ = smooth((held - HOLD) / 0.35);
    if (held < HOLD + 0.4) jaws[j] = mix(mix(1.35, 0, shut), 1, let_);
    work[j] = Math.max(work[j], shut * (1 - let_));
    if (done < 1) balls.push({ at: [x + 2.5 * Math.sin(held * 38) * shut, y + 2 * Math.cos(held * 31) * shut], turn: COME * 0.7, clear: 1 - done });
    if (done > 0) for (let n = 0; n < 4; n++) {
      const t = Math.max(0, held - HOLD * 0.7) / AWAY, out = 1 - (1 - t) ** 2, a = own(i, n + 5);
      crumbs.push({ n, at: [x - 120 * Math.sin(Math.min(1, t * 1.7) * Math.PI) + 330 * t * t + (n % 2 ? 14 : -14) * (0.4 + out), mix(y, CELL.lane + (a - 0.5) * 110, out) + (n < 2 ? -11 : 11)], turn: (a - 0.5) * 3 * t, clear: done * (1 - smooth((t - 0.55) / 0.45)) });
    }
  });
  const stones = unknown.flatMap((b) => {
    const age = now - b, held = age - 2.6, off = held - TRIED;
    if (age < 0 || off > 5) return [];
    // it bites twice, and the stone does not give
    if (held > -0.5 && off < 0.6) jaws[2] = held < 0 ? mix(1, 1.35, smooth((held + 0.5) / 0.4)) : off > 0 ? mix(0.62, 1, smooth(off / 0.5)) : 0.62 + 0.55 * Math.abs(Math.cos((held / TRIED) * Math.PI * 2)) ** 1.5 * (1 - held / TRIED);
    if (held < 0) return [{ at: onWay(TRY, age / 2.6 + 0.04 * Math.sin((age / 2.6) * Math.PI)), turn: age * 0.45 }];
    if (off < 0) return [{ at: [TRY[3][0] + 1.6 * Math.sin(held * 34) * (jaws[2] < 0.8), TRY[3][1]], turn: 2.6 * 0.45 }];
    return [{ at: onWay(OFF, (off / 5) ** 1.25), turn: 2.6 * 0.45 + off * 0.45 }];
  });
  return { jaws, work, balls, crumbs, stones };
}

// ---- the milkweed bug lets it in, and keeps it too: the more it eats, the more there is.
// `round` is the way it goes round and round in there.
export function inBug(now, born, { round = BUG.loop, outside = false } = {}) {
  return born.flatMap((b, i) => {
    const age = now - b;
    if (age < 0) return [];
    // from outside one sees it only at the tip of the beak
    if (outside) return age > 0.6 ? [] : [{ at: [BUG.beak[0] + 10 * age, BUG.beak[1] - 34 * age], size: 26, clear: smooth(age / 0.15) * (1 - smooth((age - 0.35) / 0.25)) }];
    const in_ = smooth(age / 0.9), loop = [...round, round[0]], [x, y] = onWay(loop, (0.02 + age * 0.085 * (0.7 + 0.6 * own(i, 2))) % 1);
    return [{ at: [mix(BUG.mouth[0], x, in_), mix(BUG.mouth[1], y, in_) + 13 * (own(i, 3) - 0.5)], size: 34, clear: Math.min(1, age * 3) }];
  });
}
const DROP = 2.0; // seconds down to the pump
// `changed`: the poison finds a step where it used to find a hollow. `order` says which of
// the `pumps` each grain comes to, one after the other; where there is none, it passes by
// out of sight. `mirror` -1 lets them come down the other way round, and `off` is the side
// to which each pump sends off what does not fit (without it, now one and now the other).
export function atNerve(now, born, { changed, pumps = NERVE.pumps, order = [2, 3, 1, 4, 0], mirror = 1, off }) {
  const jam = pumps.map(() => 0), balls = [], taken = new Set();
  born.forEach((b, i) => {
    const age = now - b, j = order[i % order.length], x = pumps[j], goal = changed ? NERVE.rim : NERVE.seat;
    // a hollow holds one grain, and no other comes for it
    if (age < 0 || x === undefined || taken.has(j)) return;
    if (!changed) taken.add(j);
    const from = [x + mirror * (own(i, 4) - 0.35) * 300, -70];
    if (age < DROP) {
      const k = age / DROP;
      balls.push({ at: [mix(from[0], x, smooth(k)), mix(from[1], goal, k * k * 0.35 + smooth(k) * 0.65)], turn: 0 });
      return;
    }
    const after = age - DROP;
    if (!changed) {
      jam[j] = Math.max(jam[j], smooth(after / 0.7));
      balls.push({ at: [x, goal + 3 * Math.exp(-after * 5) * Math.sin(after * 26)], turn: 0, seated: true });
      return;
    }
    // it cannot sit there: up again, over the side and off
    if (after > 5) return;
    const side = off?.[j] ?? (own(i, 6) < 0.5 ? -1 : 1);
    balls.push({ at: [x + side * (24 + 74 * after) * smooth(after / 0.5), goal - 118 * Math.sin(Math.min(1, after / 1.1) * Math.PI) * Math.exp(-after * 0.5) - 58 * Math.max(0, after - 0.6)], turn: side * after * 0.6, clear: 1 - smooth((after - 3.4) / 1.6) });
  });
  return { jam, balls };
}
// The pump at work: three beads go out and two come in, over and over.
export const BEAT = 2.6;
export function pumping(now, j, since = Infinity) {
  const t = now + j * 0.7, beat = (((t / BEAT) % 1) + 1) % 1, began = now - beat * BEAT, beads = [], still = began > since;
  const lean = still ? 0 : Math.sin(beat * TURN) * 0.055;
  if (!still) {
    for (let n = 0; n < 3; n++) {
      const k = (beat - n * 0.035) / 0.56;
      if (k > 0 && k < 1) beads.push({ gold: true, at: [(n - 1) * 34 * Math.abs(1 - 2 * k) ** 1.4, mix(330, -330, k)], clear: Math.min(1, k * 6, (1 - k) * 4) });
    }
    for (let n = 0; n < 2; n++) {
      const k = (beat - 0.46 - n * 0.04) / 0.5;
      if (k > 0 && k < 1) beads.push({ gold: false, at: [(n - 0.5) * 40 * Math.abs(1 - 2 * k) ** 1.4, mix(-310, 330, k)], clear: Math.min(1, k * 6, (1 - k) * 4) });
    }
  }
  return { lean, beads };
}

// ---- the monarch caterpillar keeps it, one grain in every pocket
export const KEPT = 2.6, ROOM = WORM.pockets.length;
const PAST = 3; // seconds from its neck to its other end, for what finds no pocket
export function inWorm(now, born) {
  return born.flatMap((b, i) => {
    const age = now - b, home = WORM.pockets[i];
    if (age < 0) return [];
    if (age < 0.55) return [{ at: [mix(WORM.mouth[0], WORM.mouth[0] - 30, age), WORM.mouth[1] - 24 * age], size: 40, outside: true, clear: smooth(age / 0.15) * (1 - smooth((age - 0.35) / 0.2)) }];
    if (age < 0.9) return [];
    if (!home) {
      // every pocket is taken: past all of them, and out at the end
      const k = (age - 0.9) / PAST;
      return k < 1 ? [{ at: onWay(WORM.past, (k + smooth(k)) / 2), size: 53, clear: 0.72 * smooth((age - 0.9) / 0.3) * (1 - smooth((k - 0.94) / 0.06)) }] : [];
    }
    // through the body, faintly, and into the next free pocket
    const way = [WORM.neck, ...WORM.pockets.slice(0, i + 1)], k = clamp((age - 0.9) / (KEPT - 0.9));
    return [{ at: k < 1 ? onWay(way, smooth(k)) : home, size: 53, clear: smooth((age - 0.9) / 0.3) }];
  });
}
// What it cannot keep leaves with its droppings: out, down, and there it lies.
const OUT = 0.35, FALL = 0.46;
export const GONE = 0.9 + PAST + OUT + FALL;
export function dropped(now, born) {
  return born.slice(ROOM, ROOM + WORM.pile.length).flatMap((b, i) => {
    const age = now - b - 0.9 - PAST + 0.1, [x, y] = WORM.pile[i], [x0, y0] = WORM.end;
    if (age < 0) return [];
    const out = smooth(age / OUT), t = Math.max(0, age - OUT), k = Math.min(1, t / FALL), after = Math.max(0, t - FALL), lies = (own(i, 11) - 0.5) * 1.2;
    return [{ n: i % 3, at: [mix(x0 + 14 * (1 - out), x, k), mix(y0, y, k * k) - 11 * Math.exp(-after * 7) * Math.abs(Math.sin(after * 13)) * (k >= 1)], size: 66 * mix(0.45, 1, out), turn: lies * k, clear: smooth(age / 0.2) }];
  });
}
// Close by one sees some of the ten pockets, and the same grain comes to each as in the
// whole animal. One grain fills a pocket.
const TOUCH = 1.7;
export function inSkin(now, born) {
  return born.flatMap((b, i) => {
    const age = now - b - 0.6;
    if (age < 0) return [];
    if (i < ROOM) {
      const pocket = SKIN.pockets[i - SKIN.first];
      if (!pocket) return [];
      const k = clamp(age / (KEPT - 0.6)), from = [pocket[0] + (own(i, 8) - 0.5) * 220, SKIN.hemolymph + 260], e = smooth(k);
      return [{ at: [mix(from[0], pocket[0], e) + 14 * Math.sin(age * 2.2 + i) * (1 - e), mix(from[1], pocket[1], k * 0.35 + e * 0.65)], size: SKIN.grain, clear: 1 }];
    }
    // up to a pocket that is taken, against it, and off again
    if (age > TOUCH + 2.6) return [];
    const x = SKIN.pockets[SKIN.tries[(i - ROOM) % SKIN.tries.length]][0], down = SKIN.hemolymph + 260, up = Math.min(1, age / TOUCH), t = Math.max(0, age - TOUCH);
    return [{ at: [x + 110 * (1 - smooth(up)) - 46 * t * t, mix(down, SKIN.under, up * 0.35 + smooth(up) * 0.65) + 20 * t + 52 * t * t], turn: -t * 0.5, size: SKIN.grain, clear: 1 }];
  });
}

// How much of it is in the animal at this moment, as the round window says it.
export function inside(way, now, born) {
  const enzyme = way === "detox" ? enzymeFor(born) : null;
  let n = 0;
  born.forEach((b, i) => {
    const age = now - b, until = !enzyme ? Infinity : enzyme[i] < 0 ? THROUGH : BROKEN;
    if (age > 0.8 && age < until) n++;
  });
  return way === "sequestration" ? Math.min(ROOM, n) : n;
}
