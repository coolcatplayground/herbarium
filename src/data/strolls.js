// The cats don't always stay at their posts. Now and then one of them walks to another
// room, stays there for a few minutes and walks home again. Its chair is empty for as
// long, and a visitor who is in the room it went to gets spoken to (VisitingCat.jsx).
//
// Who is out, where and until when is kept in the visitor's own browser, like the
// notebook: a reload doesn't send a cat home, and it goes nowhere else. Where a browser
// refuses to keep anything it works for the length of the visit.
import { useSyncExternalStore } from "react";
import { today } from "./notebook";
import { EVERYBODY, MEOWS, PATROL } from "./meows";

// Where each of them lives. Head of security is different: it lies in whichever room the
// visitor is in. Its outing is a patrol: it says that it is going, leaves the visitor's
// side, and when it is back it reports.
export const HOME = { claude: "key", codex: "grafting", suno: "propagation", security: "attic" };
const CATS = Object.keys(HOME);
// Every room with a floor to visit. The garden is one path wide.
const PLACES = ["hall", "gallery", "reading", "grafting", "mounting", "key", "propagation", "attic", "evidence"];
// On patrol it looks at that too.
const ROUNDS = [...PLACES, "garden"];

// The rooms' paintings that show one of them at work, and the same rooms with that cat
// out: the paintings as they were before the cats came.
export const LIVES_IN = { "rooms/key-hall.webp": "claude", "rooms/grafting-bench.webp": "codex", "rooms/propagation-bench.webp": "suno", "rooms/curator-room.webp": "security" };
export const emptied = (image) => image.replace(".webp", "-away.webp");

const SECOND = 1000;
// From, to. Often enough to be met on a normal visit, rare enough to be a surprise.
export const TIMES = {
  first: [35 * SECOND, 70 * SECOND], // before the first outing ever
  stay: [170 * SECOND, 330 * SECOND],
  patrol: [55 * SECOND, 115 * SECOND], // head of security
  goodbye: 180 * SECOND, // how long it waits for a chance to say that it is off
  rest: [50 * SECOND, 120 * SECOND], // between one and the next
};
// Whoever stays in the room with it is spoken to again, after this long. Then it has
// said enough for one outing.
export const PAUSE = 65 * SECOND;
const WORDS = 2;
// From its last word to its first step, on patrol: as long as it takes to read.
export const OFF = 10 * SECOND;
// How often a cat goes to the very room the visitor is in.
const TO_YOU = 0.55;

const EMPTY = Object.freeze({ next: 0, last: null, trip: null, news: null, said: Object.freeze([]), met: Object.freeze({}) });
const within = ([from, to], r) => Math.round(from + (to - from) * r);
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

// One look at the clock. Gives back the same object when nothing has happened.
// Nobody leaves or comes home while the visitor is in their own room: the chair would
// be empty from one moment to the next.
export function look(state, { now, here, random = Math.random }) {
  const { trip } = state;
  if (trip) {
    const over = now >= trip.until || now < trip.since; // or somebody has turned the clock back
    if (!over || HOME[trip.cat] === here) return state;
    // back from patrol there is something to tell, about the room it was in
    const news = trip.cat === "security" && trip.met ? trip.room : null;
    return { ...state, trip: null, news, last: trip.cat, next: now + within(TIMES.rest, random()) };
  }
  if (state.news) return state; // first things first
  if (!state.next || state.next - now > TIMES.rest[1]) return { ...state, next: now + within(state.last ? TIMES.rest : TIMES.first, random()) };
  if (now < state.next) return state;
  const indoors = PLACES.includes(here);
  // the one that is always there is missed the most, so it goes twice as often
  const cat = pick([...CATS, "security"].filter((c) => c !== state.last && HOME[c] !== here && (indoors || c !== "security")), random());
  if (cat === "security") {
    const room = pick(ROUNDS.filter((r) => r !== here), random());
    return { ...state, trip: { cat, room, since: now, until: now + TIMES.goodbye, met: 0, at: 0, away: within(TIMES.patrol, random()) } };
  }
  const room = indoors && random() < TO_YOU ? here : pick(PLACES.filter((r) => r !== HOME[cat] && r !== here), random());
  return { ...state, trip: { cat, room, since: now, until: now + within(TIMES.stay, random()), met: 0, at: 0 } };
}

// Is this cat out of its room, or for head of security: gone from the visitor's side?
export const isOut = (trip, cat) => trip?.cat === cat && (cat !== "security" || trip.met > 0);

