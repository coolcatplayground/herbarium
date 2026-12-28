import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BUILDS, MAX_DAYS, MODES, SCHEDULES, initialSim, stepSim } from "./droughtModel";
import { SOURCES, CHAPTERS, LABELS, LENGTH, REACHES, RUNS, STORY, liveAt, start, storyAt, tankAt } from "./droughtStory";
import { PoreLife, ROOM, STORES } from "../components/drought/pore";
import { Tissue } from "../components/drought/tissue";
import recording from "./droughtVoice.json";

const specimen = (build = "moderate", schedule = "facultative", days = 0) => {
  const b = BUILDS.find((x) => x.key === build), s = SCHEDULES.find((x) => x.key === schedule);
  let sim = initialSim(b, s);
  for (let i = 0; i < days; i++) sim = stepSim(sim, b, s);
  return { build, schedule, sim };
};
const tell = (t, o = {}) => storyAt(t, { yours: specimen(), ...o });

describe("the case's own drought", () => {
  it("comes out as it always did in the console", () => {
    // worked out with the console's code as it was before the animation
    expect(RUNS.map(({ build, schedule, days }) => [build, schedule, days.at(-1).day, days.at(-1).cause])).toEqual([
      ["rigid", "c3", 3, "desiccation"], ["rigid", "facultative", 5, "rupture"], ["rigid", "obligate", 9, "rupture"],
      ["moderate", "c3", 11, "desiccation"], ["moderate", "facultative", 16, "rupture"], ["moderate", "obligate", 24, "rupture"],
      ["elastic", "c3", 19, "desiccation"], ["elastic", "facultative", 42, "desiccation"], ["elastic", "obligate", 45, null],
    ]);
  });

  it("lets one of nine reach the rain, as the story says", () => {
    expect(RUNS).toHaveLength(9);
    expect(REACHES).toHaveLength(1);
    expect(CHAPTERS.at(-1).say).toMatch(/nine ways.+Only one/);
    expect(CHAPTERS[0].say).toMatch(/forty-five days/);
    expect(MAX_DAYS).toBe(45);
  });

  it("does not give away which one", () => {
    for (const c of CHAPTERS) expect(c.say).not.toMatch(/obligate|elastic|CAM|parenchyma/i);
  });
});

