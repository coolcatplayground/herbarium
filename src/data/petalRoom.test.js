import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as room from "./petalRoom";
import { LINES } from "./petalRoomLines";
import spoken from "./petalRoomVoice.json";
import { above, middleOf, nearest } from "../components/room/glass";

const { FILE, GUESSES, KNOBS, MIXED, ORDER, PLATES, ROOM, THINGS, WATCH, action, actOf, around, begin, behind, coloursOf, crewOf, hint, lasts, levelsOf, line, next, placeOf, plainAt, platesOf, run, seeks, stageAt, start, step, stuckAt, tagsAt, targets, waits } = room;
const file = (f) => existsSync(new URL(`../../public/${f}`, import.meta.url));
const clock = (more) => ({ t: 0, since: 0, clock: 0, trial: 0, glass: null, lift: {}, size: [1536, 730], ...start(), ...more });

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
  it("says on the page itself where it is our own theory", () => {
    expect(line("blue-1").note).toMatch(/our own/);
    expect(line("blue-4").note).toMatch(/our own/);
    // nobody can know what nobody has written: only of these studies can it be said
    expect(line("blue-4").say).toMatch(/none of the studies/i);
  });
});

describe("the case", () => {
  it("has all its pictures and voices", () => {
    for (const who of ORDER) expect(file(`room/found-${who}.webp`), who).toBe(true);
    for (const g of GUESSES) expect(file(`room/way-${g.key}.webp`), g.key).toBe(true);
    for (const f of [ROOM.voice, ROOM.plain, ...WATCH.voices, "room/petal.webp", "room/knob.webp", ...FILE.answers.map((a) => a.picture)]) expect(file(f), f).toBe(true);
  });
  it("answers every guess at the end, and says nothing of a guess nobody made", () => {
    for (const g of GUESSES) expect(line(FILE.endOf({ guess: g.key })).say.toLowerCase()).toContain(g.name.toLowerCase());
    expect(line(FILE.endOf({})).say).toBeTruthy();
  });
  it("leads from the question to the end, whichever helper is found first", () => {
    for (const order of [["make", "keep", "move"], ["move", "make", "keep"]]) {
      const log = { found: [] }, way = [], press = { guess: { id: "kept" }, bet: { id: "one-keep" }, "one-keep": { id: "two" }, two: { id: "all" }, "blue-1": { id: "blue-2" }, "blue-2": { id: "blue-3" }, "blue-3": { id: "blue-4" }, "black-1": { id: "black-2" } };
      let at = { id: "open" };
      for (let i = 0; i < 60 && at; i++) {
        way.push(at.id);
        expect(line(at.id === "into" || at.id === "drop" ? around(at) : at.id).say, at.id).toBeTruthy();
        if (at.id === "drop") log.found.push(at.who);
        if (seeks(at.id)) at = { id: "into", who: at.id.startsWith("petal") ? "petal" : order.find((who) => !log.found.includes(who)) };
        else at = waits(at.id) ? press[at.id] : next(at, log);
      }
      expect(way.at(-1)).toBe("end");
      expect(log.found).toEqual(order);
      way.map(step).reduce((a, b) => (expect(b).toBeGreaterThanOrEqual(a), b));
    }
    expect(action("end").file).toBe(true);
  });
  it("comes back into the cell, not to the petal, when something has been found", () => {
    expect(next({ id: "petal-2" }, { found: [] }).id).toBe("cell-seek");
    expect(next({ id: "petal-2" }, { found: ["make"] }).id).toBe("cell-again");
    expect(next({ id: "petal-2" }, { found: [...ORDER] }).id).toBe("bet");
  });
  it("hints at somebody who is still to be found", () => {
    expect(hint({ id: "petal-seek" }, []).id).toBe("petal-hint");
    expect(hint({ id: "cell-again" }, ["make", "move"]).id).toBe("keep-hint");
    expect(hint({ id: "keep-hint" }, ["make"])).toBeNull();
  });
});

