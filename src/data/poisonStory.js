// The story Case 03's animation tells, as plain data: what is said, and what the
// stage shows at any second of it. No drawing here (see components/poison/).
//
// The three ways are the case's own, each from its paper. What is said beyond the
// page: a honeybee breaks down nicotine (du Rand et al. 2015), and its enzyme for that
// works mostly in the fine tubes beside the gut and in the brain (Haas et al. 2023; all
// the bees, wasps and ants they tried have it, 281 million years apart). Milkweed's poison sits
// down in the sodium pump from outside, and in beetles, bugs, flies and
// butterflies the very same spot of it has changed (Dobler et al. 2012). A monarch
// caterpillar that stores more grows less (Agrawal et al. 2021), and it stores it
// in its skin (Dreisbach et al. 2023).

import { STANDS, closer, on, stand } from "../components/poison/places.js";
import { along, chapterIn, clamp, ease, layOut } from "./storyTools.js";

// `say` is what stands in the picture and is read out; `aloud` is said before it
// where a listener needs what a reader sees in the title. After changing a word,
// record the voice again: scripts/record-voice.mjs.
export const CHAPTERS = [
  { id: "flower", title: "A toxic flower", seconds: 12, still: 8, say: "Vileplume's pollen is poison. Many real flowers are poisonous too, and insects still come. How do they live with it?" },
  { id: "break", title: "1. Break it", aloud: "First: break it.", seconds: 15, still: 13.4, say: "Some nectar holds nicotine. A honeybee carries an enzyme that grabs the poison, and breaks it into harmless pieces." },
  { id: "old", title: "An old tool", seconds: 12.5, still: 7.2, say: "Bees, wasps and ants have kept this tool for 280 million years. But it only breaks the poisons it knows." },
  { id: "key", title: "A key in a lock", seconds: 14, still: 9.5, say: "Milkweed poison works like a key. It fits into the tiny pumps of a nerve, and jams them. The nerve falls silent." },
  { id: "lock", title: "2. Change the lock", aloud: "Second: change the lock.", seconds: 15.5, still: 11.6, say: "The milkweed bug lets the poison in. But its pumps have a slightly different shape, and the key no longer fits." },
  { id: "same", title: "The same spot, again", seconds: 11.5, still: 9.5, say: "Beetles, bugs, flies and butterflies each found this on their own, by changing the very same spot." },
  { id: "keep", title: "3. Keep it", aloud: "Third: keep it.", seconds: 15.5, still: 14, say: "The monarch caterpillar goes further. It stores the poison in its skin. Whoever bites it gets a mouthful of poison." },
  { id: "price", title: "The price", seconds: 11.5, still: 9.5, say: "That is not free. The more poison a caterpillar stores, the more slowly it grows." },
  { id: "yours", title: "Your turn", seconds: 11, still: 11, say: "Three ways, and none of them is the best one. Pick an insect below, and give it some poison." },
];
export const { length: LENGTH, start } = layOut(CHAPTERS);

// The three ways, as the page names them, and what they are called on the stage.
export const WAYS = {
  detox: { animal: "bee", close: "cell", name: "Honeybee", inside: "Its enzyme" },
  insensitivity: { animal: "bug", close: "nerve2", name: "Milkweed bug", inside: "Its pumps" },
  sequestration: { animal: "worm", close: "skin", name: "Monarch caterpillar", inside: "Its skin" },
};
export const DOSE = 5; // grains each time it is given
// How often it can be given: then the caterpillar's ten pockets are full, and what
// waits its turn at the other two would only go on and on.
export const MOST = { detox: 6, insensitivity: 6, sequestration: 2 };

// ---- from place to place: into something, out of it, or across
const { break: brk, old, key, lock, same, keep, price, yours: end } = start;
const way = (own) => [
  ["flower", -9, 0], ["bee", brk + 0.1, 2.7, "in"], ["cell", brk + 6, 2.7, "in"], ["nerve", key + 0.1, 2.2, "over"],
  ["bug", lock + 0.2, 2.6, "out"], ["nerve2", lock + 5.3, 2.6, "in"], ["guests", same + 0.1, 2.6, "out"],
  ["worm", keep + 0.2, 2.8, "in"], ["skin", keep + 7.4, 2.6, "in"], ["pair", price + 0.1, 2.6, "out"],
  ["flower", end + 0.1, 2.4, "over"], [own, end + 6.6, 3.2, "in"],
];
function placeAt(t, own) {
  const list = way(own), i = list.findLastIndex(([, from]) => t >= from), [name, from, takes, how] = list[i], k = takes ? clamp((t - from) / takes) : 1;
  return k >= 1 ? [name] : [list[i - 1][0], name, k, how];
}
// how deep in that is, for the three buttons: the flower, an insect, a look into it
const DEEP = { flower: 0, guests: 0, bee: 1, bug: 1, worm: 1, pair: 1, cell: 2, nerve: 2, nerve2: 2, skin: 2 };

