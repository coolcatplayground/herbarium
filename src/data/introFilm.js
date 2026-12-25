// The introduction at the top of the Gallery: its words, and where its pictures
// are.
//
// It is a film of how plants came to be, with specimens from the collection
// standing in it. The film is made outside this repo, and what arrives here is
// two video files, two posters and introFilm.json, all written by
// scripts/import-film.mjs. The JSON is read out of the film's own source, so
// the transcript and the tests are about the film visitors actually see.
//
// The title card is still the site's own, and still here: the film plays in
// front of it and leaves it behind.

import film from "./introFilm.json";

// Two cuts of the same film. A phone gets an upright one, drawn for its shape
// with the camera turning to each specimen and the words set larger, because
// 16:9 at phone width leaves a strip too short to read a caption in.
export const CUTS = {
  wide: { video: "film/toward-the-light.mp4", poster: "film/toward-the-light.webp" },
  tall: { video: "film/toward-the-light-tall.mp4", poster: "film/toward-the-light-tall.webp" },
};

// In seconds of the video. `lead` is the title and the trip back through time;
// the vine drawn along the foot of the picture starts counting after it.
export const { duration: DURATION, lead: LEAD, story: STORY, chapters: CHAPTERS } = film;

export const chapterAt = (t) => CHAPTERS.findLast((c) => t >= c.at) ?? CHAPTERS[0];

export const HELD = CHAPTERS.flatMap((c) => (c.specimen ? [{ ...c.specimen, chapter: c.id }] : []));

// The picture the title card stands in front of: the crest on the back wall of
// the Specimen Room, at the web copy the room itself uses.
export const TITLE_SHOT = "rooms/specimen-room.jpg";

export const TITLE = {
  // Not "Welcome to": the Gallery's own placard says that directly underneath,
  // and two welcomes in a row read as a stammer.
  eyebrow: "Open daily",
  name: "CC Herbarium",
  // The Curator's Note lists the staff: one cat, head of security, usually
  // asleep on duty. The stamp is its sign-off.
  sub: "Every Grass-type on record, pressed and filed beside the real plant it was clearly copied from.",
  stamp: "Approved by security (a cat)",
};

export const formatNo = (n) => `NO. ${String(n).padStart(4, "0")}`;

// What each specimen's place in the film rests on: words that have to be in its
// own entry in field-notes.txt. Only the test reads this. The film says nothing
// about a specimen that the collection doesn't already say, and a note that is
// rewritten so that it no longer does will turn the test red.
export const RESTS_ON = {
  treecko: ["sea slug", "chloroplasts"],
  dhelmise: ["anchor", "kelp"],
  lileep: ["crinoid"],
  "gourgeist-average": ["gourd", "digests itself"],
  exeggutor: ["palm"],
  sceptile: ["seed pods", "coal"],
  sunkern: ["sunflower", "1879"],
  tropius: ["banana"],
  vileplume: ["Rafflesia", "sticky"],
  morelull: ["Mycena", "foxfire"],
  gogoat: ["grows from the base"],
  "tapu-bulu": ["Ginkgo", "temple"],
  ferroseed: ["Xanthium", "iron"],
  torterra: ["moving forest", "gardens"],
  cacnea: ["Barrel"],
  jumpluff: ["dandelion", "seasonal winds"],
  kartana: ["Silica-edged", "thin as paper"],
  bulbasaur: ["Crocus"],
};

// The whole film as prose, for anyone who cannot or would rather not watch it.
// Screen readers get this instead of the film.
export const TRANSCRIPT = [
  ...CHAPTERS.map((c) => {
    const s = c.specimen;
    return `${c.name}, ${c.when}. ${c.captions.map((q) => q.text).join(" ")}${s ? ` In the picture: ${formatNo(s.no)}, ${s.part}, ${s.cf}.` : ""}`;
  }),
  `${TITLE.name}, ${TITLE.eyebrow.toLowerCase()}. ${TITLE.sub} ${TITLE.stamp}.`,
].join(" ");
