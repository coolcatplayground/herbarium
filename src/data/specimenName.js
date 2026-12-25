// What a visitor calls a specimen.
//
// The collection files every form under PokéAPI's slug, species first:
// `venusaur-mega`, `exeggutor-alola`. That is right for a filename and wrong for
// a label, so everything printed or read aloud goes through here.
const REGIONS = { alola: "Alolan", galar: "Galarian", hisui: "Hisuian", paldea: "Paldean" };

const NAMES = {
  // the one name whose hyphen is its own
  "wo-chien": "Wo-Chien",
  "rotom-mow": "Mow Rotom",
  "shaymin-sky": "Sky Forme Shaymin",
  "zarude-dada": "Dada Zarude",
  "ogerpon-wellspring-mask": "Wellspring Mask Ogerpon",
  "ogerpon-hearthflame-mask": "Hearthflame Mask Ogerpon",
  "ogerpon-cornerstone-mask": "Cornerstone Mask Ogerpon",
  // the ordinary form of its species, where the suffix only means "the usual one"
  "pumpkaboo-average": "Pumpkaboo",
  "gourgeist-average": "Gourgeist",
  "shaymin-land": "Shaymin",
  "wormadam-plant": "Wormadam",
};

const capitalise = (words) => words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

export function specimenName(slug) {
  if (!slug) return "";
  if (NAMES[slug]) return NAMES[slug];
  const words = slug.split("-");
  const [species, form, ...rest] = words;
  if (form === "mega") return capitalise(["mega", species, ...rest]);
  if (REGIONS[form]) return capitalise([REGIONS[form], species]);
  if (["small", "large", "super"].includes(form)) return capitalise([form, species]);
  return capitalise(words);
}