// ---- the poison: at which second a grain sets out, in every place
const every = (from, gap, n) => Array.from({ length: n }, (_, i) => from + i * gap);
const BORN = {
  bee: every(brk + 1.7, 0.75, 6),
  // the last of them is gone before the other poison comes
  cell: [...every(brk + 5.4, 1.05, 11), ...every(old + 10.4, 1.05, 4)],
  unknown: [old + 3.4],
  nerve: [key + 2.0, key + 3.4, key + 4.3, key + 5.4, key + 6],
  bug: every(lock + 1.4, 0.55, 8),
  nerve2: every(lock + 5.4, 0.8, 9),
  worm: every(keep + 2, 0.31, 10),
  skin: every(keep + 6.6, 0.4, 18),
};

// Small paper labels: what a thing is, where it is in its painting, and from when to
// when in its chapter. On an animal the place is given in the animal's own painting,
// because it does not stand in the same spot on a phone; where a phone needs another
// place altogether, that comes last.
export const LABELS = {
  break: [["poison from the nectar", "bee", 950, 676, 3.2, 5.9, [1100, 690]], ["enzyme", "cell", 1320, 560, 9.1, 15]],
  old: [["an unknown poison", "cell", 1318, 332, 5.6, 11.6, [1150, 158]]],
  key: [["pump", "nerve", 1190, 826, 2.8, 13.6], ["jammed", "nerve", 840, 372, 5.2, 13.6, [840, 350]]],
  lock: [["poison in its blood", "bug", 800, 545, 3, 5.2, [900, 545]], ["changed spot", "nerve2", 1015, 432, 8.3, 15.2, [840, 318]]],
  same: [["leaf beetle", "guests", 622, 470, 3, 11.2], ["milkweed bug", "guests", 700, 912, 3.6, 11.2], ["fly", "guests", 1345, 895, 4.2, 11.2], ["monarch", "guests", 1118, 84, 4.8, 11.2, [1100, 60]]],
  keep: [["pockets in its skin", "worm", 700, 700, 3.6, 7.2, [700, 740]], ["stored poison", "skin", 1010, 676, 10.4, 15.2]],
  price: [["stores little", "pair", 0, 0, 3, 11.2], ["stores much", "pair", 1, 0, 3, 11.2]],
};
// The same once an insect is the visitor's own.
const PLACES = {
  cell: [["enzyme", "cell", 1320, 560]],
  nerve2: [["changed spot", "nerve2", 1015, 432, 0, 0, [840, 318]]],
  skin: [["pockets in its skin", "skin", 1010, 676]],
  bee: [["kidney threads", "bee", 1085, 298, 0, 0, [1085, 236]]],
  worm: [["pockets in its skin", "worm", 700, 700, 0, 0, [700, 740]]],
};

// Everything the stage needs to know about one second of the story. `yours` is the
// way the visitor has chosen: that is where the story leaves off.
export function storyAt(t, { yours } = {}) {
  const own = WAYS[yours?.way]?.animal ?? "bee", place = placeAt(t, own), here = place[2] === undefined || place[2] < 0.5 ? place[0] : place[1];
  // the insect at the end is the visitor's, and has not been given any yet
  const feed = (name, more) => ({ now: t, born: t < end ? BORN[name] : [], ...more });
  return {
    chapter: chapterIn(CHAPTERS, t),
    stage: {
      place, depth: DEEP[here],
      feeds: { bee: feed("bee"), cell: feed("cell", { unknown: BORN.unknown }), nerve: feed("nerve"), bug: feed("bug"), nerve2: feed("nerve2"), worm: feed("worm"), skin: feed("skin") },
      // slowly nearer to the flower, and to where the poison goes
      push: t < brk + 4 ? 1 + 0.05 * ease(t / brk) : 1 + 0.03 * ease((t - end) / 7),
      lean: t < end ? along([[brk + 2.6, 0], [brk + 5.8, 0.55], [key, 0.55], [key + 2, 0], [lock + 2.6, 0], [lock + 5.2, 0.25], [same, 0.25], [same + 2, 0], [keep + 3, 0], [keep + 7.2, 0.24], [price + 3, 0.24], [price + 6, 0]], t) : 0,
      windows: along([[same + 2.6, 0], [same + 5.4, 4]], t, clamp),
      same: along([[same + 5.6, 0], [same + 6.4, 1]], t),
      // two caterpillars of the same age, one of them with much in its skin
      grown: [along([[price + 1.8, 0.42], [price + 9, 0.98]], t), along([[price + 1.8, 0.42], [price + 9, 0.64]], t)],
      // how much is in the insect, as long as the whole of it is in sight
      gauge: t >= brk + 2.4 && t < brk + 7 ? { way: "detox", now: t, born: BORN.bee } : t >= lock + 2.4 && t < lock + 6.3 ? { way: "insensitivity", now: t, born: BORN.bug } : t >= keep + 2.6 && t < keep + 8.4 ? { way: "sequestration", now: t, born: BORN.worm } : null,
    },
  };
}

