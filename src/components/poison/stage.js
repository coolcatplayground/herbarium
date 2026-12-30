// Case 03's animation: a poisonous flower, three insects that live with its poison,
// and a look into each of them. Paintings, and what moves in them (life.js); how
// they are put on the screen is in stage/pictures.js. Loaded only when somebody
// gets this far.

import { fetchPicture } from "../stage/easel";
import { createPictures } from "../stage/pictures";
import { BEE, BUG, CELL, GUESTS, NERVE, PARTS, STANDS, WORM, both, closer, on, stand } from "./places";
import { atNerve, dropped, inBee, inBug, inCell, inSkin, inWorm, pumping } from "./life";

const NOW = ["flower", "meadow", "bee", "parts"], LATER = ["cell", "nerve", "bug", "guests", "leaf", "worm", "skin", "drops"];
const fetchAll = async (base, names) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await fetchPicture(`${base}poison/${n}`)])));
export async function loadArt(base) {
  const art = await fetchAll(base, NOW), later = fetchAll(base, LATER);
  later.catch(() => {});
  return { ...art, later };
}

const WHOLE = [0, 0, 1536, 1024], clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export function createStage(canvas, art, { tall = false, onLost }) {
  const cx = tall ? closer : (x) => x;
  const place = Object.fromEntries(["bee", "bug", "worm"].map((name) => [name, stand(name, tall)])), pair = STANDS.pair(tall);
  // an animal in the meadow, breathing with the plant it sits on
  const animal = (add, name, at, time) => add.sprite(name, WHOLE, { ...at, y: at.y + 2 * Math.sin(time * 0.7), turn: 0.005 * Math.sin(time * 0.5) });
  const ball = (add, g, at = (p) => p, k = 1) => {
    const [x, y] = at(g.at);
    add.sprite("parts", PARTS.ball, { x, y, w: (g.size ?? 78) * k, turn: g.turn ?? 0, clear: g.clear ?? 1, bright: 1 + 0.5 * (g.pale ?? 0), grey: 0.55 * (g.pale ?? 0) });
  };
  // a pump: its two halves, with whatever passes through behind them
  function pump(add, x, y, { k = 1, changed = false, lean = 0, beads = [], jam = 0, clear = 1 } = {}) {
    for (const b of beads) add.sprite("parts", b.gold ? PARTS.gold : PARTS.teal, { x: x + b.at[0] * k, y: y + b.at[1] * k, w: 40 * k, clear: b.clear * clear });
    for (const side of [-1, 1]) {
      const w = 143 * k, a = lean * side;
      // each half leans on its own middle, so the way through opens above or below
      add.sprite("parts", changed ? PARTS.step : PARTS.half, { x: x + side * (w / 2 - 2 * k + Math.abs(a) * 60 * k), y, w, turn: a, flip: side > 0, grey: 0.7 * jam, bright: 1 - 0.22 * jam, clear });
    }
  }
  // pumps in the wall of a nerve, at work, and the poison that comes to them
  function wall(add, now, born, { pumps = NERVE.pumps, ...how }) {
    const { jam, balls } = atNerve(now, born, { pumps, ...how });
    pumps.forEach((x, j) => pump(add, x, NERVE.middle, { changed: how.changed, jam: jam[j], ...pumping(now, j, jam[j] > 0.02 ? -Infinity : Infinity) }));
    for (const b of balls) ball(add, b);
  }
  const walls = both(tall), TURNS = [0, 1, 2];
  const beast = (name, near) => ({
    ground: "meadow", far: 0.4, needs: [name],
    camera({ st, aspect }) {
      const lean = st.lean ?? 0, [x, y] = on(place[name], near), full = tall ? { x: 768, y: 512, zoom: 1 } : { x: 1536 * 1.2 - (1024 * aspect) / 2, y: 512, zoom: 1 };
      return { x: full.x + (x - full.x) * lean, y: full.y + (y - full.y) * lean, zoom: full.zoom * (1 + 0.9 * lean) };
    },
  });

  const scenes = {
    flower: { ground: "flower", camera: ({ aspect, st }) => (tall ? { x: 985, y: 528, zoom: 1 * (st.push ?? 1) } : { x: 1536 - (512 * aspect) / (1.06 * (st.push ?? 1)), y: 540, zoom: 1.06 * (st.push ?? 1) }) },
    bee: { ...beast("bee", BEE.door), paint(add, st, time) {
      animal(add, "bee", place.bee, time);
      const f = st.feeds?.bee;
      if (f) for (const g of inBee(f.now, f.born)) ball(add, g, (p) => on(place.bee, p), place.bee.w / 1536);
    } },
    cell: {
      ground: "cell", needs: ["parts"], wave: 1,
      camera: () => (tall ? { x: 970, y: 516, zoom: 1.03 } : { x: 768, y: 516, zoom: 1.5 }),
      paint(add, st, time) {
        const f = st.feeds?.cell ?? { now: time, born: [] }, { jaws, work, balls, crumbs, stones } = inCell(f.now, f.born, { unknown: f.unknown });
        for (const s of stones) add.sprite("parts", PARTS.stone, { x: cx(s.at[0]), y: s.at[1], w: 80, turn: s.turn });
        for (const b of balls) ball(add, { ...b, at: [cx(b.at[0]), b.at[1]], size: 65 });
        for (const c of crumbs) add.sprite("parts", PARTS.crumbs[c.n], { x: cx(c.at[0]), y: c.at[1], w: 32, turn: c.turn, clear: c.clear });
        CELL.enzymes.forEach(([x, y], j) => {
          // the two jaws turn about the place where they meet at the back
          const w = CELL.wide, h = w * 0.508, back = w * 0.46, open = jaws[j] * 0.28 + 0.02 * Math.sin(time * 1.3 + j * 2) * jaws[j];
          for (const up of [1, -1]) {
            const a = open * up, [dx, dy] = [-back, (-h / 2) * up], c = Math.cos(a), s = Math.sin(a);
            add.sprite("parts", PARTS.jaw, { x: cx(x) + back + dx * c - dy * s, y: y + dx * s + dy * c, w, turn: a, over: up < 0, bright: 1 + 0.10 * work[j] });
          }
        });
      },
    },
    nerve: {
      ground: "nerve", needs: ["parts"], wave: 0.25,
      camera: () => (tall ? { x: 1015, y: 552, zoom: 1.03 } : { x: 768, y: 560, zoom: 1.5 }),
      paint(add, st, time) {
        const { now, born } = st.feeds?.nerve ?? { now: time, born: [] };
        wall(add, now, born, { changed: false });
      },
    },
    // The bug's own, and then the usual one is drawn over the left of it, so that one sees
    // what is different: the same pumps in the same time, and the same poison for both.
    nerve2: {
      ground: "nerve", needs: ["parts"], wave: 0.25,
      // as much air at the edges of the picture as beside the line
      camera: () => (tall ? { x: 768, y: 552, zoom: 1.35 } : { x: 768, y: 560, zoom: 1.44 }),
      paint(add, st, time) {
        const { now, born, beside = born } = st.feeds?.nerve2 ?? { now: time, born: [] }, { line, common, changed } = walls, k = smooth(st.beside ?? 0);
        if (k < 1) wall(add, now, [], { changed: true, pumps: common });
        // the name hangs between the two pumps: what does not fit goes off to the other sides
        wall(add, now, born, { changed: true, pumps: changed, order: TURNS, off: tall ? undefined : [-1, 1] });
        if (k > 0) add.beside(add.sides[0] - 12 + (line - add.sides[0] + 12) * k, () => wall(add, now, beside, { changed: false, pumps: common, order: TURNS, mirror: -1 }));
      },
    },
    bug: { ...beast("bug", BUG.door), paint(add, st, time) {
      animal(add, "bug", place.bug, time);
      const f = st.feeds?.bug;
      if (f) for (const g of inBug(f.now, f.born)) ball(add, { ...g, clear: g.clear * 0.8 }, (p) => on(place.bug, p), place.bug.w / 1536);
    } },
    guests: {
      ground: "guests", needs: ["parts"],
      camera: ({ aspect }) => (tall ? { x: 1000, y: 512, zoom: 1 } : { x: 1536 - 512 * aspect, y: 512, zoom: 1 }),
      paint(add, st, time) {
        GUESTS.forEach(({ window: [x, y] }, i) => {
          const come = clamp((st.windows ?? 0) - i), k = smooth(come) * (1 + 0.12 * Math.sin(come * Math.PI));
          if (come <= 0) return;
          // on a phone they are smaller: there is a button in the corner
          const size = tall ? 0.84 : 1, py = y + (tall && !i ? 32 : 0);
          add.disc(x, py, 100 * k * size, smooth(come * 2));
          pump(add, x, py + 5 * size, { k: 0.4 * k * size, changed: true, clear: smooth(come * 2) });
          // the very same spot in all four
          const glow = smooth(st.same ?? 0) * (0.72 + 0.28 * Math.sin(time * 3));
          for (const side of [-1, 1]) add.sprite("parts", PARTS.gold, { x: x + side * 14 * size, y: py - 57 * size, w: 27 * size, clear: glow });
        });
      },
    },
    worm: { ...beast("worm", WORM.door), needs: ["leaf", "worm"], paint(add, st, time) {
      animal(add, "leaf", place.worm, time);
      animal(add, "worm", place.worm, time);
      const f = st.feeds?.worm, k = place.worm.w / 1536;
      if (!f) return;
      for (const g of inWorm(f.now, f.born)) ball(add, g, (p) => on(place.worm, p), k);
      for (const d of dropped(f.now, f.born)) {
        const [x, y] = on(place.worm, d.at);
        add.sprite("drops", PARTS.drops[d.n], { x, y, w: d.size * k, turn: d.turn, clear: d.clear });
      }
    } },
    skin: {
      ground: "skin", needs: ["parts"], wave: 0.15,
      camera: () => (tall ? { x: 769, y: 540, zoom: 1.05 } : { x: 768, y: 572, zoom: 1.5 }),
      paint(add, st) {
        const f = st.feeds?.skin;
        if (f) for (const g of inSkin(f.now, f.born)) ball(add, g);
      },
    },
    pair: {
      ground: "meadow", far: 0.4, needs: ["leaf", "worm"],
      camera: ({ aspect }) => (tall ? { x: 768, y: 512, zoom: 1 } : { x: 1536 * 1.2 - 512 * aspect, y: 512, zoom: 1 }),
      paint(add, st, time) {
        pair.forEach((p, i) => {
          // the leaves are alike and stay as they are; only what eats them grows,
          // and it stays where it eats
          const grown = st.grown?.[i] ?? 1, y = p.y + 2 * Math.sin((time + i * 3) * 0.7), k = p.w / 1536, at = (q) => on({ ...p, y }, [WORM.bite[0] + (q[0] - WORM.bite[0]) * grown, WORM.bite[1] + (q[1] - WORM.bite[1]) * grown]);
          const turn = 0.005 * Math.sin((time + i * 3) * 0.5), [x0, y0] = at([768, 512]);
          add.sprite("leaf", WHOLE, { x: p.x, y, w: p.w, turn });
          add.sprite("worm", WHOLE, { x: x0, y: y0, w: p.w * grown, turn });
          WORM.pockets.slice(0, i ? 10 : 2).forEach((q) => ball(add, { at: at(q), size: 53 * grown * k }));
        });
      },
    },
  };
  // the way in, from each picture into the next
  const doors = {
    "flower>bee": [960, 505], "flower>bug": [960, 505], "flower>worm": [960, 505],
    "bee>cell": on(place.bee, BEE.door), "bug>nerve": on(place.bug, BUG.door), "bug>nerve2": on(place.bug, BUG.door), "worm>skin": on(place.worm, WORM.door),
    "guests>nerve2": GUESTS[1].at, "guests>worm": GUESTS[3].at, "pair>skin": on(pair[1], WORM.door), "pair>worm": on(pair[1], WORM.door),
  };
  const stage = createPictures(canvas, art, { tall, onLost, scenes, doors });
  if (!stage) return null;

  // To the visitor's own insect the poison comes by itself, from the moment the insect is
  // in sight; while the flower is, it waits. `st.n` counts the runs, so that the same one
  // can begin again, and `st.held` is where it stands if nothing is to move.
  const CLOSE = { detox: ["bee", "cell"], insensitivity: ["bug", "nerve2"], sequestration: ["worm", "skin"] };
  let run = { way: null, n: null, t: 0 }, seen = null;
  const other = (st) => st.way !== run.way || st.n !== run.n;
  function full(st, dt = 0) {
    if (!st.live) return st;
    if (other(st)) run = { way: st.way, n: st.n, t: st.from };
    else if (st.depth >= 1 || (st.depth > 0 && run.t > st.from)) run.t += dt;
    if (st.held !== undefined) run.t = st.held;
    return { ...st, feeds: Object.fromEntries(CLOSE[st.way].map((name) => [name, { now: run.t, born: st.born }])) };
  }
  // the stage with the visitor's own poison on it; everything else is as it was
  return Object.setPrototypeOf({
    step(dt, st) {
      // another insect, or the same one afresh: the last picture gives way to it
      if (seen?.live && st.live && other(st)) stage.cut(seen);
      seen = full(st, dt);
      stage.step(dt);
    },
    draw(st) { stage.draw(full(st)); },
    cut(st) { stage.cut(full(st)); },
    warm(st) { stage.warm(full(st)); },
    // how far the run has come, and what the round window counts in it
    get second() { return seen?.live ? run.t : 0; },
    get feed() { return seen?.live ? { way: run.way, now: run.t, born: seen.born } : null; },
  }, stage);
}
