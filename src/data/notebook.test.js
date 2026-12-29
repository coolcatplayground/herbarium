import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { SPECIMENS } from "./collection";
import { HABITATS } from "./habitatMap";
import { INK, MARKS, tinted } from "./marks";
import { PAGE, addressOf, clueFor, findOpening, habitatOf, leafOf, openings, roomCompletedBy, shelveSpecimens, tally } from "./notebookLeaves";
import { parseHabitatOverrides } from "./habitatOverridesLoader";
import { parseFieldNotes } from "./fieldNotesLoader";
import { getSpecimenNote } from "./specimenNote";
import { ROOMS } from "./floorPlan";
import { SECURITY, STAFF } from "./staff";

const pub = (p) => new URL(`../../public/${p}`, import.meta.url);
const read = (p) => readFileSync(pub(p), "utf8").replace(/\r\n?/g, "\n");
const overrides = parseHabitatOverrides(read("habitat-overrides.txt"));
const notes = parseFieldNotes(read("field-notes.txt"));
const shelves = shelveSpecimens(overrides);

const box = () => {
  const held = new Map();
  return { held, getItem: (k) => held.get(k) ?? null, setItem: (k, v) => held.set(k, String(v)), removeItem: (k) => held.delete(k) };
};
// A fresh copy of the module is a fresh visit.
const visit = async (localStorage) => {
  vi.resetModules();
  vi.stubGlobal("window", { localStorage, addEventListener() {}, removeEventListener() {} });
  return import("./notebook");
};
const KEY = "cc-herbarium-notebook";

describe("what the notebook remembers", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives a stamp once, and keeps the day it was first given", async () => {
    const store = box();
    const { stampSpecimen } = await visit(store);
    expect(stampSpecimen("lotad", "2026-12-28")).toBe(true);
    expect(stampSpecimen("lotad", "2027-01-05")).toBe(false);
    expect(JSON.parse(store.getItem(KEY)).seen).toEqual({ lotad: "2026-12-28" });
  });

  it("is still there on the next visit", async () => {
    const store = box();
    (await visit(store)).stampSpecimen("lotad", "2026-12-28");
    expect((await visit(store)).stampSpecimen("lotad", "2027-01-05")).toBe(false);
  });

  it("does not lose what another tab has written meanwhile", async () => {
    const store = box();
    const here = await visit(store);
    here.stampSpecimen("lotad", "2026-12-28");
    store.setItem(KEY, JSON.stringify({ v: 1, seen: { lotad: "2026-12-28", oddish: "2026-12-28" } }));
    here.stampSpecimen("gloom", "2026-12-29");
    expect(Object.keys(JSON.parse(store.getItem(KEY)).seen)).toEqual(["lotad", "oddish", "gloom"]);
  });

  it("starts again without a trace when asked to", async () => {
    const store = box();
    const { stampSpecimen, startNewNotebook } = await visit(store);
    stampSpecimen("lotad");
    startNewNotebook();
    expect(store.held.size).toBe(0);
    expect(stampSpecimen("lotad")).toBe(true);
  });

  it("works for the visit in a browser that keeps nothing, and says so", async () => {
    const full = { ...box(), setItem() { throw new Error("quota"); } };
    for (const blocked of [full, { get getItem() { throw new Error("blocked"); } }]) {
      const { stampSpecimen, isKept } = await visit(blocked);
      expect(stampSpecimen("lotad")).toBe(true);
      expect(stampSpecimen("lotad")).toBe(false);
      expect(isKept()).toBe(false);
    }
  });

  it("reads only names and days, whatever somebody has scribbled in it", async () => {
    const { parseNotebook } = await visit(box());
    for (const text of [null, "", "{half", "7", "[]", '{"seen":7}', '{"seen":{"lotad":"yesterday","<b>":"2026-12-28","oddish":5}}']) expect(parseNotebook(text).seen, text).toEqual({});
    expect(parseNotebook('{"v":1,"seen":{"lotad":"2026-12-28","oddish":"2026-13-01"}}').seen).toEqual({ lotad: "2026-12-28" });
  });

  it("goes by the visitor's calendar and writes the day out in words", async () => {
    const { today, dayInWords } = await visit(box());
    expect(today(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(dayInWords("2026-12-05")).toBe("5 December 2026");
    expect(dayInWords("2026-09-30", true)).toBe("30 Sep 2026");
  });
});

