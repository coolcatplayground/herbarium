// Case 02 as something to investigate: what is said in every step, and what the stage shows
// there. No drawing in here, and no page either: what the room asks of this file stands at the
// top of poisonRoom.js.
//
// The facts are those of the told story and of the case's own texts, with the same papers behind
// them (see droughtStory.js). The drought of the trial is the case's own model (droughtModel.js), all nine
// ways to build a cactus at once; the page says that only the order of its days counts.

import { hour } from "../components/drought/hours.js";
import { BUILDS, MAX_DAYS, SCHEDULES } from "./droughtModel.js";
import { RUNS, STORY } from "./droughtStory.js";
import { LINES } from "./droughtRoomLines.js";
import { LEAD, STEPS as NAMES, leadsIn, path, retold, script, stepIn } from "./roomPath.js";
import { along, ease } from "./storyTools.js";
import { lines as SPOKEN } from "./droughtRoomVoice.json";
import { words as TOLD } from "./droughtVoice.json";

// ---- what is said
export { LEAD };
export const { line, lasts, sayingAt } = script(LINES, SPOKEN);
export const around = ({ id, who }) => (id === "come" ? `${who}-seek` : id === "into" ? TELLS[who][0] : TELLS[who].at(-1));
export const slipOf = (id) => id.replace("-hint", "-seek");

// ---- the three guesses, and which of the finds each of them is
export const GUESSES = [
  { key: "carry", name: "Carry water", about: "as much as you can hold", who: "fold" },
  { key: "night", name: "Wait for the night", about: "and open up when it is cool", who: "night" },
  { key: "shut", name: "Shut everything", about: "and wait for the rain", who: "shut" },
];

// ---- three moments of one drought, and what the lens finds in each. The hour and how full the
// tank is are those of the one plant of nine that reaches the rain.
// `find` is where the lens has to be held: lines on the body, from one side to the other (-1 to
// 1) and from its top to its foot (0 to 1).
const MIDDLE = [[[-0.26, 0.52], [0.26, 0.52]], [[-0.3, 0.66], [0.3, 0.66]]], SKIN = [[[-0.62, 0.24], [-0.8, 0.5], [-0.72, 0.8]], [[0.62, 0.24], [0.8, 0.5], [0.72, 0.8]]];
export const THINGS = {
  fold: {
    place: "Day 1, noon", name: "Folding walls", way: "it folds", picture: "cases/cactus-full.webp",
    clock: 0.5, full: 0.97, find: MIDDLE, lens: { spot: [-0.12, 0], span: 0.9 }, slide: { spot: [-0.12, 0], span: 0.75 },
    facts: [["What it saves", "The tank itself. It can empty without tearing."], ["The price", "The plant shrinks until the rain comes."], ["In the games", "Cacnea lives thirty days on the water in its body."]],
  },
  night: {
    place: "Day 10, midnight", name: "Night hours", way: "it opens at night", picture: "cases/cactus-half.webp",
    clock: 10, full: 0.65, find: SKIN, lens: { spot: [897, 190], span: 420 }, slide: { spot: [897, 190], span: 360 },
    facts: [["What it saves", "Most of the water: cool air pulls less of it out."], ["The price", "It takes in less air, and grows more slowly."], ["In the games", "Cacturne walks and hunts at night."]],
  },
  shut: {
    place: "Day 40, dusk", name: "Shut pores", way: "it waits", picture: "cases/cactus-empty.webp",
    clock: 39.765, full: 0.09, find: SKIN, lens: { spot: [897, 190], span: 420 }, slide: { spot: [897, 190], span: 360 },
    facts: [["What it saves", "Almost all that is left."], ["The price", "It gains nothing, and does not grow."], ["In the games", "Cacturne stands still all day, to keep its water."]],
  },
};
export const ORDER = Object.keys(THINGS);

