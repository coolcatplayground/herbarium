import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUESSES, INSECTS, ORDER, ROOM, SPOTS, TRIAL, WATCH, around, farFrom, lasts, line, placeOf, plainAt, stageAt, standing, tagsAt, trialLine } from "./poisonRoom";
import { LINES } from "./poisonRoomLines";
import spoken from "./poisonRoomVoice.json";
import { STRATEGIES } from "./poisonWays";
import { COMPANIONS } from "./companions";
import { row, seat } from "../components/poison/places";

const file = (f) => existsSync(new URL(`../../public/${f}`, import.meta.url));

describe("what is said", () => {
  it("was recorded word for word as it stands now", () => {
    for (const { id, say } of LINES) {
      expect(spoken.lines[id]?.said, id).toBe(say);
      expect(spoken.lines[id].words, id).toHaveLength(say.split(" ").length);
    }
    expect(Object.keys(spoken.lines).sort()).toEqual(LINES.map((l) => l.id).sort());
  });
  it("lies in the recording one line after the other, with silence between them", () => {
    const all = LINES.map((l) => spoken.lines[l.id]);
    all.slice(1).forEach((l, i) => expect(l.from - all[i].to).toBeGreaterThan(0.6));
    for (const l of all) {
      expect(l.words[0]).toBeGreaterThanOrEqual(0);
      l.words.slice(1).forEach((t, i) => expect(t).toBeGreaterThanOrEqual(l.words[i]));
      expect(l.words.at(-1)).toBeLessThan(l.to - l.from);
    }
  });
  it("is short enough for the smallest slip of paper", () => {
    for (const { id, say } of LINES) expect(say.length, id).toBeLessThan(118);
  });
  it("calls it hemolymph or nothing, for insects have no blood", () => {
    for (const { say } of LINES) expect(say).not.toMatch(/\bblood\b/i);
  });
});

describe("the case", () => {
  it("has a way, a guess and a page of the file for each of the three", () => {
    expect(GUESSES.map((g) => g.who).sort()).toEqual([...ORDER].sort());
    for (const who of ORDER) {
      const it_ = INSECTS[who];
      for (const n of ["seek", "hint", "1"]) expect(line(`${who}-${n}`).say, `${who}-${n}`).toBeTruthy();
      expect(STRATEGIES.map((s) => s.key)).toContain(it_.strategy);
      // the Pokémon on the slides are those of the case's own text
      const { examples } = STRATEGIES.find((s) => s.key === it_.strategy);
      expect(it_.pokemon).toEqual(examples.map((e) => e.pokemonName));
      for (const name of it_.pokemon) expect(COMPANIONS[name]).toBeGreaterThan(0);
      for (const f of [`room/found-${who}.webp`]) expect(file(f), f).toBe(true);
    }
    for (const g of GUESSES) expect(file(`room/way-${g.key}.webp`)).toBe(true);
    for (const g of GUESSES) expect(line(`end-${g.key}`).say).toBeTruthy();
    for (const f of [ROOM.voice, WATCH.voice, "room/lens.webp", "room/slide.webp", "room/folder.webp"]) expect(file(f), f).toBe(true);
  });
  it("shows the right place to whoever asks for it, and only there", () => {
    for (const tall of [false, true]) for (const who of ORDER) {
      expect(farFrom(who, placeOf(who, tall), tall)).toBeLessThan(1);
      const { x, y, w } = seat(who, tall), k = w / 1536, spot = SPOTS[who];
      expect(farFrom(who, [x + (spot[0] - 768) * k, y + (spot[1] - 512) * k], tall)).toBeLessThan(60 * k);
      expect(farFrom(who, [x - 700 * k, y + 480 * k], tall)).toBeGreaterThan(200 * k);
    }
  });
  it("keeps three insects apart, and inside the picture, however wide it is", () => {
    for (const aspect of [1.4, 1.48, 1.8, 2.1, 2.6]) {
      const at = ORDER.map((who) => row(who, false, aspect)), half = 512 * aspect;
      expect(at[0].x - at[0].w / 2).toBeGreaterThan(768 - half);
      expect(at[2].x + at[2].w / 2).toBeLessThan(768 + half);
      expect(at[1].x - at[0].x).toBeGreaterThan(at[0].w * 0.9);
    }
  });
  it("says between two places what comes, or what was", () => {
    for (const who of ORDER) for (const id of ["come", "into", "drop"]) expect(line(around({ id, who })).say).toBeTruthy();
  });
});

