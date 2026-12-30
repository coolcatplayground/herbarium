// Where things are in the paintings of Case 03, in their own pixels (all of them are
// 1536 by 1024). Measured by hand; when a painting changes, so do these.

// The sheet of small parts is kept at three quarters of its size.
const crop = (...box) => box.map((x) => x * 0.75);
export const PARTS = {
  jaw: crop(20, 183, 364, 358), // the upper one, its hollow in the middle of the flat side
  half: crop(500, 67, 651, 471), // the left half of a pump, as the poison finds it
  step: crop(886, 67, 1037, 471), // the same with a step where the hollow was
  ball: crop(1203, 132, 1485, 413),
  stone: crop(44, 635, 339, 914), // a poison the enzyme does not know
  crumbs: [crop(427, 616, 592, 758), crop(595, 663, 713, 765), crop(439, 767, 575, 870), crop(558, 788, 710, 910)],
  gold: crop(887, 698, 1030, 840),
  teal: crop(1266, 694, 1419, 845),
  // the caterpillar's droppings, on a small sheet of their own
  drops: [0, 1, 2].map((n) => [n * 128, 0, n * 128 + 128, 112]),
};

// the bee: from the flower up its tongue, then along the gut to its kidney threads
export const BEE = {
  tongue: [[378, 520], [392, 470], [414, 428]],
  gut: [[826, 378], [862, 392], [905, 416], [945, 444], [980, 460]],
  thread: [[980, 460], [984, 438], [992, 416], [1012, 396], [1048, 388], [1088, 394]],
  // and for what is still whole: forward along its back, as the hemolymph flows, to the brain
  on: [[980, 460], [990, 426], [962, 380], [900, 347], [830, 330], [716, 300], [600, 272], [520, 262]],
  door: [1030, 402],
};
// round and round in the bug's hemolymph, which insects have instead of blood; `inside` is
// the same way as far as it can be seen with its side open, and `knot` where its nerves begin
export const BUG = { mouth: [455, 330], beak: [428, 336], knot: [710, 384], inside: [[652, 345], [690, 300], [780, 272], [880, 262], [980, 275], [1044, 315], [1040, 368], [960, 398], [850, 408], [750, 407], [684, 396]], loop: [[520, 285], [660, 255], [850, 292], [1050, 352], [1195, 414], [1060, 424], [860, 392], [680, 332]], door: [760, 300] };
// ten pockets under the caterpillar's skin, from its head to its tail; the way past all of
// them; and where on the leaf its droppings lie
export const WORM = {
  mouth: [1288, 418], bite: [1262, 440], neck: [1090, 400], door: [713, 476],
  pockets: [[973, 405], [910, 424], [845, 443], [780, 459], [713, 476], [647, 490], [580, 504], [510, 518], [441, 534], [374, 551]],
  past: [[1090, 400], [1040, 452], [900, 498], [760, 531], [620, 563], [480, 597], [340, 642], [236, 690], [184, 738]],
  end: [172, 748], pile: [[178, 872], [238, 852], [138, 908], [206, 918], [292, 880], [262, 930]],
};

// inside the kidney cell: four enzymes between the two folds, how wide one is, and
// the lane between them, which is just as wide as the poison that nobody breaks
export const CELL = { enzymes: [[600, 332], [840, 702], [1080, 332], [1320, 702]], wide: 200, lane: 517 };
// a phone sees less of it from side to side, so there they stand closer together
export const closer = (x) => 970 + (x - 960) * 0.86;
// the pumps in the wall of a nerve
export const NERVE = { pumps: [140, 490, 840, 1190, 1540], middle: 587, seat: 456, rim: 376 };
// Two walls side by side, parted by an upright line: on the left the pumps of most
// animals, on the right the bug's own. They mirror each other, nearest the line first;
// a phone sees one of each.
export const both = (tall) => {
  const line = 768, away = tall ? [185] : [182, 530];
  return { line, common: away.map((x) => line - x), changed: away.map((x) => line + x) };
};
// The skin from close by: six of the ten pockets, from the third on (`first`), how large the
// grain is that fills one, and where a grain comes to a stop below those that are taken.
export const SKIN = { pockets: [[1373, 517], [1132, 517], [888, 517], [650, 517], [407, 517], [163, 517]], first: 2, grain: 186, hemolymph: 900, under: 788, tries: [2, 3, 1, 4, 2, 3] };

// four guests on one milkweed, and where the round window of each hangs
export const GUESTS = [
  { name: "leaf beetle", at: [622, 365], window: [622, 200] },
  { name: "milkweed bug", at: [700, 790], window: [690, 622] },
  { name: "fly", at: [1345, 795], window: [1345, 612] },
  { name: "monarch", at: [1330, 165], window: [1322, 392] },
];

// How large an animal stands in the picture: its middle and its width. The words lie
// in the lower left of a wide picture, and the caterpillar is the longest of the three.
export const stand = (name, tall) => (tall ? { x: 768, y: 548, w: 866 } : name === "worm" ? { x: 1216, y: 486, w: 1254 } : { x: 1112, y: 512, w: 1390 });
export const STANDS = {
  // two caterpillars for the price: the one that stores little, the one that stores much
  pair: (tall) => (tall ? [{ x: 768, y: 280, w: 660 }, { x: 768, y: 760, w: 660 }] : [{ x: 430, y: 330, w: 960 }, { x: 1335, y: 560, w: 960 }]),
};
// Where the visitor looks for themself, the animals stand a little more to the middle, whole
// from outside (`seat`); and before that all three side by side, to be chosen from (`row`).
export const seat = (name, tall) => (tall ? { x: 768, y: 556, w: 880 } : { bee: { x: 850, y: 540, w: 1420 }, bug: { x: 830, y: 520, w: 1400 }, worm: { x: 800, y: 480, w: 1380 } }[name]);
// `aspect`: how much wider than high the picture is, for then they stand side by side.
export function row(name, tall, aspect = 2.1) {
  if (tall) return { bee: { x: 566, y: 300, w: 500 }, bug: { x: 968, y: 520, w: 520 }, worm: { x: 572, y: 776, w: 520 } }[name];
  const w = Math.min(700, (1024 * aspect - 90) / 3), i = { bee: -1, bug: 0, worm: 1 }[name];
  return { x: 768 + i * w * 0.96, y: 436 + 4 * i, w };
}
export const on = ({ x, y, w }, [u, v]) => [x + ((u - 768) * w) / 1536, y + ((v - 512) * w) / 1536];
