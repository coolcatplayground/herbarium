// Where each paper is kept in the Reading Room: in the file of its case. Every case
// on the Grafting Bench has one, and one more holds the papers no case has claimed.
//
// Nothing has to be filled in here for a new paper. It goes into the file of the
// specimen it names in public/manuscripts.txt, takes the next free binding there,
// and wears the start of its own title on the spine. A new case in graftingCases.js
// gets a file by itself as well: the next cloth, and its specimen's plate on the
// cover. What FILES adds is what the file says when it is opened.
import { CLOTHS } from "./caseCloths";
import cases from "./graftingCases";
import SPINES from "./spines.json";

// `kin`: the specimens whose papers belong here. `asks` and `about` stand inside the
// lid. `stand`: the small thing beside the books.
const FILES = {
  roselia: {
    kin: ["budew", "roselia", "roserade"],
    bindings: [1, 2, 3, 4, 5],
    stand: "rose",
    asks: "Why is one hand red and the other blue?",
    about: "Roselia carries a red rose and a blue one. This case follows the pigment through the cells of a petal, and asks what it would take to turn it blue, or nearly black.",
  },
  cacnea: {
    kin: ["cacnea", "cacturne"],
    bindings: [6, 7, 8],
    stand: "cactus",
    asks: "How do you get through a drought without moving?",
    about: "Cacnea lives where it may not rain for weeks. This case looks at cell walls that fold instead of tearing, and at pores that open only at night.",
  },
  vileplume: {
    kin: ["oddish", "gloom", "vileplume", "bellossom"],
    bindings: [9, 10, 11],
    stand: "bellflower",
    asks: "Who can live with a poisonous flower?",
    about: "Vileplume\u2019s pollen is poison, and insects still visit flowers like it. This case compares three ways of living with it: break it down, change the lock, or keep it.",
  },
};
const LOOSE = {
  key: "further",
  label: "Further Reading",
  bindings: [12, 13, 14, 15],
  stand: "mushrooms",
  cloth: "chestnut",
  asks: "What has no case of its own yet?",
  about: "Fungi that steer ants, plants that hold their neighbours back, and a fish without any males. Good papers, waiting for a case to claim them.",
};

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
const ORDER = Object.keys(CLOTHS).filter((c) => c !== LOOSE.cloth);

export function shelve(papers, known = cases) {
  const left = new Set(papers);
  const files = Object.entries(known).map(([specimen, { caseKey, caseNumber, label }], i) => ({
    key: caseKey, number: caseNumber, label, specimen,
    kin: [specimen], bindings: SPINES.map((_, n) => ((n * 4 + i) % SPINES.length) + 1),
    cloth: ORDER[i % ORDER.length], plant: `library/files/plants/${specimen}.webp`,
    ...FILES[specimen],
  }));
  return [...files, { ...LOOSE, number: null, plant: picture(LOOSE.stand) }].map(({ kin, bindings, cloth, stand, ...file }) => {
    const mine = [...left].filter((p) => !kin || kin.includes(p.relatedSpecimen));
    mine.forEach((p) => left.delete(p));
    mine.sort((a, b) => a.year.localeCompare(b.year) || a.authors.localeCompare(b.authors));
    return {
      ...file,
      cloth: { name: cloth, ...CLOTHS[cloth] },
      stand: stand ? picture(stand) : null,
      books: mine.map((paper, i) => {
        const n = bindings[i % bindings.length];
        return { paper, title: spineTitle(paper), spine: { ...SPINES[n - 1], src: picture(`book-${String(n).padStart(2, "0")}`) } };
      }),
    };
  }).filter((file) => file.books.length);
}
