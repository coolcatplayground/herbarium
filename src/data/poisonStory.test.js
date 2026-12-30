import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CHAPTERS, LABELS, LENGTH, RUN, SAYS, SOURCES, STORY, WAYS, heldAt, liveAt, partAt, start, storyAt, tally } from "./poisonStory";
import { BROKEN, CYCLE, GONE, KEPT, ROOM, THROUGH, atNerve, dropped, enzymeFor, inBee, inBug, inCell, inSkin, inWorm, inside, onWay, pumping } from "../components/poison/life";
import { CELL, NERVE, SKIN, WORM, both } from "../components/poison/places";
import recording from "./poisonVoice.json";

const every = (from, gap, n) => Array.from({ length: n }, (_, i) => from + i * gap);
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("the story of the poison", () => {
  it("follows on without gaps, and lasts a minute and a half", () => {
    CHAPTERS.forEach((c, i) => expect(c.from).toBeCloseTo(i ? CHAPTERS[i - 1].from + CHAPTERS[i - 1].seconds : 0));
    expect(LENGTH).toBeGreaterThan(80);
    expect(LENGTH).toBeLessThan(94);
    CHAPTERS.forEach((c, i) => {
      expect(storyAt(c.from).chapter).toBe(i);
      expect(c.still).toBeLessThanOrEqual(c.seconds);
      if (i < CHAPTERS.length - 1) expect(c.seconds, c.id).toBeGreaterThanOrEqual(c.say.split(" ").length / 3 + 1);
    });
  });

  it("numbers the three ways in the order the page has them", () => {
    expect(CHAPTERS.filter((c) => /^\d/.test(c.title)).map((c) => c.title)).toEqual(["1. Break it", "2. Change the lock", "3. Keep it"]);
    expect(Object.keys(WAYS)).toEqual(["detox", "insensitivity", "sequestration"]);
  });

  it("goes from place to place without a jump", () => {
    for (const way of Object.keys(WAYS)) {
      let was = storyAt(0, { yours: { way } }).stage;
      for (let t = 0.05; t < LENGTH; t += 0.05) {
        const is = storyAt(t, { yours: { way } }).stage, at = t.toFixed(2), [a, b, k] = is.place, [p, q, l] = was.place;
        if (b && q === b) expect(k - l, `the way at ${at}`).toBeLessThan(0.05);
        else if (b) expect([p, k < 0.05], `setting out at ${at}`).toEqual([a, true]);
        else if (q) expect([q, l > 0.94], `arriving at ${at}`).toEqual([a, true]);
        else expect(a, `at ${at}`).toBe(p);
        for (const x of ["push", "lean", "same"]) if (a === p && b === q) expect(Math.abs(is[x] - was[x]), `${x} at ${at}`).toBeLessThan(0.1);
        for (const i of [0, 1]) expect(Math.abs(is.grown[i] - was.grown[i]), `growth at ${at}`).toBeLessThan(0.02);
        was = is;
      }
    }
  });

  it("only leans in where it is looking", () => {
    // a lean that changes while another animal comes up would show as a slide
    for (let t = 0; t < LENGTH; t += 0.05) {
      const { place, lean } = storyAt(t).stage;
      if (["bug", "worm"].includes(place[1]) && place[2] < 1) expect(lean, `at ${t.toFixed(2)}`).toBeLessThan(0.6);
    }
    expect(storyAt(start.yours + 8.1).stage.lean).toBe(0);
  });

  it("ends at the visitor's own insect, which has not been given any yet", () => {
    for (const [way, { animal }] of Object.entries(WAYS)) {
      const s = storyAt(LENGTH - 0.01, { yours: { way } }).stage;
      expect(s.place).toEqual([animal]);
      expect(s.feeds[animal].born).toEqual([]);
    }
  });

  it("labels only what its chapter shows", () => {
    for (const [id, list] of Object.entries(LABELS)) {
      const c = CHAPTERS.find((x) => x.id === id);
      expect(list.length).toBeLessThanOrEqual(4);
      for (const [name, scene, , , from, to] of list) {
        expect(from).toBeLessThan(to);
        expect(to).toBeLessThanOrEqual(c.seconds);
        for (const t of [from, (from + to) / 2, to]) expect(storyAt(c.from + t).stage.place, `${name} at ${t}`).toEqual([scene]);
      }
    }
  });

  it("lets the caterpillar that stores much fall behind", () => {
    const [little, much] = storyAt(start.price + 7.6).stage.grown, before = storyAt(start.price + 1).stage.grown;
    expect(before[0]).toBe(before[1]);
    expect(little / much).toBeGreaterThan(1.4);
  });
});

