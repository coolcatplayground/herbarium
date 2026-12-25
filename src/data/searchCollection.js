import { specimenName } from "./specimenName";

// The gallery's search box. It answers to whatever a visitor has in hand: a
// name the way people say it, the number off a label (the introduction film
// shows nothing else), a type, a habitat, or the real plant.
//
// Every word has to be found, in any order. A word of three letters or fewer
// only counts at the start of one, or "ice" would bring up every spice.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function searchCollection(specimens, query) {
  const words = query
    .toLowerCase()
    // "No. 45", "#45" and "0045" are all the same label
    .replace(/(?:\bno\b\.?|#)\s*(?=\d)/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return specimens;

  const tests = words.map((word) => {
    if (/^\d+$/.test(word)) {
      // The exact number when there is one; until then, whatever contains the
      // digits, so the list narrows as they are typed instead of going blank.
      const exact = specimens.some((s) => s.no === Number(word));
      return (s) => (exact ? s.no === Number(word) : String(s.no).padStart(4, "0").includes(word));
    }
    const anywhere = word.length > 3;
    const start = new RegExp(`\\b${escape(word)}`);
    return (s, name, rest) => name.includes(word) || (anywhere ? rest.includes(word) : start.test(rest));
  });

  return specimens.filter((s) => {
    const name = `${specimenName(s.name)} ${s.name.replace(/-/g, " ")}`.toLowerCase();
    const rest = ["grass", s.type, s.note?.binomial, s.note?.plantAnalogue, s.habitat?.name, s.habitat?.topic]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return tests.every((test) => test(s, name, rest));
  });
}