// Has one of them something to say to a visitor in this room? Then who, what about, and
// in how many ms (`soon` is how long after coming in).
export function errand({ trip, news }, here, now, soon) {
  if (news) return here === HOME.security ? null : { cat: "security", about: "back", from: news, wait: soon + 2 * SECOND }; // it has to walk here first
  if (!trip) return null;
  if (trip.cat === "security") {
    if (!trip.met) return PLACES.includes(here) && here !== HOME.security ? { cat: "security", about: "leaving", wait: soon } : null;
    return trip.room === here ? { cat: "security", about: "found", wait: Math.max(soon, trip.at + OFF + 4 * SECOND - now) } : null;
  }
  if (trip.room !== here || trip.met >= WORDS) return null;
  return { cat: trip.cat, about: here, wait: trip.met ? Math.max(soon, trip.at + PAUSE - now) : soon };
}

const unsaid = (lines, said) => lines.filter((l) => !said.includes(l.id));
const oldest = (lines, said) => [...lines].sort((x, y) => said.indexOf(x.id) - said.indexOf(y.id)).slice(0, 8);
const named = (who, where, lines = []) => lines.map((text, i) => ({ id: `${who}/${where}/${i}`, text }));

// Head of security, going, back or found out.
export function report(about, from, said = [], random = Math.random) {
  const place = about === "back" ? named("patrol", from, PATROL.from[from]) : [], any = named("patrol", about, PATROL[about]);
  const fresh = [unsaid(place, said), unsaid(any, said)];
  const heap = fresh[0].length && (!fresh[1].length || random() < 0.68) ? fresh[0] : fresh[1];
  return pick(heap.length ? heap : oldest([...place, ...any], said), random());
}

// What it says there, left to chance: something about the room, something of its own, a
// line that fits every cat, or one that fits the moment. `moment` is what there is to
// know: { here, hour, arrow, name, count }, see EVERYBODY in meows.js. Nothing is said twice
// before everything has been said; after that, what was said longest ago.
export function saying(cat, room, said = [], random = Math.random, moment = {}) {
  const { here, hour, arrow, name, count = 0 } = moment;
  const lines = (from, who, where) => named(who, where, from[where]).map((l) => ({ ...l, text: l.text.replace("{name}", name).replace("{count}", count) }));
  const shared = (where) => lines(EVERYBODY, "all", where);
  const now = [
    ...(hour >= 5 && hour < 10 ? shared("morning") : []),
    ...(hour >= 22 || hour < 5 ? shared("night") : []),
    ...(arrow ? shared("arrow") : []),
    ...(name ? shared("specimen") : []),
    ...(count >= 5 ? shared("stamps") : []),
  ];
  const own = lines(MEOWS[cat], cat, room);
  // [how readily, which lines]
  const heaps = [[room === "touched" ? 7 : 3, own], [3, lines(MEOWS[cat], cat, "anywhere")], [3, shared("anywhere")], [2, now]];
  // a hand on it may bring up the room, too: head of security has no other occasion
  if (room === "touched") heaps.push([3, lines(MEOWS[cat], cat, here)]);
  const fresh = heaps.map(([k, heap]) => [k, unsaid(heap, said)]).filter(([, heap]) => heap.length);
  if (!fresh.length) return pick(oldest(heaps.flatMap(([, heap]) => heap), said), random());
  let at = random() * fresh.reduce((sum, [k]) => sum + k, 0);
  const [, heap] = fresh.find(([k]) => (at -= k) < 0) ?? fresh.at(-1);
  return pick(heap, random());
}

// Everything there is to hear, for the notebook: each cat's own lines, and under "all" the
// ones any of them may say. What was only true at the time is left open.
const open = (text) => text.replace(/\{\w+\}/g, "…");
const lists = (who, from) => Object.entries(from).flatMap(([where, l]) => (Array.isArray(l) ? named(who, where, l) : []));
export const REPERTOIRE = {
  ...Object.fromEntries(CATS.map((cat) => [cat, lists(cat, MEOWS[cat])])),
  all: lists("all", EVERYBODY).map((l) => ({ ...l, text: open(l.text) })),
};
REPERTOIRE.security.push(...lists("patrol", PATROL), ...lists("patrol", PATROL.from));

// Of these, the ones a visitor has heard, the latest first, and how many there are to
// hear. Where there is no mouse pointer nobody talks about one.
export function overheard(who, said, arrow = true) {
  const lines = new Map(REPERTOIRE[who].filter((l) => arrow || !l.id.startsWith("all/arrow/") || said.includes(l.id)).map((l) => [l.id, l]));
  return { held: lines.size, lines: said.filter((id) => lines.has(id)).map((id) => lines.get(id)).reverse() };
}

