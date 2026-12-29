// The story Case 01's animation tells, as plain data: what is said, and what the
// stage shows at any second of it. No drawing here (see components/petal/).
//
// Each claim is the case's own, and the case took it from Lu et al. 2021: a pale
// miniature rose, its natural deep pink mutant, and three stages that were all
// turned up in the mutant. The blue bloom and the shiny one are the case's
// theory, and the story says so.

import { blueArm, pigment, roseColor, shinyBlue, shinyRed, STAGES } from "./pigmentModel.js";
import { along, atWork, chapterIn, clamp, layOut, steady } from "./storyTools.js";

// `say` is what stands in the picture and is read out; `aloud` is said before it
// where a listener needs what a reader sees in the title. After changing a word,
// record the voice again: scripts/record-voice.mjs.
export const CHAPTERS = [
  { id: "roses", title: "Two roses", seconds: 8.6, still: 7.5, say: "One is pale. The other is its natural mutant, and it came out deep pink. What changed inside?" },
  { id: "petal", title: "Look closer", seconds: 6, still: 5.5, say: "A petal is a carpet of tiny domes, and every dome is one living cell." },
  { id: "cell", title: "Inside one cell", seconds: 7.8, still: 6.5, say: "Almost all of it is one store of clear sap, the vacuole. Pigment only shows once it is in there." },
  { id: "make", title: "1. Make it", aloud: "First: make it.", seconds: 8.9, still: 7.5, say: "Enzymes build the pigment ring by ring. Left as it is, it falls apart almost at once." },
  { id: "keep", title: "2. Keep it", aloud: "Second: keep it.", seconds: 8.3, still: 7.5, say: "A sugar is clipped on, and now the pigment holds. But it is still waiting outside." },
  { id: "move", title: "3. Move it", aloud: "Third: move it.", seconds: 8.8, still: 8.6, say: "Gates in the skin of the vacuole let it in, piece by piece, and the sap takes on colour." },
  { id: "together", title: "All three at once", seconds: 10, still: 9.8, say: "The deep pink did not come from one gene switching on. All three stages had been turned up together." },
  { id: "blue", title: "The blue hand", badge: "our theory", seconds: 8.5, still: 8.2, say: "This part is our own theory. Real roses lack the enzyme for blue pigment, so none has ever been truly blue." },
  { id: "shiny", title: "The shiny one", seconds: 6.6, still: 5, say: "Shiny Roselia goes darker still. How it does that is part two, further down." },
  { id: "yours", title: "Your turn", seconds: 5.6, still: 5.6, say: "Move a slider, and watch where the pigment gets stuck." },
];
const { length: LENGTH, start } = layOut(CHAPTERS);
export { LENGTH };

export const chapterAt = (t) => chapterIn(CHAPTERS, t);

// How far each stage is turned up: in the pale rose, and in its mutant.
export const LOW = 18;
export const HIGH = 96;

// Where to look inside the cell, on a wide stage and on an upright one. On a wide
// one the words lie over the lower left, so what a chapter is about stays clear of it.
export const FOCUS = {
  wide: { all: { u: 0.76, v: 0.512, zoom: 1 }, make: { u: 0.36, v: 0.62, zoom: 1.5 }, keep: { u: 0.5, v: 0.57, zoom: 1.45 }, move: { u: 0.7, v: 0.5, zoom: 1.45 } },
  tall: { all: { u: 0.66, v: 0.5, zoom: 1 }, make: { u: 0.34, v: 0.68, zoom: 1.45 }, keep: { u: 0.56, v: 0.5, zoom: 1.25 }, move: { u: 0.8, v: 0.5, zoom: 1.25 } },
};

// Small paper labels: what a thing is, where it is (u, v), and from when to when
// in its chapter.
export const LABELS = {
  wide: {
    cell: [["vacuole", 1.13, 0.42, 3.5, 8.1], ["nucleus", 0.13, 0.53, 4.2, 8.1]],
    make: [["enzymes", 0.2, 0.845, 2, 8.6], ["pigment", 0.57, 0.64, 2.9, 8.6]],
    keep: [["sugar", 0.5, 0.615, 2.1, 8]],
    move: [["gate", 0.875, 0.43, 2, 5]],
  },
  tall: {
    cell: [["vacuole", 0.91, 0.5, 3.5, 8.1], ["nucleus", 0.24, 0.24, 4.2, 8.1]],
    make: [["enzymes", 0.18, 0.5, 2, 8.6], ["pigment", 0.47, 0.5, 2.9, 8.6]],
    keep: [["sugar", 0.39, 0.5, 2.1, 8]],
    move: [["gate", 0.63, 0.5, 2, 5]],
  },
};
// The three stages where they happen, under their sliders' names, for when the
// sliders are the visitor's.
export const PLACES = {
  wide: [["Biosynthesis", 0.24, 0.5], ["Stabilization", 0.5, 0.385], ["Transport", 0.905, 0.43]],
  tall: [["Biosynthesis", 0.27, 0.48], ["Stabilization", 0.375, 0.3], ["Transport", 0.865, 0.5]],
};

