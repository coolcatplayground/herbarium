import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ROOMS } from "./floorPlan";
import { ROOMS as PAINTED, roomFile } from "./light";
import { EVERYBODY, MEOWS, PATROL, WAITING } from "./meows";
import { SECURITY, STAFF } from "./staff";
import { HOME, LIVES_IN, OFF, PAUSE, TIMES, emptied, errand, isOut, look, parseStrolls, report, saying, spoken, REPERTOIRE, hasMet, overheard, waiting } from "./strolls";

const pub = (f) => fileURLToPath(new URL(`../../public/${f}`, import.meta.url));
// the same dice every time
const dice = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const START = { next: 0, last: null, trip: null, news: null, said: [] };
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
    if (next.trip !== state.trip) seen.push({ now, here, was: state.trip, is: next.trip, news: next.news });
    state = next;
    // and whoever has something to say to them says it
    const word = errand(state, here, now, 2000);
    if (word && word.wait <= 2000 + 2000) state = spoken(state, "claude/anywhere/0", word.about, now);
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
      if (s.is.cat !== "security") expect(s.is.room).not.toBe(HOME[s.is.cat]);
      else expect(s.is.room).not.toBe(s.here);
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
    const out = outings.find((s) => s.is.cat !== "security").is, state = { next: 5, last: "suno", trip: out, news: null, said: ["claude/hall/0"], met: { claude: "2026-12-29" } };
    expect(parseStrolls(JSON.stringify(state))).toEqual(state);
    const guard = { ...state, trip: outings.find((s) => s.is.cat === "security").is, news: "garden" };
    expect(parseStrolls(JSON.stringify(guard))).toEqual(guard);
    expect(look(state, { now: out.since - 9e6, here: "garden", random: () => 0 }).trip).toBe(null);
    for (const junk of ["", "null", "[]", "{", '{"trip":{"cat":"dog","room":"hall","since":1,"until":2}}', '{"trip":{"cat":"suno","room":"moon","since":1,"until":2},"next":"soon","said":[1,"<b>"]}'])
      expect(parseStrolls(junk)).toMatchObject({ next: 0, last: null, trip: null });
  });

  it("lead to a meeting only in the room the cat is in, with a second word for whoever stays", () => {
    const trip = { cat: "suno", room: "reading", since: 1000, until: 300000, met: 0, at: 0 }, at = (t, here, now) => errand({ trip: t, news: null }, here, now, 2200)?.wait;
    expect(at(trip, "reading", 5000)).toBe(2200);
    expect(at(trip, "hall", 5000)).toBe(undefined);
    expect(at({ ...trip, met: 1, at: 5000 }, "reading", 6000)).toBe(PAUSE - 1000);
    expect(at({ ...trip, met: 1, at: 5000 }, "reading", 5000 + 2 * PAUSE)).toBe(2200);
    expect(at({ ...trip, met: 2, at: 5000 }, "reading", 9e6)).toBe(undefined);
    expect(errand(START, "reading", 5000, 2200)).toBe(null);
  });
});

