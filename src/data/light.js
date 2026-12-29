// Where the light copies are (scripts/make-light.mjs makes them), and which room
// each page stands in. No imports but this: the script reads it too.

// An address as the pages use it, "habitats/water.jpg", to its AVIF copies.
export const HABITAT_WIDTHS = [720, 1120, 1535];
export const CARD_WIDTHS = [400, 640];

// Every room with a page in it, and how far along the painting a phone stands.
export const ROOMS = [
  { image: "rooms/herbarium-hall.jpg", focus: "50%" }, // the Gallery
  { image: "rooms/specimen-room.jpg" }, // behind the film's title, in a frame of its own
  { image: "rooms/mounting-room.webp", focus: "50%" }, // a specimen's page
  { image: "rooms/exhibition-hall.webp", focus: "50%" }, // the hall and every habitat
  { image: "rooms/grafting-bench.webp", focus: "75%" },
  { image: "rooms/reading-room.webp", focus: "100%" },
  { image: "rooms/propagation-bench.webp", focus: "100%" },
  { image: "rooms/curator-room.webp", focus: "98%" },
  { image: "rooms/key-hall.webp", focus: "2%" }, // the Determination Key
  { image: "rooms/key-hall.webp", focus: "38%" }, // a wrong address
  { image: "rooms/front-garden.webp", focus: "100%" }, // the visitor's notebook
  { image: "rooms/evidence-room.webp" }, // a phone gets all of it, to look around in
  // the same rooms while the cat that works there is out (strolls.js)
  { image: "rooms/key-hall-away.webp", focus: "2%" },
  { image: "rooms/key-hall-away.webp", focus: "38%" },
  { image: "rooms/grafting-bench-away.webp", focus: "75%" },
  { image: "rooms/propagation-bench-away.webp", focus: "100%" },
  { image: "rooms/curator-room-away.webp", focus: "98%" },
];

// A screen no wider than this many times its height gets the tall copy.
export const TALL = 3 / 4;

const named = (path) => path.match(/^(.*\/)?([\w-]+)\.\w+$/);

export function roomFile(image, focus) {
  const [, folder, name] = named(image);
  return `${folder}avif/${name}${focus ? `-tall-${parseFloat(focus)}` : ""}.avif`;
}

export function habitatSet(image, base = "") {
  const [, folder, name] = named(image);
  return HABITAT_WIDTHS.map((w) => `${base}${folder}avif/${name}-${w}.avif ${w}w`).join(", ");
}

// Takes the finished address of a plate's card, base and all, because that is
// what the cards are handed. Null for anything that isn't one.
export function cardSet(url) {
  const m = typeof url === "string" && url.match(/^(.*plates\/card\/)([\w-]+)\.webp$/);
  return m ? CARD_WIDTHS.map((w) => `${m[1]}avif/${m[2]}-${w}.avif ${w}w`).join(", ") : null;
}

// A specimen's own page. In its case the plate stands at most 200px wide, for
// which the card's 640 is sharp on any phone; the whole plate is for looking
// closer, and for a small tablet, whose one column makes the case twice as wide.
//
// Sizes are worth getting right: a browser asks for the next size up as soon as
// a copy is one pixel short of what it was told.
export const CASE_SIZES = "(max-width: 760px) calc(57.5vw - 48px), 200px";
export function caseSet(plate) {
  const m = typeof plate === "string" && plate.match(/^(.*plates\/)([\w-]+)\.avif$/);
  return m ? `${m[1]}card/avif/${m[2]}-640.avif 640w, ${plate} 1500w` : null;
}