describe("the story of the drought", () => {
  it("follows on without gaps, and lasts less than two minutes", () => {
    CHAPTERS.forEach((c, i) => expect(c.from).toBeCloseTo(i ? CHAPTERS[i - 1].from + CHAPTERS[i - 1].seconds : 0));
    expect(LENGTH).toBeGreaterThan(90);
    expect(LENGTH).toBeLessThan(120);
    CHAPTERS.forEach((c, i) => {
      expect(tell(c.from).chapter).toBe(i);
      expect(c.still).toBeLessThanOrEqual(c.seconds);
      if (i < CHAPTERS.length - 1) expect(c.seconds, c.id).toBeGreaterThanOrEqual(c.say.split(" ").length / 2.5 + 1.5);
    });
  });

  it("moves without a jump, except where it cannot be seen", () => {
    for (const tall of [false, true]) {
      let was = tell(0, { tall }).stage;
      for (let t = 0.05; t < LENGTH; t += 0.05) {
        const is = tell(t, { tall }).stage, at = t.toFixed(2);
        expect(Math.abs(is.depth - was.depth), `depth at ${at}`).toBeLessThan(0.05);
        expect(is.clock, `the clock at ${at}`).toBeGreaterThanOrEqual(was.clock - 1e-9);
        for (const k of ["rain", "open", "cut", "gather", "reveal", "lean"]) expect(Math.abs(is[k] - was[k]), `${k} at ${at}`).toBeLessThan(0.06);
        // cells and plant may only change where they are out of sight (see `draw` in stage.js)
        const cells = Math.min(is.depth, was.depth) < -0.42, plant = Math.min(Math.abs(is.depth), Math.abs(was.depth)) < 0.53;
        for (const k of ["full", "stiff", "tear"]) if (cells) expect(Math.abs(is[k] - was[k]), `${k} at ${at}, depth ${is.depth.toFixed(2)}`).toBeLessThan(0.05);
        if (plant) expect(Math.abs(is.outside - was.outside), `the plant at ${at}, depth ${is.depth.toFixed(2)}`).toBeLessThan(0.05);
        expect(Math.abs(is.lapse - was.lapse), `lapse at ${at}`).toBeLessThan(0.08);
        for (const k of ["x", "y", "zoom"]) if (is.depth * was.depth > 0) expect(Math.abs(is.focus[k] - was.focus[k]), `${k} at ${at}`).toBeLessThan(0.03);
        was = is;
      }
    }
  });

  it("folds the walls and opens them again, whole", () => {
    const during = (id, from, to) => Array.from({ length: 40 }, (_, i) => tell(start[id] + from + ((to - from) * i) / 39).stage);
    const fold = during("fold", 0.2, 14.8);
    expect(Math.min(...fold.map((s) => s.full))).toBeLessThan(0.2);
    expect(fold.at(-1).full).toBeGreaterThan(0.9);
    expect(fold.every((s) => s.stiff === 0 && s.tear === 0)).toBe(true);
    const stiff = during("stiff", 3, 11.9);
    expect(stiff.every((s) => s.stiff === 1)).toBe(true);
    expect(stiff.at(-1).tear).toBeGreaterThan(0.5);
    // torn with water still in it, as the caption says
    expect(stiff.at(-1).full).toBeGreaterThan(0.25);
  });

  it("opens the pore by day and loses water, and at night takes in carbon dioxide instead", () => {
    const leak = tell(start.leak + 10).stage, night = tell(start.night + 10).stage, wait = tell(start.wait + 8).stage;
    expect([leak.depth, night.depth]).toEqual([1, 1]);
    expect(leak.open).toBe(1);
    expect(night.open).toBe(1);
    expect(night.out).toBeLessThan(leak.out * 0.3);
    expect(night.take).toBeGreaterThan(leak.take);
    expect(tell(start.night + 12.7).stage.acid).toBeGreaterThan(0.7);
    expect(wait.open).toBe(0);
  });

  it("lets the days run as the case reckons them", () => {
    const last = REACHES[0].days, most = REACHES[0].capacity;
    for (const d of [0, 10, 23, 45]) expect(tankAt(d)).toBeCloseTo(last[d].water / most);
    let seen = 0;
    for (let t = start.wait + 3; t < start.rain + 2; t += 0.1) {
      const { gauge, full, clock } = tell(t).stage;
      expect(gauge.day).toBe(Math.min(45, Math.floor(clock)));
      expect(full).toBeCloseTo(Math.min(0.86, tankAt(clock)));
      seen = Math.max(seen, gauge.day);
    }
    expect(seen).toBe(45);
    // and the rain fills the ring of the clock along with the plant
    let ring = tell(start.wait + 2.7).stage.gauge.full;
    for (let t = start.wait + 2.7; t < start.yours; t += 1 / 30) {
      const { gauge } = tell(t).stage;
      expect(Math.abs(gauge.full - ring), `the ring at ${t.toFixed(1)}`).toBeLessThan(0.04);
      ring = gauge.full;
    }
    expect(ring).toBeCloseTo(1);
  });

  it("ends at the visitor's own plant", () => {
    for (const yours of [specimen(), specimen("elastic", "obligate"), specimen("rigid", "c3"), specimen("moderate", "obligate", 8)]) {
      const end = tell(LENGTH, { yours }).stage, own = liveAt({ depth: 0, values: yours });
      expect(end.depth).toBe(0);
      expect(end.full).toBeCloseTo(own.full);
      expect(end.stiff).toBeCloseTo(own.stiff);
      expect((end.clock - own.clock) % 1).toBeCloseTo(0);
    }
  });

  it("labels only what its chapter shows", () => {
    for (const shape of ["wide", "tall"]) for (const [id, list] of Object.entries(LABELS[shape])) {
      const c = CHAPTERS.find((x) => x.id === id);
      expect(list.length).toBeLessThanOrEqual(3);
      for (const [, , , from, to] of list) {
        expect(from).toBeLessThan(to);
        expect(to).toBeLessThanOrEqual(c.seconds);
        for (const t of [from, to]) expect(STORY.rests(tell(c.from + t).stage), `${id} at ${t}`).toBe(true);
      }
    }
  });
});

