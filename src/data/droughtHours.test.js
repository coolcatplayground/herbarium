import { describe, expect, it } from "vitest";
import { BUILDS, MAX_DAYS, SCHEDULES, initialSim, stepSim } from "./droughtModel";
import { LENGTH, liveAt, start, storyAt } from "./droughtStory";
import { MORNING, follow, hour, isSet } from "../components/drought/hours";

const FPS = 60, DAY = 0.38; // the console lets a day pass every 380 milliseconds

// How bright the plain is at this moment. A flash is a change of more than a tenth
// that is taken back again; a picture this large must not do that often.
const bright = (now) => hour(now.clock, now.lapse).day;
function flashes(curve) {
  const turns = [];
  let low = curve[0], high = curve[0], up = null;
  curve.forEach((x, i) => {
    if (up !== true && x > low + 0.1) {
      if (up === false) turns.push(i / FPS);
      [up, high] = [true, x];
    }
    if (up !== false && x < high - 0.1) {
      if (up === true) turns.push(i / FPS);
      [up, low] = [false, x];
    }
    high = up ? Math.max(high, x) : x > high ? x : high;
    low = up === false ? Math.min(low, x) : x < low ? x : low;
  });
  return turns;
}
const mostInOneSecond = (times) => Math.max(0, ...times.map((t) => times.filter((x) => x >= t && x < t + 1).length));

// A drought in the visitor's hands: `days` says at which second another one is asked for.
function live(build, schedule, days, { running = false, after = 5 } = {}) {
  const now = { ...MORNING, clock: 0.5 }, curve = [], clocks = [];
  let sim = initialSim(build, schedule);
  const end = days.at(-1) + after;
  for (let t = 0, i = 0; t < end; t += 1 / FPS) {
    while (i < days.length && days[i] <= t) {
      sim = stepSim(sim, build, schedule);
      i++;
    }
    const over = sim.dead || sim.day >= MAX_DAYS || i >= days.length;
    follow(now, 1 / FPS, liveAt({ depth: 0, values: { build: build.key, schedule: schedule.key, sim, running: running && !over } }));
    curve.push(bright(now));
    clocks.push(now.clock);
  }
  return { now, curve, clocks, sim };
}

describe("the light of a season", () => {
  for (const b of BUILDS) for (const s of SCHEDULES) it(`does not flicker while the days run: ${b.key}, ${s.key}`, () => {
    let last = initialSim(b, s);
    while (!last.dead && last.day < MAX_DAYS) last = stepSim(last, b, s);
    const { now, curve, clocks, sim } = live(b, s, Array.from({ length: last.day }, (_, i) => (i + 1) * DAY), { running: true });
    expect(sim.day).toBe(last.day);
    expect(flashes(curve).length, `turns at ${flashes(curve).map((t) => t.toFixed(2))}`).toBeLessThanOrEqual(1);
    // the clock never runs backwards, and in the end it is there
    expect(clocks.every((x, i) => i === 0 || x >= clocks[i - 1])).toBe(true);
    expect(now.clock).toBeCloseTo(liveAt({ depth: 0, values: { build: b.key, schedule: s.key, sim } }).clock, 1);
    expect(now.lapse).toBeLessThan(0.02);
  });

  it("shows one night when one day is asked for", () => {
    const { curve } = live(BUILDS[2], SCHEDULES[0], [0.1]);
    expect(Math.min(...curve)).toBeLessThan(0.05);
    expect(flashes(curve).length).toBe(1);
  });

  it("does not flicker under a quick finger either", () => {
    for (const gap of [0.15, 0.25, 0.4, 0.6]) {
      const { curve } = live(BUILDS[2], SCHEDULES[0], Array.from({ length: 12 }, (_, i) => 0.1 + i * gap));
      expect(mostInOneSecond(flashes(curve)), `a day every ${gap} s`).toBeLessThanOrEqual(2);
      expect(flashes(curve).length, `a day every ${gap} s`).toBeLessThanOrEqual(3);
    }
  });
});

describe("another drought", () => {
  it("sets the clock back, which the stage is told, and a day more does not", () => {
    const at = (day) => liveAt({ depth: 0, values: { build: "elastic", schedule: "obligate", sim: { ...initialSim(BUILDS[2], SCHEDULES[2]), day } } }), now = { ...MORNING };
    for (let i = 0; i < 600; i++) follow(now, 1 / FPS, at(4));
    expect(isSet(now, at(5))).toBe(false);
    expect(isSet(now, at(0))).toBe(true);
    follow(now, 1 / FPS, at(0));
    expect(now.clock).toBe(at(0).clock);
    expect(isSet(now, at(0))).toBe(false);
  });
});

describe("the light of the story", () => {
  const yours = (build, schedule) => ({ build: build.key, schedule: schedule.key, sim: initialSim(build, schedule) });
  const told = (values) => {
    const now = { ...MORNING, clock: storyAt(0, { yours: values }).stage.clock }, curve = [], turns = [];
    let was = now.turn;
    for (let t = 0; t < LENGTH; t += 1 / FPS) {
      follow(now, 1 / FPS, storyAt(t, { yours: values }).stage);
      curve.push(bright(now));
      turns.push(Math.abs(now.turn - was) * FPS);
      was = now.turn;
    }
    return { curve, turns, now };
  };

  it("goes from morning to noon, through one night, and never flickers", () => {
    const { curve } = told(yours(BUILDS[1], SCHEDULES[1])), all = flashes(curve);
    expect(mostInOneSecond(all)).toBeLessThanOrEqual(1);
    // it is dark before the first dawn and in the night at the pore, and never else;
    // into the long exposure and out of it the light only softens
    expect(all.length).toBeLessThanOrEqual(4);
    curve.forEach((x, i) => expect(x > 0.5 || i / FPS < start.tank || (i / FPS > start.night && i / FPS < start.wait + 0.5), `at ${(i / FPS).toFixed(1)}`).toBe(true));
  });

  it("is calm at the end: noon stays noon, and a plant of the night gets one evening", () => {
    const day = told(yours(BUILDS[1], SCHEDULES[1])).curve.slice(Math.round(start.yours * FPS)), night = told(yours(BUILDS[2], SCHEDULES[2])).curve.slice(Math.round(start.yours * FPS));
    expect(Math.max(...day) - Math.min(...day)).toBeLessThan(0.05);
    expect(flashes(night).length).toBe(0);
    expect(night.at(-1)).toBeLessThan(0.05);
  });

  it("lets the lines of the stars drift, not spin", () => {
    const { turns } = told(yours(BUILDS[1], SCHEDULES[1])), weeks = turns.slice(Math.round((start.wait + 3) * FPS), Math.round((start.wait + 12) * FPS));
    expect(Math.max(...weeks)).toBeLessThan(1); // radians in a second
    expect(Math.min(...weeks)).toBeGreaterThan(0);
  });
});