describe("head of security", () => {
  const trip = { cat: "security", room: "key", since: 1000, until: 1000 + TIMES.goodbye, met: 0, at: 0, away: 60000 };
  const here = { ...START, last: "suno", trip };
  it("says goodbye, goes, and comes back with news of the room it was in", () => {
    expect(errand(here, "reading", 2000, 2200)).toMatchObject({ cat: "security", about: "leaving" });
    expect(isOut(trip, "security")).toBe(false);
    const gone = spoken(here, "patrol/leaving/0", "leaving", 5000);
    expect(isOut(gone.trip, "security")).toBe(true);
    expect(gone.trip.until).toBe(5000 + OFF + 60000);
    expect(errand(gone, "reading", 9000, 2200)).toBe(null);
    expect(look(gone, { now: 5000 + OFF + 59000, here: "hall" })).toBe(gone);
    const back = look(gone, { now: 5000 + OFF + 60000, here: "hall", random: () => 0.5 });
    expect(back).toMatchObject({ trip: null, news: "key", last: "security" });
    expect(errand(back, "hall", 99999, 2200)).toMatchObject({ cat: "security", about: "back", from: "key" });
    const told = spoken(back, "patrol/key/1", "back", 99999);
    expect(told).toMatchObject({ news: null, said: ["patrol/leaving/0", "patrol/key/1"] });
    expect(errand(told, "hall", 99999, 2200)).toBe(null);
  });

  it("can be found out, and has nothing to report then", () => {
    const gone = spoken(here, "patrol/leaving/0", "leaving", 5000);
    expect(errand(gone, "key", 60000, 2200)).toMatchObject({ about: "found", wait: 2200 });
    expect(spoken(gone, "patrol/found/0", "found", 60000)).toMatchObject({ trip: null, news: null, last: "security" });
  });

  it("stays if it never got a word in, and doesn't leave or come back while its own chair is looked at", () => {
    expect(look(here, { now: 1000 + TIMES.goodbye, here: "hall", random: () => 0.5 })).toMatchObject({ trip: null, news: null });
    expect(errand(here, "attic", 2000, 2200)).toBe(null);
    const gone = spoken(here, "patrol/leaving/0", "leaving", 5000);
    expect(look(gone, { now: 9e6, here: "attic" })).toBe(gone);
    expect(errand({ ...START, news: "key" }, "attic", 2000, 2200)).toBe(null);
  });

  it("goes everywhere, about twice as often as the others, and always tells", () => {
    const patrols = outings.filter((s) => s.is.cat === "security");
    expect(patrols.length / outings.length).toBeGreaterThan(0.24);
    expect(new Set(patrols.map((s) => s.is.room)).size).toBe(10);
    const told = steps.filter((s) => s.was?.cat === "security" && !s.is && s.was.met && s.here !== s.was.room);
    expect(told.length).toBeGreaterThan(20);
    for (const s of told) expect(s.news).toBe(s.was.room);
  });

  it("has a report for every room, and doesn't repeat it soon", () => {
    const random = dice(11), said = [];
    for (const room of Object.keys(ROOMS)) expect(PATROL.from[room]?.length, room).toBeGreaterThan(1);
    for (let i = 0; i < PATROL.back.length + PATROL.from.hall.length; i++) said.push(report("back", "hall", said, random).id);
    expect(new Set(said).size).toBe(said.length);
    expect(report("back", "hall", said, random).text).toBeTruthy();
    expect(report("leaving", null, [], random).id).toMatch(/^patrol\/leaving\//);
  });
});

describe("what they say", () => {
  const all = Object.entries({ ...MEOWS, all: EVERYBODY, patrol: PATROL, from: PATROL.from }).flatMap(([cat, m]) => Object.entries(m).flatMap(([where, l]) => (Array.isArray(l) ? l.map((text) => ({ cat, where, text })) : [])));
  it("is short, whole and said by one of them only", () => {
    expect(new Set(all.map((l) => l.text)).size).toBe(all.length);
    expect(all.length).toBeGreaterThan(110);
    for (const { cat, text, where } of all) {
      expect(text.length, text).toBeLessThan(86);
      expect(text, text).toMatch(/^[A-Z{].*[.?]$/);
      expect((text.match(/\{\w+\}/g) ?? []).every((x) => x === { specimen: "{name}", stamps: "{count}" }[where]), text).toBe(true);
      if (!(cat in HOME)) continue;
      expect(text, text).not.toMatch(/[—–']/);
      expect(where === "anywhere" || where === "touched" || where in ROOMS, where).toBe(true);
    }
    expect(Object.keys(MEOWS).sort()).toEqual([SECURITY, ...STAFF].map((s) => s.id).sort());
    for (const [cat, m] of Object.entries(MEOWS)) for (const room of Object.keys(ROOMS)) if (room !== "garden" && room !== HOME[cat]) expect(m[room]?.length, `${cat} in ${room}`).toBeGreaterThan(0);
  });

  it("doesn't repeat itself until there is nothing left, and then begins with the oldest", () => {
    const random = dice(7), said = [], there = MEOWS.codex.hall.length + MEOWS.codex.anywhere.length + EVERYBODY.anywhere.length;
    for (let i = 0; i < there; i++) said.push(saying("codex", "hall", said, random).id);
    expect(new Set(said).size).toBe(there);
    expect(said.slice(0, 8)).toContain(saying("codex", "hall", said, random).id);
  });

  it("is a different thing to every visitor, and draws on everything there is", () => {
    const random = dice(3), moment = { hour: 23, arrow: true, name: "Oddish", count: 12 };
    const heard = Array.from({ length: 3000 }, () => saying("claude", "mounting", [], random, moment));
    const share = (start) => heard.filter((l) => l.id.startsWith(start)).length / heard.length;
    for (const start of ["claude/mounting", "claude/anywhere", "all/anywhere", "all/night", "all/arrow", "all/specimen", "all/stamps"]) expect(share(start), start).toBeGreaterThan(0.02);
    expect(share("claude/")).toBeGreaterThan(0.4);
    expect(share("claude/")).toBeLessThan(0.7);
    expect(new Set(heard.map((l) => l.id)).size).toBeGreaterThan(40);
    expect(heard.some((l) => /Oddish/.test(l.text)) && heard.some((l) => /12 stamps/.test(l.text))).toBe(true);
    expect(heard.every((l) => !/[{}]|undefined|null/.test(l.text))).toBe(true);
  });

  it("fits the moment", () => {
    const random = dice(5), ids = (moment) => new Set(Array.from({ length: 2500 }, () => saying("suno", "key", [], random, moment).id.split("/").slice(0, 2).join("/")));
    expect([...ids({ hour: 14 })].sort()).toEqual(["all/anywhere", "suno/anywhere", "suno/key"]);
    expect(ids({ hour: 7 }).has("all/morning")).toBe(true);
    expect(ids({ hour: 2, count: 4 }).has("all/night")).toBe(true);
    expect(ids({ hour: 2, count: 4 }).has("all/stamps")).toBe(false);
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

describe("the notebook's page of the cats", () => {
  it("counts nothing that can never be heard", () => {
    const heard = new Set(), rooms = ["hall", "gallery", "reading", "grafting", "mounting", "key", "propagation", "attic", "evidence", "garden"];
    let said = [], n = 0;
    const random = () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
    const say = ({ id }) => { heard.add(id); said = [...said.filter((s) => s !== id), id]; };
    for (let round = 0; round < 60; round++)
      for (const here of rooms) {
        const moment = { here, hour: [7, 14, 23][round % 3], arrow: true, name: "Oddish", count: 9 };
        for (const cat of Object.keys(HOME)) {
          if (cat !== "security" && here !== HOME[cat] && here !== "garden") say(saying(cat, here, said, random, moment));
          if (here !== "garden") say(saying(cat, "touched", said, random, moment));
        }
        for (const about of ["leaving", "found", "back"]) say(report(about, here, said, random));
      }
    const all = Object.values(REPERTOIRE).flat().map((l) => l.id);
    expect(all.filter((id) => !heard.has(id))).toEqual([]);
    expect([...heard].filter((id) => !all.includes(id))).toEqual([]);
    expect(all.length).toBeLessThan(240); // or it would forget the first ones
  });

  it("shows the latest first, only this cat's, and no line about a pointer where there is none", () => {
    const said = ["suno/hall/0", "all/anywhere/2", "claude/touched/1", "suno/anywhere/3"];
    expect(overheard("suno", said).lines.map((l) => l.id)).toEqual(["suno/anywhere/3", "suno/hall/0"]);
    expect(overheard("security", ["patrol/leaving/1", "patrol/garden/0"]).lines).toHaveLength(2);
    expect(overheard("all", said, true).held - overheard("all", said, false).held).toBe(2);
    expect(overheard("all", ["all/arrow/0"], false).lines).toHaveLength(1);
    for (const { text } of REPERTOIRE.all) expect(text).not.toMatch(/[{}]/);
  });

  it("has a clue for every line that is only said somewhere", () => {
    for (const who of Object.keys(REPERTOIRE)) for (const [at] of waiting(who, [])) expect(WAITING[at], `${who} ${at}`).toBeTruthy();
    expect(waiting("claude", REPERTOIRE.claude.map((l) => l.id).filter((id) => !/reading|touched\/0/.test(id)))).toEqual([["reading", 1], ["touched", 1]]);
    expect(waiting("security", []).map(([at]) => at)).toEqual(["touched", "leaving", "found", "back"]);
    expect(waiting("all", [], false).some(([at]) => at === "arrow")).toBe(false);
    expect(waiting("suno", REPERTOIRE.suno.map((l) => l.id))).toEqual([]);
  });

  it("knows whom a visitor has met, and since when", () => {
    const met = spoken(START, "all/anywhere/0", "hall", 5000, "suno", "2026-12-29");
    expect(met.met).toEqual({ suno: "2026-12-29" });
    expect(spoken(met, "suno/hall/0", "hall", 5000, "suno", "2026-12-31").met).toEqual({ suno: "2026-12-29" });
    expect([hasMet(met, "suno"), hasMet(met, "codex")]).toEqual([true, false]);
    // somebody who met one before the days were kept
    expect(hasMet(parseStrolls('{"said":["codex/hall/0"]}'), "codex")).toBe(true);
    expect(parseStrolls('{"met":{"suno":"yesterday","dog":"2026-12-29","claude":"2026-12-29"}}').met).toEqual({ claude: "2026-12-29" });
  });
});
