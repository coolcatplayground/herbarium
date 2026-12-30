// Maps a specimen name to its Grafting Bench case, if one exists — lets a
// specimen page link straight to the matching case study instead of just
// pointing at the page in general. Keep this in sync with the case keys
// defined in pages/GraftingBench.jsx.
const graftingCases = {
  roselia: { caseKey: "pigment", caseNumber: "01", label: "Flower Pigment", asks: "Why is one hand red and the other blue?" },
  cacnea: { caseKey: "succulence", caseNumber: "02", label: "Water Economy", asks: "How do you get through a drought without moving?" },
  vileplume: { caseKey: "toxinResistance", caseNumber: "03", label: "Toxic Pollen Resistance", asks: "Who can live with a poisonous flower?" },
};

export default graftingCases;
