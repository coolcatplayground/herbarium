import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CHAPTERS, DOSE, LABELS, LENGTH, MOST, SOURCES, STORY, WAYS, liveAt, start, storyAt } from "./poisonStory";
import { BROKEN, KEPT, ROOM, STAYS, atNerve, inBee, inBug, inCell, inSkin, inWorm, inside, onWay, pumping } from "../components/poison/life";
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
      const s = storyAt(LENGTH - 0.01, { yours: { way, dose: 1 } }).stage;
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
    for (let i = 0; i < 6; i++) {
      const born = every(0, 0, i + 1).map((_, j) => (j === i ? 0.1 : Infinity));
      smoothly(`grain ${i} in the bee`, (t) => inBee(t, born)[0], 14);
      smoothly(`grain ${i} in the cell`, (t) => inCell(t, born).balls[0], 24);
      for (let n = 0; n < 4; n++) smoothly(`crumb ${n} of grain ${i}`, (t) => inCell(t, born).crumbs.find((c) => c.n === n), 14);
      smoothly(`grain ${i} in the bug`, (t) => inBug(t, born)[0], 14);
      for (const changed of [false, true]) smoothly(`grain ${i} at the pump`, (t) => atNerve(t, born, { changed }).balls.at(-1), 22);
      smoothly(`grain ${i} in the worm`, (t) => inWorm(t, born).at(-1), 14);
      smoothly(`grain ${i} in the skin`, (t) => inSkin(t, born).at(-1), 22);
    }
    smoothly("the stone", (t) => inCell(t, [], { unknown: [0] }).stones[0], 16);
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
    for (const born of [storyAt(0).stage.feeds.cell.born, every(0, 0.75, 30)]) born.forEach((b, i) => i >= 4 && expect(b - born[i - 4]).toBeGreaterThanOrEqual(2.9));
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
    const told = [CHAPTERS, LABELS, ...Object.keys(WAYS).flatMap((way) => [0, 1].flatMap((dose) => ["flower", "insect", "inside"].map((view) => STORY.hint({ view, values: { way, dose } }))))];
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

  it("stays in the bug for a while and then is gone", () => {
    const born = every(0, 0.75, 10);
    expect(inside("insensitivity", 10, born)).toBe(10);
    expect(inside("insensitivity", 7 + STAYS + 2, born)).toBe(0);
  });

  it("fills the caterpillar's pockets, each with its own grain", () => {
    const born = every(0, 0.42, 14), all = inWorm(60, born);
    expect(all).toHaveLength(ROOM);
    expect(new Set(all.map((g) => g.at.join())).size).toBe(WORM.pockets.length);
    expect(inside("sequestration", 60, born)).toBe(ROOM);
    expect(MOST.sequestration * DOSE).toBe(ROOM);
  });

  it("lies side by side in the large pockets, none on another and none outside", () => {
    for (const n of [6, 9, 10, 12, 18]) {
      const all = inSkin(200, every(0, 0.4, n));
      expect(all).toHaveLength(n);
      all.forEach((g, i) => {
        expect(Math.min(...SKIN.pockets.map((p) => far(p, g.at))), `grain ${i} of ${n}`).toBeLessThan(110 - 41);
        all.slice(i + 1).forEach((h) => expect(far(g.at, h.at)).toBeGreaterThan(82));
      });
    }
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
  it("goes in from the flower to the insect, and on into it", () => {
    const at = (depth, way = "insensitivity") => liveAt({ depth, values: { way, dose: 1 } }).place;
    expect(at(0)).toEqual(["flower"]);
    expect(at(0.5)).toEqual(["flower", "bug", 0.5, "in"]);
    expect(at(1)).toEqual(["bug"]);
    expect(at(1.25)).toEqual(["bug", "nerve2", 0.25, "in"]);
    expect(at(2)).toEqual(["nerve2"]);
    expect(at(2, "sequestration")).toEqual(["skin"]);
  });

  it("is told in words for every state", () => {
    const seen = new Set();
    for (const way of Object.keys(WAYS)) for (const dose of [0, 1, MOST[way]]) for (const [view] of STORY.views) {
      const values = { way, dose }, [title, text] = STORY.hint({ view, told: true, values });
      expect(title.length).toBeGreaterThan(3);
      expect(text.length).toBeLessThan(80);
      expect(STORY.scene({ view, values })).not.toMatch(/undefined|NaN/);
      seen.add(title);
    }
    expect(seen.size).toBe(7);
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
