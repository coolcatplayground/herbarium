// Case 01 as something to investigate: what is said in every step, and what the stage shows
// there. No drawing in here, and no page either: what the room asks of this file stands at the
// top of poisonRoom.js.
//
// The facts are those of the two told stories and of the case's own texts, with the same papers
// behind them (petalStory.js, shinyStory.js): a pale rose and its deep pink mutant, in which
// making, keeping and moving the pigment had all been turned up together (Lu et al. 2021); a
// rose's sap, so sour that even delphinidin looks reddish in it, and the two changes it takes
// to get further (Lee et al. 2025, which also tells of Katsumoto's roses with 95 percent
// delphinidin); black dahlias, in which a rival line was shut (Thill et al. 2012). That the last
// red could be cleared away is the case's own idea, and the page says so.

import { CREW, FOCUS, HIGH, LOW, PLACES, STORY as PART_ONE, liveAt as redAt } from "./petalStory.js";
import { STORY as PART_TWO, PLACES as FORK, liveAt as blueAt } from "./shinyStory.js";
import { LINES } from "./petalRoomLines.js";
import { STAGES, blueArm, pigment, roseColor, shinyBlue, shinyRed } from "./pigmentModel.js";
import { LEAD, STEPS as NAMES, leadsIn, path, retold, script, stepIn } from "./roomPath.js";
import { along, atWork, clamp, ease } from "./storyTools.js";
import { lines as SPOKEN } from "./petalRoomVoice.json";
import { words as ONE } from "./petalVoice.json";
import { words as TWO } from "./petalVoiceShiny.json";

// ---- what is said
export { LEAD };
const { line: words, lasts: takes } = script(LINES, SPOKEN);
// with the knobs in the visitor's hands, one line serves for all three colours
const said = (id) => (id.startsWith("free-") ? "free" : id);
export const line = (id) => words(said(id)), lasts = (id) => takes(said(id));
export const around = ({ id, who }) => (id === "into" ? TELLS[who][0] : TELLS[who].at(-1));
export const slipOf = (id) => (/^(cell-seek|cell-again|(make|keep|move)-hint)$/.test(id) ? "cell" : id.replace("-hint", "-seek"));

// ---- the three guesses. None of them is one of the three finds: what became of it is said at
// the end (FILE.endOf).
export const GUESSES = [
  { key: "pigment", name: "Another pigment", about: "a blue one" },
  { key: "sap", name: "Another sap", about: "less sour, so red turns blue" },
  { key: "plant", name: "Another plant", about: "two, grown into one" },
];

// ---- the three helpers in the cell. `lens` and `slide` say which spot lies in the middle of
// the glass, in the cell's own (u, v), and how much of it goes from rim to rim; `focus` is where
// one stands once one has gone in, on a wide stage and on an upright one.
export const THINGS = {
  make: {
    name: "Enzymes", way: "build it",
    lens: { spot: [0.235, 0.73], span: 0.2 }, slide: { spot: [0.235, 0.73], span: 0.2 },
    focus: { wide: { u: 0.2, v: 0.68, zoom: 2.3 }, tall: { u: 0.19, v: 0.66, zoom: 1.9 } },
    facts: [["What they do", "They build the pigment ring by ring."], ["Turned up alone", "Most of the pigment falls apart."]],
  },
  keep: {
    name: "Sugar helpers", way: "make it last",
    lens: { spot: [0.52, 0.5], span: 0.17 }, slide: { spot: [0.515, 0.5], span: 0.15 },
    focus: { wide: { u: 0.47, v: 0.48, zoom: 2.3 }, tall: { u: 0.52, v: 0.5, zoom: 2 } },
    facts: [["What they do", "They clip a sugar on, and the pigment holds."], ["Turned up alone", "There is hardly any pigment to hold."]],
  },
  move: {
    name: "Gates", way: "let it in",
    lens: { spot: [0.74, 0.5], span: 0.2 }, slide: { spot: [0.74, 0.5], span: 0.17 },
    focus: { wide: { u: 0.72, v: 0.5, zoom: 2.3 }, tall: { u: 0.74, v: 0.5, zoom: 2 } },
    facts: [["What they do", "They let the pigment into the sap, where it shows."], ["Turned up alone", "Hardly any pigment comes to them."]],
  },
};
export const ORDER = Object.keys(THINGS);

