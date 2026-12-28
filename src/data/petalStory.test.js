import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CHAPTERS, HIGH, LABELS as ONE, LENGTH, LOW, PLACES, STORY as PART_ONE, chapterAt, liveAt, storyAt } from "./petalStory";
import { LABELS as TWO, STORY as PART_TWO } from "./shinyStory";
import { STAGES, START, blueArm, pigment, roseColor, shinyBlue, shinyRed } from "./pigmentModel";
import { CellLife, MAKERS, PLATES, skinAt } from "../components/petal/cellLife";
import * as shaders from "../components/petal/shaders";
import voiceOne from "./petalVoice.json";
import voiceTwo from "./petalVoiceShiny.json";

const at = (id, late = 0) => CHAPTERS.find((c) => c.id === id).from + late;
const tell = (t, o = {}) => storyAt(t, { yours: START, right: "#c58a99", ...o });

describe("the case's own model of a rose's colour", () => {
  it("gives what the console always gave", () => {
    // worked out with the console's code as it was before the animation
    expect(pigment(START).intensity).toBe(44);
    expect(pigment(START).bottleneck.label).toBe("Vacuolar Transport");
    expect(roseColor(44)).toBe("#c78999");
    expect(roseColor(0)).toBe("#f6dde4");
    expect(roseColor(100)).toBe("#8c1f3a");
  });

  it("is held back by its weakest stage", () => {
    const one = pigment({ biosynthesis: 100, stabilization: 100, transport: 0 }).intensity;
    const all = pigment({ biosynthesis: 100, stabilization: 100, transport: 100 }).intensity;
    expect(one).toBeLessThan(25);
    expect(all).toBe(100);
  });

  it("makes blue only once the red is cleared, and black only out of blue", () => {
    expect(blueArm(96, 0, 100).color).toBe(roseColor(96));
    expect(shinyBlue(96, 0, 100, 100)).toBe(roseColor(96));
    expect(shinyRed(0)).toBe(roseColor(0));
  });
});

describe("the story", () => {
  it("knows its chapter at any second", () => {
    CHAPTERS.forEach((c, i) => expect(chapterAt(c.from)).toBe(i));
  });

  it("turns up one stage after another, each in its own chapter", () => {
    const [make, keep, move] = STAGES.map((s) => s.key);
    expect(tell(at("make", 0.5)).levels).toEqual({ [make]: LOW, [keep]: LOW, [move]: LOW });
    expect(tell(at("keep", 0.5)).levels).toEqual({ [make]: HIGH, [keep]: LOW, [move]: LOW });
    expect(tell(at("move", 0.5)).levels).toEqual({ [make]: HIGH, [keep]: HIGH, [move]: LOW });
    expect(tell(at("together", 0.5)).levels).toEqual({ [make]: HIGH, [keep]: HIGH, [move]: HIGH });
  });

  it("shows that one or two stages alone hardly colour the rose", () => {
    const [none, one, two, all] = ["make", "keep", "move", "together"].map((id) => tell(at(id, 0.5)).intensity);
    expect(two - none).toBeLessThan(25);
    expect(one).toBeLessThan(two);
    expect(all - two).toBeGreaterThan(50);
  });

  it("ends exactly where the visitor had left everything", () => {
    const end = tell(LENGTH);
    expect(end.levels).toEqual(START);
    expect(end.stage.depth).toBe(2);
    expect(end.stage.tints[1]).toBe(roseColor(44));
    expect(end.stage.tints[3]).toBe("#c58a99");
    const after = liveAt({ depth: 2, levels: START, left: roseColor(44), right: "#c58a99" });
    for (const key of ["make", "keep", "move", "sap", "depth"]) expect(end.stage[key], key).toBeCloseTo(after[key]);
    expect(end.stage.focus).toEqual(after.focus);
  });

  it("says out loud which part is theory", () => {
    expect(CHAPTERS.filter((c) => c.badge === "our theory").map((c) => c.id)).toEqual(["blue"]);
    expect(CHAPTERS.find((c) => c.id === "blue").say).toMatch(/our own theory/);
  });

  it("leaves the shiny one to part two, which has another way of doing it", () => {
    expect(CHAPTERS.find((c) => c.id === "shiny").say).toMatch(/part two/);
  });
});

