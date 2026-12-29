// The herbarium as a building: where each page stands, and the doors between.
//
// Measured in the units of its painting, public/map/plan.webp, a square of 1254
// seen from straight above with north at the top. The outlines here were read
// off its walls, so a new painting needs new numbers.
export const PLAN = 1254;

// `shape` is the room's outline, `at` the spot where the cat settles in it, and
// `tag` where its name hangs, on a wall. `guest` is where another cat stands when it comes
// to visit (strolls.js). `reach`, for a building too narrow for a thumb on a phone's map,
// is how far around it a touch still counts.
export const ROOMS = {
  hall: { label: "Exhibition Hall", to: "/exhibition", at: [631, 458], guest: [484, 462], tag: [631, 42], shape: "M132 500 V196 Q132 30 300 30 H955 Q1122 30 1122 196 V500 Z" },
  gallery: { label: "Gallery", to: "/", at: [627, 676], guest: [756, 640], tag: [619, 806], shape: "M378 542 H860 V806 H378 Z" },
  reading: { label: "Reading Room", to: "/manuscripts", at: [240, 744], guest: [136, 640], tag: [187, 522], shape: "M187 511 A155 155 0 1 1 186.9 511 Z" },
  grafting: { label: "Grafting Bench", to: "/grafting-bench", at: [1012, 672], guest: [944, 744], tag: [1052, 806], shape: "M902 542 H1203 V806 H902 Z" },
  mounting: { label: "Mounting Room", to: null, at: [476, 916], guest: [434, 1040], tag: [493, 1136], shape: "M360 848 H627 V1136 H360 Z" },
  key: { label: "Key", to: "/key", at: [706, 1046], guest: [764, 930], tag: [761, 1130], shape: "M653 848 H870 V1136 H653 Z" },
  propagation: { label: "Propagation Bench", to: "/future-species", at: [1062, 902], guest: [984, 1012], tag: [1052, 1136], shape: "M898 848 H1206 V1136 H898 Z" },
  // in the armchair, where head of security spends most of its shifts
  attic: { label: "Curator's Note", to: "/about", at: [135, 1052], guest: [248, 1060], tag: [186, 1156], shape: "M40 962 L187 862 L332 962 V1158 H40 Z" },
  // a building of its own, at the end of the path that starts at the bench's garden door
  evidence: { label: "Evidence Room", to: "/evidence-room", at: [1183, 352], guest: [1183, 262], tag: [1183, 206], shape: "M1130 206 H1236 V430 H1130 Z", reach: "M1074 172 H1254 V486 H1074 Z" },
  // outside: the gravel before the front door, where the notebook is read
  garden: { label: "Notebook", to: "/notebook", at: [756, 1206], tag: [588, 1214], shape: "M704 1146 H808 V1251 H704 Z", place: "the front garden, with your notebook" },
};

// The doors, each as the two ends of its passage, from the first room to the
// second. The curator's attic is up the library's winding stair.
const DOORS = [
  ["hall", "gallery", [631, 487], [631, 562]],
  ["reading", "gallery", [336, 679], [394, 679]],
  ["gallery", "grafting", [848, 679], [917, 679]],
  ["gallery", "mounting", [492, 794], [492, 864]],
  ["gallery", "key", [751, 794], [751, 864]],
  ["grafting", "propagation", [1047, 794], [1047, 864]],
  ["grafting", "evidence", [1110, 584], [1182, 410]],
  ["reading", "attic", [184, 788], [184, 884]],
  ["key", "garden", [760, 1112], [757, 1164]],
];

// Where each habitat grows on the hall's floor.
export const PLOTS = {
  dragon: [310, 122],
  psychic: [538, 128],
  rock: [735, 135],
  ice: [905, 100],
  flying: [998, 176],
  fairy: [240, 262],
  normal: [425, 180],
  fighting: [541, 252],
  steel: [790, 206],
  fire: [1030, 268],
  none: [806, 326],
  water: [664, 348],
  bug: [392, 300],
  dark: [220, 388],
  ground: [414, 424],
  electric: [556, 444],
  poison: [790, 430],
  ghost: [982, 374],
};

// A wrong address leaves you outside the front door too.
const OUTSIDE = { room: "garden", at: ROOMS.garden.at };

// Where in the building an address stands.
export function placeOf(pathname, habitats) {
  if (pathname.startsWith("/specimen/")) return { room: "mounting", at: ROOMS.mounting.at };
  if (pathname.startsWith("/habitat/")) {
    const key = habitats.find((h) => pathname.endsWith(`/${h.slug}`))?.key;
    return PLOTS[key] ? { room: "hall", plot: key, at: PLOTS[key] } : OUTSIDE;
  }
  const room = Object.keys(ROOMS).find((r) => ROOMS[r].to === pathname);
  return room ? { room, at: ROOMS[room].at } : OUTSIDE;
}

// The way from one place to another, through the doors. Every room is convex, so
// between two of its doors a straight line never meets a wall.
export function walk(from, to) {
  const before = { [from.room]: null };
  const queue = [from.room];
  while (queue.length && !(to.room in before)) {
    const here = queue.shift();
    for (const [a, b, atA, atB] of DOORS) {
      for (const [near, far, out, into] of [[a, b, atA, atB], [b, a, atB, atA]]) {
        if (near !== here || far in before) continue;
        before[far] = { room: here, through: [out, into] };
        queue.push(far);
      }
    }
  }
  const steps = [];
  for (let r = to.room; before[r]; r = before[r].room) steps.unshift(...before[r].through);
  return [from.at, ...steps, to.at];
}

// The same way as a clock walks it, off softly and softly to a stop: from 0 to 1 it says
// where that is, and how far to the right (or the left, below zero) this stretch leads.
export function stretch(path) {
  const lengths = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
  const whole = lengths.reduce((a, b) => a + b, 0);
  return {
    whole,
    at(p) {
      let gone = whole * (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
      let i = 0;
      while (i < lengths.length - 1 && gone > lengths[i]) gone -= lengths[i++];
      const k = lengths[i] ? Math.min(1, gone / lengths[i]) : 1, [a, b] = [path[i], path[i + 1]];
      return { spot: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], across: b[0] - a[0] };
    },
  };
}
