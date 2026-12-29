import { describe, expect, it } from "vitest";
import { SOURCES, CHAPTERS, LENGTH, READY, STORY, inkColor, start, storyAt } from "./shinyStory";
import { NEAR_BLACK, START, shinyBlue, shinyRed } from "./pigmentModel";
import { CellLife, PLATES } from "../components/petal/cellLife";

const BEFORE = { ...START, delphinidin: 0, ph: 0, decomposition: 0, flavone: 0 };
const tell = (t, o = {}) => storyAt(t, { yours: BEFORE, left: "#c78999", right: "#c58a99", ...o });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const apart = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i]));
const during = (id, look) => {
  const c = CHAPTERS.find((x) => x.id === id);
  for (let t = c.from + 0.05; t < c.from + c.seconds; t += 0.1) look(tell(t), t - c.from);
};
// the colour the sap has settled on, as the shader works it out
const sap = (st) => inkColor(Math.min(st.sap, 1) + Math.max(0, st.sap - 1) * st.packed, st);

describe("the two roads to a dark hand", () => {
  it("makes more of everything for the purple one", () => {
    const from = tell(start.more + 4).stage, to = tell(start.more + 9.5).stage;
    expect(to.hand).toBe("left");
    expect(to.fork).toBe(false);
    expect(to.make).toBeGreaterThan(from.make * 1.6);
    // 1400 micrograms against 800
    expect(to.sap / from.sap).toBeCloseTo(1.75);
  });

  it("makes nothing faster for the black one: only the rival line is shut", () => {
    const pace = tell(start.rival).stage.make;
    for (const id of ["rival", "shut"]) {
      during(id, ({ stage }) => {
        expect(stage.hand).toBe("right");
        expect([stage.make, stage.keep, stage.move]).toEqual([pace, 0.98, 0.98]);
      });
    }
    during("rival", ({ stage }) => expect(stage.rival).toBe(1));
    expect(tell(start.shut + 10).stage.rival).toBe(0);
  });

  it("lets the sap darken after the line was shut, not before", () => {
    during("shut", ({ stage }) => stage.rival > 0.02 && expect(stage.sap).toBeLessThan(1));
  });

  it("arrives at the colours the console gives the two hands", () => {
    expect(apart(sap(tell(start.more + 10).stage), shinyRed(96))).toBeLessThan(40);
    expect(apart(sap(tell(start.shut + 10.4).stage), NEAR_BLACK)).toBeLessThan(12);
    const { tints, front } = tell(start.yours - 0.1).stage;
    expect([tints[1], tints[3]]).toEqual([shinyRed(96), shinyBlue(96, 100, 100, 100, 100)]);
    expect(front).toEqual([1, 1]);
  });

  it("says which is theory, and which was seen in real flowers", () => {
    expect(Object.fromEntries(CHAPTERS.filter((c) => c.badge).map((c) => [c.id, c.badge]))).toEqual({ other: "our theory", rival: "seen in dahlias", shut: "seen in dahlias" });
  });
});

describe("handing the slider over", () => {
  it("leaves everything turned up that the last slider needs, and that one as it was", () => {
    const end = tell(LENGTH);
    expect(STORY.leaves(BEFORE)).toEqual({ ...READY, flavone: 0 });
    expect(end.levels).toEqual(STORY.leaves(BEFORE));
    expect(STORY.leaves({ ...BEFORE, flavone: 70 }).flavone).toBe(70);
    expect(end.stage.depth).toBe(2);
  });

  it("goes on where the story stopped", () => {
    for (const flavone of [0, 60, 100]) {
      const yours = { ...BEFORE, flavone }, end = storyAt(LENGTH, { yours, left: "#5e2140", right: "#231d2c" }).stage;
      const after = STORY.live({ depth: 2, values: STORY.leaves(yours), left: "#5e2140", right: "#231d2c" });
      expect(after.rival).toBeCloseTo(end.rival);
      expect(apart(sap(after), sap(end)), `the sap with the slider at ${flavone}`).toBeLessThan(25);
      expect(after.focus).toEqual(end.focus);
    }
  });

  it("gives the sap the colour the console gives the right hand, wherever the sliders are", () => {
    let worst = 0;
    for (const up of [0, 44, 80, 96, 100])
      for (const delphinidin of [0, 50, 100])
        for (const [ph, decomposition] of [[0, 0], [0, 100], [50, 50], [100, 0], [100, 100]])
          for (const flavone of [0, 50, 100]) {
            const levels = { biosynthesis: up, stabilization: up, transport: up, delphinidin, ph, decomposition, flavone };
            const st = STORY.live({ depth: 2, values: levels, left: "#c78999", right: "#c78999" }), hand = shinyBlue(up, delphinidin, ph, decomposition, flavone);
            worst = Math.max(worst, apart(sap(st), hand));
            expect(apart(sap(st), hand), JSON.stringify(levels)).toBeLessThan(45);
          }
    expect(worst).toBeGreaterThan(0);
  });

  it("explains why nothing happens while the blue theory is still down", () => {
    expect(STORY.hint({ view: "cell", told: true, drawn: true, values: BEFORE })[1]).toMatch(/blue theory above has to be turned up first/);
    expect(STORY.reading(BEFORE).note).toBe("Right hand: still pink");
    expect(STORY.reading({ ...READY, flavone: 100 }).note).toBe("Right hand: almost black");
  });
});

describe("the rival line inside the cell", () => {
  const LEVELS = { make: 0.62, keep: 0.98, move: 0.98 };
  function run(rival, plate, scale, each = () => {}) {
    const life = new CellLife({ plate, scale }), go = (s) => {
      for (let i = 0; i < 30 * s; i++) {
        life.step(1 / 30, { ...LEVELS, rival });
        each(life);
      }
    };
    go(12);
    const was = { ...life.count };
    go(24);
    return Object.fromEntries(Object.keys(was).map((k) => [k, (life.count[k] - was[k]) / 24]));
  }

  for (const [plate, scale] of [["wide", 1], ["tall", 1.55]]) {
    it(`takes half-made pieces away from the pigment (${plate})`, () => {
      const open = run(1, plate, scale), shut = run(0, plate, scale);
      expect(shut.made).toBeCloseTo(open.made); // not one more is begun
      expect(open.taken).toBeGreaterThan(open.made * 0.4);
      expect(shut.taken).toBe(0);
      expect(shut.moved).toBeGreaterThan(open.moved * 1.8);
    });

    it(`sends what it makes off in plain sight (${plate})`, () => {
      let seen = 0;
      run(1, plate, scale, (life) => {
        for (const p of life.pieces) {
          if (p.state !== "taken") continue;
          expect(p.lit).toBe(0); // it never takes on a colour
          if (p.p < 0.8 || p.p > 3.4) continue;
          seen++;
          const [u, v] = PLATES[plate].away, r = life.rivals[p.track];
          expect(Math.abs(p.v - r.v), `${p.p.toFixed(1)} s after the fork`).toBeLessThan(0.1 + Math.abs(v) * 3);
          expect(p.u).toBeGreaterThan(r.u);
          expect(p.u).toBeLessThan(r.u + u * 4);
        }
      });
      expect(seen).toBeGreaterThan(1000);
    });
  }

  it("is not there at all in part one", () => {
    const life = new CellLife();
    for (let i = 0; i < 600; i++) life.step(1 / 30, LEVELS);
    expect(life.count.taken).toBe(0);
    expect(life.pieces.some((p) => p.plain)).toBe(false);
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
