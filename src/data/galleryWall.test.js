import { describe, expect, it } from "vitest";
import { SPECIMENS } from "./collection";
import { chooseFrom, hangWall, standingBeside } from "./galleryWall";
import { movedAlong } from "./galleryPlace";

const wall = hangWall({ notes: {}, overrides: {} });
const names = (row) => row.map((s) => s.name);

describe("walking along the wall", () => {
  it("passes every specimen once, in the order the Gallery hangs them", () => {
    const seen = [];
    let s = wall[0];
    while (s) {
      seen.push(s.name);
      s = standingBeside(s.name, wall, null).next;
    }
    expect(seen).toEqual(names(SPECIMENS));
  });

  it("leads back the way it came", () => {
    for (const s of wall.slice(1)) {
      const { previous } = standingBeside(s.name, wall, null);
      expect(standingBeside(previous.name, wall, null).next.name).toBe(s.name);
    }
  });

  it("stops at both ends", () => {
    expect(standingBeside(wall[0].name, wall, null)).toMatchObject({ at: 1, of: wall.length, previous: null, among: null });
    expect(standingBeside(wall.at(-1).name, wall, null)).toMatchObject({ at: wall.length, next: null });
  });

  it("follows the search and the habitat they had chosen, and says so", () => {
    const row = chooseFrom(wall, "poison", "all");
    const b = standingBeside(row[1].name, wall, { query: " poison ", room: "all" });
    expect(b).toMatchObject({ at: 2, of: row.length, among: "\u201cpoison\u201d", onTheirWall: true });
    expect([b.previous.name, b.next.name]).toEqual([row[0].name, row[2].name]);

    const room = row[0].habitat.name;
    expect(standingBeside(row[0].name, wall, { query: "", room }).among).toBe(room);
    expect(standingBeside(row[0].name, wall, { query: "poison", room }).among).toBe(`\u201cpoison\u201d in ${room}`);
  });

  it("walks the whole wall from a specimen the search does not hold", () => {
    const row = names(chooseFrom(wall, "poison", "all"));
    const outside = wall.find((s) => !row.includes(s.name));
    expect(standingBeside(outside.name, wall, { query: "poison", room: "all" })).toMatchObject({ of: wall.length, among: null, onTheirWall: false });
  });

  it("does not trap somebody whose search found one thing", () => {
    expect(standingBeside("cacturne", wall, { query: "cacturne", room: "all" })).toMatchObject({ of: wall.length, among: null, onTheirWall: true });
  });

  it("holds nothing beside a specimen that is not here", () => {
    expect(standingBeside("pikachu", wall, null)).toBeNull();
  });
});

describe("the place they have walked to", () => {
  it("moves with them and keeps the search", () => {
    expect(movedAlong({ query: "poison", room: "all", y: 900, name: "oddish", top: 310 }, "gloom")).toMatchObject({ query: "poison", room: "all", name: "gloom" });
  });
  it("keeps the height of the case they opened", () => {
    const place = { query: "", room: "all", y: 900, name: "oddish", top: 310 };
    expect(movedAlong(place, "oddish")).toBe(place);
  });
  it("starts one for somebody who came straight to a specimen", () => {
    expect(movedAlong(null, "gloom")).toMatchObject({ query: "", room: "all", name: "gloom" });
  });
});