describe("the poison on its way", () => {
  const smoothly = (name, path, most) => {
    let was = null;
    for (let t = 0; t < 24; t += 1 / 60) {
      const g = path(t);
      if (g && was && (g.clear ?? 1) > 0.06 && (was.clear ?? 1) > 0.06) expect(far(g.at, was.at), `${name} at ${t.toFixed(2)}`).toBeLessThan(most);
      was = g ?? null;
    }
  };

  it("never jumps, wherever it can be seen", () => {
    // only the i-th is looked at: the others are long gone, or still to come
    const alone = (i, others) => every(0, 0, i + 1).map((_, j) => (j === i ? 0.1 : others));
    for (let i = 0; i < 6; i++) {
      const gone = alone(i, -99), born = alone(i, Infinity);
      smoothly(`grain ${i} in the bee`, (t) => inBee(t, gone)[0], 14);
      smoothly(`grain ${i} in the cell`, (t) => inCell(t, gone).balls[0], 24);
      for (let n = 0; n < 4; n++) smoothly(`crumb ${n} of grain ${i}`, (t) => inCell(t, gone).crumbs.find((c) => c.n === n), 14);
      smoothly(`grain ${i} in the bug`, (t) => inBug(t, born)[0], 14);
      for (const changed of [false, true]) smoothly(`grain ${i} at the pump`, (t) => atNerve(t, born, { changed }).balls.at(-1), 22);
      smoothly(`grain ${i} in the worm`, (t) => inWorm(t, born).at(-1), 14);
      smoothly(`grain ${i} in the skin`, (t) => inSkin(t, born).at(-1), 22);
    }
    smoothly("the stone", (t) => inCell(t, [], { unknown: [0] }).stones[0], 16);
    // what is too much: past four enzymes that are busy, and past ten pockets that are full
    const fifth = [0, 0, 0, 0, 0.1];
    smoothly("a whole grain in the bee", (t) => inBee(t, fifth).filter((g) => t > 2.9 && g.whole)[0], 14);
    smoothly("a whole grain in the cell", (t) => inCell(t, fifth).balls.filter((g) => g.whole)[0], 14);
    for (let i = ROOM; i < ROOM + 6; i++) {
      const born = alone(i, Infinity);
      smoothly(`grain ${i} past the pockets`, (t) => inWorm(t, born)[0], 14);
      smoothly(`dropping ${i - ROOM}`, (t) => dropped(t, born)[0], 14);
      smoothly(`grain ${i} under the skin`, (t) => inSkin(t, born)[0], 22);
    }
  });

  it("is broken by the bee, all of it, and only what its enzyme knows", () => {
    const born = every(0, 1.05, 8), end = 8 * 1.05 + 8;
    expect(inCell(end, born)).toMatchObject({ balls: [], crumbs: [] });
    expect(inBee(end, born)).toEqual([]);
    expect(inside("detox", end, born)).toBe(0);
    // the other poison is whole from the first moment to the last
    for (let t = 0; t < 9; t += 0.1) expect(inCell(t, [], { unknown: [0] }).stones).toHaveLength(1);
    expect(inCell(9, [], { unknown: [0] }).stones[0].at[0]).toBeGreaterThan(1450);
  });

  it("is taken apart in the enzyme's jaws, and nowhere else", () => {
    for (let i = 0; i < 4; i++) for (let t = 0; t < 8; t += 0.02) {
      const born = every(0, 0, i + 1).map((_, j) => (j === i ? 0 : -99)), { balls, jaws, crumbs } = inCell(t, born);
      if (balls[0] && balls[0].clear < 1) expect(far(balls[0].at, CELL.enzymes[i])).toBeLessThan(6);
      if (balls[0] && crumbs[0]) expect(jaws[i]).toBeLessThan(0.05);
    }
  });

  it("finds no enzyme busy with two grains at once", () => {
    const told = storyAt(0).stage.feeds.cell.born;
    for (const born of [told, RUN.detox.born.slice(0, 200)]) {
      const last = CELL.enzymes.map(() => -Infinity);
      enzymeFor(born).forEach((j, i) => {
        if (j < 0) return;
        expect(born[i] - last[j]).toBeGreaterThanOrEqual(CYCLE);
        last[j] = born[i];
      });
    }
    // while it is told, there is one free for every grain
    expect(Math.min(...enzymeFor(told))).toBe(0);
  });

  it("jams the common pump and leaves the changed one at work", () => {
    const born = every(0, 0.8, 8);
    expect(atNerve(20, born, { changed: false }).jam).toEqual([1, 1, 1, 1, 1]);
    for (let t = 0; t < 20; t += 0.1) {
      const { jam, balls } = atNerve(t, born, { changed: true });
      expect(Math.max(...jam)).toBe(0);
      for (const b of balls) expect(b.at[1], `a grain at ${t.toFixed(1)}`).toBeLessThan(NERVE.seat - 40);
    }
  });

  it("comes to the usual pump and to the bug's own at once, and stays only in the usual one", () => {
    const born = every(0, 0.75, 30), order = [0, 1, 2];
    for (const tall of [false, true]) {
      const { line, common, changed } = both(tall);
      common.forEach((x, j) => expect(line - x).toBe(changed[j] - line));
      for (let t = 0; t < 30; t += 0.1) {
        const left = atNerve(t, born, { changed: false, pumps: common, order, mirror: -1 }), right = atNerve(t, born, { changed: true, pumps: changed, order });
        // one grain in each lock, and never a second
        expect(left.balls.length).toBeLessThanOrEqual(common.length);
        expect(Math.max(...right.jam)).toBe(0);
        // the two come down as in a mirror, and the one that fits gets a little deeper
        if (t < 1.95) {
          expect(line - left.balls[0].at[0]).toBeCloseTo(right.balls[0].at[0] - line);
          expect(left.balls[0].at[1] - right.balls[0].at[1]).toBeLessThanOrEqual(NERVE.seat - NERVE.rim);
        }
        for (const b of left.balls) expect(b.at[0], `a grain on the left at ${t.toFixed(1)}`).toBeLessThan(line - 60);
      }
      expect(atNerve(30, born, { changed: false, pumps: common, order, mirror: -1 }).jam).toEqual(common.map(() => 1));
    }
  });

  it("jams the usual pump while the voice says that the key no longer fits", () => {
    const said = recording.words.lock.at(-1), look = (s) => storyAt(start.lock + s).stage, { common } = both(false);
    const jammed = (s) => { const { now, beside } = look(s).feeds.nerve2; return atNerve(now, beside, { changed: false, pumps: common, order: [0, 1, 2], mirror: -1 }).jam; };
    expect(look(5.8).beside).toBe(0);
    expect(look(7.05).beside).toBe(1);
    // the line has come to rest before the first grain gets there
    expect(Math.max(...jammed(7.1))).toBe(0);
    expect(jammed(said + 0.4)[0]).toBeGreaterThan(0.9);
    expect(jammed(10.8)).toEqual([1, 1]);
  });

  it("speaks of hemolymph, because insects have no blood", () => {
    const told = [CHAPTERS, LABELS, ...Object.keys(WAYS).flatMap((way) => [0, 1, 2, 3].flatMap((part) => ["flower", "insect", "inside"].map((view) => STORY.hint({ view, values: { way, part } }))))];
    expect(JSON.stringify(told)).not.toMatch(/blood/i);
    expect(JSON.stringify(told)).toMatch(/hemolymph/);
  });

  it("lets a pump send three out and two in, and nothing any more once it is jammed", () => {
    const seen = { gold: 0, teal: 0 };
    for (let t = 0; t < 2.6; t += 0.01) {
      const { beads } = pumping(t, 0), now = { gold: beads.filter((b) => b.gold).length, teal: beads.filter((b) => !b.gold).length };
      for (const k in seen) seen[k] = Math.max(seen[k], now[k]);
      expect(pumping(t, 0, -Infinity).beads).toEqual([]);
    }
    expect(seen).toEqual({ gold: 3, teal: 2 });
  });

  it("stays in the bug, all of it, because the bug stores it too", () => {
    const born = every(0, 0.75, 10);
    expect(inside("insensitivity", 10, born)).toBe(10);
    expect(inside("insensitivity", 600, born)).toBe(10);
    expect(inBug(600, born)).toHaveLength(10);
  });

  it("fills the caterpillar's pockets, each with its own grain", () => {
    const born = every(0, 0.42, 14), all = inWorm(60, born);
    expect(all).toHaveLength(ROOM);
    expect(new Set(all.map((g) => g.at.join())).size).toBe(WORM.pockets.length);
    expect(inside("sequestration", 60, born)).toBe(ROOM);
  });

  it("lies one in each pocket close by too, and it is the same grain as in the whole animal", () => {
    const born = every(0, 0.55, 14);
    expect(SKIN.first + SKIN.pockets.length).toBeLessThanOrEqual(ROOM);
    for (let t = 0; t < 12; t += 0.05) {
      const home = (g, pockets) => pockets.findIndex((p) => far(p, g.at) < 1), seen = inSkin(t, born).map((g) => home(g, SKIN.pockets) + SKIN.first).filter((n) => n >= SKIN.first), whole = inWorm(t, born).map((g) => home(g, WORM.pockets));
      for (const n of seen) expect(whole, `pocket ${n} at ${t.toFixed(2)}`).toContain(n);
    }
    expect(inSkin(60, born).map((g) => g.at)).toEqual(SKIN.pockets);
  });

  it("leaves with the droppings where no pocket is free, a pellet for every grain", () => {
    const { born } = RUN.sequestration, end = born.at(-1) + GONE + 1;
    expect(dropped(born[ROOM] + 3, born)).toEqual([]);
    expect(dropped(end, born).map((d) => d.at.map(Math.round))).toEqual(WORM.pile.slice(0, born.length - ROOM));
    // and none of them falls before its grain has gone the whole way
    for (let t = 0; t < end; t += 0.05) expect(dropped(t, born).length + inWorm(t, born).length, `at ${t.toFixed(2)}`).toBeLessThanOrEqual(born.filter((b) => b <= t).length + 1);
  });

  it("follows its way from the first point to the last", () => {
    const line = [[0, 0], [10, 0], [10, 10]];
    expect(onWay(line, 0)).toEqual([0, 0]);
    expect(onWay(line, 1).map(Math.round)).toEqual([10, 10]);
    expect(onWay(line, 0.5).map(Math.round)).toEqual([10, 0]);
    expect(KEPT).toBeLessThan(BROKEN);
  });
});