// ---- which beat follows on which
const TELLS = { petal: ["petal-1", "petal-2"], make: ["make-1"], keep: ["keep-1"], move: ["move-1"] };
const RED = ["bet", "one-make", "one-keep", "one-move", "two", "all"], BLUE = ["blue-1", "blue-2", "blue-3", "blue-4"], BLACK = ["black-1", "black-2"];
const way = path({
  order: ORDER, tells: TELLS, pick: "petal-seek", again: "cell-again",
  trial: { all: () => ({ id: "blue-1" }), "blue-4": () => ({ id: "black-1" }), "black-2": () => ({ id: "end" }) },
});
export const next = (from, log) => (from.id === "petal-2" ? { id: seen(log) ? "bet" : log.found.length ? "cell-again" : "cell-seek" } : way(from, log));
const seen = (log) => ORDER.every((who) => log.found.includes(who));
const FREE = ["free-red", "free-blue", "free-black"];
export const step = stepIn([...RED, ...BLUE, ...BLACK, "end", ...FREE]);
export const seeks = (id) => /-(seek|hint|again)$/.test(id);
export const picks = () => false;
export const trayOf = (id) => /^(cell|make-hint|keep-hint|move-hint)/.test(id);
export const waits = (id) => ["intro", "guess", "bet", "one-make", "one-keep", "one-move", "two", "blue-1", "blue-2", "blue-3", "black-1", "end", ...FREE].includes(id) || seeks(id);
const same = leadsIn(["kept>petal-seek", "petal-2>cell-seek", "petal-2>cell-again", "petal-2>bet", "drop>cell-again", "cell-again>bet"]);
export const leads = (was, to) => same(was, to) || (step(was.id) === 3 && step(to.id) === 3) || (seeks(was.id) && seeks(to.id));
export const leadsTo = ({ id }) => (id === "petal-1" ? ["cell"] : []);
export const STEPS = [() => ({ id: "open" }), () => ({ id: "guess" }), (log) => ({ id: log.found.length ? "cell-again" : "petal-seek" }), () => ({ id: "bet" })];
export const hint = ({ id }, found) => {
  if (id === "petal-seek") return { id: "petal-hint" };
  if (id !== "cell-seek" && id !== "cell-again") return null;
  return { id: `${ORDER.find((who) => !found.includes(who)) ?? "make"}-hint` };
};
export const action = (id) => (id === "end" || id.startsWith("free-") ? { name: "Put it in the case file", file: true } : null);
export const TAKES = {};
export const HEARD = { "one-make": "knob", "one-keep": "knob", "one-move": "knob", two: "knob", all: "knob", "blue-2": "knob", "blue-3": "knob", "blue-4": "knob", "black-2": "knob" };

