// Case 01, part two: how shiny Roselia gets its two dark hands. Told like part
// one (petalStory.js) and shown on the same kind of stage.
//
// The purple hand takes the road of part one, further: the black-red rose Black
// Magic holds 1400 micrograms of pigment per gram, a pink one 800 (Cheng et al.
// 2024). The black hand is a different mechanism. In black dahlias the pigment
// line was not turned up. A rival line, which makes colourless flavones out of
// the same half-made pieces, was shut, and everything became pigment (Thill et
// al. 2012: 13 of 14 black dahlias, with Chat Noir at 0.0). That Roselia's hand works this way is the case's theory, on top of
// its blue one, and the story says so.

import { DEEP_PURPLE, DEEP_RED, NEAR_BLACK, PALE, blueArm, lerpColor, pigment, roseColor, shinyBlue, shinyRed } from "./pigmentModel.js";
import { along, chapterIn, clamp, ease, layOut, steady } from "./storyTools.js";
import { FOCUS } from "./petalStory.js";

export const CHAPTERS = [
  { id: "two", title: "Shiny Roselia", seconds: 11, still: 7, say: "Shiny Roselia has one purple hand, and one that looks black. They get there by two different roads." },
  { id: "more", title: "The purple hand", seconds: 14, still: 13.5, say: "The first road we know already. The real rose Black Magic holds nearly twice as much pigment as a pink one." },
  { id: "other", title: "The black hand", badge: "our theory", seconds: 13, still: 12, say: "The black hand works differently. No petal is truly black: this is blue pigment, packed so tightly that hardly any light comes back." },
  { id: "rival", title: "1. The rival line", badge: "seen in dahlias", aloud: "First: the rival line.", seconds: 13, still: 11, say: "Halfway along, the ribbon has a fork. A rival line takes some of the half-made pieces, and makes something colourless." },
  { id: "shut", title: "2. Shut it", badge: "seen in dahlias", aloud: "Second: shut it.", seconds: 15, still: 14.5, say: "In most black dahlias, the pigment line was never turned up. The rival line was shut, so every piece became pigment." },
  { id: "black", title: "Almost black", seconds: 13, still: 12.5, say: "So this hand goes dark, cell by cell. In one black dahlia, the rival line measured zero. It is called Chat Noir: black cat." },
  { id: "yours", title: "Your turn", seconds: 7.5, still: 7.5, say: "Shut the rival line yourself. The slider is right below." },
];
export const { length: LENGTH, start } = layOut(CHAPTERS);

// Everything the story needs turned up besides its own slider. It is left that
// way at the end, because the last slider does nothing without it.
const UP = 96;
export const READY = { biosynthesis: UP, stabilization: UP, transport: UP, delphinidin: 100, decomposition: 100 };

// The colour of the sap: up to 1 it goes from pale to the hand's own colour, and
// from 1 to 2 the same pigment is packed closer and closer.
const PINK = 0.96, PURPLE = (0.96 * 1400) / 800, BLUE = 0.96, BLACK = 2.15;
// how much of what is over the full colour shows, before and after it is packed closer
const LOOSE = 0.1;

const HAND = {
  left: { hand: "left", deep: DEEP_RED, dense: DEEP_PURPLE, blue: 0 },
  right: { hand: "right", deep: blueArm(100, 100, 100).hue, dense: NEAR_BLACK, blue: 1 },
};
const COLORS = { pink: roseColor(UP), purple: shinyRed(UP), blue: blueArm(UP, 100, 100).color, black: shinyBlue(UP, 100, 100, 100) };

export const LABELS = {
  wide: {
    more: [["as in a pink rose: 800 µg/g", 1.1, 0.7, 6.2, 8.6], ["Black Magic: 1400 µg/g", 1.1, 0.7, 10, 14]],
    rival: [["rival line", 0.13, 0.665, 2.4, 13], ["colourless", 0.68, 0.615, 4.4, 13], ["pigment", 0.645, 0.8, 3.4, 13]],
    shut: [["rival line, shut", 0.13, 0.665, 4, 8], ["everything is pigment", 0.645, 0.8, 6, 9.5]],
  },
  tall: {
    more: [["pink rose: 800 µg/g", 0.86, 0.12, 6.2, 8.6], ["Black Magic: 1400 µg/g", 0.86, 0.12, 10, 14]],
    rival: [["rival line", 0.13, 0.42, 2.4, 13], ["colourless", 0.4, 0.42, 4.4, 13], ["pigment", 0.445, 0.95, 3.4, 13]],
    shut: [["rival line, shut", 0.13, 0.42, 4, 8], ["all pigment", 0.445, 0.95, 6, 9.5]],
  },
};
export const PLACES = {
  wide: [["Rival line", 0.27, 0.46], ["Pigment line", 0.5, 0.88]],
  tall: [["Rival line", 0.2, 0.36], ["Pigment line", 0.45, 0.5]],
};