// ---- which beat follows on which
const TELLS = { fold: ["fold-1", "fold-2", "fold-3"], night: ["night-1", "night-2"], shut: ["shut-1", "shut-2"] };
const TRYING = ["bet", "try-1", "try-2", "try-3", "try-4", "right", "wrong"];
export const next = path({
  order: ORDER, tells: TELLS,
  trial: { "try-1": () => ({ id: "try-2" }), "try-2": () => ({ id: "try-3" }), "try-3": () => ({ id: "try-4" }), "try-4": (log) => ({ id: log.bet === LAST ? "right" : "wrong" }) },
});
export const step = stepIn(TRYING);
export const seeks = (id) => /-(seek|hint)$/.test(id);
export const picks = (id) => id === "pick" || id === "again";
export const trayOf = picks;
export const waits = (id) => ["intro", "guess", "pick", "again", "bet", "right", "wrong"].includes(id) || seeks(id);
const same = leadsIn(["bet>try-1"]);
export const leads = (was, to) => to.id !== "bet" && (same(was, to) || (was.id.startsWith("try-") && /^(try-|right|wrong)/.test(to.id)));
export const leadsTo = ({ id }) => (id === "come" ? ["inside"] : []);
export const STEPS = [() => ({ id: "open" }), () => ({ id: "guess" }), () => ({ id: "pick" }), () => ({ id: "bet" })];
export const hint = ({ id, who }) => (id.endsWith("-seek") ? { id: `${who}-hint`, who } : null);
export const action = (id) => (id === "right" || id === "wrong" ? { name: "Put it in the case file", file: true } : null);
export const mine = ({ id }, { bet }) => (id === "wrong" && NINE.some((p) => p.key === bet) ? `my bet: ${nameOf(bet).toLowerCase()}` : null);
export const TAKES = { come: 1.25 };
export const HEARD = { "try-4": "rain" };

// ---- the trial: nine plants, each built in its own way, and one drought for all of them
export const WALLS = { rigid: "Stiff walls", moderate: "Walls that give a little", elastic: "Folding walls" };
export const HOURS = { c3: "by day", facultative: "switches", obligate: "at night" };
const OPENS = { c3: "open by day", facultative: "open by day, later at night", obligate: "open at night" };
export const NINE = RUNS.map((r) => {
  const { day, dead, cause, water } = r.days.at(-1);
  return { ...r, key: `${r.build}-${r.schedule}`, day, dead, torn: cause === "rupture", left: Math.round((water / r.capacity) * 100) };
});
export const LAST = NINE.find((p) => !p.dead).key;
const nameOf = (key) => {
  const p = NINE.find((x) => x.key === key);
  return `${WALLS[p.build]}, ${OPENS[p.schedule]}`;
};
export { nameOf };
// Each line has its days. The seconds of the trial run through all of them, one after the other.
export const TRIAL = (() => {
  const starts = {};
  let t = 0;
  for (const id of ["try-1", "try-2", "try-3", "try-4"]) {
    starts[id] = t;
    t += lasts(id);
  }
  const { "try-2": b, "try-3": c, "try-4": d } = starts;
  // day by day, faster where nothing happens
  const days = [[0, 0], [0.7, 0], [b - 1.2, 9.6], [b + 0.3, 10], [c - 1.3, 24.6], [c - 0.6, 25], [c + 1.4, 42], [c + 2.2, 42.4], [d - 0.7, 43], [d + 0.5, MAX_DAYS]];
  return { starts, end: t, days, rain: d + 0.4 };
})();
const straight = (x) => x;
export const dayAt = (t) => along(TRIAL.days, t, straight);
// and at which second a day has come, for whoever moves the knob
export function secondOf(day) {
  const i = TRIAL.days.findIndex(([, d]) => d >= day);
  if (i <= 0) return 0.7;
  const [[a, p], [b, q]] = [TRIAL.days[i - 1], TRIAL.days[i]];
  return a + ((b - a) * (day - p)) / (q - p || 1);
}
// what the page says of these days, next to their count
export const SUMS = ["The days are from our own sums.", "What counts is their order."];
export const lineAt = (t) => Object.keys(TRIAL.starts).findLast((id) => t >= TRIAL.starts[id]);
// how each of the nine is in a second of the trial: how full, how far gone. The days fly past,
// but a plant takes about a second to wilt.
const falls = Object.fromEntries(NINE.filter((p) => p.dead).map((p) => [p.key, secondOf(p.day)]));
export function plantAt(p, t) {
  const day = dayAt(t);
  if (day >= p.day && p.dead) return { full: p.days.at(-1).water / p.capacity, husk: ease((t - falls[p.key]) / 1.1) };
  const i = Math.min(p.days.length - 1, Math.floor(day)), at = (k) => p.days[Math.min(p.days.length - 1, k)].water / p.capacity;
  return { full: at(i) + (at(i + 1) - at(i)) * (day - i), husk: 0 };
}
// what has become of it by then, if anything has
export const standing = (p, day) => (p.dead && day >= p.day ? `day ${p.day}, ${p.torn ? "torn" : "dry"}` : day >= MAX_DAYS && !p.dead ? "it lives" : "");