// ---- the trial: seven knobs, three at a time at most. `on` is which of them are turned up,
// and `v` how far each has come, from 0 to 1.
export const KNOBS = {
  red: ["make", "keep", "move"],
  blue: ["pigment", "sap", "clear"],
  black: ["rival"],
};
const ALL = Object.values(KNOBS).flat();
const zero = (value = 0) => Object.fromEntries(ALL.map((k) => [k, value]));
export const start = () => ({ on: zero(), v: zero(), act: "red", hand: 0, dark: 0, shown: 0 });
// what is turned up when a beat begins, for whoever comes to it by another way than by pressing
const UP = { red: ["make", "keep", "move"], blue: ["pigment", "sap", "clear"], black: ["rival"] };
const AT = {
  bet: [], two: null, all: UP.red,
  "blue-1": UP.red, "blue-2": [...UP.red, "pigment"], "blue-3": [...UP.red, "pigment", "sap"], "blue-4": [...UP.red, ...UP.blue],
  "black-1": [...UP.red, ...UP.blue], "black-2": ALL, end: ALL, "free-red": UP.red, "free-blue": [...UP.red, ...UP.blue], "free-black": ALL,
};
export const actOf = (id) => (/blue/.test(id) ? "blue" : /black|end/.test(id) ? "black" : "red");
export function begin(n, to, was, { still }) {
  if (to.id === "drop") n.met = true;
  if (to.id === "watch" || to.id === "intro") return;
  const up = to.id.startsWith("one-") ? [to.id.slice(4)] : AT[to.id];
  if (up) for (const k of ALL) n.on[k] = Number(up.includes(k));
  if (to.id === "bet") Object.assign(n, { v: zero(), shown: 0, hand: 0, dark: 0 });
  if (still) for (const k of ALL) n.v[k] = n.on[k];
}
// A knob takes about a second to turn, and so does the way from one hand to the other.
export function run(n, { id }, went, dt, { still }) {
  const act = actOf(id), slow = still ? 1 : 1 - Math.exp(-dt * 2.6);
  for (const k of ALL) n.v[k] += (n.on[k] - n.v[k]) * slow;
  const to = (key, want, pace) => (n[key] = still ? want : n[key] < want ? Math.min(want, n[key] + dt * pace) : Math.max(want, n[key] - dt * pace));
  to("hand", act === "red" ? 0 : 1, 0.7);
  to("dark", act === "black" ? 1 : 0, 0.9);
  to("shown", step(id) === 3 && id !== "end" ? 1 : 0, 1.4);
}
// how far everything is turned up, in the words of the colour model
export function levelsOf(v) {
  const up = (k) => LOW + (HIGH - LOW) * v[k];
  return { biosynthesis: up("make"), stabilization: up("keep"), transport: up("move"), delphinidin: 100 * v.pigment, ph: 100 * v.sap, decomposition: 100 * v.clear, flavone: 100 * v.rival };
}
// what the colour of a hand is with that
export function coloursOf(levels) {
  const { intensity } = pigment(levels), { delphinidin: d, ph, decomposition: c, flavone: f } = levels;
  return { left: roseColor(intensity), right: shinyBlue(intensity, d, ph, c, f), intensity };
}
// Who is at work in the cell, for the plates: "3 of 3 lines".
export const stuckAt = (levels) => (pigment(levels).intensity < 90 ? ORDER[STAGES.indexOf(pigment(levels).bottleneck)] : null);
export const crewOf = (levels, tall) => Object.fromEntries(CREW[tall ? "tall" : "wide"].map(([who, n], i) => [ORDER[i], `${atWork(levels[["biosynthesis", "stabilization", "transport"][i]] / 100, n)} of ${n} ${who}`]));