export const storyAt = (t, { tall = false, yours, right, left }) => {
  const F = FOCUS[tall ? "tall" : "wide"], { more, other, rival, shut, black, yours: end } = start;
  const closed = along([[0, yours.flavone], [1.2, 0], [shut + 1.8, 0], [shut + 4.4, 100], [end + 0.3, 100], [end + 2.4, yours.flavone]], t);
  const levels = { ...(t < 0.05 ? yours : { ...yours, ...READY }), flavone: closed };
  const side = t < other + 4 ? HAND.left : HAND.right;

  const depth = along([[more + 1.4, 0], [more + 5.8, 2], [other + 0.3, 2], [other + 3.6, 0], [other + 4.5, 0], [other + 9, 2], [black + 1.2, 2], [black + 4, 1], [black + 7.2, 1], [black + 10, 0], [end + 1.4, 0], [end + 6.2, 2]], t, steady);
  const look = (k) => along([[rival, F.all[k]], [rival + 2.2, F.make[k]], [shut + 5.4, F.make[k]], [shut + 8.6, F.all[k]]], t);
  const sap = side === HAND.left ? along([[more + 6.4, PINK], [more + 9.4, PURPLE]], t) : t < end ? along([[shut + 4.4, BLUE], [shut + 7.8, BLACK]], t) : BLUE + (BLACK - BLUE) * (closed / 100);
  const packed = side === HAND.left ? along([[more + 6.6, LOOSE], [more + 8.6, 1]], t) : t < end ? along([[shut + 4.8, LOOSE], [shut + 7, 1]], t) : LOOSE + (1 - LOOSE) * (closed / 100);
  // nearly twice as much is made of everything, or nothing is made faster and only the fork is closed
  const pace = side === HAND.left ? along([[more + 5.6, 0.55], [more + 7.6, 0.96]], t) : 0.62;

  // dark for a moment, then back to where each hand began, and dark again once we have seen how
  const flash = along([[2.6, 0], [4, 1], [more + 0.1, 1], [more + 1.3, 0]], t);
  let front = [t < other ? flash : 1, t < black + 5 ? flash : along([[black + 7.6, 0.44], [black + 11.4, 1]], t)], tints = [COLORS.pink, COLORS.purple, COLORS.blue, COLORS.black];
  if (t >= end) {
    const f = along([[end, 0], [end + 1.5, 1]], t);
    front = [f, f];
    tints = [COLORS.purple, left ?? COLORS.purple, COLORS.black, right];
  }

  return {
    chapter: chapterIn(CHAPTERS, t),
    levels,
    stage: {
      ...side,
      depth,
      make: pace, keep: 0.98, move: 0.98,
      rival: side === HAND.left ? 0 : 1 - closed / 100, fork: side === HAND.right,
      sap, packed, haste: 1.6,
      focus: { u: look("u"), v: look("v"), zoom: look("zoom") },
      tints, front,
      gather: 1, reveal: 1, dawn: 1,
      shine: Math.max(clamp((t - 2.3) / 2.4), 0) * (t < more ? 1 : 0) + (t > black + 8 ? clamp((t - black - 9.4) / 2.4) : 0),
      wave: side === HAND.left ? [sap, sap, -2] : t < end ? [BLUE, BLACK, t < black ? -2 : along([[black + 3.6, 2.3], [black + 7.4, 40]], t, (x) => clamp(x) ** 1.6)] : [sap, sap, -2],
      lean: 1,
    },
  };
};

