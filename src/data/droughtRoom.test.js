import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as room from "./droughtRoom";
import { LINES } from "./droughtRoomLines";
import spoken from "./droughtRoomVoice.json";
import { MAX_DAYS } from "./droughtModel";

const { FILE, GUESSES, LAST, NINE, ORDER, ROOM, THINGS, TRIAL, WATCH, around, begin, behind, boxOf, dayAt, lasts, line, lineAt, mine, nameOf, next, plantAt, run, secondOf, seeks, stageAt, standing, start, step, stillOf, tagsAt, targets, waits } = room;
const file = (f) => existsSync(new URL(`../../public/${f}`, import.meta.url));
const clock = (more) => ({ t: 0, since: 0, clock: 0, trial: 0, glass: null, size: [1536, 730], ...start(), ...more });

describe("what is said", () => {
  it("was recorded word for word as it stands now", () => {
    for (const { id, say } of LINES) {
      expect(spoken.lines[id]?.said, id).toBe(say);
      expect(spoken.lines[id].words, id).toHaveLength(say.split(" ").length);
    }
    expect(Object.keys(spoken.lines).sort()).toEqual(LINES.map((l) => l.id).sort());
  });
  it("is short enough for the smallest slip of paper", () => {
    for (const { id, say } of LINES) expect(say.length, id).toBeLessThan(118);
  });
  it("speaks of the days as the case itself reckons them", () => {
    const by = (key) => NINE.find((p) => p.key === key);
    expect(line("end-carry").say).toContain(`day ${by("elastic-c3").day}`);
    expect(line("end-night").say).toContain(`day ${by("rigid-obligate").day}`);
    expect(line("try-3").title).toBe(`Day ${by("elastic-facultative").day}`);
    expect(MAX_DAYS - by("elastic-facultative").day).toBe(3);
    // "the three with stiff walls go first. Two of them tear"
    const days = NINE.filter((p) => p.dead).sort((a, b) => a.day - b.day);
    expect(days.slice(0, 3).every((p) => p.build === "rigid")).toBe(true);
    expect(days.slice(0, 3).filter((p) => p.torn)).toHaveLength(2);
    // "two are left"
    expect(NINE.filter((p) => !p.dead || p.day > 24)).toHaveLength(2);
    expect(line("try-2").title).toContain(String(days.at(-2).day));
    expect(room.SUMS[0]).toMatch(/our own/);
  });
});

describe("the case", () => {
  it("has all its pictures and voices", () => {
    for (const who of ORDER) for (const f of [`room/found-${who}.webp`, THINGS[who].picture, stillOf({ id: `${who}-seek`, who }), stillOf({ id: "drop", who })]) expect(file(f), f).toBe(true);
    for (const g of GUESSES) expect(file(`room/way-${g.key}.webp`), g.key).toBe(true);
    for (const f of [ROOM.voice, ROOM.plain, ...WATCH.voices, "drought/leaf.webp"]) expect(file(f), f).toBe(true);
  });
  it("answers every guess, and each of them is one of the finds", () => {
    expect(GUESSES.map((g) => g.who).sort()).toEqual([...ORDER].sort());
    for (const g of GUESSES) expect(line(FILE.endOf({ guess: g.key })).say.toLowerCase()).toContain(g.name.toLowerCase());
    expect(line(FILE.endOf({})).say).toBeTruthy();
  });
  it("leads from the question to the end, whichever moment comes first", () => {
    for (const order of [ORDER, ["shut", "fold", "night"]]) {
      const log = { found: [], bet: order === ORDER ? LAST : "rigid-c3" }, way = [];
      let at = { id: "open" };
      for (let i = 0; i < 60 && at; i++) {
        way.push(at.id);
        expect(line(["come", "into", "drop"].includes(at.id) ? around(at) : at.id).say, at.id).toBeTruthy();
        if (at.id === "drop") log.found.push(at.who);
        if (seeks(at.id)) at = { id: "into", who: at.who };
        else if (!waits(at.id)) at = next(at, log);
        else at = { guess: { id: "kept" }, pick: { id: "come", who: order[0] }, again: { id: "come", who: order.find((x) => !log.found.includes(x)) }, bet: { id: "try-1" } }[at.id];
      }
      expect(way.at(-1)).toBe(order === ORDER ? "right" : "wrong");
      expect(log.found).toEqual(order);
      way.map(step).reduce((a, b) => (expect(b).toBeGreaterThanOrEqual(a), b));
    }
    expect(mine({ id: "wrong" }, { bet: "rigid-obligate" })).toBe("my bet: stiff walls, open at night");
  });
  it("shows each moment as the plant that lives has it on that day", () => {
    const last = NINE.find((p) => p.key === LAST);
    for (const [who, day] of [["fold", 1], ["night", 10], ["shut", 40]]) {
      expect(Math.abs(THINGS[who].full - last.days[day].water / last.capacity), who).toBeLessThan(0.02);
      expect(THINGS[who].place).toContain(`Day ${day}`);
      expect(Math.ceil(THINGS[who].clock) === day || THINGS[who].clock === day, who).toBe(true);
    }
  });
  it("tells where the lens belongs: the pale middle for the water, the green skin for the pores", () => {
    const wide = (who) => targets({ who }).flatMap((p) => p.line.map(([s]) => Math.abs(s)));
    expect(Math.max(...wide("fold"))).toBeLessThan(0.4);
    for (const who of ["night", "shut"]) expect(Math.min(...wide(who))).toBeGreaterThan(0.55);
    for (const who of ORDER) expect(behind(who).lens.span).toBeGreaterThan(0);
  });
  it("covers the picture with its three windows, without a gap", () => {
    const boxes = ORDER.map((who) => boxOf(who, { size: [900, 600] }));
    expect(boxes[0][0]).toBe(0);
    expect(boxes[2][2]).toBeCloseTo(900);
    boxes.slice(1).forEach((b, i) => expect(b[0]).toBeCloseTo(boxes[i][2]));
  });
});