describe("the lens", () => {
  // the cell on a stage of 1536 by 730, without the drift of its camera
  const wide = (u, v) => [768 + (u - 0.76) * 1075, 365 - (v - 0.512) * 1075], high = (u, v) => [195 + (v - 0.5) * 410, 220 - (u - 0.585) * 410];
  it("finds each helper where it is, and tells them apart", () => {
    for (const [tall, where, r] of [[false, wide, 150], [true, high, 74]]) {
      for (const who of ORDER) {
        const mine = targets({ id: "cell-seek" }, { tall, found: ORDER.filter((x) => x !== who) });
        expect(new Set(mine.map((p) => p.who))).toEqual(new Set([who]));
        const spot = middleOf(mine[0], where), all = nearest(targets({ id: "cell-seek" }, { tall, found: [] }), spot, where);
        expect(all.who).toBe(who);
        expect(all.far).toBeLessThan(0.2 * r);
      }
    }
  });
  it("can be held on every one of them with a finger, which stays inside the picture", () => {
    const size = [390, 448];
    for (const { who, line: points } of targets({ id: "cell-seek" }, { tall: true, found: [] })) for (const [u, v] of points) {
      const [, y] = high(u, v), reach = Array.from({ length: 435 }, (_, i) => above(i, size));
      expect(Math.min(...reach.map((x) => Math.abs(x - y))), `${who} at ${y.toFixed(0)}`).toBeLessThan(30);
    }
    // and it goes down as the finger does, without a jump
    for (let y = 1; y < 448; y++) {
      const step = above(y, size) - above(y - 1, size);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(1.6);
    }
  });
  it("shows whoever asks somebody who is still missing", () => {
    expect(targets({ id: "keep-hint" }, { tall: false, found: ["make"] })[0].who).toBe("keep");
    expect(targets({ id: "cell-again" }, { tall: false, found: ["make", "keep"] })[0].who).toBe("move");
  });
  it("knows what lies behind the glass, also before anybody is near", () => {
    for (const tall of [false, true]) {
      expect(behind("petal", { id: "petal-seek" }, { tall }).scene).toBe("carpet");
      expect(behind(null, { id: "cell-seek" }, { tall }).scene).toBe("cell");
      for (const who of ORDER) expect(behind(who, { id: "drop" }, { tall }).focus).toBe(THINGS[who].focus[tall ? "tall" : "wide"]);
    }
  });
});

describe("the knobs", () => {
  const settle = (n, id) => {
    begin(n, { id }, { id: "bet" }, { still: false });
    for (let i = 0; i < 300; i++) run(n, { id }, 1 / 60, 1 / 60, { still: false });
    return coloursOf(levelsOf(n.v));
  };
  it("make hardly anything of one helper alone, and deep pink of all three", () => {
    const pale = settle(clock(), "bet").intensity;
    for (const who of ORDER) {
      const { intensity } = settle(clock(), `one-${who}`);
      expect(intensity).toBeGreaterThan(pale);
      expect(intensity).toBeLessThan(pale + 12);
    }
    expect(settle(clock(), "all").intensity).toBeGreaterThan(90);
  });
  it("name the one that holds everything up", () => {
    const n = clock();
    settle(n, "one-make");
    n.on.move = 1;
    for (let i = 0; i < 300; i++) run(n, { id: "two" }, 1 / 60, 1 / 60, { still: false });
    expect(stuckAt(levelsOf(n.v))).toBe("keep");
    settle(n, "all");
    expect(stuckAt(levelsOf(n.v))).toBeNull();
  });
  it("count who is at work", () => {
    const n = clock();
    settle(n, "one-move");
    expect(crewOf(levelsOf(n.v), false)).toEqual({ make: "1 of 3 lines", keep: "1 of 3 helpers", move: "5 of 5 gates" });
  });
  it("change the second hand with every one of theirs", () => {
    const seen = ["blue-1", "blue-2", "blue-3", "blue-4", "black-2"].map((id) => settle(clock(), id).right);
    expect(new Set(seen).size).toBe(5);
    expect(seen[3].toLowerCase()).toBe(MIXED.blue.toLowerCase());
    expect(seen[4].toLowerCase()).toBe(MIXED.black.toLowerCase());
  });
  it("hang inside the picture", () => {
    for (const kind of ["tall", "low", "flat"]) for (const [k, [x, y]] of Object.entries(PLATES[kind])) for (const p of [x, y]) expect(p > 0.1 && p < 0.95, k).toBe(true);
    // on the smallest phones too no plate lies on another
    for (const list of Object.values(KNOBS)) {
      const at = list.map((k) => platesOf([320, 268], true)[k][1] * 268).sort((a, b) => a - b);
      at.slice(1).forEach((y, i) => expect(y - at[i]).toBeGreaterThan(58));
    }
    for (const k of Object.values(KNOBS).flat()) expect(PLATES.wide[k]).toHaveLength(2);
    for (const [size, tall] of [[[1536, 730], false], [[390, 448], true], [[320, 268], true], [[960, 650], false]]) {
      const { at: [x, y], r } = placeOf(size, tall);
      expect(x + r).toBeLessThan(size[0]);
      expect(y - r).toBeGreaterThan(40);
    }
  });
});