describe("the visitor's insect on the stage", () => {
  it("gets the poison by itself: what it can take, and then more than that", () => {
    for (const way of Object.keys(WAYS)) {
      const { born, limit, more, end } = RUN[way];
      expect([0, limit, more, end, 999].map((t) => partAt(way, t)), way).toEqual([0, 1, 2, 3, 3]);
      born.forEach((b, i) => i && expect(b).toBeGreaterThan(born[i - 1]));
      // something to look at from the first second on, also when one goes straight to the rest
      expect(born[0]).toBeLessThan(1);
      expect(born.find((b) => b >= more) - more).toBeLessThan(0.3);
      // and time to read what is said, at three words a second
      [limit, more - limit, end - more].forEach((s, part) => expect(s, `${way}, part ${part}`).toBeGreaterThan(SAYS[way][part].join(" ").split(" ").length / 3 - 0.5));
      expect(end).toBeLessThan(20);
    }
  });

  it("has all it can take at its limit, and only from there on too much", () => {
    // the caterpillar: ten pockets, each with its grain, and nobody comes before they were seen
    const w = RUN.sequestration;
    expect(inWorm(w.limit, w.born).map((g) => g.at)).toEqual(WORM.pockets);
    expect(w.born.filter((b) => b < w.more)).toHaveLength(ROOM);
    // the bee: every enzyme with a grain, and none left out before
    const b = RUN.detox, enzyme = enzymeFor(b.born), [, , , fourth] = b.born;
    expect(b.born.filter((x, i) => x < b.more && enzyme[i] < 0)).toEqual([]);
    expect(fourth + BROKEN).toBeGreaterThan(b.limit);
    expect(inCell(b.limit, b.born).jaws.filter((j) => j < 0.1).length).toBeGreaterThanOrEqual(3);
    // after that every second one finds them all busy, for as long as anyone looks on
    const late = enzyme.slice(b.born.findIndex((x) => x >= b.more));
    expect(late.filter((j) => j < 0).length / late.length).toBeCloseTo(0.5, 2);
    expect(b.born.at(-1)).toBeGreaterThan(1000);
    for (const t of [30, 60, 300]) expect(inCell(t, b.born).jaws.filter((j) => j < 0.5).length, `enzymes at work at ${t}`).toBeGreaterThanOrEqual(2);
    // the bug: both usual pumps have been jammed for long, its own never
    const u = RUN.insensitivity, at = (t, changed) => Math.max(...atNerve(t, u.born, { changed, pumps: both(false).common, order: [0, 1, 2] }).jam);
    expect(at(u.limit, false)).toBe(1);
    expect(at(u.end, true)).toBe(0);
  });

  it("counts what became of every grain", () => {
    const read = (way, t) => tally(way, t).join(" ");
    for (const way of Object.keys(WAYS)) expect(read(way, 0)).toMatch(/ 0 \D+0$/);
    expect(read("sequestration", RUN.sequestration.limit)).toBe("grains given 10 stored 10");
    expect(read("sequestration", 60)).toBe("grains given 16 stored 10, dropped 6");
    expect(read("insensitivity", 60)).toBe("grains given 22 in its body 22");
    // the bee breaks no more of them in a minute when it gets twice as many
    expect(read("detox", RUN.detox.limit)).toBe("grains a minute 80 broken 80");
    expect(read("detox", 60)).toBe("grains a minute 160 broken 80, whole 80");
    const minute = RUN.detox.born.map((b, i) => [b, enzymeFor(RUN.detox.born)[i]]).filter(([b]) => b >= 60 && b < 120);
    expect([minute.length, minute.filter(([, j]) => j >= 0).length]).toEqual([160, 80]);
    expect(THROUGH).toBeGreaterThan(BROKEN);
  });

  it("stands still where nothing is to move: at the limit, or past it", () => {
    for (const way of Object.keys(WAYS)) {
      const at = (past) => liveAt({ depth: 1, still: true, values: { way, past } }).held;
      expect([partAt(way, at(false)), partAt(way, at(true))]).toEqual([1, 3]);
      expect(at(true)).toBe(heldAt(way, true));
      // nothing is on its way there any more
      expect(tally(way, at(true))).toEqual(tally(way, 600));
      expect(liveAt({ depth: 1, values: { way } }).held).toBeUndefined();
    }
  });

  it("goes in from the flower to the insect, and on into it", () => {
    const at = (depth, way = "insensitivity") => liveAt({ depth, values: { way } }).place;
    expect(at(0)).toEqual(["flower"]);
    expect(at(0.5)).toEqual(["flower", "bug", 0.5, "in"]);
    expect(at(1)).toEqual(["bug"]);
    expect(at(1.25)).toEqual(["bug", "nerve2", 0.25, "in"]);
    expect(at(2)).toEqual(["nerve2"]);
    expect(at(2, "sequestration")).toEqual(["skin"]);
  });

  it("is told in words for every state", () => {
    const seen = new Set();
    for (const way of Object.keys(WAYS)) for (const part of [0, 1, 2, 3]) for (const [view] of STORY.views) {
      const values = { way, part }, [title, text] = STORY.hint({ view, told: true, values });
      expect(title.length).toBeGreaterThan(3);
      expect(text.length).toBeLessThan(80);
      expect(STORY.scene({ view, values })).not.toMatch(/undefined|NaN/);
      seen.add(title + text);
    }
    // the flower's, four for each insect, and one more where the usual pump stands beside
    expect(seen.size).toBe(14);
    for (const [view, , depth] of STORY.views) expect(STORY.viewAt(depth)).toBe(view);
  });
});

