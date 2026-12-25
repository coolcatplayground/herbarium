// Where each paper stands in the Reading Room. One shelf for every case on the
// Grafting Bench, with the papers behind it, and one for everything else.
//
// Nothing has to be filled in here for a new paper. It goes to the shelf of the
// specimen it names in public/manuscripts.txt, takes the next free binding there,
// and wears the start of its own title on the spine.
import cases from "./graftingCases";
import SPINES from "./spines.json";

const SHELVES = [
  { of: "roselia", kin: ["budew", "roselia", "roserade"], bindings: [1, 2, 3, 4, 5], stand: "rose" },
  { of: "cacnea", kin: ["cacnea", "cacturne"], bindings: [6, 7, 8], stand: "cactus" },
  { of: "vileplume", kin: ["oddish", "gloom", "vileplume", "bellossom"], bindings: [9, 10, 11], stand: "bellflower" },
  { label: "Further Reading", bindings: [12, 13, 14, 15], stand: "mushrooms" },
];

// What fits on a spine: a few words out of the paper's own title, never new ones.
const SPINE_TITLES = {
  "lu-2021-rose-anthocyanin": "Color mutation in miniature roses",
  "luo-2017-rose-anthocyanin-degradation": "Anthocyanin degradation",
  "cheng-2024-rose-black-red-pigmentation": "Flower coloration in rose cultivars",
  "lee-2025-rose-f3-5-h-nhx": "Transgenic Rose \u2018Red Farm\u2019",
  "wolff-pucker-2025-black-pigmentation": "Dark side of anthocyanin",
  "fraderasoler-2022-succulent-cell-walls": "Elastic and collapsible",
  "fraderasoler-2022-succulent-syndrome-convergence": "The succulent syndrome",
  "tan-chen-2023-cam-transition": "C3 to CAM photosynthesis",
  "haas-2023-cyp336-detox": "Bee pollinators, toxic nectar",
  "dobler-2012-atpase-convergence": "Insect adaptation to cardenolides",
  "agrawal-2021-monarch-sequestration-cost": "Monarchs and milkweeds",
  "bamisile-2021-entomopathogenic": "Entomopathogenic fungi",
  "khamare-2022-allelopathy": "Allelopathy",
  "debekker-2015-zombie-ant-genomics": "Zombie ant biting behavior",
  "cerepaka-schlupp-2023-gynogenesis": "Gynogenesis in the Amazon Molly",
};

// The first part of a title, cut between two words.
export function spineTitle({ id, title }) {
  if (SPINE_TITLES[id]) return SPINE_TITLES[id];
  const start = title.split(/[:?]/)[0].trim();
  if (start.length <= 40) return start;
  return `${start.slice(0, 40).replace(/\s+\S*$/, "")}\u2026`;
}

const picture = (name) => `library/${name}.webp`;

export function shelve(papers) {
  const left = new Set(papers);
  return SHELVES.map(({ of, kin, label, bindings, stand }) => {
    const mine = [...left].filter((p) => !kin || kin.includes(p.relatedSpecimen));
    mine.forEach((p) => left.delete(p));
    mine.sort((a, b) => a.year.localeCompare(b.year) || a.authors.localeCompare(b.authors));
    const c = cases[of];
    return {
      key: c?.caseKey ?? "further",
      label: label ?? c.label,
      number: c?.caseNumber ?? null,
      stand: picture(stand),
      books: mine.map((paper, i) => {
        const n = bindings[i % bindings.length];
        return { paper, title: spineTitle(paper), spine: { ...SPINES[n - 1], src: picture(`book-${String(n).padStart(2, "0")}`) } };
      }),
    };
  }).filter((shelf) => shelf.books.length);
}