describe("the nine", () => {
  it("are all the ways there are, and exactly one of them lives", () => {
    expect(new Set(NINE.map((p) => p.key)).size).toBe(9);
    expect(NINE.filter((p) => !p.dead).map((p) => p.key)).toEqual(["elastic-obligate"]);
    expect(nameOf(LAST)).toBe("Folding walls, open at night");
  });
  it("go through the days without ever going back, up to the rain", () => {
    let last = 0;
    for (let t = 0; t <= TRIAL.end + 6; t += 0.05) {
      const day = dayAt(t);
      expect(day).toBeGreaterThanOrEqual(last);
      last = day;
    }
    expect(last).toBe(MAX_DAYS);
    for (let day = 0.5; day <= MAX_DAYS; day += 0.5) expect(dayAt(secondOf(day))).toBeCloseTo(day, 1);
  });
  it("fall while the voice speaks of them", () => {
    const { starts } = TRIAL, at = (key) => secondOf(NINE.find((p) => p.key === key).day);
    for (const key of ["rigid-c3", "rigid-facultative", "rigid-obligate"]) expect(at(key)).toBeLessThan(starts["try-2"]);
    for (const key of ["moderate-c3", "moderate-facultative", "elastic-c3", "moderate-obligate"]) expect(at(key) > starts["try-2"] && at(key) < starts["try-3"], key).toBe(true);
    expect(at("elastic-facultative")).toBeGreaterThan(starts["try-3"]);
    expect(at("elastic-facultative")).toBeLessThan(starts["try-4"]);
    expect(lineAt(0)).toBe("try-1");
    expect(lineAt(TRIAL.end)).toBe("try-4");
  });
  it("never fill up again before the rain, and say what became of them", () => {
    for (const p of NINE) {
      let full = 1.001;
      for (let t = 0; t <= TRIAL.rain; t += 0.02) {
        const now = plantAt(p, t);
        expect(now.full, `${p.key} after ${t} s`).toBeLessThanOrEqual(full + 1e-9);
        full = now.full;
      }
      expect(standing(p, MAX_DAYS)).toBe(p.dead ? `day ${p.day}, ${p.torn ? "torn" : "dry"}` : "it lives");
      expect(standing(p, 0)).toBe("");
    }
  });
});

