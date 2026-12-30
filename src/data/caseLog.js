// What a visitor has found out in a case: their guess, what they have looked at, their bet,
// their theory, and the day they put the case away.
//
// Like the notebook (data/notebook.js) it lives in the visitor's own browser and goes
// nowhere else, and where a browser refuses to keep anything it lasts as long as the visit.
import { useSyncExternalStore } from "react";
import { today } from "./notebook";

const KEY = "cc-herbarium-cases";
const NOTHING = Object.freeze({ found: Object.freeze([]) }), EMPTY = Object.freeze({});
const WORD = /^[a-z0-9-]{1,24}$/i, DAY = /^\d{4}-\d{2}-\d{2}$/;

// Only what a case can hold comes back out of it, whatever was stored.
export function parseCases(text) {
  try {
    const all = {};
    for (const [key, it] of Object.entries(JSON.parse(text)?.cases ?? {})) {
      if (!WORD.test(key) || typeof it !== "object" || !it) continue;
      const one = { found: Array.isArray(it.found) ? [...new Set(it.found.filter((x) => typeof x === "string" && WORD.test(x)))] : [] };
      for (const what of ["guess", "bet", "theory"]) if (typeof it[what] === "string" && WORD.test(it[what])) one[what] = it[what];
      if (typeof it.filed === "string" && DAY.test(it.filed)) one.filed = it.filed;
      all[key] = one;
    }
    return Object.keys(all).length ? all : EMPTY;
  } catch {
    return EMPTY;
  }
}

let cases = EMPTY, stored = null, kept = true;
const readers = new Set();
function open() {
  if (!kept) return cases;
  try {
    const text = window.localStorage.getItem(KEY);
    if (text !== stored) {
      stored = text;
      cases = parseCases(text);
    }
  } catch {
    kept = false;
  }
  return cases;
}

export const readCase = (key) => open()[key] ?? NOTHING;

// `what` is laid over what is there; `null` starts the case afresh.
export function writeCase(key, what) {
  const { [key]: was = NOTHING, ...rest } = open();
  cases = what ? { ...rest, [key]: { ...was, ...what } } : rest;
  try {
    if (kept) {
      window.localStorage.setItem(KEY, JSON.stringify({ v: 1, cases }));
      stored = window.localStorage.getItem(KEY);
    }
  } catch {
    kept = false;
  }
  readers.forEach((tell) => tell());
}
export const found = (key, who) => {
  const { found: list } = readCase(key);
  if (!list.includes(who)) writeCase(key, { found: [...list, who] });
};
export const file = (key, theory, day = today()) => writeCase(key, { theory, filed: day });

function subscribe(tell) {
  const elsewhere = (e) => (e.key === KEY || e.key === null) && tell();
  readers.add(tell);
  window.addEventListener("storage", elsewhere);
  return () => {
    readers.delete(tell);
    window.removeEventListener("storage", elsewhere);
  };
}
export const useCases = () => useSyncExternalStore(subscribe, open);
export const useCase = (key) => useCases()[key] ?? NOTHING;
