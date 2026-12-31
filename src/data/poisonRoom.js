// Case 03 as something to investigate: what is said in every step, and what the stage shows
// there. As in poisonStory.js there is no drawing in here, and no page either; the room that
// uses it is the same for every case (components/room/CaseRoom.jsx). What that room asks of
// such a file:
//
//   ROOM, THINGS, ORDER, GUESSES, FILE    the case, its three finds, the guesses, its last page
//   line, lasts, LEAD, around, slipOf     what is said in a beat, how long that takes, and which
//                                         line stands there while one goes from place to place
//   step, waits, seeks, picks, trayOf     which of the five steps a beat belongs to; whether it is the
//                                         visitor's turn, the lens in their hand, three things to
//                                         choose from; whether all three slides lie there
//   next, leads, leadsTo, action, STEPS   what follows, whether its picture does too, which scenes have
//                                         to be there, a button of its own, where a step begins
//   start, begin, run, TAKES, HEARD       what the clock has to know, and how long the ways take
//   targets, behind, hint                 where the lens is to be held, and what one sees there
//   stageAt, tagsAt, boxOf                what the stage shows, and what hangs on it
//   plainAt, stillOf                      the same where nothing can be drawn
//   WATCH                                 the case as it is told
//
// The facts are those of the told story and of the page's own texts, with the same papers
// behind them (see poisonStory.js). Three things are said here that are not said there. The
// nerves of the bug meet in one knot in its chest, and its changed pumps are slower ones: "the
// strongly resistant subunits have reduced ion pumping activity" (both Herbertz et al. 2022).
// And it was tested at three strengths of the poison (Pokharel et al. 2021).

import { BEE, BUG, WORM, closer, on, row, seat } from "../components/poison/places.js";
import { ROOM as POCKETS } from "../components/poison/life.js";
import { STORY } from "./poisonStory.js";
import { LINES } from "./poisonRoomLines.js";
import { LEAD, STEPS as NAMES, leadsIn, path, retold, script, stepIn } from "./roomPath.js";
import { along, clamp, ease } from "./storyTools.js";
import { lines as SPOKEN } from "./poisonRoomVoice.json";
import { words as TOLD } from "./poisonVoice.json";

// ---- what is said
export { LEAD };
export const { line, lasts, sayingAt } = script(LINES, SPOKEN);
// While one goes from place to place, the slip shows the line that comes, or still the last one.
export const around = ({ id, who }) => (id === "come" ? `${who}-seek` : id === "into" ? `${who}-1` : TELLS[who].at(-1));
export const slipOf = (id) => id.replace("-hint", "-seek");

// ---- the three guesses, and whose way each of them is
export const GUESSES = [
  { key: "break", name: "Break it", about: "into harmless pieces", who: "bee" },
  { key: "lock", name: "Change the lock", about: "so that it fits nowhere", who: "bug" },
  { key: "keep", name: "Keep it", about: "and use it yourself", who: "worm" },
];

// ---- the three insects. `find` is where the lens has to be held, in the animal's own
// painting: along this line. `behind` is the scene one sees there; `lens` and `slide` say which
// spot of it lies in the middle of the glass, and how much of it goes from rim to rim.
export const THINGS = {
  bee: {
    name: "Honeybee", way: "breaks it", picture: "poison/bee-small.webp",
    find: [[1012, 398], [1062, 386]], behind: "cell", lens: { spot: [840, 640], span: 440 }, slide: { spot: [840, 702], span: 250 },
    onto: "pick", facts: [["Its limit", "its speed (our own conclusion)"], ["The price", "It only breaks the poisons it knows."]], pokemon: ["beedrill"], strategy: "detox",
  },
  bug: {
    name: "Milkweed bug", way: "changed the lock", picture: "poison/bug-small.webp",
    find: [[710, 384], [760, 372]], behind: "nerve2", lens: { spot: [938, 548], span: 580 }, slide: { spot: [1208, 500], span: 380 },
    onto: "guests", facts: [["Its limit", "none was found"], ["The price", "Its changed pumps work more slowly."]], pokemon: ["butterfree"], strategy: "insensitivity",
  },
  worm: {
    name: "Monarch caterpillar", way: "keeps it", picture: "poison/worm-small.webp",
    find: WORM.pockets, behind: "skin", lens: { spot: [888, 560], span: 510 }, slide: { spot: [888, 517], span: 280 },
    onto: "pair", facts: [["Its limit", "its room"], ["The price", "The more it stores, the more slowly it grows."]], pokemon: ["venomoth", "dustox"], strategy: "sequestration",
  },
};
export const ORDER = Object.keys(THINGS);