// ---- what the clock has to know: which hour it is on the plain, how much of the picture is the
// cactus's own beside the usual one, and how far the drought has come
export const start = () => ({ sky: 0.3, own: 1, near: 0, lift: Object.fromEntries([...ORDER, ...NINE.map((p) => p.key)].map((k) => [k, 0])) });
const nextTime = (now, f) => Math.floor(now) + f + (f < now % 1 - 0.001 ? 1 : 0);
export function begin(n, to) {
  if (to.id === "open") n.noon = nextTime(n.sky, 0.47);
  if (to.id === "guess") n.dusk = nextTime(n.sky, 0.772);
  if (to.id === "come" || to.id === "into") n.own = 1;
  if (to.id === "bet") Object.assign(n, { trial: 0, near: 0 });
  if (TRIAL.starts[to.id] !== undefined) n.trial = Math.max(n.trial, TRIAL.starts[to.id]);
  if (to.id === "again" || to.id === "drop") n.met = true;
}
export function run(n, { id, who }, went, dt, { still }) {
  const to = (key, want, pace) => (n[key] = still ? want : n[key] < want ? Math.min(want, n[key] + dt * pace) : Math.max(want, n[key] - dt * pace));
  if (id === "intro") n.sky += still ? 0 : dt * 0.006;
  else if (id === "open") to("sky", n.noon ?? 0.47, 0.07);
  else if (id === "guess" || id === "kept") to("sky", n.dusk ?? 0.772, 0.24);
  // the usual one comes in when the voice speaks of it, and goes when the slide is laid down
  to("own", id === "fold-2" || id === "fold-3" || (id === "night-1" && n.t > 1) || id === "night-2" ? 0.5 : 1, who && id === "drop" ? 2.4 : 0.75);
  to("near", (id === "try-2" && n.trial > TRIAL.starts["try-3"] - 1.6) || id === "try-3" || id === "try-4" ? 1 : 0, 0.6);
  if (n.held) return;
  if (still && TRIAL.starts[id] !== undefined) n.trial = TRIAL.starts[id] + lasts(id) - 0.4;
  else if (went && (id.startsWith("try-") || id === "right" || id === "wrong")) n.trial = Math.min(TRIAL.end + 6, n.trial + went);
}

