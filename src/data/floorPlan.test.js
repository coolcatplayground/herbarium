import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { PLAN, PLOTS, ROOMS, placeOf, walk } from "./floorPlan";
import { HABITATS } from "./habitatMap";

const pub = (p) => existsSync(new URL(`../../public/${p}`, import.meta.url));
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
const pages = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);

// The corners of an outline, in order. A curve counts as the straight line to its
// end, which only ever makes a room smaller than it is.
function corners(shape) {
  const out = [];
  let at = [0, 0];
  for (const [, c, rest] of shape.matchAll(/([MLHVQ])([^A-Z]*)/g)) {
    const n = (rest.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    if (c === "H") at = [n[0], at[1]];
    else if (c === "V") at = [at[0], n[0]];
    else at = n.slice(-2);
    out.push(at);
  }
  return out;
}

function inside([x, y], shape) {
  const [top, arc] = [shape.match(/^M(\S+) (\S+)/), shape.match(/A(\d+)/)];
  // the library is a circle, drawn from its topmost point
  if (arc) return Math.hypot(x - top[1], y - (Number(top[2]) + Number(arc[1]))) < Number(arc[1]);
  const c = corners(shape);
  return c.reduce((odd, [ax, ay], k) => {
    const [bx, by] = c[(k + 1) % c.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
  }, false);
}

describe("the floor plan", () => {
  it("has a place for every page of the site", () => {
    for (const p of pages.filter((p) => p !== "*" && !p.includes(":"))) {
      const place = placeOf(p, HABITATS);
      expect(ROOMS[place.room].to, p).toBe(p);
    }
    expect(placeOf("/specimen/roselia", HABITATS).room).toBe("mounting");
  });

  it("opens only pages that exist", () => {
    for (const r of Object.values(ROOMS)) if (r.to) expect(pages, r.label).toContain(r.to);
  });

  it("lets the cat settle inside its room", () => {
    for (const [id, r] of Object.entries(ROOMS)) expect(inside(r.at, r.shape), id).toBe(true);
  });

  it("grows every habitat somewhere on the hall's floor, none on top of another", () => {
    expect(Object.keys(PLOTS).sort()).toEqual(HABITATS.map((h) => h.key).sort());
    const spots = Object.values(PLOTS);
    for (const [x, y] of spots) {
      expect(x > 150 && x < 1100 && y > 50 && y < 485).toBe(true);
      // two buttons of 54 units each must not overlap
      for (const [a, b] of spots) if (a !== x || b !== y) expect(Math.hypot(a - x, b - y)).toBeGreaterThan(54);
    }
    for (const h of HABITATS) expect(placeOf(`/habitat/${h.slug}`, HABITATS).plot).toBe(h.key);
  });

  it("puts a wrong address outside the front door", () => {
    const { at } = placeOf("/nowhere", HABITATS);
    expect(inside(at, ROOMS.key.shape)).toBe(false);
    expect(placeOf("/habitat/nope", HABITATS).at).toEqual(at);
  });
});

describe("a walk through the building", () => {
  const places = [...pages.filter((p) => p !== "*" && !p.includes(":")), "/specimen/roselia", "/habitat/wetland-and-aquatic"].map((p) => placeOf(p, HABITATS));

  it("leads from every room to every other", () => {
    for (const a of places) {
      for (const b of places) {
        const path = walk(a, b);
        expect(path[0]).toEqual(a.at);
        expect(path.at(-1)).toEqual(b.at);
        // two ends to every door passed
        expect(path.length % 2).toBe(0);
        for (const [x, y] of path) expect(x >= 0 && y >= 0 && x <= PLAN && y <= PLAN).toBe(true);
      }
    }
  });

  it("goes by the library to reach the attic, and by the shed to reach the lab", () => {
    const attic = walk(placeOf("/", HABITATS), placeOf("/about", HABITATS));
    expect(attic).toHaveLength(6);
    const far = walk(placeOf("/about", HABITATS), placeOf("/future-species", HABITATS));
    // attic, library, gallery, shed, lab: four doors
    expect(far).toHaveLength(10);
  });
});

it("every page's room is on the shelf", () => {
  const files = ["Herbarium", "Specimen", "ExhibitionHall", "HabitatExhibition", "GraftingBench", "Manuscripts", "FutureSpecies", "About", "DeterminationKey"];
  const rooms = files.map((f) => {
    const [, image] = readFileSync(new URL(`../pages/${f}.jsx`, import.meta.url), "utf8").match(/<RoomBackdrop image="([^"]+)"/);
    expect(pub(image), f).toBe(true);
    return image;
  });
  // The point of repainting them: no two rooms share a picture, except that a
  // habitat stands in the Exhibition Hall.
  expect(new Set(rooms).size).toBe(files.length - 1);
  for (const f of ["plan", "lens", "cat-asleep", "cat-walk-1", "cat-walk-2"]) expect(pub(`map/${f}.webp`), f).toBe(true);
});
