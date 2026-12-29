import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ROOMS } from "./floorPlan";
import { ROOMS as PAINTED, roomFile } from "./light";
import { MEOWS } from "./meows";
import { SECURITY, STAFF } from "./staff";
import { HOME, LIVES_IN, TIMES, emptied, isWith, look, parseStrolls, saying } from "./strolls";

const pub = (f) => fileURLToPath(new URL(`../../public/${f}`, import.meta.url));
// the same dice every time
const dice = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const START = { next: 0, last: null, trip: null, said: [] };
// An evening at the herbarium: somebody who changes rooms every now and then.
function evening(seed, hours = 6) {
  const random = dice(seed), rooms = Object.keys(ROOMS), seen = [];
  let state = START, now = 1e12, here = "gallery", moves = now;
  for (const end = now + hours * 3600e3; now < end; now += 4000) {
    if (now >= moves) {
      here = rooms[Math.floor(random() * rooms.length)];
      moves = now + 10e3 + random() * 170e3;
    }
    const next = look(state, { now, here, random });
    if (next !== state) seen.push({ now, here, was: state.trip, is: next.trip });
    state = next;
  }
  return seen;
}
const steps = [1, 2, 3, 4, 5].flatMap((s) => evening(s));
const outings = steps.filter((s) => s.is);

describe("the cats' outings", () => {
  it("happen, to everybody, all over the house", () => {
    expect(outings.length).toBeGreaterThan(200);
    for (const cat of Object.keys(HOME)) expect(outings.filter((s) => s.is.cat === cat).length, cat).toBeGreaterThan(20);
    for (const room of Object.keys(ROOMS).filter((r) => r !== "garden")) expect(outings.some((s) => s.is.room === room), room).toBe(true);
  });

  it("are one at a time, never the same cat twice running, never to its own room", () => {
    for (const s of outings) {
      expect(s.was).toBe(null);
      expect(s.is.room).not.toBe(HOME[s.is.cat]);
    }
    outings.slice(1).forEach((s, i) => s.now > outings[i].now && expect(s.is.cat).not.toBe(outings[i].is.cat));
  });

  it("begin and end behind the visitor's back: no chair empties while they look at it", () => {
    for (const s of steps) if (s.was || s.is) expect(HOME[(s.is ?? s.was).cat]).not.toBe(s.here);
  });

  it("go to the visitor's own room about half of the time, or nobody would ever meet one", () => {
    const indoors = outings.filter((s) => s.here !== "garden" && s.is.cat !== "security");
    const share = indoors.filter((s) => s.is.room === s.here).length / indoors.length;
    expect(share).toBeGreaterThan(0.42);
    expect(share).toBeLessThan(0.68);
  });

  it("last a few minutes, with a pause in between", () => {
    for (const s of outings.filter((o) => o.is.cat !== "security")) {
      expect(s.is.until - s.is.since).toBeGreaterThanOrEqual(TIMES.stay[0]);
      expect(s.is.until - s.is.since).toBeLessThanOrEqual(TIMES.stay[1]);
    }
    const first = look(START, { now: 1e12, here: "gallery", random: () => 0.5 });
    expect(first.trip).toBe(null);
    expect(first.next - 1e12).toBeGreaterThanOrEqual(TIMES.first[0]);
  });

  it("survive a reload, a clock that was turned back, and a scribbled page", () => {
    const out = outings[0].is, state = { next: 5, last: "suno", trip: out, said: ["claude/hall/0"] };
    expect(parseStrolls(JSON.stringify(state))).toEqual(state);
    expect(look(state, { now: out.since - 9e6, here: "garden", random: () => 0 }).trip).toBe(null);
    for (const junk of ["", "null", "[]", "{", '{"trip":{"cat":"dog","room":"hall","since":1,"until":2}}', '{"trip":{"cat":"suno","room":"moon","since":1,"until":2},"next":"soon","said":[1,"<b>"]}'])
      expect(parseStrolls(junk)).toMatchObject({ next: 0, last: null, trip: null });
  });

  it("lead to a meeting only in the room the cat is in; head of security is in all of them", () => {
    const trip = { cat: "suno", room: "reading" };
    expect(isWith(trip, "reading")).toBe(true);
    expect(isWith(trip, "hall")).toBe(false);
    expect(isWith(null, "hall")).toBe(false);
    const guard = { cat: "security", room: "hall" };
    expect(["hall", "gallery", "mounting"].every((r) => isWith(guard, r))).toBe(true);
    expect(isWith(guard, "attic") || isWith(guard, "garden")).toBe(false);
  });
});

describe("what they say", () => {
  const all = Object.entries(MEOWS).flatMap(([cat, m]) => Object.entries(m).flatMap(([where, l]) => (Array.isArray(l) ? l.map((text) => ({ cat, where, text })) : [])));
  it("is short, whole and said by one of them only", () => {
    expect(new Set(all.map((l) => l.text)).size).toBe(all.length);
    for (const { text, where } of all) {
      expect(text.length, text).toBeLessThan(86);
      expect(text, text).toMatch(/^[A-Z].*[.?]$/);
      expect(text, text).not.toMatch(/[—–']/);
      expect(where === "anywhere" || where === "touched" || where in ROOMS, where).toBe(true);
    }
    expect(Object.keys(MEOWS).sort()).toEqual([SECURITY, ...STAFF].map((s) => s.id).sort());
    for (const [cat, m] of Object.entries(MEOWS)) for (const room of Object.keys(ROOMS)) if (room !== "garden" && room !== HOME[cat]) expect(m[room]?.length, `${cat} in ${room}`).toBeGreaterThan(0);
  });

  it("doesn't repeat itself until there is nothing left", () => {
    const random = dice(7), said = [];
    for (let i = 0; i < 7; i++) said.push(saying("codex", "hall", said, random).id);
    expect(new Set(said).size).toBe(7);
    expect(saying("codex", "hall", said, random).text).toBeTruthy();
  });
});

describe("the rooms they leave and the rooms they visit", () => {
  it("have a painting without them", () => {
    for (const [image, cat] of Object.entries(LIVES_IN)) {
      expect(cat in HOME).toBe(true);
      expect(existsSync(pub(emptied(image))), image).toBe(true);
      for (const { focus } of PAINTED.filter((r) => r.image === image)) {
        expect(PAINTED.some((r) => r.image === emptied(image) && r.focus === focus), `${image} ${focus}`).toBe(true);
        for (const f of [roomFile(emptied(image)), roomFile(emptied(image), focus)]) expect(existsSync(pub(f)), f).toBe(true);
      }
    }
  });

  it("have a spot for a guest, clear of whoever stands there already", () => {
    for (const [id, room] of Object.entries(ROOMS)) {
      if (id === "garden") continue;
      const others = [room.at, ...STAFF.filter((s) => s.room === id).map((s) => s.at)];
      for (const [x, y] of others) expect(Math.hypot(room.guest[0] - x, room.guest[1] - y), id).toBeGreaterThan(88);
    }
  });

  it("have pictures of all four, looking over the edge, and of three on their way", () => {
    for (const cat of Object.keys(HOME)) for (const f of ["shut", "open", "blink"]) expect(existsSync(pub(`staff/visit/${cat}-${f}.webp`)), `${cat} ${f}`).toBe(true);
    for (const { id } of STAFF) for (const f of ["walk-1", "walk-2", "sits"]) expect(existsSync(pub(`map/${id}-${f}.webp`)), `${id} ${f}`).toBe(true);
  });
});