// Where the rest of them are waiting: [["reading", 1], ["touched", 4]], in the order of
// meows.js. What can be said anywhere needs no clue, and head of security says its own
// only to whoever puts a hand on it.
export function waiting(who, said, arrow = true) {
  const rest = new Map();
  for (const { id } of REPERTOIRE[who]) {
    const [from, where] = id.split("/");
    const at = from === "security" ? "touched" : from === "patrol" && ROUNDS.includes(where) ? "back" : where;
    if (at !== "anywhere" && !said.includes(id) && (arrow || at !== "arrow")) rest.set(at, (rest.get(at) ?? 0) + 1);
  }
  return [...rest];
}

// Whoever has said something of its own has been met, also before the days were kept.
export const hasMet = (state, cat) => Boolean(state.met[cat]) || overheard(cat, state.said).lines.length > 0;

// ---- kept in the browser, the way notebook.js does it
const KEY = "cc-herbarium-cats";
const MEMORY = 240; // so many lines, more than there are

// Only what this file could have written comes back out of it.
export function parseStrolls(text) {
  try {
    const { next, last, trip, news, said, met } = JSON.parse(text) ?? {};
    const time = (t) => (Number.isFinite(t) && t > 0 ? t : 0);
    const guard = trip?.cat === "security";
    const out = trip && CATS.includes(trip.cat) && (guard ? ROUNDS : PLACES).includes(trip.room) && time(trip.since) && time(trip.until) > trip.since && trip.until - trip.since <= TIMES.stay[1];
    return {
      next: time(next),
      last: CATS.includes(last) ? last : null,
      trip: out ? { cat: trip.cat, room: trip.room, since: trip.since, until: trip.until, met: Number.isInteger(trip.met) && trip.met >= 0 ? trip.met : 0, at: time(trip.at), ...(guard && { away: Math.min(TIMES.patrol[1], time(trip.away)) }) } : null,
      news: ROUNDS.includes(news) ? news : null,
      said: Array.isArray(said) ? said.filter((s) => typeof s === "string" && /^[a-z]+\/[a-z]+\/\d+$/.test(s)).slice(-MEMORY) : [],
      met: Object.fromEntries(CATS.filter((c) => /^\d{4}-\d\d-\d\d$/.test(met?.[c])).map((c) => [c, met[c]])),
    };
  } catch {
    return EMPTY;
  }
}

let state = EMPTY;
let stored = null;
let kept = true;
const readers = new Set();

function read() {
  if (!kept) return state;
  try {
    const text = window.localStorage.getItem(KEY);
    if (text !== stored) {
      stored = text;
      state = text ? parseStrolls(text) : EMPTY;
    }
  } catch {
    kept = false;
  }
  return state;
}

function write(next) {
  state = next;
  if (kept) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
      stored = window.localStorage.getItem(KEY);
    } catch {
      kept = false;
    }
  }
  for (const tell of readers) tell();
}

export function tick(here) {
  const now = read();
  // a browser driven by a test gets no surprises
  if (navigator.webdriver && !now.trip) return;
  const next = look(now, { now: Date.now(), here });
  if (next !== now) write(next);
}

// It has said this. A word to a hand that touched it doesn't count, a goodbye begins the
// patrol, being found ends it, and news is only news once.
export function spoken(state, id, about, now, cat, day) {
  const { trip, met = {} } = state;
  const next = { ...state, said: [...state.said.filter((s) => s !== id), id].slice(-MEMORY), met: !cat || met[cat] ? met : { ...met, [cat]: day } };
  if (about === "touched") return next;
  if (about === "back") return { ...next, news: null };
  if (!trip) return next;
  if (about === "found") return { ...next, trip: null, last: trip.cat, next: now + TIMES.rest[1] };
  if (about === "leaving") return { ...next, trip: { ...trip, met: 1, at: now, until: now + OFF + trip.away } };
  return { ...next, trip: { ...trip, met: trip.met + 1, at: now } };
}
export const hasSaid = (id, about, cat) => write(spoken(read(), id, about, Date.now(), cat, today()));

// A new notebook: nobody has been met, nothing has been heard.
export const forgetCats = () => write({ ...read(), said: [], met: {} });

function subscribe(tell) {
  const other = (e) => (e.key === KEY || e.key === null) && tell();
  readers.add(tell);
  window.addEventListener("storage", other);
  return () => {
    readers.delete(tell);
    window.removeEventListener("storage", other);
  };
}

export const useStrolls = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const saidSoFar = () => read().said;
