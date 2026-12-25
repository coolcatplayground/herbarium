// The determination key: four characters, asked in a fixed order, and what is
// still possible after each answer. The page only draws what `walkKey` returns.
import { HABITATS, habitatSlug } from "./habitatMap";

// `label` is the character's name, `question` the same thing in plain words, and
// `param` its name in the address: every answer is kept there, so the Back button
// takes one back and a specimen's page can be left without losing the trail.
export const AXES = [
  { key: "habitatName", param: "habitat", label: "Habitat Affinity", question: "Where does it grow?" },
  { key: "stage", param: "stage", label: "Evolutionary Stage", question: "How far has it grown?" },
  { key: "generation", param: "generation", label: "Generation Introduced", question: "Which land is it from?" },
  { key: "formType", param: "form", label: "Form", question: "Which variety is it?" },
];

const ORDER = {
  stage: ["Base Stage", "Middle Stage", "Final Stage", "Does Not Evolve", "Unknown"],
  generation: [
    "Kanto (Gen I)", "Johto (Gen II)", "Hoenn (Gen III)", "Sinnoh (Gen IV)",
    "Unova (Gen V)", "Kalos (Gen VI)", "Alola (Gen VII)", "Galar (Gen VIII)",
    "Paldea (Gen IX)", "Unknown",
  ],
  formType: ["Standard Species", "Mega Evolution", "Alolan Form", "Galarian Form", "Hisuian Form", "Paldean Form"],
};

const PICTURES = {
  habitatName: Object.fromEntries(HABITATS.map((h) => [h.name, `habitats/card/${h.key}.webp`])),
  stage: {
    "Base Stage": "key/age-sprout.webp",
    "Middle Stage": "key/age-young.webp",
    "Final Stage": "key/age-grown.webp",
    "Does Not Evolve": "key/age-single.webp",
  },
  generation: Object.fromEntries(ORDER.generation.slice(0, 9).map((g, i) => [g, `key/land-${i + 1}.webp`])),
  formType: {
    "Standard Species": "key/form-standard.webp",
    "Mega Evolution": "key/form-mega.webp",
    "Alolan Form": "key/form-alola.webp",
    "Hisuian Form": "key/form-hisui.webp",
  },
};

// The picture an answer is shown as, or null where none has been painted (a
// habitat written by hand into the overrides, a form the collection has yet to
// meet). The answer is still offered, by name.
export const pictureOf = (axis, value) => PICTURES[axis.key][value] ?? null;
export const picturesFor = (axis) => Object.values(PICTURES[axis.key]);

// "I can't tell", in the address. A skipped character narrows nothing, but it
// counts as answered, so the key moves on.
export const SKIP = "any";
export const answerSlug = habitatSlug;

// What can be answered to a question, and how many specimens each answer keeps.
function choicesFor(axis, pool) {
  const counts = new Map();
  for (const s of pool) counts.set(s[axis.key], (counts.get(s[axis.key]) ?? 0) + 1);
  const order = ORDER[axis.key];
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => (order ? order.indexOf(a.value) - order.indexOf(b.value) : a.value.localeCompare(b.value)));
}

// Walks the characters in order and stops at the first one that still has to be
// asked, which is what makes this a key rather than a panel of filters.
//
// A character on which every remaining specimen agrees is not asked: one answer
// to choose from is not a question. It stays on the trail as `settled`.
//
// An answer nothing in the pool fits (an old link, an address typed by hand)
// counts as not given, so no address can lead to an empty collection.
export function walkKey(specimens, answerTo) {
  let pool = specimens;
  const steps = [];
  for (const [index, axis] of AXES.entries()) {
    if (pool.length <= 1) break;
    const choices = choicesFor(axis, pool);
    const given = answerTo(axis);
    const chosen = choices.find((c) => answerSlug(c.value) === given);
    if (choices.length === 1) {
      steps.push({ axis, index, status: "settled", value: choices[0].value, size: pool.length });
    } else if (chosen) {
      steps.push({ axis, index, status: "answered", value: chosen.value });
      pool = pool.filter((s) => s[axis.key] === chosen.value);
    } else if (given === SKIP) {
      steps.push({ axis, index, status: "skipped" });
    } else {
      steps.push({ axis, index, status: "asking", choices });
      return { steps, pool, status: "asking" };
    }
  }
  return { steps, pool, status: pool.length === 1 ? "determined" : "exhausted" };
}