describe("the voice of Case 03", () => {
  it("says what the captions say now, and has a moment for every word", () => {
    // changed a word? node scripts/record-voice.mjs <folder of the voice tool> poison
    for (const c of CHAPTERS) {
      expect(recording.said[c.id], c.id).toBe([c.aloud, c.say].filter(Boolean).join(" "));
      const times = recording.words[c.id];
      expect(times, c.id).toHaveLength(c.say.split(" ").length);
      times.forEach((t, i) => i && expect(t, `${c.id}, word ${i + 1}`).toBeGreaterThan(times[i - 1]));
      expect(times[0], c.id).toBeGreaterThan(0.3);
      expect(times.at(-1) + 1, c.id).toBeLessThan(c.seconds);
    }
  });

  it("is a recording of the whole story, and light enough for a phone", () => {
    const size = readFileSync(new URL(`../../public/${STORY.voice}.mp3`, import.meta.url)).length, seconds = (size * 8) / 56000;
    expect(seconds).toBeGreaterThan(LENGTH - 0.5);
    expect(seconds).toBeLessThan(LENGTH + 1.5);
    expect(size).toBeLessThan(900e3);
  });
});

describe("its sources", () => {
  it("can be looked up", () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    for (const s of SOURCES) {
      expect(s.doi).toMatch(/^10\.\d{4,}\/\S+$/);
      expect(s.year).toBeGreaterThan(1900);
      expect([s.says, s.who, s.journal].every(Boolean)).toBe(true);
    }
    expect(new Set(SOURCES.map((s) => s.doi)).size).toBe(SOURCES.length);
  });
});