describe("the stage", () => {
  const beats = [...LINES.map((l) => l.id).filter((id) => !/^(end-|ask|filed|free)/.test(id)), "intro", "free-red", "free-blue", "free-black"].map((id) => [id, ORDER.find((who) => id === `${who}-1`)]).concat(["petal", ...ORDER].map((who) => ["into", who]), ORDER.map((who) => ["drop", who]));
  it("knows what to show in every beat, on every kind of screen", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) for (const t of [0, 0.5, 4]) {
      const st = stageAt({ id, who }, clock({ t, since: t, size: tall ? [390, 448] : [1536, 730] }), { tall });
      expect(st.tints, id).toHaveLength(4);
      for (const key of ["depth", "make", "keep", "move", "sap", "dawn"]) expect(Number.isFinite(st[key]), `${id} ${key}`).toBe(true);
    }
  });
  it("jumps nowhere from one frame to the next", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) {
      const n = clock({ size: tall ? [390, 448] : [1536, 730] }), beat = { id, who };
      begin(n, beat, { id: "x" }, { still: false });
      // whoever is with the second hand has turned up what comes before it
      if (actOf(id) !== "red") Object.assign(n.v, { make: 1, keep: 1, move: 1 });
      if (actOf(id) === "black") {
        Object.assign(n.v, { pigment: 1, sap: 1, clear: 1 });
        n.hand = 1;
      }
      let last = null;
      for (let i = 0; i < 420; i++) {
        run(n, beat, 1 / 60, 1 / 60, { still: false });
        n.t += 1 / 60;
        const st = stageAt(beat, n, { tall }), // (at the end one goes out through the round window, and what is in the cell is out of sight)
          cell = id === "end" ? [] : [st.depth * 4, st.make, st.keep, st.move, st.sap, st.packed ?? 0, Number(st.fork ?? 0)], all = [...cell, st.dawn, st.soft ?? 0, ...st.front];
        if (last) all.forEach((x, k) => expect(Math.abs(x - last[k]), `${id} ${tall} at ${n.t.toFixed(2)}: ${k}`).toBeLessThan(0.12));
        last = all;
      }
    }
  });
  it("hangs its labels in the cell, and marks who has been found", () => {
    expect(tagsAt({ id: "cell-again" }, false, ["keep"]).map((t) => t.name)).toEqual([THINGS.keep.way]);
    for (const [id] of beats) for (const tall of [false, true]) for (const tag of tagsAt({ id }, tall, ORDER)) {
      expect(tag.at.every(Number.isFinite), id).toBe(true);
      expect(tag.from).toBeLessThan(lasts(id));
    }
  });
  it("has a painting for every beat where nothing can be drawn", () => {
    for (const [id, who] of beats) {
      const f = plainAt({ id, who });
      if (f) expect(file(f), `${id}: ${f}`).toBe(true);
    }
  });
  it("shows in the round window the hand whose colour is being mixed", () => {
    expect(actOf("two")).toBe("red");
    expect(stageAt({ id: "blue-3" }, clock({ hand: 1, shown: 1, t: 3 }), { tall: false }).glass.hand).toBe(1);
    expect(stageAt({ id: "bet" }, clock({ shown: 1, t: 3 }), { tall: false }).glass.hand).toBe(0);
  });
});

describe("the told case", () => {
  it("is both of its stories, without what belonged to the old page", () => {
    expect(WATCH.chapters.map((c) => c.id)).toEqual(["roses", "petal", "cell", "make", "keep", "move", "together", "blue", "two", "more", "other", "rival", "shut", "black"]);
    expect(WATCH.length).toBeGreaterThan(100);
    for (const c of WATCH.chapters) {
      expect(c.words, c.id).toHaveLength(c.say.split(" ").length);
      for (const t of [c.from + 0.01, c.from + c.seconds - 0.01]) expect(WATCH.at(t, false).tints, c.id).toHaveLength(4);
    }
    for (const c of WATCH.chapters) expect(c.say).not.toMatch(/below|further down|slider/i);
  });
});
