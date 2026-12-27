// The habitats' ink stamps. Each is a mask, so the page chooses the ink: the
// colour of the habitat's type, deep enough to be read as small print on the
// notebook's paper. The order is the order they stand in on the strip of small
// ones (scripts/import-notebook.mjs).
export const INK = {
  water: "#2d5ca6",
  ground: "#7d5c1d",
  fire: "#a8431c",
  rock: "#6f5d20",
  dark: "#5a4638",
  poison: "#7a3482",
  fighting: "#9a2b26",
  flying: "#6350aa",
  bug: "#5e6811",
  fairy: "#9c4b72",
  dragon: "#4b3a9e",
  ghost: "#584180",
  psychic: "#ad355f",
  steel: "#565e79",
  ice: "#24707a",
  electric: "#7f5d07",
  normal: "#736439",
  none: "#3d6b4c",
};
export const MARKS = Object.keys(INK);

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// `share` of the ink in a paper: the pale ground a stamp is printed on.
export function tinted(habitat, share, paper = "#fbf6e9") {
  const ink = channels(INK[habitat]);
  return `rgb(${channels(paper).map((p, i) => Math.round(p + (ink[i] - p) * share)).join(", ")})`;
}
