// The story Case 02's animation tells, as plain data: what is said, and what the
// stage shows at any second of it. No drawing here (see components/drought/).
//
// Three things carry a cactus through a drought. The walls of its water cells fold
// instead of breaking (Fradera-Soler et al. 2022, the case's own paper). Its pores
// open at night, when the air pulls less water out of them. And when the tank runs
// low they stay shut altogether, until it rains: the beavertail cactus opened its
// pores again in the first night after rain (Szarek et al. 1973). Three kinds of
// cactus lived through losing 81 percent of the water in their stems (Barcikowski
// and Nobel 1984).
//
// The drought that runs past in it is the case's own: the one build of nine that
// reaches the rain, day by day as droughtModel.js reckons it. The story does not
// say which one that is.

import { BUILDS, MAX_DAYS, MODES, SCHEDULES, initialSim, stepSim } from "./droughtModel.js";
import { along, chapterIn, clamp, ease, layOut, steady } from "./storyTools.js";

// `say` is what stands in the picture and is read out; `aloud` is said before it
// where a listener needs what a reader sees in the title. After changing a word,
// record the voice again: scripts/record-voice.mjs.
export const CHAPTERS = [
  { id: "dry", title: "No rain", seconds: 8.3, still: 8, say: "No rain for forty-five days. A cactus cannot walk to the water. So how does it get through?" },
  { id: "tank", title: "Cut it open", seconds: 7.4, still: 7.2, say: "Inside, a cactus is mostly one big tank: soft cells, filled with water." },
  { id: "fold", title: "1. Walls that fold", aloud: "First: walls that fold.", seconds: 11.4, still: 6.2, say: "As the water leaves, the cell walls fold up neatly, like a paper fan. When rain comes, they simply open again." },
  { id: "stiff", title: "A stiff wall", seconds: 8, still: 7.7, say: "A stiff wall cannot do that. It tears, and the cells die with water still in the tank." },
  { id: "leak", title: "The leak", seconds: 9.4, still: 9, say: "To take in air, a plant opens tiny pores. But by day, hot and dry air pulls the water out through them." },
  { id: "night", title: "2. Open at night", aloud: "Second: open at night.", seconds: 11.8, still: 9.4, say: "So a cactus opens them after dark, when the air is cool. It takes in carbon dioxide, and stores it until morning." },
  { id: "wait", title: "3. Shut, and wait", aloud: "Third: shut, and wait.", seconds: 10.8, still: 10.2, say: "When the tank runs low, the pores stay shut, day and night. It does not grow. It only waits." },
  { id: "rain", title: "Rain", seconds: 10.4, still: 6.6, say: "Then the rain comes, and the walls unfold. Real cacti have lost four fifths of their water, and lived." },
  { id: "yours", title: "Your turn", seconds: 6.8, still: 6.6, say: "There are nine ways to build a cactus below. Only one of them reaches the rain." },
];
export const { length: LENGTH, start } = layOut(CHAPTERS);

// ---- the drought that runs past: how full the tank is after every day of it
const runOut = (build, schedule) => {
  const days = [initialSim(build, schedule)];
  while (!days.at(-1).dead && days.at(-1).day < MAX_DAYS) days.push(stepSim(days.at(-1), build, schedule));
  return days;
};
export const RUNS = BUILDS.flatMap((b) => SCHEDULES.map((s) => ({ build: b.key, schedule: s.key, capacity: b.capacity, days: runOut(b, s) })));
export const REACHES = RUNS.filter(({ days }) => !days.at(-1).dead);
const TOLD = REACHES[0];
// a drought in the open, seen from outside: how full it is at any moment of it
export function tankAt(clock) {
  const d = clamp(clock / MAX_DAYS) * MAX_DAYS, i = Math.min(MAX_DAYS - 1, Math.floor(d)), at = (k) => TOLD.days[k].water / TOLD.capacity;
  return at(i) + (at(i + 1) - at(i)) * (d - i);
}

const NOON = 0.5, MIDNIGHT = 1;