describe("the trial", () => {
  const near = (list, a, b) => list.filter((t) => t >= a && t < b).length / (b - a);
  it("gives the bee at first what four enzymes can do, and then twice as much", () => {
    const { bee } = TRIAL.born;
    expect(near(bee, 2, TRIAL.more - 1)).toBeCloseTo(1 / 0.75, 0);
    expect(near(bee, TRIAL.more + 0.1, TRIAL.more + 9)).toBeGreaterThan(1.8 * near(bee, 2, TRIAL.more - 1));
  });
  it("fills the ten pockets before it says that they are full", () => {
    expect(TRIAL.born.worm.filter((t) => t + 2.6 <= TRIAL.limit)).toHaveLength(10);
    expect(standing("worm", TRIAL.limit - 0.1)).toMatch(/stores/);
    expect(standing("worm", TRIAL.limit + 0.1)).toMatch(/full/);
  });
  it("speaks of each moment when it has come", () => {
    expect(TRIAL.starts["try-2"]).toBeGreaterThanOrEqual(TRIAL.limit);
    expect(TRIAL.more).toBeGreaterThanOrEqual(TRIAL.starts["try-3"]);
    expect(trialLine(0)).toBe("try-1");
    expect(trialLine(TRIAL.end)).toBe("try-4");
    for (const id of Object.keys(TRIAL.starts)) expect(lasts(id)).toBeGreaterThan(2);
  });
  it("never says of the bug that anything was too much", () => {
    for (let t = 0; t < TRIAL.end; t += 0.5) expect(standing("bug", t)).not.toMatch(/full|busy|rest/);
  });
});

describe("the stage", () => {
  const n = (t, more) => ({ t, since: t, clock: 5 + t, trial: 0, lift: { bee: 0, bug: 0, worm: 0 }, glass: null, usual: [5, 6, Infinity], ...more });
  const beats = [["intro"], ["open"], ["guess"], ["kept"], ["pick"], ["again"], ["bet"], ["try-1"], ["try-4"], ["right"], ["wrong"], ...ORDER.flatMap((who) => ["come", `${who}-seek`, `${who}-hint`, "into", `${who}-1`, "drop"].map((id) => [id, who])), ["bee-2", "bee"], ["bug-2", "bug"], ["bug-3", "bug"], ["worm-2", "worm"]];
  it("knows what to show in every beat, on every kind of screen", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) for (const t of [0, 0.4, 3]) {
      const st = stageAt({ id, who }, n(t), { tall });
      expect(st.place[0], id).toBeTruthy();
      expect(st.room, id).toBe(true);
      for (const x of [st.soft, st.push ?? 1]) expect(Number.isFinite(x), id).toBe(true);
    }
  });
  it("has a painting for every beat where nothing can be drawn", () => {
    for (const [id, who] of beats) {
      const f = plainAt({ id, who });
      if (f) expect(file(f), `${id}: ${f}`).toBe(true);
    }
  });
  it("opens the three windows without a gap", () => {
    for (const tall of [false, true]) {
      const { panes } = stageAt({ id: "bet" }, n(3), { tall });
      expect(panes[0].from).toBeCloseTo(0);
      expect(panes[1].from).toBeCloseTo(panes[0].to);
      expect(panes[2].from).toBeCloseTo(panes[1].to);
      expect(panes[2].to).toBeCloseTo(1);
    }
  });
  it("hangs its labels on scenes that are in sight", () => {
    for (const [id, who] of beats) for (const tall of [false, true]) for (const tag of tagsAt({ id, who }, tall)) {
      expect(stageAt({ id, who }, n(4), { tall }).place).toContain(tag.scene);
      expect(tag.from).toBeLessThan(lasts(id));
    }
  });
});