// ---- which beat follows on which
const TELLS = { bee: ["bee-1", "bee-2"], bug: ["bug-1", "bug-2"], worm: ["worm-1"] };
const TRYING = ["bet", "try-1", "try-2", "try-3", "try-4", "right", "wrong"];
export const next = path({
  order: ORDER, tells: TELLS, after: { bug: ["bug-3"], worm: ["worm-2"] },
  trial: { "try-1": () => ({ id: "try-2" }), "try-3": () => ({ id: "try-4" }), "try-4": (log) => ({ id: log.bet === "bug" ? "right" : "wrong" }) },
});
export const step = stepIn(TRYING);
export const seeks = (id) => /-(seek|hint)$/.test(id);
export const picks = (id) => id === "pick" || id === "again";
export const trayOf = picks;
export const waits = (id) => ["intro", "guess", "pick", "again", "bet", "try-2", "right", "wrong"].includes(id) || seeks(id);
const same = leadsIn(["bet>try-1"]);
export const leads = (was, to) => same(was, to) || (was.id.startsWith("try-") && /^(try-|right|wrong)/.test(to.id));
export const leadsTo = ({ id, who }) => (id === "come" ? [who, THINGS[who].behind] : []);
export const STEPS = [() => ({ id: "open" }), () => ({ id: "guess" }), () => ({ id: "pick" }), () => ({ id: "bet" })];
export const hint = ({ id, who }) => (id.endsWith("-seek") ? { id: `${who}-hint`, who } : null);
// what there is to press, where it is more than "Next"
export const action = (id) => (id === "try-2" ? { name: "Give them more", to: { id: "try-3" } } : id === "right" || id === "wrong" ? { name: "Put it in the case file", file: true } : null);
export const mine = ({ id }, { bet }) => (id === "wrong" && THINGS[bet] ? `my bet: the ${THINGS[bet].name.toLowerCase()}` : null);
// how long it takes to come nearer
export const TAKES = { come: 1.2 };
export const HEARD = {};

// ---- the poison
const every = (from, gap, n) => Array.from({ length: n }, (_, i) => from + i * gap);
// while somebody is looking: it goes on for as long as they do
const STREAM = {
  bee: every(0.7, 0.85, 700),
  bug: every(0.7, 0.55, 11), locks: every(0.9, 0.8, 700),
  worm: every(0.7, 0.8, POCKETS),
};
// The trial: a little, as much as they can take, and more. The bee's limit is a speed: four
// enzymes, three seconds for a grain, so one every 0.75 seconds; after that twice as many
// come. The caterpillar's is its room. The bug has none that anybody has found.
export const TRIAL = (() => {
  const starts = {}, limit = 7.2;
  let t = 0;
  for (const id of ["try-1", "try-2", "try-3", "try-4"]) {
    if (id === "try-2") t = Math.max(t, limit);
    starts[id] = t;
    t += lasts(id);
  }
  const more = starts["try-3"] + 0.2, slow = (gap) => every(0.7, gap, Math.floor((more - 0.7) / gap));
  return { starts, limit, more, end: t, born: { bee: [...slow(0.75), ...every(more, 0.375, 400)], bug: [...slow(0.75), ...every(more, 0.4, 400)], worm: [...every(0.7, 0.42, POCKETS), ...every(more, 0.8, 200)] } };
})();
export const lineAt = (t) => Object.keys(TRIAL.starts).findLast((id) => t >= TRIAL.starts[id]);
// how it stands with each of the three at that moment
export function standing(who, t) {
  const full = t >= (who === "bee" ? 5.9 : TRIAL.limit), past = t >= TRIAL.more + 1.4;
  if (who === "bug") return past ? "takes it all in" : "its pumps run on";
  if (who === "bee") return past ? "the rest goes on to its brain" : full ? "every enzyme is busy" : "breaks every grain";
  return past ? "the rest leaves with its droppings" : full ? "every pocket is full" : "stores every grain";
}
export const VERDICT = { bee: "Its limit is its speed", bug: "No limit found", worm: "Its limit is its room" };

// ---- what the clock has to know. The insect's own time begins when it comes nearer, and the
// trial goes up to where they can take no more, and past it when somebody gives them more.
export function begin(n, to, was, { still }) {
  if (to.id === "come") Object.assign(n, { clock: still ? 9 : 0, usual: null });
  if (to.id === "bug-1") n.usual = usualFrom(n.clock - (still ? 9 : 0));
  if (to.id === "bet") n.trial = 0;
  if (TRIAL.starts[to.id] !== undefined) n.trial = Math.max(n.trial, TRIAL.starts[to.id]);
  if (to.id === "again") n.met = true;
}
export function run(n, { id }, went, dt, { still }) {
  if (still && TRIAL.starts[id] !== undefined) n.trial = TRIAL.starts[id] + 3.6;
  else if (went && (id.startsWith("try-") || id === "right" || id === "wrong")) n.trial = Math.min(id === "try-1" || id === "try-2" ? TRIAL.more - 0.05 : TRIAL.end + 40, n.trial + went);
}