// ---- what the stage shows
const DEEP = roseColor(HIGH), CLEAN = blueArm(HIGH, 100, 100, 100).color, PURPLE = shinyRed(HIGH), DARK = shinyBlue(HIGH, 100, 100, 100, 100);
const pair = { tints: [DEEP, DEEP, CLEAN, CLEAN], front: [0, 0] }, FULL_LEVELS = levelsOf({ ...zero(), make: 1, keep: 1, move: 1 });
const shapeOf = (tall) => (tall ? "tall" : "wide");
// Where one looks in the cell when one sees all of it. While the lens is in the hand, an upright
// picture is a little higher up, so that nobody has to search at its lower edge.
const homeOf = (tall, shown = 0) => {
  const { all } = FOCUS[shapeOf(tall)];
  return tall ? { ...all, u: 0.585 + (all.u - 0.585) * ease(shown) } : all;
};
export function stageAt(beat, n, { tall }) {
  const { id, who } = beat, t = n.t, all = homeOf(tall, n.shown), red = redAt({ depth: 0, levels: FULL_LEVELS, left: DEEP, right: CLEAN, focus: all, tall });
  const out = { ...red, ...pair }, inside = { ...red, ...pair, depth: 2, hand: "left" };
  if (id === "intro") return { ...out, aside: 1, lean: 1 + 0.03 * ease(n.since / 14) };
  if (id === "open") return { ...out, aside: 1 - ease((t - 0.1) / 1.5), lean: 1.03 };
  // while somebody thinks it over, evening comes and the roses are out of focus
  if (id === "guess" || id === "kept") {
    const k = ease(id === "guess" ? t / 0.9 : 1);
    return { ...out, lean: 1.03, soft: 0.5 * k, dawn: 1 - 0.62 * k };
  }
  if (id === "petal-seek") {
    const k = 1 - ease(t / 1.1);
    return { ...out, lean: 1 + 0.03 * k, dawn: 1 - 0.62 * k, glass: n.glass && { ...n.glass, soft: 0.5 * k } };
  }
  if (id === "petal-hint" || (id === "into" && who === "petal")) return { ...out, glass: n.glass };
  if (id === "petal-1") return { ...out, depth: along([[0, 0.8], [3.4, 1]], t) };
  if (id === "petal-2") return { ...out, depth: along([[0.1, 1], [3.9, 2]], t, (x) => (x + ease(x)) / 2) };
  if (seeks(id) || id === "into" || id === "drop") return { ...inside, glass: n.glass };
  if (THINGS[who] && TELLS[who].includes(id)) return { ...inside, focus: THINGS[who].focus[shapeOf(tall)] };

  // the trial: the cell, and in a round window what it looks like from outside
  const levels = levelsOf(n.v), { left, right } = coloursOf(levels), act = actOf(id), other = redOf(act, n);
  const st = other ? redAt({ depth: 2, levels, left, right: DEEP, focus: all, tall }) : blueAt({ depth: 2, levels, left: PURPLE, right, focus: all, tall });
  const look = { ...st, make: other ? st.make : HIGH / 100 + (st.make - HIGH / 100) * n.hand, tints: [left, left, right, right], hand: other ? "left" : "right", fork: other ? 0 : n.dark, rival: other ? 0 : n.dark * (1 - n.v.rival), packed: other ? 0.88 : 0.88 + (st.packed - 0.88) * n.hand, haste: 2.2 };
  if (id !== "end") return { ...look, glass: windowOf(n, tall) };
  // out through the round window, to the finished rose: first the shiny one, and then its sister
  const grown = clamp((t - 0.2) / 1.5), f = along([[3, 0], [4.8, 1]], t), end = { tints: [PURPLE, DEEP, DARK, CLEAN], front: [f, f], shine: clamp((t - 2.6) / 2.2) };
  if (grown < 1) return { ...look, ...end, glass: { ...windowOf({ ...n, shown: 1 }, tall, ease(grown)), grown: ease(grown) } };
  return { ...out, ...end, depth: 0, lean: 1 };
}
// in the first act, and until the second hand has come into the round window, it is the red cell
const redOf = (act, n) => act === "red" || n.hand < 0.02;

// ---- the round window of the trial: where it hangs, and how large it is
export function placeOf([w, h], tall) {
  if (tall && h < LOW_PICTURE) return { at: [w * 0.79, h * 0.47], r: Math.min(h * 0.25, w * 0.19) };
  const r = tall ? Math.min(h * 0.145, w * 0.19, 120) : Math.min(h * 0.235, w * 0.13, 210);
  return { at: tall ? [w * 0.77, h * 0.265] : [w * 0.815, h * 0.4], r };
}
function windowOf(n, tall, grown = 0) {
  const [w, h] = n.size, { at, r } = placeOf(n.size, tall), all = Math.hypot(w, h) * 1.04, open = n.shown > 0 ? ease(n.shown) : 0.001;
  return { scene: "rose", at, radius: Math.max(1, r * open) * (all / r) ** (grown * grown * (1.6 - 0.6 * grown)), into: 1, thick: 0.35 * (1 - grown), rim: Math.max(0, 7 * (1 - grown * 1.4)), dim: 0, hand: ease(n.hand) };
}