describe("the visitor's plant on the stage", () => {
  it("breathes when its schedule says so", () => {
    expect(liveAt({ depth: 0, values: specimen("elastic", "c3") }).breathes).toBe("day");
    expect(liveAt({ depth: 0, values: specimen("elastic", "obligate") }).breathes).toBe("night");
    expect(liveAt({ depth: 0, values: specimen("elastic", "obligate", 30) }).breathes).toBe("none");
  });

  it("tears, dries out, or is rained upon", () => {
    const torn = liveAt({ depth: 0, values: specimen("moderate", "obligate", 40) }), dry = liveAt({ depth: 0, values: specimen("elastic", "c3", 40) }), saved = liveAt({ depth: 0, values: specimen("elastic", "obligate", 45) });
    expect([torn.tear, torn.husk, torn.rain]).toEqual([1, 1, 0]);
    expect([dry.tear, dry.husk, dry.rain, dry.full]).toEqual([0, 1, 0, 0]);
    expect([saved.tear, saved.husk, saved.rain]).toEqual([0, 0, 1]);
    expect(saved.full).toBeGreaterThan(0.9);
    // the clock in the corner keeps to the case's numbers
    expect(saved.gauge.full).toBeCloseTo(0.046);
    expect([saved.gauge.drinks, dry.gauge.drinks]).toEqual([true, false]);
  });

  it("is told in words for every state", () => {
    for (const { build, schedule, days } of RUNS) for (const sim of days) {
      const values = { build, schedule, sim }, hint = STORY.hint({ view: "cactus", told: true, drawn: true, values });
      expect(hint[0].length * hint[1].length).toBeGreaterThan(0);
      for (const view of ["cactus", "cells", "pore"]) expect(STORY.scene({ view, values })).toMatch(new RegExp(`Day ${sim.day} `));
      if (!sim.dead) expect(MODES[sim.mode]).toBeDefined();
    }
  });
});