// ---- what the stage shows
// Three windows that open from the middle of each, or one of them that opens over the others.
function windowsAt(lift, open = 1, chosen = null, k = 0) {
  const i = ORDER.indexOf(chosen), a = (x) => (chosen === null ? x / 3 : x <= i ? (x / 3) * (1 - k) : 1 - (1 - x / 3) * (1 - k));
  return ORDER.map((who, j) => {
    const [l, r] = [a(j), a(j + 1)], mid = (l + r) / 2, half = ((r - l) / 2) * open;
    return { from: mid - half, to: mid + half, clock: THINGS[who].clock, full: THINGS[who].full, lift: ease(lift[who] ?? 0) * (1 - k), near: who === chosen ? k : 0 };
  });
}
// The usual pore and the cactus's own, each open so far, at one hour of the day.
function poresAt(clock, usual, mine, acid, full) {
  const { day } = hour(clock);
  return { usual: { open: usual, out: day, take: 0.4, use: 1, full: 1 }, mine: { open: mine, out: 0.22, take: 1, use: day, acid, full } };
}
// what is seen behind the glass, and in the lines told there
function insideAt(id, who, t, own) {
  if (who === "fold") {
    const w = id === "fold-2" ? along([[1.5, 0.97], [5.4, 0.13]], t) : id === "fold-3" ? along([[0.6, 0.13], [3.6, 0.95]], t) : id === "drop" ? 0.95 : 0.97;
    return { kind: "cells", own, mine: { full: w }, usual: { full: id === "fold-2" ? along([[1.5, 0.97], [5.4, 0.34]], t) : id === "fold-1" ? 0.97 : 0.34, stiff: 1, tear: id === "fold-2" ? along([[3.4, 0], [6.4, 0.6]], t) : id === "fold-1" ? 0 : 0.6 } };
  }
  if (who === "night") {
    const acid = id === "night-1" ? along([[1.4, 0.6], [5, 0.22]], t) : id === "night-2" ? along([[2.2, 0.22], [5.6, 0.85]], t) : id === "drop" ? 0.85 : 0.6;
    // the usual one opens as the sun comes up, and the cactus's own when it is gone
    const [usual, mine] = id === "night-1" ? [along([[2.1, 0], [3.1, 1]], t), along([[1.8, 1], [2.8, 0]], t)] : id === "night-2" ? [along([[1, 1], [2, 0]], t), along([[1.5, 0], [2.6, 1]], t)] : [0, 1];
    return { kind: "pore", own, ...poresAt(clockAt(id, who, t), usual, mine, acid, 0.65) };
  }
  const { day } = hour(clockAt(id, who, t));
  return { kind: "pore", own, usual: null, mine: { open: 0, out: 0.2, take: 0, use: day, acid: 0.14 * (1 - day), full: 0.09 } };
}
// While these lines are told, the hours go on: a night, a noon, and the next night.
function clockAt(id, who, t) {
  if (id === "night-1") return along([[1.2, 10.02], [3.3, 10.5]], t);
  if (id === "night-2" || (id === "drop" && who === "night")) return id === "drop" ? 11 : along([[0.2, 10.5], [2.3, 11]], t);
  if (id === "shut-1") return along([[0.1, 39.765], [2.6, 40], [3.6, 40.02], [6, 40.5]], t);
  if (id === "shut-2" || (id === "drop" && who === "shut")) return id === "drop" ? 40.52 : 40.5 + 0.002 * t;
  return THINGS[who]?.clock ?? 0.5;
}
export function stageAt(beat, n, { tall }) {
  const { id, who } = beat, t = n.t, base = { room: true, depth: 0, cut: 0, lean: 1, stiff: 0, tear: 0, husk: 0, rain: 0, lapse: 0, open: 0, out: 0, take: 0, use: 0, acid: 0, haste: 1.4, full: 0.97, clock: n.sky, turn: n.sky * Math.PI * 2 };
  if (id === "intro") return { ...base, aside: 1 };
  if (id === "open") return { ...base, aside: 1 - ease((t - 0.1) / 1.6) };
  if (id === "guess" || id === "kept") return { ...base, soft: 0.45 * ease(id === "guess" ? t / 0.9 : 1) };
  if (id === "pick" || id === "again") {
    const first = id === "pick" && !n.met;
    return { ...base, windows: windowsAt(n.lift, first ? ease((t - 0.25) / 1.3) : 1), soft: first ? 0.45 * (1 - ease(t / 0.7)) : 0 };
  }
  if (id === "come") return { ...base, windows: windowsAt(n.lift, 1, who, ease(t / 1.15)) };
  if (step(id) === 3) {
    const day = dayAt(n.trial), rain = ease((n.trial - TRIAL.rain) / 1.6) * Number(id !== "bet"), run = id === "bet" ? 0 : along([[0.4, 0], [1.3, 1], [TRIAL.rain - 0.6, 1], [TRIAL.rain + 0.5, 0]], n.trial);
    const plants = NINE.map((p) => {
      const at = plantAt(p, id === "bet" ? 0 : n.trial);
      return { ...at, full: !p.dead && rain > 0 ? Math.max(at.full, 0.92 * ease((n.trial - TRIAL.rain - 0.8) / 4)) : at.full, lift: n.lift[p.key] ?? 0 };
    });
    // one long exposure while the days fly past, and an evening when the rain comes
    const clock = day + 0.42 + 0.02 * (id === "bet" ? ease(t / 9) : 0);
    return { ...base, clock, turn: undefined, lapse: run, rain, field: { plants, near: ease(n.near), at: 7.5 } };
  }
  const { clock, full } = THINGS[who], here = { ...base, clock, turn: clock * Math.PI * 2, full };
  if (seeks(id) || id === "into") return { ...here, glass: n.glass && { ...n.glass, behind: insideAt(id, who, t, 1) } };
  const deep = insideAt(id, who, t, n.own), hours = clockAt(id, who, t);
  if (id === "drop") return { ...base, clock: hours, turn: hours * Math.PI * 2, windows: windowsAt(n.lift), glass: n.glass && { ...n.glass, behind: deep }, inside: deep };
  return { ...here, clock: hours, turn: hours * Math.PI * 2, inside: deep, tall };
}