// Small paper labels: what a thing is, where it is, and from when to when in its
// chapter. In the tissue places are parts of the stage from the middle outwards,
// at the pore they are pixels of the painting.
export const LABELS = {
  wide: {
    fold: [["wall", -0.16, 0.34, 2, 11.1], ["green cells: still full", 0.7, 0.74, 3, 11.1]],
    stiff: [["stiff wall", 0.02, 0.44, 1.8, 4.6], ["torn", 0.02, 0.44, 5.1, 7.7]],
    leak: [["pore", 1010, 96, 5.8, 9.2], ["water", 1020, -96, 6.3, 9.2]],
    night: [["carbon dioxide", 702, -96, 4.4, 9.7], ["stored as acid", 1343, 244, 6.8, 10.3]],
  },
  tall: {
    fold: [["wall", -0.5, 0.06, 2, 11.1], ["green cells: still full", 0.3, 0.86, 3, 11.1]],
    stiff: [["stiff wall", -0.3, 0.06, 1.8, 4.6], ["torn", -0.3, 0.06, 5.1, 7.7]],
    leak: [["pore", 1040, 128, 5.8, 9.2], ["water", 1010, -46, 6.3, 9.2]],
    night: [["carbon dioxide", 780, -20, 4.4, 9.7], ["stored as acid", 902, 306, 6.8, 10.3]],
  },
};
// The same places once the plant is the visitor's own.
const PLACES = {
  wide: { "-1": [["water cells", -0.3, 0.1], ["green cells", 0.8, 0.8]], 1: [["pore", 1010, 96]] },
  tall: { "-1": [["water cells", -0.3, 0.06], ["green cells", 0.4, 0.86]], 1: [["pore", 1040, 128]] },
};