// What holds for either part.
const BEFORE = { ...START, delphinidin: 0, decomposition: 0, flavone: 0 };
describe.each([["part one", PART_ONE, voiceOne, ONE], ["part two", PART_TWO, voiceTwo, TWO]])("%s", (_, story, recording, LABELS) => {
  const { chapters: CHAPTERS, length: LENGTH } = story;
  const tell = (t, o = {}) => story.at(t, { yours: BEFORE, left: "#c78999", right: "#c58a99", ...o });

  it("follows on without gaps, and lasts about a minute", () => {
    CHAPTERS.forEach((c, i) => expect(c.from).toBeCloseTo(i ? CHAPTERS[i - 1].from + CHAPTERS[i - 1].seconds : 0));
    expect(LENGTH).toBeCloseTo(CHAPTERS.reduce((sum, c) => sum + c.seconds, 0));
    expect(LENGTH).toBeGreaterThan(55);
    expect(LENGTH).toBeLessThan(85);
    CHAPTERS.forEach((c, i) => {
      expect(tell(c.from).chapter).toBe(i);
      expect(c.still).toBeLessThanOrEqual(c.seconds);
    });
  });

  it("gives everybody time to read, also in a language that is not their own", () => {
    // three words in a second, and a second to look
    for (const c of CHAPTERS.slice(0, -1)) expect(c.seconds, c.id).toBeGreaterThanOrEqual(c.say.split(" ").length / 3 + 1);
  });

  it("does not keep anybody waiting once a sentence is said", () => {
    // a second between two chapters is enough, unless the picture still has something to show
    const shows = { move: 2.8, together: 4.3, more: 2.8, shut: 1.8, yours: 3 };
    for (const c of CHAPTERS) expect(c.seconds - recording.words[c.id].at(-1), c.id).toBeLessThan((shows[c.id] ?? 1.3) + 0.6);
  });

  it("moves without a jump from one moment to the next", () => {
    for (const tall of [false, true]) {
      let was = tell(0, { tall }).stage;
      for (let t = 0.05; t < LENGTH; t += 0.05) {
        const is = tell(t, { tall }).stage;
        expect(Math.abs(is.depth - was.depth), `depth at ${t.toFixed(2)}`).toBeLessThan(0.05);
        for (const k of ["u", "v", "zoom"]) expect(Math.abs(is.focus[k] - was.focus[k]), `${k} at ${t.toFixed(2)}`).toBeLessThan(0.03);
        // from one hand to the other everything may change, as long as nobody is inside
        if (is.hand !== was.hand) expect(is.depth, "changing hands").toBe(0);
        else for (const k of ["make", "keep", "move", "sap", "packed", "rival", "dawn"]) if (k in is) expect(Math.abs(is[k] - was[k]), `${k} at ${t.toFixed(2)}`).toBeLessThan(0.06);
        was = is;
      }
    }
  });

  it("labels only what its chapter shows", () => {
    for (const shape of ["wide", "tall"]) {
      for (const [id, list] of Object.entries(LABELS[shape])) {
        const c = CHAPTERS.find((x) => x.id === id);
        expect(story.round).toContain(id);
        expect(story.labels({ shape, chapter: id })).toBe(list);
        expect(list.length).toBeLessThanOrEqual(3);
        for (const [, , , from, to] of list) {
          expect(from).toBeLessThan(to);
          expect(to).toBeLessThanOrEqual(c.seconds + 0.5);
        }
      }
      expect(PLACES[shape].length).toBeLessThanOrEqual(3);
    }
  });

  it("says on the stage where it is held up, and nowhere else", () => {
    const names = (values) => story.labels({ shape: "wide", chapter: null, values }).filter((l) => l[5]).map((l) => l[0]);
    expect(names(BEFORE)).toHaveLength(1);
    expect(names({ biosynthesis: 100, stabilization: 100, transport: 100, delphinidin: 100, decomposition: 100, flavone: 100 })).toEqual([]);
  });

  it("has its voice say what the captions say now", () => {
    // changed a word? node scripts/record-voice.mjs <folder of the voice tool> <pigment | shiny>
    for (const c of CHAPTERS) expect(recording.said[c.id], c.id).toBe([c.aloud, c.say].filter(Boolean).join(" "));
    expect(Object.keys(recording.said)).toHaveLength(CHAPTERS.length);
  });

  it("has a moment for every word, one after another", () => {
    for (const c of CHAPTERS) {
      const times = recording.words[c.id];
      expect(times, c.id).toHaveLength(c.say.split(" ").length);
      times.forEach((t, i) => i && expect(t, `${c.id}, word ${i + 1}`).toBeGreaterThan(times[i - 1]));
    }
  });

  it("lets the picture begin, and is done before the next chapter", () => {
    for (const c of CHAPTERS) {
      expect(recording.words[c.id][0], c.id).toBeGreaterThan(0.3);
      expect(recording.words[c.id].at(-1) + 1, c.id).toBeLessThan(c.seconds);
    }
  });

  it("is a recording of the whole story, and light enough for a phone", () => {
    // 56 kilobits a second, all the way through
    const size = readFileSync(new URL(`../../public/${story.voice}.mp3`, import.meta.url)).length, seconds = (size * 8) / 56000;
    expect(seconds).toBeGreaterThan(LENGTH - 0.5);
    expect(seconds).toBeLessThan(LENGTH + 1.5);
    expect(size).toBeLessThan(900e3);
  });
});

