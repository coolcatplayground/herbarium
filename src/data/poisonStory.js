// The story Case 03's animation tells, as plain data: what is said, and what the
// stage shows at any second of it. No drawing here (see components/poison/).
//
// The three ways are the case's own, each from its paper. What is said beyond the
// page: a honeybee breaks down nicotine (du Rand et al. 2015), and its enzyme for that
// works mostly in the fine tubes beside the gut and in the brain (Haas et al. 2023; all
// the bees, wasps and ants they tried have it, 281 million years apart). Milkweed's poison sits
// down in the sodium pump of most animals from outside, and in beetles, bugs, flies and
// butterflies the very same spot of it has changed (Dobler et al. 2012). A monarch
// caterpillar that stores more grows less (Agrawal et al. 2021), and it stores it
// in its skin (Dreisbach et al. 2023).

import { STANDS, closer, on, stand } from "../components/poison/places.js";
import { along, chapterIn, clamp, ease, layOut } from "./storyTools.js";

// `say` is what stands in the picture and is read out; `aloud` is said before it
// where a listener needs what a reader sees in the title. After changing a word,
// record the voice again: scripts/record-voice.mjs.
export const CHAPTERS = [
  { id: "flower", title: "A toxic flower", seconds: 9.6, still: 7, say: "Vileplume's pollen is poison. Many real flowers are poisonous too, and insects still come. How do they live with it?" },
  { id: "break", title: "1. Break it", aloud: "First: break it.", seconds: 11.2, still: 10.6, say: "Some nectar holds nicotine. A honeybee carries an enzyme that grabs the poison, and breaks it into harmless pieces." },
  { id: "old", title: "An old tool", seconds: 9.4, still: 5.6, say: "Bees, wasps and ants have kept this tool for 280 million years. But it only breaks the poisons it knows." },
  { id: "key", title: "A key in a lock", seconds: 9.8, still: 7.4, say: "Milkweed poison works like a key. It fits into the tiny pumps of a nerve, and jams them. The nerve falls silent." },
  { id: "lock", title: "2. Change the lock", aloud: "Second: change the lock.", seconds: 11, still: 9, say: "The milkweed bug lets the poison in. But its pumps have a slightly different shape, and the key no longer fits." },
  { id: "same", title: "The same spot, again", seconds: 8, still: 7.6, say: "Beetles, bugs, flies and butterflies each found this on their own, by changing the very same spot." },
  { id: "keep", title: "3. Keep it", aloud: "Third: keep it.", seconds: 11.6, still: 10.9, say: "The monarch caterpillar goes further. It stores the poison in its skin. Whoever bites it gets a mouthful of poison." },
  { id: "price", title: "The price", seconds: 8.3, still: 7.6, say: "That is not free. The more poison a caterpillar stores, the more slowly it grows." },
  { id: "yours", title: "Your turn", seconds: 8.2, still: 8.2, say: "Three ways, and none of them is the best one. Pick an insect below, and give it some poison." },
];
export const { length: LENGTH, start } = layOut(CHAPTERS);

// The three ways, as the page names them, and what they are called on the stage.
export const WAYS = {
  detox: { animal: "bee", close: "cell", name: "Honeybee", inside: "Its enzyme" },
  insensitivity: { animal: "bug", close: "nerve2", name: "Milkweed bug", inside: "Its pumps beside those of most animals" },
  sequestration: { animal: "worm", close: "skin", name: "Monarch caterpillar", inside: "Its skin" },
};
export const DOSE = 5; // grains each time it is given
// How often it can be given: then the caterpillar's ten pockets are full, and what
// waits its turn at the other two would only go on and on.
export const MOST = { detox: 6, insensitivity: 6, sequestration: 2 };

// ---- from place to place: into something, out of it, or across
const { break: brk, old, key, lock, same, keep, price, yours: end } = start;
const way = (own) => [
  ["flower", -9, 0], ["bee", brk + 0.1, 2.3, "in"], ["cell", brk + 4.6, 2.3, "in"], ["nerve", key + 0.1, 1.9, "over"],
  ["bug", lock + 0.1, 2.2, "out"], ["nerve2", lock + 4.2, 2.2, "in"], ["guests", same + 0.1, 2.2, "out"],
  ["worm", keep + 0.1, 2.4, "in"], ["skin", keep + 5.6, 2.2, "in"], ["pair", price + 0.1, 2.2, "out"],
  ["flower", end + 0.1, 2, "over"], [own, end + 4.9, 2.7, "in"],
];
function placeAt(t, own) {
  const list = way(own), i = list.findLastIndex(([, from]) => t >= from), [name, from, takes, how] = list[i], k = takes ? clamp((t - from) / takes) : 1;
  return k >= 1 ? [name] : [list[i - 1][0], name, k, how];
}
// how deep in that is, for the three buttons: the flower, an insect, a look into it
const DEEP = { flower: 0, guests: 0, bee: 1, bug: 1, worm: 1, pair: 1, cell: 2, nerve: 2, nerve2: 2, skin: 2 };