// The stage as the page has it: which way was chosen, and how often poison was given.
export function liveAt({ depth, values }) {
  const { way: chosen = "detox", dose = 0 } = values ?? {}, { animal, close } = WAYS[chosen];
  const place = depth <= 0 ? ["flower"] : depth < 1 ? ["flower", animal, depth, "in"] : depth === 1 ? [animal] : depth < 2 ? [animal, close, depth - 1, "in"] : [close];
  return { live: true, depth, place, way: chosen, dose, push: 1, lean: 0 };
}

const SHORTLY = {
  detox: ["Break it", "The enzyme takes every grain apart, as long as it knows the poison."],
  insensitivity: ["Change the lock", "The poison goes round in its blood, and finds no lock it could jam."],
  sequestration: ["Keep it", "Grain by grain it goes into the skin, and stays there."],
};
const BEFORE = {
  detox: ["Honeybee", "Give it some poison, and watch the fine threads beside its gut."],
  insensitivity: ["Milkweed bug", "Give it some poison, and look at its pumps."],
  sequestration: ["Monarch caterpillar", "Give it some poison, and watch the pockets in its skin."],
};

// Everything the player needs to know about this story (see stage/CaseStory.jsx).
export const STORY = {
  id: "poison",
  voice: "poison/voice",
  chapters: CHAPTERS,
  length: LENGTH,
  at: storyAt,
  live: liveAt,
  // what to look at, and how deep in that is
  views: [["flower", "Flower", 0], ["insect", "Insect", 1], ["inside", "Inside", 2]],
  ends: "insect",
  viewAt: (depth) => (depth > 1.5 ? "inside" : depth < 0.5 ? "flower" : "insect"),
  // whether the picture has come to rest, and whether something moves there by itself
  rests: (st) => st.place[2] === undefined,
  inside: () => true,
  needs: brk + 6,
  labels({ shape, chapter, depth = 0, values }) {
    const tall = shape === "tall", lay = ([name, scene, x, y, from, to, other]) => {
      const at = tall && other ? other : [x, y];
      return [name, ...(scene === "pair" ? on(STANDS.pair(tall)[x], [1330, 866]) : ["bee", "bug", "worm"].includes(scene) ? on(stand(scene, tall), at) : scene === "cell" && tall ? [closer(at[0]), at[1]] : at), from, to];
    };
    if (chapter) return (LABELS[chapter] ?? []).map(lay);
    const { animal, close } = WAYS[values?.way ?? "detox"];
    return (PLACES[depth >= 2 ? close : depth === 1 ? animal : ""] ?? []).map(lay);
  },
  round: ["break", "lock", "keep", "insect"],
  stirred: [],
  unhurried: 2.8,
  keep: ".poison__give",
  words: { play: "Play the case", step: "Step through the case", minutes: "2 min", leave: "To the insects", short: "Insects" },
  // somebody who looks at an insect has begun, and needs no button in front of it
  busy: (values, view) => values?.dose > 0 || view !== "flower",
  hint({ view, told, values }) {
    const chosen = values?.way ?? "detox";
    if (values?.dose >= MOST.sequestration && chosen === "sequestration") return ["Full", "Ten pockets, ten grains. A bird that bites it now will not do so twice."];
    if (values?.dose > 0) return SHORTLY[chosen];
    if (view === "flower" && !told) return ["A toxic flower", "Three insects that can live with a poison like this, each in its own way."];
    return BEFORE[chosen];
  },
  scene({ view, values }) {
    const { name, inside } = WAYS[values?.way ?? "detox"];
    return { flower: "A giant red flower with white spots and golden pollen on the floor of a forest", insect: `${name}, seen from the side`, inside: `${name}: ${inside.toLowerCase()}, from very close` }[view] + (values?.dose ? `. It was given poison ${values.dose} time${values.dose === 1 ? "" : "s"}` : "");
  },
};

// What it says beyond the case's own three papers, and where that can be checked.
export const SOURCES = [
  { says: "How a honeybee breaks down the nicotine in its food", who: "du Rand et al.", year: 2015, journal: "Scientific Reports", doi: "10.1038/srep11779" },
  { says: "Where a monarch caterpillar keeps the poison: in the cells of its skin", who: "Dreisbach et al.", year: 2023, journal: "Molecular Ecology Resources", doi: "10.1111/1755-0998.13786" },
];