describe("the stage", () => {
  const beats = [...LINES.map((l) => l.id).filter((id) => !/^(end-|ask|filed)/.test(id)), "intro"].map((id) => [id, ORDER.find((who) => id.startsWith(`${who}-`))]).concat(ORDER.flatMap((who) => [["come", who], ["into", who], ["drop", who]]));
  const glass = { at: [500, 300], radius: 150, spot: [0, 0], k: 1, into: 1, grown: 0 };
  it("knows what to show in every beat, on every kind of screen", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) for (const t of [0, 0.5, 4]) {
      const st = stageAt({ id, who }, clock({ t, since: t, glass: who ? glass : null, noon: 0.47, dusk: 0.77 }), { tall });
      expect(st.room, id).toBe(true);
      expect(Number.isFinite(st.clock), id).toBe(true);
      if (st.glass) expect(st.glass.behind.mine, id).toBeTruthy();
      if (st.field) expect(st.field.plants).toHaveLength(9);
    }
  });
  it("jumps nowhere from one frame to the next", () => {
    for (const [id, who] of beats) {
      const n = clock({ glass: who ? glass : null }), beat = { id, who };
      begin(n, beat, { id: "x" });
      let last = null;
      for (let i = 0; i < 480; i++) {
        run(n, beat, 1 / 60, 1 / 60, { still: false });
        n.t += 1 / 60;
        const st = stageAt(beat, n, { tall: false }), deep = st.inside ?? st.glass?.behind, all = [st.clock * (st.lapse > 0.5 || st.field ? 0.05 : 1), st.rain, st.lapse, st.soft ?? 0, st.aside ?? 0, st.field?.near ?? 0, deep?.own ?? 0, deep?.mine.full ?? 0, deep?.mine.open ?? 0, deep?.usual?.full ?? 0, deep?.usual?.tear ?? 0, deep?.usual?.open ?? 0, ...(st.windows ?? []).flatMap((w) => [w.from, w.to]), ...(st.field?.plants ?? []).flatMap((p) => [p.full, p.husk])];
        if (last?.length === all.length) all.forEach((x, k) => expect(Math.abs(x - last[k]), `${id} at ${n.t.toFixed(2)}: ${k}`).toBeLessThan(0.075));
        last = all;
      }
    }
  });
  it("opens one window over the others, edge to edge", () => {
    for (const who of ORDER) for (const t of [0, 0.3, 0.7, 1.15]) {
      const { windows } = stageAt({ id: "come", who }, clock({ t }), { tall: false });
      expect(windows[0].from).toBeCloseTo(0);
      expect(windows[2].to).toBeCloseTo(1);
      windows.slice(1).forEach((w, i) => expect(w.from).toBeCloseTo(windows[i].to));
    }
    const { windows } = stageAt({ id: "come", who: "night" }, clock({ t: 1.2 }), { tall: false });
    expect(windows[1].from).toBeCloseTo(0);
    expect(windows[1].to).toBeCloseTo(1);
    expect(windows[1].near).toBeCloseTo(1);
  });
  it("shows most plants open by day and the cactus open at night", () => {
    const at = (id, t) => stageAt({ id, who: "night" }, clock({ t, own: 0.5 }), { tall: false }).inside;
    const noon = at("night-1", 4), night = at("night-2", 3);
    expect(noon.usual.open).toBeGreaterThan(0.9);
    expect(noon.mine.open).toBeLessThan(0.05);
    expect(night.usual.open).toBeLessThan(0.05);
    expect(night.mine.open).toBeGreaterThan(0.9);
    // and on day 40 it stays shut, whatever the hour
    for (let t = 0; t < 7; t += 0.5) expect(stageAt({ id: "shut-1", who: "shut" }, clock({ t }), { tall: false }).inside.mine.open).toBe(0);
  });
  it("hangs its labels on pictures that are in sight", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) for (const tag of tagsAt({ id }, tall)) {
      const { inside } = stageAt({ id, who }, clock({ t: 3, own: 0.5 }), { tall });
      expect(inside[tag.scene], `${id}: ${tag.name}`).toBeTruthy();
      expect(tag.from).toBeLessThan(lasts(id));
    }
  });
});

describe("the told case", () => {
  it("is told without the chapter that speaks of the old page", () => {
    expect(WATCH.chapters.map((c) => c.id)).toEqual(["dry", "tank", "fold", "stiff", "leak", "night", "wait", "rain"]);
    for (const c of WATCH.chapters) for (const t of [c.from + 0.01, c.from + c.seconds - 0.01]) expect(Number.isFinite(WATCH.at(t, false).clock), c.id).toBe(true);
  });
});
