// The cats don't always stay at their posts. Now and then one of them walks to another
// room, stays there for a few minutes and walks home again. Its chair is empty for as
// long, and a visitor who is in the room it went to gets spoken to (VisitingCat.jsx).
//
// Who is out, where and until when is kept in the visitor's own browser, like the
// notebook: a reload doesn't send a cat home, and it goes nowhere else. Where a browser
// refuses to keep anything it works for the length of the visit.
import { useSyncExternalStore } from "react";
import { MEOWS } from "./meows";

// Where each of them lives. Head of security is always in the room the visitor is in,
// asleep. Its outing is that it wakes up.
export const HOME = { claude: "key", codex: "mounting", suno: "propagation", security: "attic" };
const CATS = Object.keys(HOME);
// Every room with a floor to visit. The garden is one path wide.
const PLACES = ["hall", "gallery", "reading", "grafting", "mounting", "key", "propagation", "attic"];

// The rooms' paintings that show one of them at work, and the same rooms with that cat
// out: the paintings as they were before the cats came.
export const LIVES_IN = { "rooms/key-hall.webp": "claude", "rooms/mounting-room.webp": "codex", "rooms/propagation-bench.webp": "suno" };
export const emptied = (image) => image.replace(".webp", "-away.webp");

const SECOND = 1000;
// From, to. Often enough to be met on a normal visit, rare enough to be a surprise.
export const TIMES = {
  first: [35 * SECOND, 70 * SECOND], // before the first outing ever
  stay: [170 * SECOND, 330 * SECOND],
  awake: [45 * SECOND, 45 * SECOND], // head of security
  rest: [50 * SECOND, 120 * SECOND], // between one and the next
};
// How often a cat goes to the very room the visitor is in.
const TO_YOU = 0.55;

const EMPTY = Object.freeze({ next: 0, last: null, trip: null, said: Object.freeze([]) });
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
    return { ...state, trip: null, last: trip.cat, next: now + within(TIMES.rest, random()) };
  }
  if (!state.next || state.next - now > TIMES.rest[1]) return { ...state, next: now + within(state.last ? TIMES.rest : TIMES.first, random()) };
  if (now < state.next) return state;
  const indoors = PLACES.includes(here);
  const cat = pick(CATS.filter((c) => c !== state.last && HOME[c] !== here && (indoors || c !== "security")), random());
  const asleep = cat === "security";
  const room = asleep || (indoors && random() < TO_YOU) ? here : pick(PLACES.filter((r) => r !== HOME[cat] && r !== here), random());
  return { ...state, trip: { cat, room, since: now, until: now + within(asleep ? TIMES.awake : TIMES.stay, random()), met: false } };
}

// Is the cat that is out in the room the visitor is in?
export const isWith = (trip, here) => Boolean(trip) && (trip.cat === "security" ? PLACES.includes(here) && here !== HOME.security : trip.room === here);

// What it says there: something about the room if it hasn't yet, otherwise anything it
// hasn't said, and once it has said everything it starts again.
export function saying(cat, room, said = [], random = Math.random) {
  const lines = (where) => (MEOWS[cat][where] ?? []).map((text, i) => ({ id: `${cat}/${where}/${i}`, text }));
  const fresh = (list) => list.filter((l) => !said.includes(l.id));
  const about = fresh(lines(room)), any = fresh(lines("anywhere"));
  if (about.length && (!any.length || random() < 0.7)) return pick(about, random());
  return pick(any.length ? any : lines("anywhere"), random());
}

// ---- kept in the browser, the way notebook.js does it
const KEY = "cc-herbarium-cats";

// Only what this file could have written comes back out of it.
export function parseStrolls(text) {
  try {
    const { next, last, trip, said } = JSON.parse(text) ?? {};
    const time = (t) => (Number.isFinite(t) && t > 0 ? t : 0);
    const out = trip && CATS.includes(trip.cat) && PLACES.includes(trip.room) && time(trip.since) && time(trip.until) > trip.since && trip.until - trip.since <= TIMES.stay[1];
    return {
      next: time(next),
      last: CATS.includes(last) ? last : null,
      trip: out ? { cat: trip.cat, room: trip.room, since: trip.since, until: trip.until, met: trip.met === true } : null,
      said: Array.isArray(said) ? said.filter((s) => typeof s === "string" && /^[a-z]+\/[a-z]+\/\d+$/.test(s)).slice(-60) : [],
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
  const now = read(), next = look(now, { now: Date.now(), here });
  if (next !== now) write(next);
}

// It has spoken: once an outing, unless it is touched.
export function hasSpoken(id) {
  const now = read(), all = Object.values(MEOWS[id.split("/")[0]]).flat().length;
  const said = [...now.said.filter((s) => s !== id), id];
  const own = said.filter((s) => s.startsWith(`${id.split("/")[0]}/`));
  write({ ...now, trip: now.trip && { ...now.trip, met: true }, said: own.length < all ? said : said.filter((s) => !own.includes(s)) });
}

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