// Everything the stage needs to know about one second of the story. `yours` is
// what the visitor has in the console: that is where the story leaves off.
export function storyAt(t, { tall = false, yours } = {}) {
  const { tank, fold, stiff, leak, night, wait, rain, yours: end } = start, chapter = chapterIn(CHAPTERS, t);
  const depth = along([
    [tank + 2.4, 0], [tank + 6.5, -1], [leak + 0.1, -1], [leak + 2.6, 0], [leak + 2.8, 0], [leak + 5.7, 1],
    [wait + 0.2, 1], [wait + 3.1, 0], [rain + 1.8, 0], [rain + 4.9, -1], [rain + 7.1, -1], [rain + 10.1, 0],
  ], t, steady);

  // the sky: a morning, a noon at the pore and the night after it, and then every
  // day of the drought, until the rain
  const dawn = 0.262, last = MAX_DAYS + 0.42, over = MAX_DAYS + NOON;
  const clock = along([
    [0, dawn], [tank, 0.37], [leak, 0.46], [night, NOON], [night + 0.2, NOON], [night + 3.6, MIDNIGHT - 0.02], [night + 9.5, MIDNIGHT + 0.03], [night + 11.7, 1.31],
    [wait + 2, 1.36], [wait + 9.6, last], [end, over],
  ], t, (x) => (t > wait + 2 && t < wait + 9.6 ? (x + ease(x) * 2) / 3 : steady(x)));

  // the water: folded down and opened again once, then lost behind stiff walls;
  // outside, as the case reckons it. On the way out of the torn tissue the cells stay
  // as they are until they are out of sight, and the plant itself is whole already.
  let full = 1;
  if (t >= fold && t < stiff) full = along([[fold + 0.8, 1], [fold + 5.8, 0.13], [fold + 6.6, 0.13], [fold + 10.4, 0.94]], t);
  else if (t >= stiff && t < leak + 1.9) full = along([[stiff + 1.2, 0.94], [stiff + 6, 0.34]], t);
  else if (t >= leak + 1.9 && t < wait + 0.6) full = 0.86;
  else if (t >= wait + 0.6 && t < rain + 2.4) full = Math.min(0.86, tankAt(clock));
  else if (t >= rain + 2.4) full = along([[rain + 4.4, tankAt(MAX_DAYS)], [rain + 9, 1]], t);
  const torn = t < leak + 1.9;

  const open = t < night ? along([[leak + 4.6, 0], [leak + 6.1, 1], [night, 1]], t) : along([[night + 0.2, 1], [night + 1.6, 0], [night + 2.6, 0], [night + 3.9, 1], [night + 9.8, 1], [night + 11.1, 0]], t);
  const close = along([[fold, 1], [fold + 2.4, 1.22], [stiff, 1.22], [stiff + 2.4, 1.1], [leak, 1.1]], t);

  const stage = {
    depth, clock, full,
    outside: t >= fold && t < wait + 0.6 ? 0.86 : full,
    // the weeks melt into one long exposure
    lapse: along([[wait + 1, 0], [wait + 2.1, 1], [wait + 9.6, 1], [wait + 10.7, 0]], t),
    stiff: torn ? along([[stiff + 0.1, 0], [stiff + 1.7, 1]], t) : 0,
    tear: torn ? along([[stiff + 2.8, 0], [stiff + 7.3, 0.6]], t) : 0,
    husk: 0,
    rain: along([[rain - 0.2, 0], [rain + 1.9, 1], [rain + 8, 1], [end + 0.8, 0.12], [end + 2.1, 0]], t),
    open: t < wait + 1 ? open : 0,
    haste: along([[leak, 1.2], [night + 1.6, 1.2], [night + 3, 1.6], [night + 9.4, 1.6], [night + 11, 1.2]], t),
    // day air pulls hard; the night air hardly
    out: t < night ? 1 : along([[night, 1], [night + 3.3, 0.22]], t),
    take: t < night ? 0.35 : t < night + 9.7 ? 1 : 0,
    use: t < night ? 1 : along([[night + 10, 0], [night + 11.2, 0.8]], t),
    acid: t < night ? 0 : along([[night + 3.6, 0.02], [night + 9, 0.8], [night + 10.2, 0.8], [night + 11.7, 0.4]], t),
    cut: along([[tank + 0.3, 0], [tank + 2.5, 1]], t),
    lean: 1 + 0.05 * ease(t / 8.3) * (1 - ease((t - tank) / 2.4)),
    focus: depth < 0 ? { x: tall ? 0 : 0.1, y: tall ? 0.04 : 0.02, zoom: t < rain ? close : 1.12 } : { x: tall ? 0 : 0.08, y: 0, zoom: along([[leak + 4.3, 1], [night + 1.7, 1.06], [night + 6.6, 1]], t) },
    // the round clock in the corner goes with the drought outside, and fills up again in the rain
    gauge: t >= wait + 2.2 && t < end ? { day: Math.min(MAX_DAYS, Math.floor(clock)), full: t < rain + 2.4 ? tankAt(clock) : full } : null,
  };
  if (t >= end) {
    // home to the plant the visitor had, at the hour it breathes
    const own = liveAt({ depth: 0, values: yours }), k = ease((t - end - 0.7) / 4.4), way = ((own.clock - over) % 1 + 1) % 1;
    stage.clock = stage.clock + way * k;
    for (const key of ["full", "stiff", "tear", "husk"]) stage[key] += (own[key] - stage[key]) * k;
    stage.outside = stage.full;
    stage.rain += (own.rain - stage.rain) * k;
  }
  return { chapter, stage };
}

// The stage as the console has it. It only says what day it is and how the plant
// is, and whether a whole season is running; hours and pores follow by themselves (see
// drought/hours.js).
export function liveAt({ depth, values, focus }) {
  const { build, schedule, sim } = values ?? {}, b = BUILDS.find((x) => x.key === build) ?? BUILDS[1], s = SCHEDULES.find((x) => x.key === schedule) ?? SCHEDULES[1];
  const now = sim ?? initialSim(b, s), breathes = now.dead ? "none" : MODES[now.mode].stomata, saved = now.day >= MAX_DAYS && !now.dead;
  const torn = now.cause === "rupture", strain = b.ruptureAfter === Infinity ? 0 : clamp(now.stressDays / b.ruptureAfter);
  return {
    live: true, depth, focus: focus ?? { x: 0.04, y: 0, zoom: 1.06 },
    clock: now.day + (breathes === "night" ? MIDNIGHT : NOON), running: Boolean(values?.running),
    full: saved ? 0.92 : clamp(now.water / b.capacity),
    // a stiff build is stiff from the start; a middling one gives out where it is strained
    stiff: b.key === "rigid" ? 1 : torn ? 0.85 : strain * 0.4,
    tear: torn ? 1 : strain * 0.3,
    husk: now.dead ? 1 : 0,
    rain: saved ? 1 : 0,
    breathes: saved ? "night" : breathes,
    // `drinks`: in the rain the ring goes with the plant in the picture
    gauge: { day: now.day, full: clamp(now.water / b.capacity), drinks: saved },
  };
}