// ---- small paper labels: what it says, where in the cell, from when to when in the beat
const TAGS = {
  "petal-2": { wide: [["vacuole", 1.13, 0.42, 3.9, 99], ["nucleus", 0.2, 0.36, 4.3, 99]], tall: [["vacuole", 0.91, 0.5, 3.9, 99], ["nucleus", 0.24, 0.24, 4.3, 99]] },
  "make-1": { wide: [["enzyme", 0.3, 0.775, 1, 99], ["pigment", 0.46, 0.62, 1.8, 99]], tall: [["enzyme", 0.13, 0.51, 1, 99], ["pigment", 0.44, 0.6, 1.8, 99]] },
  "keep-1": { wide: [["sugar helper", 0.44, 0.565, 1, 99], ["sugar", 0.63, 0.42, 4.6, 99]], tall: [["sugar helper", 0.4, 0.5, 1, 99], ["sugar", 0.6, 0.7, 4.6, 99]] },
  "move-1": { wide: [["gate", 0.82, 0.56, 1, 99], ["sap", 0.95, 0.44, 2.6, 99]], tall: [["gate", 0.62, 0.5, 1, 99], ["sap", 0.93, 0.5, 2.6, 99]] },
};
const DONE = { make: ["build it", [0.33, 0.58], [0.1, 0.5]], keep: ["make it last", [0.545, 0.62], [0.47, 0.36]], move: ["let it in", [0.82, 0.62], [0.8, 0.62]] };
export function tagsAt({ id }, tall, found = []) {
  // who has been found already is marked in the picture
  if (/^cell-|^(make|keep|move)-hint/.test(id)) return found.filter((who) => DONE[who]).map((who) => ({ name: DONE[who][0], at: DONE[who][tall ? 2 : 1], from: 0.4, to: 1e4 }));
  return (TAGS[id]?.[shapeOf(tall)] ?? []).map(([name, u, v, from, to]) => ({ name, at: [u, v], from, to }));
}
// where the plates of the trial hang: on a wide stage where each helper is in the cell, and on
// an upright one in parts of the stage, for there is no room beside them
export const PLATES = {
  wide: { make: [0.22, 0.56], keep: [0.5, 0.42], move: PLACES.wide[2].slice(1), pigment: [0.24, 0.5], sap: [0.95, 0.372], clear: [1.27, 0.372], rival: FORK.wide[0].slice(1) },
  tall: { make: [0.27, 0.86], keep: [0.27, 0.71], move: [0.27, 0.27], pigment: [0.27, 0.83], sap: [0.27, 0.2], clear: [0.27, 0.33], rival: [0.27, 0.83] },
  // a phone on its side, or a low window: words and petals along the foot of the picture
  flat: { make: [0.135, 0.29], keep: [0.33, 0.5], move: [0.585, 0.68], pigment: [0.15, 0.4], sap: [0.555, 0.7], clear: [0.8, 0.7], rival: [0.15, 0.4] },
  // the picture of a phone whose browser shows its bars, some 350 to 450 pixels high, and less on small ones
  low: { make: [0.24, 0.84], keep: [0.24, 0.585], move: [0.24, 0.33], pigment: [0.24, 0.84], sap: [0.24, 0.33], clear: [0.24, 0.585], rival: [0.24, 0.84] },
};
export const LOW_PICTURE = 460;
const FLAT_PICTURE = 640; // a phone on its side, or a low window
export const platesOf = ([, h], tall) => PLATES[!tall ? (h < FLAT_PICTURE ? "flat" : "wide") : h < LOW_PICTURE ? "low" : "tall"];
// whether they are given in parts of the stage, and not in the cell
export const inParts = ([, h], tall) => tall || h < FLAT_PICTURE;