describe("the water tissue", () => {
  const shape = (o, tall = false) => {
    const t = new Tissue({ reach: tall ? [1.95, 0.78] : [4.6, 0.86] });
    t.shape({ full: 1, aspect: tall ? 0.82 : 2.1, tall, ...o });
    return t;
  };
  const long = (w) => {
    let sum = 0;
    for (let k = 0; k < w.n; k++) sum += Math.hypot(w.line[k * 4 + 4] - w.line[k * 4], w.line[k * 4 + 5] - w.line[k * 4 + 1]);
    return sum;
  };

  it("keeps its walls as long as they are, folded or not", () => {
    for (const tall of [false, true]) {
      const t = shape({ full: 0.15 }, tall), walls = t.walls.filter((w) => w.shown && !w.thin && w.long > 0.09);
      expect(walls.length).toBeGreaterThan(20);
      const kept = walls.map((w) => long(w) / w.long), mean = kept.reduce((a, b) => a + b) / kept.length;
      expect(mean).toBeGreaterThan(0.86);
      expect(mean).toBeLessThan(1.16);
    }
  });

  it("draws together when it empties, but not behind stiff walls", () => {
    const wide = (t) => {
      const c = t.shown.filter((x) => !x.green && Math.abs(x.x) < 0.7 && Math.abs(x.y) < 0.3);
      return c.reduce((s, x) => s + x.r, 0) / c.length;
    };
    const [full, dry, stiff] = [shape({ full: 1 }), shape({ full: 0.1 }), shape({ full: 0.1, stiff: 1 })];
    expect(wide(dry)).toBeLessThan(wide(full) * 0.86);
    // its cells stay where they are, and what is in them shrinks away from the wall
    const place = (t) => t.cells.filter((c) => !c.green).slice(0, 30).map((c) => c.around[0].w.line[0]);
    expect(place(stiff)).toEqual(place(shape({ full: 1, stiff: 1 })));
  });

  it("fills the whole picture, however full it is and however wide the stage", () => {
    for (const [tall, aspects] of [[false, [1.6, 2.1, 2.7]], [true, [0.7, 0.82, 1.09]]]) for (const aspect of aspects) for (const full of [1, 0.5, 0.05]) {
      const t = shape({ full, aspect }, tall), n = t.count;
      expect(n.body).toBeLessThan(t.most.body - 90);
      expect(n.wall).toBeLessThan(t.most.wall - 32);
      expect(n.knot).toBeLessThan(t.most.knot);
      // no spot on the stage is far from a cell
      for (let x = -0.98; x <= 0.98; x += 0.14) for (let y = -0.96; y <= 0.96; y += 0.16) {
        const [p, q] = [(x * aspect) / 2, y / 2], near = Math.min(...t.shown.map((c) => Math.hypot(c.x - p, c.y - q) / Math.max(c.r, 0.05)));
        expect(near, `aspect ${aspect}, ${full} full, at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeLessThan(1.9);
      }
    }
  });

  it("cracks bit by bit, and only where walls are stiff", () => {
    const lost = (o) => shape(o).shown.filter((c) => !c.green && c.cell.lost > 0.5).length, all = shape({}).shown.filter((c) => !c.green).length;
    expect(lost({ full: 0.4, stiff: 1, tear: 0 })).toBe(0);
    const some = lost({ full: 0.4, stiff: 1, tear: 0.6 });
    expect(some).toBeGreaterThan(all * 0.2);
    expect(some).toBeLessThan(all * 0.95);
    expect(lost({ full: 0.4, stiff: 1, tear: 1 })).toBeGreaterThan(all * 0.9);
  });
});

describe("the pore", () => {
  const run = (go, seconds = 12, acid = 0) => {
    const life = new PoreLife();
    life.reset(acid);
    for (let i = 0; i < seconds * 30; i++) life.step(1 / 30, go);
    return life;
  };

  it("loses far less water at night, and nothing while it is shut", () => {
    const day = run({ open: 1, out: 1 }).passed.out, night = run({ open: 1, out: 0.22 }).passed.out, shut = run({ open: 0, out: 1 }).passed.out;
    expect(day).toBeGreaterThan(300);
    expect(night).toBeLessThan(day * 0.35);
    expect(shut).toBe(0);
  });

  it("stores what it takes in, and uses it up by day", () => {
    const night = run({ open: 1, out: 0.2, take: 1 }, 14);
    expect(night.passed.in).toBeGreaterThan(80);
    expect(night.stock).toBeGreaterThan(0.25);
    const day = run({ open: 0, use: 1 }, 6, 0.6);
    expect(day.stock).toBeLessThan(0.02);
  });

  it("never holds more than there is room for, and lays everything inside a cell", () => {
    const life = run({ open: 1, take: 1 }, 40, 0.9);
    life.beads.forEach((b, i) => expect(b.length).toBeLessThanOrEqual(ROOM[i]));
    for (let i = 0; i < life.n; i++) {
      const [x, y, , kind] = life.data.subarray(i * 6, i * 6 + 4);
      if (kind !== 2) continue;
      expect(STORES.some(([cx, cy, w, h]) => Math.abs(x - cx) < w + 4 && Math.abs(y - cy) < h + 4)).toBe(true);
    }
  });
});

describe("the voice of Case 02", () => {
  it("says what the captions say now, and has a moment for every word", () => {
    // changed a word? node scripts/record-voice.mjs <folder of the voice tool> drought
    for (const c of CHAPTERS) {
      expect(recording.said[c.id], c.id).toBe([c.aloud, c.say].filter(Boolean).join(" "));
      const times = recording.words[c.id];
      expect(times, c.id).toHaveLength(c.say.split(" ").length);
      times.forEach((t, i) => i && expect(t, `${c.id}, word ${i + 1}`).toBeGreaterThan(times[i - 1]));
      expect(times[0], c.id).toBeGreaterThan(0.5);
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
    for (const s of SOURCES) {
      expect(s.doi).toMatch(/^10\.\d{4,}\/\S+$/);
      expect(s.year).toBeGreaterThan(1900);
      expect([s.says, s.who, s.journal].every(Boolean)).toBe(true);
    }
    expect(new Set(SOURCES.map((s) => s.doi)).size).toBe(SOURCES.length);
  });
});