// What the plant is doing, in a few words. The console says it in full.
const SHORTLY = {
  c3: ["Open by day", "It takes in the most air, and loses the most water."],
  cam: ["Open at night", "The cool air pulls little water out of it."],
  closed: ["Shut, and wilting", "Too dry to open by day, and it never learned the night."],
  idling: ["Shut, and waiting", "It earns nothing now, and loses next to nothing."],
};

// What it says beyond the case's own paper, and where that can be checked. The page
// prints it under the paper.
export const SOURCES = [
  { says: "Pores that stay shut, day and night, while a drought lasts", who: "Szarek, Johnson & Ting", year: 1973, journal: "Plant Physiology", doi: "10.1104/pp.52.6.539" },
  { says: "Three kinds of cactus that lived through losing 81 percent of the water in their stems", who: "Barcikowski & Nobel", year: 1984, journal: "Botanical Gazette", doi: "10.1086/337433" },
];

// Everything the player needs to know about this story (see stage/CaseStory.jsx).
export const STORY = {
  id: "drought",
  voice: "drought/voice",
  chapters: CHAPTERS,
  length: LENGTH,
  at: storyAt,
  live: liveAt,
  // what to look at, and how deep in that is
  views: [["cactus", "Cactus", 0], ["cells", "Cells", -1], ["pore", "Pore", 1]],
  ends: "cactus",
  viewAt: (depth) => (depth > 0.55 ? "pore" : depth < -0.55 ? "cells" : "cactus"),
  // whether the view has come to rest, and whether something lives there
  rests: (st) => Math.abs(st.depth) > 0.985 || st.depth === 0,
  inside: (st) => Math.abs(st.depth) > 0.4,
  // from when on the paintings of the inside have to be there
  needs: start.tank + 3.6,
  labels: ({ shape, chapter, depth = 0 }) => (chapter ? LABELS[shape][chapter] ?? [] : PLACES[shape][Math.round(depth)] ?? []),
  // chapters and views with the round clock in the corner, and those where the cells
  // give way to a finger
  round: ["wait", "rain", "cactus", "cells", "pore"],
  stirred: ["fold", "stiff", "cells"],
  unhurried: 3,
  keep: ".drought__run",
  // the visitor's own drought is under way
  busy: (values) => values?.sim?.day > 0,
  words: { play: "Play the case", step: "Step through the case", minutes: "90 seconds", leave: "To the drought", short: "Drought" },
  hint({ told, drawn, values }) {
    const { sim } = values ?? {};
    if (sim?.day > 0 && !sim.dead && sim.day < MAX_DAYS) return SHORTLY[sim.mode];
    if (sim?.dead) return [sim.cause === "rupture" ? "Torn" : "Dried out", `It lasted ${sim.day} day${sim.day === 1 ? "" : "s"}. Another build may last longer.`];
    if (sim?.day >= MAX_DAYS) return ["Rain", drawn ? "The one build of nine that lasts until it rains. Now it drinks." : "The one build of nine that lasts until it rains."];
    if (!drawn) return ["Cacnea's drought", "Choose how it is built, then let the days pass."];
    if (!told) return ["Cacnea's drought", "Forty-five days without rain, and three things that carry it through."];
    return ["Your turn", "Choose how it is built, then run the season. One of the nine ways reaches the rain."];
  },
  scene({ view, values }) {
    const { sim, build } = values ?? {}, b = BUILDS.find((x) => x.key === build) ?? BUILDS[1], full = Math.round(((sim?.water ?? b.capacity) / b.capacity) * 100), state = sim?.dead ? (sim.cause === "rupture" ? "its tissue torn" : "dried out") : MODES[sim?.mode ?? "c3"].label;
    const what = { cactus: "A barrel cactus on a dry plain, cut open so that its water tissue shows", cells: "The water cells inside the cactus", pore: "One pore in the skin of the cactus" }[view];
    return `${what}. Day ${sim?.day ?? 0} of the drought, ${full}% of its water left, ${state}`;
  },
};