// ---- small paper labels: what it says, on which of the two pictures, where, from when to when
// in the beat, and where on an upright stage
const TAGS = {
  "fold-1": [["water cells", "mine", -0.32, 0.36, 0.9, 99, [-0.3, 0.52]], ["green cells", "mine", 0.8, 0.62, 1.4, 99, [0.4, -0.5]]],
  "fold-2": [["stiff walls", "usual", 0, 0.62, 1.3, 99, [-0.4, 0.44]], ["folding walls", "mine", 0, 0.62, 1.3, 99, [-0.4, 0.62]]],
  "fold-3": [["stiff walls", "usual", 0, 0.62, 0, 99, [-0.4, 0.44]], ["folding walls", "mine", 0, 0.62, 0, 99, [-0.4, 0.62]]],
  "night-1": [["most plants", "usual", 660, 40, 2, 99, [420, 20]], ["cactus", "mine", 660, 40, 2, 99, [420, 20]], ["water", "usual", 1040, -70, 4, 99, [1120, 20]]],
  "night-2": [["most plants", "usual", 660, 40, 0, 99, [420, 20]], ["cactus", "mine", 660, 40, 0, 99, [420, 20]], ["carbon dioxide", "mine", 1080, -70, 2.6, 99, [1190, 0]]],
  "shut-1": [["pore", "mine", 1010, 96, 1, 99, [1060, 128]]],
  "shut-2": [["pore", "mine", 1010, 96, 0, 99, [1060, 128]]],
};
export const tagsAt = ({ id }, tall) => (TAGS[id] ?? []).map(([name, scene, u, v, from, to, high]) => ({ name, scene, at: tall && high ? high : [u, v], from, to }));

// ---- where to hold the lens
export const targets = ({ who }) => THINGS[who].find.map((points) => ({ who, scene: "plain", line: points }));
export const behind = (who) => ({ times: 1.75, lens: THINGS[who].lens, slide: THINGS[who].slide });
// the three windows, as boxes to press on
export function boxOf(who, { size: [w, h] }) {
  const i = ORDER.indexOf(who);
  return [(i / 3) * w, 0, ((i + 1) / 3) * w, h];
}

// ---- and where nothing can be drawn
export const plainAt = ({ id }) => (/^(pick|again|bet|try|right|wrong)/.test(id) ? "drought/plain.webp" : null);
export const stillOf = ({ id, who }) => (!who ? null : seeks(id) || id === "come" ? "cases/cactus-full.webp" : `room/found-${who}.webp`);

// ---- the same case told from beginning to end
export const WATCH = retold([{ story: STORY, words: TOLD }], { voices: ["drought/voice.mp3"], next: "pick", yours: { yours: null } });

// ---- its last page: one question that nobody has answered, and the three finds as answers
export const FILE = {
  ask: "Cacnea can walk. Which of the three does it still need?",
  open: "A cactus does all this because it cannot. Choose one, and stamp the page.",
  filed: "Nobody knows, so the case stays open, with your theory in it.",
  missing: "Look at this moment through the lens first.",
  endOf: ({ guess }) => (guess ? `end-${guess}` : "end-open"),
};

// ---- the room, as the page needs it
export const ROOM = {
  key: "succulence", number: "02", label: "Cacnea's Water Economy", specimen: "cacnea",
  asks: "How do you get through a drought without moving?",
  about: "Forty-five days without rain, and no way to walk to the water. Look into a cactus on three of these days, and find out what carries it through.",
  voice: "drought/room.mp3", plain: "drought/room.webp", takes: "80 seconds", steps: NAMES,
};
export { BUILDS, MAX_DAYS, SCHEDULES };