// ---- the poison: at which second a grain sets out, in every place. While the story
// is told it travels a little faster than when the visitor gives it.
const TEMPO = 1.2;
const every = (from, gap, n) => Array.from({ length: n }, (_, i) => from + i * gap);
const BORN = {
  bee: every(brk + 1.4, 0.62, 6),
  // the last of them is gone before the other poison comes
  cell: [...every(brk + 4.1, 0.9, 10), ...every(old + 8.2, 0.9, 4)],
  unknown: [old + 2.4],
  nerve: [key + 1.5, key + 2.6, key + 3.4, key + 4.2, key + 4.7],
  bug: every(lock + 1.1, 0.45, 8),
  nerve2: every(lock + 4.3, 0.66, 9),
  worm: every(keep + 1.6, 0.26, 10),
  skin: every(keep + 4.9, 0.32, 18),
};
const RUNS = Object.fromEntries(Object.entries(BORN).map(([place, born]) => [place, born.map((b) => b * TEMPO)]));
// The usual pumps come into the bug's picture later: the first three grains were not for them.
const BESIDE = RUNS.nerve2.map((b, i) => (i < 3 ? Infinity : b));

// The two locks beside each other. Their names hang between the pumps, where no grain
// comes by; on a phone there is only one pump on each side, so there they stand below it.
const LOCKS = [
  ["most animals\nusual lock", 412, [583, 868]],
  ["milkweed bug\nchanged lock", 1124, [953, 868]],
];

// Small paper labels: what a thing is, where it is in its painting, and from when to
// when in its chapter. On an animal the place is given in the animal's own painting,
// because it does not stand in the same spot on a phone; where a phone needs another
// place altogether, that comes last.
export const LABELS = {
  break: [["nicotine", "bee", 950, 676, 2.6, 4.5, [1100, 690]], ["enzyme", "cell", 1320, 560, 7.1, 11]],
  old: [["an unknown poison", "cell", 1318, 332, 4.3, 9.2, [1150, 158]]],
  key: [["pump", "nerve", 1190, 826, 2.2, 9.6], ["jammed", "nerve", 840, 372, 4, 9.6, [840, 350]]],
  lock: [["poison in its hemolymph", "bug", 800, 545, 2.5, 4.1, [900, 545]], ...LOCKS.map(([name, x, tall]) => [name, "nerve2", x, 258, 7.1, 10.8, tall])],
  same: [["leaf beetle", "guests", 622, 470, 2.5, 7.8], ["milkweed bug", "guests", 700, 912, 3, 7.8], ["fly", "guests", 1345, 895, 3.5, 7.8], ["monarch", "guests", 1118, 84, 4, 7.8, [1100, 60]]],
  keep: [["pockets in its skin", "worm", 700, 700, 2.8, 5.5, [700, 740]], ["stored poison", "skin", 1010, 676, 8.2, 11.4]],
  price: [["stores little", "pair", 0, 0, 2.5, 8.1], ["stores much", "pair", 1, 0, 2.5, 8.1]],
};
// The same once an insect is the visitor's own.
const PLACES = {
  cell: [["enzyme", "cell", 1320, 560]],
  nerve2: LOCKS.map(([name, x, tall]) => [name, "nerve2", x, 258, 0, 0, tall]),
  skin: [["pockets in its skin", "skin", 1010, 676]],
  bee: [["kidney threads", "bee", 1085, 298, 0, 0, [1085, 236]]],
  worm: [["pockets in its skin", "worm", 700, 700, 0, 0, [700, 740]]],
};