// ---- what the stage shows. `beat` says where we are: { id, who }; `n` what the clock knows:
//   t       seconds since this beat began
//   clock   seconds since the insect came nearer, which its poison goes by
//   glass   the lens in the visitor's hand, or on its way
//   lift    which of the three is pointed at, each from 0 to 1
//   trial   seconds of the trial
// The three windows of the trial: which scene, and what lies in the middle of it, side by side
// (three enzymes, two pumps, three pockets) and one above the other.
// On a phone the first of them reaches up behind what lies along the top.
const ROWS = [0, 0.42, 0.71, 1], FREE = 0.13;
const PANES = { bee: ["cell", [840, 535], [760, 517]], bug: ["pumps", [768, 535], [840, 540]], worm: ["skin", [888, 535], [768, 560]] };
export function stageAt(beat, n, { tall }) {
  const { id, who } = beat, t = n.t, base = { room: true, soft: 0 };
  const feeds = {
    bee: { now: n.clock, born: STREAM.bee }, cell: { now: n.clock, born: STREAM.bee, unknown: id === "bee-2" ? [n.clock - t + unknownAt()] : undefined },
    bug: { now: n.clock, born: STREAM.bug }, nerve2: { now: n.clock, born: STREAM.locks, beside: n.usual ?? [] },
    worm: { now: n.clock, born: STREAM.worm }, skin: { now: n.clock, born: STREAM.worm },
    pumps: { now: n.trial, born: TRIAL.born.bug },
  };
  if (["intro", "open"].includes(id)) return { ...base, place: ["flower"], push: 1 + 0.035 * ease(n.since / 14) };
  if (["guess", "kept"].includes(id)) return { ...base, place: ["flower"], push: 1.035, soft: 0.5 * ease(id === "guess" ? t / 0.9 : 1) };
  if (id === "pick" || id === "again") {
    // from the flower into the meadow; after a find it is there already
    const k = id === "pick" && !n.met ? clamp(t / 1.7) : 1;
    return { ...base, place: k < 1 ? ["flower", "pick", k, "over"] : ["pick"], soft: k < 1 ? 0.5 : 0, push: 1.035, pick: { lift: n.lift, away: 0 } };
  }
  if (id === "come") return { ...base, place: ["pick"], feeds, pick: { chosen: who, k: clamp(t / 1.15), lift: n.lift } };
  if (id.endsWith("-seek") || id.endsWith("-hint") || id === "into") return { ...base, place: [who], feeds, glass: n.glass };
  // the picture that goes into the slide is the last one, with both walls in it
  if (id === "drop") return { ...base, place: [THINGS[who].onto], feeds, glass: n.glass, beside: Number(who === "bug"), ...after(who, 0) };
  if (id === "bee-1" || id === "bee-2") return { ...base, place: ["cell"], feeds };
  if (id === "bug-1" || id === "bug-2") return { ...base, place: ["nerve2"], feeds, beside: id === "bug-2" ? 1 : ease((t - 0.2) / 1.1) };
  if (id === "bug-3") return { ...base, place: ["guests"], ...after("bug", t) };
  if (id === "worm-1") return { ...base, place: ["skin"], feeds };
  if (id === "worm-2") return { ...base, place: ["pair"], ...after("worm", t) };
  // three windows side by side, which open from the middle of each
  const T = n.trial, open = id === "bet" ? ease((t - 0.1) / 1.2) : 1;
  const panes = ORDER.map((name, i) => {
    const [scene, wide, high] = PANES[name], [a, b] = tall ? [ROWS[i], ROWS[i + 1]] : [i / 3, (i + 1) / 3], mid = (a + b) / 2;
    return { name: scene, from: mid - ((b - a) / 2) * open, to: mid + ((b - a) / 2) * open, spot: tall ? high : wide, zoom: tall ? 0.51 : 1.05, mid: tall && !i ? (FREE + b) / 2 : mid };
  });
  return { ...base, place: ["pick"], pick: { away: ease((t - 0.7) / 0.6) * (id === "bet") }, panes, feeds: { ...feeds, cell: { now: T, born: TRIAL.born.bee }, skin: { now: T, born: TRIAL.born.worm } } };
}
// the poison nobody knows comes when the voice speaks of it
const unknownAt = () => sayingAt("bee-2", "But") - 1.4;
// what comes behind the picture that goes into its slide: four insects with the same lock, and
// two caterpillars of the same age
const after = (who, t) =>
  who === "bug" ? { windows: along([[0.9, 0], [3.1, 4]], t, clamp), same: along([[3.4, 0], [4.2, 1]], t) } : who === "worm" ? { grown: [along([[0.6, 0.42], [5.8, 0.98]], t), along([[0.6, 0.42], [5.8, 0.64]], t)] } : { pick: { lift: {} } };