// Who does the work of each stage in the painting. Turned down, a stage sends some of
// them to sleep, and the labels count who is up (components/petal/cellLife.js).
export const CREW = {
  wide: [["lines", 3], ["helpers", 3], ["gates", 5]],
  tall: [["lines", 2], ["helpers", 3], ["gates", 4]],
};
const crewAt = (shape, levels) => CREW[shape].map(([who, n], i) => `${atWork(levels[STAGES[i].key] / 100, n)} of ${n} ${who}`);

const COLORS = {
  pale: roseColor(LOW),
  deep: roseColor(HIGH),
  muddy: blueArm(HIGH, 100, 100, 0).color,
  blue: blueArm(HIGH, 100, 100, 100).color,
  purple: shinyRed(HIGH),
  black: shinyBlue(HIGH, 100, 100, 100, 100),
};

// Everything the stage needs to know about one second of the story. `yours` is
// where the visitor had the sliders, `right` the colour of their other bloom:
// that is where the story leaves off.
export function storyAt(t, { tall = false, yours, right }) {
  const F = FOCUS[tall ? "tall" : "wide"], { petal, cell, make, keep, move, together, blue, shiny, yours: end } = start;
  const level = (key, from) => along([[0, yours[key]], [1.2, LOW], [from + 0.8, LOW], [from + 3, HIGH], [end + 0.2, HIGH], [end + 2, yours[key]]], t);
  const levels = { biosynthesis: level("biosynthesis", make), stabilization: level("stabilization", keep), transport: level("transport", move) };
  const look = (k) => along([[make, F.all[k]], [make + 1.9, F.make[k]], [keep, F.make[k]], [keep + 2, F.keep[k]], [move, F.keep[k]], [move + 2, F.move[k]], [move + 4.7, F.move[k]], [move + 8, F.all[k]]], t);
  const depth = along([[petal + 0.2, 0], [petal + 4.8, 1], [cell + 0.1, 1], [cell + 3.8, 2], [together + 0.8, 2], [together + 3.4, 1], [together + 5.8, 1], [together + 8.4, 0], [end + 0.6, 0], [end + 4.9, 2]], t, steady);

  const now = pigment(levels), mine = roseColor(now.intensity);
  let tints = [COLORS.pale, COLORS.deep, COLORS.deep, COLORS.deep], front = [along([[together + 6.9, 0.44], [together + 9.8, 1]], t), 0];
  if (t < together + 4.6) front = [0, 0];
  if (t >= blue) {
    const second = t > blue + 4.3;
    tints = second ? [COLORS.deep, COLORS.deep, COLORS.muddy, COLORS.blue] : [COLORS.deep, COLORS.deep, COLORS.deep, COLORS.muddy];
    front = [0, second ? along([[blue + 4.5, 0], [blue + 7.4, 1]], t) : along([[blue + 0.5, 0], [blue + 3.5, 1]], t)];
  }
  if (t >= shiny) {
    const f = along([[shiny + 0.8, 0], [shiny + 2.1, 1]], t);
    tints = [COLORS.deep, COLORS.purple, COLORS.blue, COLORS.black];
    front = [f, f];
  }
  if (t >= end) {
    const f = along([[end, 0], [end + 1.4, 1]], t);
    tints = [COLORS.purple, mine, COLORS.black, right];
    front = [f, f];
  }

  return {
    chapter: chapterAt(t),
    levels,
    intensity: now.intensity,
    bottleneck: now.bottleneck,
    stage: {
      depth,
      make: levels.biosynthesis / 100, keep: levels.stabilization / 100, move: levels.transport / 100,
      sap: now.intensity / 100,
      focus: { u: look("u"), v: look("v"), zoom: look("zoom") },
      tints, front,
      // the morning comes up over them
      dawn: along([[0, 0.3], [5, 1]], t),
      shine: clamp((t - shiny - 0.7) / 2.2),
      wave: t >= end ? [now.intensity / 100, now.intensity / 100, -2] : [LOW / 100, HIGH / 100, t < together ? -2 : along([[together + 2.9, 2.3], [together + 6.3, 40]], t, (x) => clamp(x) ** 1.6)],
      rest: true,
      // the sap keeps up with the telling
      haste: 2,
      lean: 1 + 0.05 * clamp(t / 8),
    },
  };
}