// Everything the stage needs to know about one second of the story. `yours` is the
// way the visitor has chosen: that is where the story leaves off.
export function storyAt(t, { yours } = {}) {
  const own = WAYS[yours?.way]?.animal ?? "bee", place = placeAt(t, own), here = place[2] === undefined || place[2] < 0.5 ? place[0] : place[1];
  // the insect at the end is the visitor's, and has not been given any yet
  const now = t * TEMPO, feed = (name, more) => ({ now, born: t < end ? RUNS[name] : [], ...more });
  return {
    chapter: chapterIn(CHAPTERS, t),
    stage: {
      place, depth: DEEP[here],
      feeds: { bee: feed("bee"), cell: feed("cell", { unknown: RUNS.unknown }), nerve: feed("nerve"), bug: feed("bug"), nerve2: feed("nerve2", { beside: t < end ? BESIDE : [] }), worm: feed("worm"), skin: feed("skin") },
      // slowly nearer to the flower, and to where the poison goes
      push: t < brk + 4 ? 1 + 0.05 * ease(t / brk) : 1 + 0.03 * ease((t - end) / 5.2),
      lean: t < end ? along([[brk + 2.2, 0], [brk + 4.9, 0.55], [key, 0.55], [key + 1.8, 0], [lock + 2.2, 0], [lock + 4.4, 0.25], [same, 0.25], [same + 1.8, 0], [keep + 2.5, 0], [keep + 5.8, 0.24], [price + 2.5, 0.24], [price + 4.8, 0]], t) : 0,
      windows: along([[same + 2.1, 0], [same + 4.5, 4]], t, clamp),
      same: along([[same + 4.7, 0], [same + 5.5, 1]], t),
      // how far the usual pumps have come in beside the bug's
      beside: along([[lock + 5.9, 0], [lock + 7, 1]], t, clamp),
      // two caterpillars of the same age, one of them with much in its skin
      grown: [along([[price + 1.5, 0.42], [price + 7.2, 0.98]], t), along([[price + 1.5, 0.42], [price + 7.2, 0.64]], t)],
      // how much is in the insect, as long as the whole of it is in sight
      gauge: t >= brk + 2 && t < brk + 5.5 ? { way: "detox", now, born: RUNS.bee } : t >= lock + 2 && t < lock + 5.1 ? { way: "insensitivity", now, born: RUNS.bug } : t >= keep + 2.2 && t < keep + 6.5 ? { way: "sequestration", now, born: RUNS.worm } : null,
    },
  };
}

// The stage as the page has it: which way was chosen, and how often poison was given.
export function liveAt({ depth, values }) {
  const { way: chosen = "detox", dose = 0 } = values ?? {}, { animal, close } = WAYS[chosen];
  const place = depth <= 0 ? ["flower"] : depth < 1 ? ["flower", animal, depth, "in"] : depth === 1 ? [animal] : depth < 2 ? [animal, close, depth - 1, "in"] : [close];
  return { live: true, depth, place, way: chosen, dose, push: 1, lean: 0, beside: clamp((depth - 1.6) / 0.4) };
}

const SHORTLY = {
  detox: ["Break it", "The enzyme takes every grain apart, as long as it knows the poison."],
  insensitivity: ["Change the lock", "The poison goes round in its hemolymph, and finds no lock it could jam."],
  sequestration: ["Keep it", "Grain by grain it goes into the skin, and stays there."],
};
const BEFORE = {
  detox: ["Honeybee", "Give it some poison, and watch the fine threads beside its gut."],
  insensitivity: ["Milkweed bug", "Give it some poison, and look at its pumps."],
  sequestration: ["Monarch caterpillar", "Give it some poison, and watch the pockets in its skin."],
};

// The bug's pumps stand beside the usual ones, so there is something to compare.
const COMPARED = {
  before: ["Milkweed bug", "Left: the pump most animals have. Right: its own. Give both some poison."],
  after: ["Change the lock", "On the left the poison fits and jams the pump. On the right it does not fit."],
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
  needs: brk + 4.6,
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
  words: { play: "Play the case", step: "Step through the case", minutes: "90 seconds", leave: "To the insects", short: "Insects" },
  // somebody who looks at an insect has begun, and needs no button in front of it
  busy: (values, view) => values?.dose > 0 || view !== "flower",
  hint({ view, told, values }) {
    const chosen = values?.way ?? "detox";
    if (values?.dose >= MOST.sequestration && chosen === "sequestration") return ["Full", "Ten pockets, ten grains. A bird that bites it now will not do so twice."];
    if (view === "inside" && chosen === "insensitivity") return values?.dose > 0 ? COMPARED.after : COMPARED.before;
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