describe("the life inside the cell", () => {
  // what comes through the gates in a second, once everything has got going
  function through(levels, plate = "wide", scale = 1) {
    const life = new CellLife({ plate, scale });
    for (let i = 0; i < 30 * 12; i++) life.step(1 / 30, levels);
    const was = { ...life.count };
    for (let i = 0; i < 30 * 12; i++) life.step(1 / 30, levels);
    const each = (k) => (life.count[k] - was[k]) / 12;
    return { life, made: each("made"), lost: each("lost"), kept: each("kept"), moved: each("moved") };
  }
  const up = 0.96, low = 0.18;

  for (const [plate, scale] of [["wide", 1], ["tall", 1.55]]) {
    it(`lets pigment in only when all three stages are up (${plate})`, () => {
      const none = through({ make: low, keep: low, move: low }, plate, scale), one = through({ make: up, keep: low, move: low }, plate, scale);
      const two = through({ make: up, keep: up, move: low }, plate, scale), all = through({ make: up, keep: up, move: up }, plate, scale);
      expect(one.lost).toBeGreaterThan(one.made * 0.5); // made, and falls apart
      expect(two.lost).toBeLessThan(two.made * 0.1); // kept,
      expect(two.moved).toBeLessThan(two.made * 0.45); // but waiting outside
      expect(all.moved).toBeGreaterThan(all.made * 0.8);
      expect(all.moved).toBeGreaterThan(3 * Math.max(none.moved, one.moved, two.moved) * 0.9);
    });

    it(`keeps everything inside the picture, and the crowd within bounds (${plate})`, () => {
      const { life } = through({ make: 1, keep: 1, move: 0 }, plate, scale);
      expect(life.pieces.length).toBeLessThan(110);
      for (const p of life.pieces) {
        expect(Number.isFinite(p.u + p.v)).toBe(true);
        expect(p.v).toBeGreaterThan(-0.05);
        expect(p.v).toBeLessThan(1.05);
        if (p.state === "held") expect(p.u).toBeLessThan(skinAt(PLATES[plate].skin, p.v, life.time) + 0.02);
      }
    });
  }

  it("does the same thing every time", () => {
    const [a, b] = [1, 2].map(() => through({ make: 0.7, keep: 0.5, move: 0.4 }).life);
    expect(a.pieces.map((p) => [p.u, p.v])).toEqual(b.pieces.map((p) => [p.u, p.v]));
  });

  it("builds a pigment ring by ring, and colours it last", () => {
    const life = new CellLife();
    for (let i = 0; i < 400; i++) {
      life.step(1 / 30, { make: 0.5, keep: 0.5, move: 0.5 });
      for (const p of life.pieces) {
        if (p.state !== "track") continue;
        if (p.s < MAKERS[0]) expect(p.rings[1]).toBe(0);
        if (p.s < MAKERS[1]) expect(p.rings[2]).toBe(0);
        if (p.s < MAKERS[2]) expect(p.lit).toBe(0);
        expect(p.sugar).toBe(0);
      }
    }
  });

  it("draws the skin of the vacuole along the same line as it reckons with", () => {
    // the formula stands twice, once for the graphics card
    const glsl = shaders.CELL.match(/float skin\(float v\) \{ return (.+?); \}/)[1];
    const js = readFileSync(new URL("../components/petal/cellLife.js", import.meta.url), "utf8").match(/return (base \+ bulge.+?);/)[1];
    const same = (s) => s.replaceAll("uSkin.x", "base").replaceAll("uSkin.y", "bulge").replaceAll("uTime", "t").replaceAll("Math.", "").replace(/(\d)\.(?!\d)/g, "$1").replace(/(?<!\d)\./g, "0.").replaceAll(" ", "");
    expect(same(glsl)).toBe(same(js));
  });
});
