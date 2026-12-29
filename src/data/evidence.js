// The Evidence Room (pages/EvidenceRoom.jsx): the curator's office at the end of the garden
// path, and the box on its desk. The painting is the page, so everything in here is
// measured on it, in its own pixels.
//
// The words are plain text and safe to rewrite by hand.
export const PAINTING = { image: "rooms/evidence-room.webp", width: 1672, height: 941 };

export const SIGN = {
  above: "At the end of the garden path",
  name: "The Evidence Room",
  text: "The curator’s office. Look around, and please put everything back where it was.",
};

// What there is to look at. `at` is the thing itself, [left, top, right, bottom], and `note`
// the spot on it that its slip of paper points to. A thing that stands in front of another
// comes after it.
export const THINGS = [
  { id: "door", name: "The door", at: [0, 0, 142, 941], note: [146, 596], says: "It leads out to the garden path, and back to the Grafting Bench.", way: { to: "/grafting-bench", text: "Go out" } },
  { id: "window", name: "The window", at: [828, 196, 1232, 404], note: [1096, 300], says: "Fog, since yesterday. The tree is doing its best." },
  { id: "jars", name: "The jars", at: [408, 10, 668, 186], note: [572, 60], says: "Dried flowers. The labels fell off, so now each of them is a mystery." },
  { id: "fern", name: "The fern", at: [470, 188, 558, 385], note: [514, 206], says: "I pressed it in my first week. It has kept its shape better than I have." },
  { id: "coat", name: "The coat", at: [150, 128, 384, 742], note: [262, 250], says: "Still damp. It was foggy where I went." },
  { id: "suitcase", name: "The suitcase", at: [208, 744, 432, 941], note: [322, 756], says: "Not unpacked yet. We are both pretending not to notice." },
  { id: "board", name: "The cork board", at: [1364, 0, 1672, 450], note: [1500, 214], says: "A greenhouse, a country road and a rose. The red string was meant to explain it." },
  { id: "drawers", name: "The drawers", at: [1412, 474, 1672, 941], note: [1520, 660], says: "Everything I could not explain, in order of size." },
  { id: "plate", name: "The pressed plant", at: [416, 532, 698, 638], note: [560, 548], says: "Under glass, so that nobody breathes on it. That includes me." },
  { id: "lamp", name: "The lamp", at: [638, 344, 880, 486], note: [800, 366], says: "It has been on all night. So have I." },
  { id: "chair", name: "The chair", at: [990, 584, 1258, 941], note: [1140, 604], says: "Head of security has applied for this chair. We are in talks." },
  { id: "cup", name: "The cup", at: [1076, 514, 1170, 578], note: [1122, 522], says: "Cold. I made it last night, and then I noticed something." },
  { id: "glass", name: "The magnifying glass", at: [924, 560, 1112, 614], note: [1040, 566], says: "For looking closely. People mind it more than plants do." },
];

// The box in the lamplight, and where the string of its tag goes over the edge of the desk:
// on a wide screen left of the chair, on a phone straight down, or it would hang outside.
export const BOX = { at: [760, 488, 968, 592], knot: [878, 583], edge: [752, 649], near: [899, 645] };

export const CASE = {
  kind: "Case file",
  name: "Bloom of Silence",
  about: "A mystery to play",
  sealed: "Sealed until the case is complete.",
  // for whoever tries it all the same, one after the other
  pressed: ["The wax holds. Not yet.", "Still sealed. Your patience has been noted.", "Head of security saw that."],
};