describe("the leaves", () => {
  it("have one place for every specimen, in the room it is filed in", () => {
    expect(shelves).toHaveLength(HABITATS.length);
    const placed = shelves.flatMap((s) => s.specimens.map((q) => q.name));
    expect(placed.sort()).toEqual(SPECIMENS.map((s) => s.name).sort());
    // moved by hand, against its type
    expect(habitatOf(SPECIMENS.find((s) => s.name === "cacnea"), overrides).name).toBe("Nocturnal-Function Flora");
  });

  it("never put a specimen where nobody could find it", () => {
    const lost = { oddish: { name: "The Broom Cupboard", description: "?" } };
    expect(habitatOf(SPECIMENS.find((s) => s.name === "oddish"), lost).key).toBe("poison");
  });

  it("hold no more than a page takes, and leave nobody out", () => {
    const flat = openings(shelves, true);
    const seen = flat.flatMap((o) => o.pages?.flat() ?? []).map((s) => s.name);
    expect(new Set(seen).size).toBe(SPECIMENS.length);
    expect(seen).toHaveLength(SPECIMENS.length);
    for (const o of flat) for (const p of o.pages ?? []) expect(p.length, o.id).toBeLessThanOrEqual(PAGE);
    // a phone turns one leaf to a habitat; the contents, the cats and the last page are extra
    expect(openings(shelves, false)).toHaveLength(HABITATS.length + 3);
  });

  it("are found again by their address, and a wrong one opens at the contents", () => {
    for (const wide of [true, false]) {
      const all = openings(shelves, wide);
      all.forEach((o, i) => {
        const params = new URLSearchParams(addressOf(o));
        expect(findOpening(all, params.get("leaf"), params.get("sheet")), o.id).toBe(i);
      });
      for (const [leaf, sheet] of [[null, null], ["nope", null], ["nope", "2"], ["contents", null]]) expect(findOpening(all, leaf, sheet)).toBe(0);
      // overleaf, on a screen that has no overleaf or for a room that needs none
      const water = all.findIndex((o) => o.id === "wetland-and-aquatic");
      expect(findOpening(all, "wetland-and-aquatic", "2")).toBe(water);
    }
    const phone = openings(shelves, false);
    expect(phone[findOpening(phone, "mesophytic-and-unspecialized-flora", "2")].habitat.key).toBe("none");
  });

  it("know when a room is complete, and by whose stamp", () => {
    const { habitat, specimens } = shelves.find((s) => s.habitat.key === "water");
    const all = Object.fromEntries(specimens.map((s, i) => [s.name, `2026-12-2${i}`]));
    const { [specimens[0].name]: _, ...most } = all;
    expect(tally(specimens, {})).toEqual({ held: 4, found: 0, complete: false, first: null, last: null });
    expect(tally(specimens, most)).toMatchObject({ found: 3, complete: false });
    expect(tally(specimens, all)).toEqual({ held: 4, found: 4, complete: true, first: "2026-12-20", last: "2026-12-23" });
    expect(roomCompletedBy(specimens[1].name, shelves, most)).toBeNull();
    expect(roomCompletedBy(specimens[1].name, shelves, all)).toBe(habitat);
    expect(leafOf(specimens[0].name, shelves)).toBe("/notebook?leaf=wetland-and-aquatic");
  });

  it("have a clue for every empty place, short enough to pencil in", () => {
    for (const s of SPECIMENS) {
      const clue = clueFor(getSpecimenNote(s.name, s.id, notes));
      expect(clue, s.name).toBeTruthy();
      expect(clue.length, `${s.name}: ${clue}`).toBeLessThanOrEqual(50);
      expect(clue, s.name).not.toMatch(/[()]|^N\/A/i);
      // the plant is the clue, so it must not give the name away
      expect(clue.toLowerCase()).not.toContain(s.species.split("-")[0]);
    }
    expect(clueFor({ curated: true, plantAnalogue: "Giant Rafflesia / Titan arum" })).toBe("Giant Rafflesia");
    expect(clueFor({ curated: true, plantAnalogue: "N/A \u2014 mechanical/plant hybrid" })).toBe("mechanical/plant hybrid");
    expect(clueFor({ curated: false, plantAnalogue: "Hardy perennial groundcover" })).toBeNull();
  });
});

describe("the ink", () => {
  const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const light = (hex) => [1, 3, 5].reduce((n, i, k) => n + channel(parseInt(hex.slice(i, i + 2), 16) / 255) * [0.2126, 0.7152, 0.0722][k], 0);

  it("is mixed for every habitat, and can be read on the paper", () => {
    expect([...MARKS].sort()).toEqual(HABITATS.map((h) => h.key).sort());
    for (const [key, ink] of Object.entries(INK)) expect((light("#fbf5e6") + 0.05) / (light(ink) + 0.05), key).toBeGreaterThan(5);
    expect(tinted("water", 0)).toBe("rgb(251, 246, 233)");
  });

  it("has a stamp to go with it", () => {
    for (const f of [...MARKS, "small"]) expect(existsSync(pub(`notebook/marks/${f}.webp`)), f).toBe(true);
    for (const f of ["shut", "corner", "tape", "ribbon", "leather"]) expect(existsSync(pub(`notebook/${f}.webp`)), f).toBe(true);
  });
});

describe("the staff", () => {
  it("each have a photograph, a face and two moments at their post", () => {
    for (const { id } of STAFF) for (const f of [`staff/${id}.webp`, `staff/${id}.avif`, `staff/${id}-face.webp`, `map/${id}-1.webp`, `map/${id}-2.webp`]) expect(existsSync(pub(f)), f).toBe(true);
    for (const f of [`staff/${SECURITY.id}.webp`, `staff/${SECURITY.id}.avif`]) expect(existsSync(pub(f)), f).toBe(true);
  });

  it("stand in the room they work in, out of the way of the cat who walks", () => {
    const outline = (shape) => (shape.match(/[MHV][^MHVZ]*/g) ?? []).reduce((b, c) => {
      const n = c.slice(1).trim().split(/[ ,]+/).map(Number);
      if (c[0] !== "V") b.x.push(n[0]);
      if (c[0] !== "H") b.y.push(n.at(-1));
      return b;
    }, { x: [], y: [] });
    for (const { id, room, at } of STAFF) {
      const { x, y } = outline(ROOMS[room].shape);
      expect(at[0] > Math.min(...x) && at[0] < Math.max(...x) && at[1] > Math.min(...y) && at[1] < Math.max(...y), id).toBe(true);
      expect(Math.hypot(at[0] - ROOMS[room].at[0], at[1] - ROOMS[room].at[1]), id).toBeGreaterThan(90);
    }
  });
});