// The stage as the sliders have it. Wherever they stand, the sap has the colour
// the model gives the right hand; close to the full amount of pigment it gets
// there by packing it closer, as in the story.
export function liveAt({ depth, levels, left, right, focus, tall }) {
  const amount = pigment(levels).intensity / 100, shut = levels.flavone / 100, blue = levels.delphinidin / 100, tight = shut * blue;
  const { hue } = blueArm(100, levels.delphinidin, levels.decomposition), near = ease((amount - 0.86) / 0.1);
  const dark = lerpColor(hue, NEAR_BLACK, tight), level = amount * (1 + near * tight);
  return {
    depth,
    hand: "right", deep: lerpColor(dark, hue, near), dense: near > 0 ? lerpColor(hue, NEAR_BLACK, blue) : dark, blue,
    make: 0.62 * Math.min(1, amount / 0.6), keep: 0.98, move: 0.98,
    rival: 1 - shut, fork: true,
    sap: amount * (1 + near * tight * 1.2), packed: LOOSE + (1 - LOOSE) * tight, haste: 1.3,
    focus: focus ?? FOCUS[tall ? "tall" : "wide"].all,
    tints: [left, left, right, right], front: [0, 0],
    gather: 1, reveal: 1, dawn: 1, shine: 0, wave: [level, level, -2], lean: 1,
  };
}

// what the sap looks like at a level, for the small round picture
export const inkColor = (level, { deep, dense }) => (level <= 1 ? lerpColor(PALE, deep, clamp(level)) : lerpColor(deep, dense, clamp(level - 1)));

// What it says beyond the case's own paper, and where that can be checked. The page
// prints it under the paper.
export const SOURCES = [
  { says: "The black-red rose Black Magic, with 1400 micrograms of pigment in a gram of petal; a pink rose had 800", who: "Cheng et al.", year: 2024, journal: "Plants", doi: "10.3390/plants13233353" },
  { says: "Black dahlias: in 13 of 14 kinds the enzyme of the rival line was weak", who: "Thill et al.", year: 2012, journal: "BMC Plant Biology", doi: "10.1186/1471-2229-12-225" },
];

// Everything the player needs to know about this story (see stage/CaseStory.jsx).
export const STORY = {
  id: "shiny",
  voice: "petal/voice-shiny",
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
  needs: start.other,
  labels({ shape, chapter, values }) {
    if (chapter) return LABELS[shape][chapter] ?? [];
    const { stuck, stuckWords } = STORY.reading(values);
    return PLACES[shape].map(([name, u, v], i) => (i === stuck ? [`${name}: ${stuckWords}`, u, v, 0, 0, true] : [name, u, v]));
  },
  round: ["more", "rival", "shut", "cell"],
  stirred: ["more", "rival", "shut", "cell"],
  home: (shape, slider) => FOCUS[shape][slider ? STORY.lean[slider] : "all"],
  keep: ".case-slider",
  about: { shut: "flavone" },
  lean: { flavone: "make" },
  hand: (chapter) => (chapter === "more" ? "left" : "right"),
  outside: inkColor,
  leaves: (yours) => ({ ...yours, ...READY }),
  words: { play: "Play part two", step: "Step through part two", minutes: "90 seconds", leave: "To the slider", short: "Slider" },
  scene: ({ view, values }) => STORY.reading(values)[view],
  hint({ view, told, drawn, values: levels }) {
    if (!drawn) return ["Shiny Roselia", "Move the sliders, and its two hands follow."];
    if (!told && view === "rose") return ["Shiny Roselia", "Two dark hands, and two different ways to get there."];
    if (view !== "rose" && levels.delphinidin < 40) return ["The right hand", "It is still pink in here: the blue theory above has to be turned up first. Part two does that for you."];
    if (view === "petal") return ["The right hand", "The cells of its petal. Shut the rival line, and they go dark."];
    if (view === "rose") return ["Shiny Roselia", "The left hand follows the first three sliders, the right one the theory and this last one."];
    return ["Your turn", "Shut the rival line, and watch the sap grow denser. Everything else is still turned up from the story."];
  },
  reading(levels) {
    const shut = levels.flavone, pink = levels.delphinidin < 40;
    const looks = pink ? "still pink" : shut > 85 && pigment(levels).intensity > 80 ? "almost black" : shut > 40 ? "very dark" : "blue";
    return {
      main: ["Rival line shut", `${shut}%`],
      note: `Right hand: ${looks}`,
      stuck: shut > 60 ? -1 : 0,
      stuckWords: "takes its share",
      rose: `Shiny Roselia's two blooms. The right one looks ${looks}`,
      petal: `The cells of the right hand's petal, looking ${looks}`,
      cell: `The inside of a cell in the right hand. The rival line is ${shut}% shut, the sap looks ${looks}`,
    };
  },
};
