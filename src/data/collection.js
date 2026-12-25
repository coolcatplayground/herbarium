// The collection: every specimen held here, and what the lists need to know
// about each. dex.json is written by `npm run roster:refresh`, so opening the
// gallery, the key, the hall or a room asks nobody anything.
import dex from "./dex.json";

// Mega and regional forms are told apart by their own suffixes. The key asks
// for this one by name.
function formOf(name) {
  if (/-mega(-|$)/.test(name)) return "Mega Evolution";
  if (name.endsWith("-alola")) return "Alolan Form";
  if (name.endsWith("-galar")) return "Galarian Form";
  if (name.endsWith("-hisui")) return "Hisuian Form";
  if (name.endsWith("-paldea")) return "Paldean Form";
  return "Standard Species";
}

// In catalogue order, each form right behind its species: they share a number.
export const SPECIMENS = dex.specimens.map((s) => ({ ...s, formType: formOf(s.name) }));

const BY_NAME = new Map(SPECIMENS.map((s) => [s.name, s]));

// The specimen an address means. Its own name first; then the species' name,
// for a form filed under a longer one (`wormadam` is `wormadam-plant` here);
// then the number on its label.
export function findSpecimen(text) {
  const key = String(text).toLowerCase();
  if (BY_NAME.has(key)) return BY_NAME.get(key);
  const kin = SPECIMENS.filter((s) => s.species === key || (/^\d+$/.test(key) && s.no === Number(key)));
  return kin.find((s) => s.base) ?? kin[0] ?? null;
}

// A form carries its species' number. PokéAPI gives each one an id of its own
// (Mega Venusaur is 10033 there), which is a filing detail and not a number any
// visitor could look up; it stays behind the scenes, naming picture files.
export const formatNo = (no) => `NO. ${String(no).padStart(4, "0")}`;
