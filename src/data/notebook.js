// The visitor's notebook: every specimen they have stopped at, and the day they
// did.
//
// It lives in the visitor's own browser and goes nowhere else. Where a browser
// refuses to keep anything it still works for the length of the visit, and
// `isKept` lets the notebook say so on its first page.
import { useSyncExternalStore } from "react";
import { SPECIMENS } from "./collection";

const KEY = "cc-herbarium-notebook";
const EMPTY = Object.freeze({ seen: Object.freeze({}) });
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// Whatever was stored, only what a notebook can hold comes back out of it: a
// name and a day. A page somebody has scribbled over is an empty one.
export function parseNotebook(text) {
  try {
    const seen = {};
    for (const [name, day] of Object.entries(JSON.parse(text)?.seen ?? {})) {
      if (/^[a-z0-9-]+$/.test(name) && DAY.test(day)) seen[name] = day;
    }
    return Object.keys(seen).length ? { seen } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let book = EMPTY;
let stored = null; // the text `book` was read from
let kept = true;
const readers = new Set();
// The stamps that came in since their leaf was last looked at. They are stuck in
// while the visitor watches; nothing is lost if a reload forgets which they were.
const fresh = new Set();

// Another tab may have written in it since, so the browser is asked every time.
function open() {
  if (!kept) return book;
  try {
    const text = window.localStorage.getItem(KEY);
    if (text !== stored) {
      stored = text;
      book = parseNotebook(text);
    }
  } catch {
    kept = false;
  }
  return book;
}

function write(next) {
  book = next;
  if (kept) {
    try {
      if (next === EMPTY) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, JSON.stringify({ v: 1, ...next }));
      stored = window.localStorage.getItem(KEY);
    } catch {
      kept = false;
    }
  }
  for (const tell of readers) tell();
}

// Today as the visitor's own calendar has it, not Greenwich's.
export function today(now = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function dayInWords(day, short = false) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${short ? MONTHS[month - 1].slice(0, 3) : MONTHS[month - 1]} ${year}`;
}

// True when this is the first time: a stamp is given once and keeps its day.
export function stampSpecimen(name, day = today()) {
  const { seen } = open();
  if (Object.hasOwn(seen, name)) return false;
  fresh.add(name);
  write({ seen: { ...seen, [name]: day } });
  return true;
}

export function startNewNotebook() {
  fresh.clear();
  write(EMPTY);
}

export const isKept = () => kept;
export const isFresh = (name) => fresh.has(name);
export const noLongerFresh = (names) => names.forEach((n) => fresh.delete(n));

function subscribe(tell) {
  const elsewhere = (e) => (e.key === KEY || e.key === null) && tell();
  readers.add(tell);
  window.addEventListener("storage", elsewhere);
  return () => {
    readers.delete(tell);
    window.removeEventListener("storage", elsewhere);
  };
}

// `seen` is a name for every stamp, with its day.
export function useNotebook() {
  return useSyncExternalStore(subscribe, open);
}

// How many of the specimens held here are in it. A name the collection has since
// dropped or renamed stays in the notebook and is not counted.
export const countStamps = (seen, among = SPECIMENS) => among.reduce((n, s) => n + (Object.hasOwn(seen, s.name) ? 1 : 0), 0);