// ---- where to hold the lens: on any petal of the red rose, or on whoever is still to be found
const PETALS = [[0.16, 0.3], [0.24, 0.16], [0.34, 0.24], [0.27, 0.36], [0.18, 0.24], [0.3, 0.3]];
const FIND = {
  wide: { make: [[[0.06, 0.785], [0.18, 0.78], [0.28, 0.785]], [[0.06, 0.69], [0.2, 0.69], [0.3, 0.68]], [[0.08, 0.605], [0.2, 0.6]]], keep: [[[0.535, 0.735]], [[0.5, 0.5]], [[0.545, 0.275]]], move: [[[0.755, 0.2], [0.74, 0.5], [0.755, 0.8]]] },
  tall: { make: [[[0.08, 0.605], [0.17, 0.62], [0.28, 0.68]], [[0.1, 0.77], [0.2, 0.79], [0.3, 0.78]]], keep: [[[0.53, 0.78]], [[0.49, 0.5]], [[0.53, 0.22]]], move: [[[0.755, 0.15], [0.74, 0.5], [0.755, 0.85]]] },
};
export function targets({ id }, { tall, found = [] }) {
  if (id.startsWith("petal")) return [{ who: "petal", scene: "rose", line: PETALS }];
  const rest = ORDER.filter((who) => !found.includes(who)), want = /^(make|keep|move)-hint$/.exec(id)?.[1], who = want && rest.includes(want) ? [want, ...rest.filter((x) => x !== want)] : rest;
  return (who.length ? who : ORDER).flatMap((name) => FIND[shapeOf(tall)][name].map((points) => ({ who: name, scene: "cell", line: points })));
}
// and what one sees there
export function behind(who, { id }, { tall }) {
  if (who === "petal" || id.startsWith("petal")) return { scene: "carpet", times: 1.9, lens: { spot: [0, 0], span: 1 }, slide: { spot: [0, 0], span: 1 } };
  const { lens, slide } = THINGS[who ?? "make"];
  return { scene: "cell", times: 1.7, lens, slide, focus: THINGS[who ?? "make"].focus[shapeOf(tall)] };
}
export const boxOf = () => [0, 0, 0, 0];

// ---- and where nothing can be drawn
export const plainAt = ({ id, who }) => (/^(intro|open|guess|kept|petal-seek|petal-hint|watch|end)$/.test(id) || who === "petal" ? null : step(id) === 3 || who || id.startsWith("cell") || id === "petal-2" ? "petal/cell-wide.webp" : null);
export const stillOf = ({ id, who }) => (THINGS[who] && !seeks(id) ? `room/found-${who}.webp` : null);

// ---- the case told from beginning to end: both of its stories, one after the other
export const WATCH = retold([{ story: PART_ONE, words: ONE }, { story: PART_TWO, words: TWO }], {
  voices: ["petal/voice.mp3", "petal/voice-shiny.mp3"], next: "petal-seek", skip: ["shiny", "yours"],
  yours: { yours: { ...FULL_LEVELS, flavone: 0 }, right: CLEAN, left: PURPLE },
});

// ---- its last page: one question that nobody has answered, with the two answers of the case's
// own text
export const FILE = {
  ask: "How can one plant carry both colours?",
  open: "Nobody knows. Choose one, and stamp the page.",
  filed: "Nobody knows, so the case stays open, with your theory in it.",
  missing: "Find them in the cell first.",
  answers: [
    { key: "one", name: "One plant", about: "The genes for blue are switched on in one hand only.", picture: "room/theory-one.webp" },
    { key: "two", name: "Two plants", about: "Two roses grown into one body, each with its own genes. One real tree is made like that.", picture: "room/way-plant.webp" },
  ],
  endOf: ({ guess }) => (guess ? `end-${guess}` : "end-open"),
};
// ---- the room, as the page needs it
export const ROOM = {
  key: "pigment", number: "01", label: "Roselia's Flower Pigment", specimen: "roselia",
  asks: "Why is one hand red and the other blue?",
  about: "A rose keeps its colour in cells too small to see. Go into one of them, find out who brings the colour in, and mix it yourself.",
  voice: "petal/room.mp3", plain: "petal/room.webp", takes: "2 minutes", steps: NAMES,
};
// the three colours as they are when everything they need is turned up
export const MIXED = { red: DEEP, blue: CLEAN, black: DARK };