// The usual lock beside the bug's own gets its poison at the moment it comes into sight.
export const usualFrom = (clock) => [clock + 0.5, clock + 1.2, Infinity];

// ---- small paper labels: what it says, in which scene, where, from when to when in the beat
const TAGS = {
  "bee-1": [["enzyme", "cell", 840, 566, 0.9, 99]],
  "bee-2": [["an unknown poison", "cell", 1318, 332, unknownAt() + 2.6, 99, [1150, 158]]],
  "bug-1": [["most animals\nusual lock", "nerve2", 634, 884, 1.3, 99, [583, 856]], ["milkweed bug\nchanged lock", "nerve2", 902, 884, 1.3, 99, [953, 856]]],
  "worm-1": [["pockets in its skin", "skin", 768, 700, 0.9, 99, [768, 700]]],
  "bug-3": [["leaf beetle", "guests", 622, 470, 1.3, 99], ["milkweed bug", "guests", 700, 912, 1.8, 99], ["fly", "guests", 1345, 895, 2.3, 99], ["monarch", "guests", 1496, 236, 2.8, 99, [1128, 220]]],
  "worm-2": [["stores little", "pair", 0, 0, 1.2, 99], ["stores much", "pair", 1, 0, 1.2, 99]],
};
TAGS["bug-2"] = TAGS["bug-1"].map(([a, b, x, y, , to, high]) => [a, b, x, y, 0, to, high]);
const PAIR = [{ x: 330, y: 300, w: 820 }, { x: 1060, y: 520, w: 820 }], PAIR_TALL = [{ x: 768, y: 280, w: 660 }, { x: 768, y: 760, w: 660 }];
export function tagsAt(beat, tall) {
  return (TAGS[beat.id] ?? []).map(([name, scene, x, y, from, to, high]) => {
    const at = tall && high ? high : [x, y];
    return { name, scene, at: scene === "pair" ? on((tall ? PAIR_TALL : PAIR)[x], [1330, 866]) : scene === "cell" && tall ? [closer(at[0]), at[1]] : at, from, to };
  });
}

// ---- where to hold the lens: a line through the insect's own painting
export const targets = ({ who }, { tall }) => [{ who, scene: who, line: THINGS[who].find.map((p) => on(seat(who, tall), p)) }];
// and what one sees there
export const behind = (who) => {
  const { behind: scene, lens, slide } = THINGS[who];
  return { scene, lens, slide };
};
// where the three stand in the meadow, as boxes to press on: [left, top, right, bottom]
export const boxOf = (who, { tall, size: [w, h], where }) => {
  const at = row(who, tall, w / h), [a, b] = { bee: [[140, 10], [1340, 1010]], bug: [[10, 10], [1526, 1010]], worm: [[20, 10], [1520, 1010]] }[who];
  return [...where(...on(at, a), "pick"), ...where(...on(at, b), "pick")];
};
export const SPOTS = { bee: BEE.door, bug: BUG.knot, worm: WORM.door };

// ---- and where nothing can be drawn: the painting that says the most in each beat
export const plainAt = ({ id, who }) =>
  /^(intro|open|guess|kept|watch)$/.test(id) ? null : `poison/${id === "bug-3" ? "guests" : /^(bee|bug|worm)-[123]$/.test(id) || id === "drop" ? { bee: "cell", bug: "nerve", worm: "skin" }[who] : "meadow"}.webp`;

// and what stands in it: the insect from outside, or what was found in it
export const stillOf = ({ id, who }) => (!who ? null : /-(seek|hint)$/.test(id) || id === "come" ? `poison/${{ bee: "bee-shut", bug: "bug", worm: "worm-shut" }[who]}.webp` : `room/found-${who}.webp`);

// ---- the same case told from beginning to end, for whoever would rather watch (poisonStory.js)
export const WATCH = retold([{ story: STORY, words: TOLD }], { voices: ["poison/voice.mp3"], next: "pick", yours: { yours: { way: "detox" } } });

// ---- its last page: one question that nobody has answered, and the three of them as answers
export const FILE = {
  ask: "Which of them could live with Vileplume?",
  open: "Nobody has tried it yet. Choose one, and stamp the page.",
  filed: "Nobody has tried it yet, so the case stays open, with your theory in it.",
  missing: "Look at it through the lens first.",
  endOf: ({ guess }) => (guess ? `end-${guess}` : "end"),
};

// ---- the room, as the page needs it
export const ROOM = {
  key: "toxinResistance", number: "03", label: "Vileplume's Toxic Pollen", specimen: "vileplume",
  asks: "Who can live with a poisonous flower?",
  about: "Vileplume's pollen is poison, and insects still visit flowers like it. Look under the skin of three of them, and find out how they do it.",
  voice: "poison/room.mp3", plain: "poison/plain.webp", takes: "80 seconds", steps: NAMES,
};