// The same, once the sliders are the visitor's own.
export function liveAt({ depth, levels, left, right, focus, tall }) {
  const { intensity } = pigment(levels), level = intensity / 100;
  return {
    depth,
    make: levels.biosynthesis / 100, keep: levels.stabilization / 100, move: levels.transport / 100,
    sap: level,
    focus: focus ?? FOCUS[tall ? "tall" : "wide"].all,
    tints: [left, left, right, right], front: [0, 0],
    dawn: 1, shine: 0, wave: [level, level, -2], lean: 1,
    // so that a slider is answered at once
    rest: true, haste: 2,
  };
}

// Everything the player needs to know about this story (see stage/CaseStory.jsx).
export const STORY = {
  id: "pigment",
  voice: "petal/voice",
  chapters: CHAPTERS,
  length: LENGTH,
  at: storyAt,
  live: ({ values, ...rest }) => liveAt({ ...rest, levels: values }),
  // what to look at, and how deep in that is
  views: [["rose", "Rose", 0], ["petal", "Petal", 1], ["cell", "Cell", 2]],
  ends: "cell",
  viewAt: (depth) => (depth > 1.45 ? "cell" : depth > 0.5 ? "petal" : "rose"),
  // whether the view has come to rest in the cell, and whether life goes on in there
  rests: (st) => st.depth > 1.94,
  inside: (st) => st.depth > 1.2,
  // the painting of the cell has to be there from here on
  needs: start.cell,
  // the sliders' places, and which of them holds everything up
  labels({ shape, chapter, values }) {
    if (chapter) return LABELS[shape][chapter] ?? [];
    const { stuck } = STORY.reading(values), crew = crewAt(shape, values);
    return PLACES[shape].map(([name, u, v], i) => [`${name}: ${crew[i]}`, u, v, 0, 0, i === stuck]);
  },
  // chapters (and the view) in which the petal can only be seen in the small round
  // picture, and in which the sap can be stirred
  round: ["cell", "make", "keep", "move"],
  stirred: ["cell", "make", "keep", "move"],
  // where to look in the cell, and where when a slider is moved
  home: (shape, slider) => FOCUS[shape][slider ? STORY.lean[slider] : "all"],
  keep: ".case-slider",
  // which slider a chapter is about, and what it belongs to
  about: { make: "biosynthesis", keep: "stabilization", move: "transport" },
  lean: { biosynthesis: "make", stabilization: "keep", transport: "move" },
  leaning: 0.8,
  hand: () => "left",
  // looking round in the cell already: the invitation to play makes room for the labels
  busy: (_, view) => view === "cell",
  outside: (level) => roseColor(level * 100),
  // the sliders go back to where the visitor had them
  leaves: (yours) => yours,
  words: { play: "Play the case", step: "Step through the case", minutes: "80 seconds", leave: "To the sliders", short: "Sliders" },
  scene: ({ view, values }) => STORY.reading(values)[view],
  hint({ view, told, drawn }) {
    if (!drawn) return ["Pale to deep", "Move the sliders, and the rose follows."];
    if (view === "rose") return told ? ["The rose", "From out here you see only the result: its colour."] : ["Pale to deep", "Where does a rose keep its colour? Play the case, or go in and look."];
    if (view === "petal") return ["Its petal", "Every dome is one cell, and every cell runs the same three stages."];
    return ["Your turn", "Move a slider, and watch where the pigment gets stuck. You can stir the sap, too."];
  },
  reading(levels) {
    const { intensity, bottleneck } = pigment(levels);
    return {
      main: ["Pigment intensity", `${intensity}%`],
      note: `Bottleneck: ${bottleneck.label}`,
      stuck: intensity < 90 ? STAGES.indexOf(bottleneck) : -1,
      rose: `Roselia's rose at ${intensity}% pigment intensity`,
      petal: `The cells of the petal at ${intensity}% pigment intensity`,
      cell: `The inside of a petal cell. Pigment intensity ${intensity}%, held up at ${bottleneck.label}. At work: ${crewAt("wide", levels).join(", ")}`,
    };
  },
};
