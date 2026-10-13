// Indexes public/plates/ into src/data/plates.json.
//
//   npm run plates
//
// The plates are the curator's own illustrations — one per specimen, drawn as
// the botanical part rather than the character, so that a picture of a corm is
// a picture of a corm. They replace the official artwork specimen by specimen:
// where a plate exists the site shows it, and where one does not it falls back
// to the sprite, so the collection is never half-broken while the set is drawn.
//
// Why a manifest rather than just trying the file: without one, every specimen
// with no plate yet costs a failed request and a console error on every gallery
// scroll — 147 of them today. The app imports this list and only ever asks for
// a plate it knows exists.
//
// Generated, never hand-edited. `npm run build` regenerates it, so a plate
// dropped into the folder is live at the next deploy with nothing else to do.
//
// The shiny plates in public/plates/shiny/ get a list of their own,
// src/data/shinyPlates.json, rather than a second key in this one: a count of
// plates is a count of specimens drawn, and a shiny is the same drawing again.
// The small copies the gallery cards use, in public/plates/card/, are listed
// the same way, in src/data/plateCards.json.
import { readdir, writeFile, mkdir } from "node:fs/promises";

const PLATES = new URL("../public/plates/", import.meta.url);
const OUT = new URL("../src/data/plates.json", import.meta.url);
const SHINY = new URL("../public/plates/shiny/", import.meta.url);
const SHINY_OUT = new URL("../src/data/shinyPlates.json", import.meta.url);
const CARD = new URL("../public/plates/card/", import.meta.url);
const CARD_OUT = new URL("../src/data/plateCards.json", import.meta.url);

// Whatever a browser will decode. WebP first because that is what these should
// be; the rest are here so a working file is never ignored for its extension.
const ALLOWED = /\.(webp|png|jpg|jpeg|avif|svg)$/i;

// slug -> file name, for every image in one folder.
async function index(folder) {
  let files = [];
  try {
    files = await readdir(folder);
  } catch {
    // An absent folder means no plates yet, which is a valid state.
  }

  const plates = {};
  for (const file of files.sort()) {
    if (!ALLOWED.test(file)) continue;
    // The key is the specimen slug, exactly as PokéAPI spells it and exactly as
    // field-notes.txt keys its blocks: bulbasaur, venusaur-mega, wo-chien.
    const name = file.replace(ALLOWED, "").toLowerCase();
    if (plates[name]) {
      console.warn(`  two files for "${name}" — keeping ${plates[name]}, ignoring ${file}`);
      continue;
    }
    plates[name] = file;
  }
  return plates;
}

async function run() {
  await mkdir(PLATES, { recursive: true });
  const plates = await index(PLATES);
  const shiny = await index(SHINY);
  // A shiny with no plain plate beside it would be a recolouring of nothing
  // the gallery shows, so it is not listed.
  for (const name of Object.keys(shiny)) if (!plates[name]) delete shiny[name];
  const cards = await index(CARD);
  for (const name of Object.keys(cards)) if (!plates[name]) delete cards[name];

  const names = Object.keys(plates);
  await writeFile(OUT, JSON.stringify(plates, null, 2) + "\n");
  await writeFile(SHINY_OUT, JSON.stringify(shiny, null, 2) + "\n");
  await writeFile(CARD_OUT, JSON.stringify(cards, null, 2) + "\n");
  console.log(
    names.length
      ? `plates: ${names.length} indexed — ${names.slice(0, 6).join(", ")}${names.length > 6 ? " …" : ""}`
      : "plates: none yet, the site falls back to sprites throughout",
  );
  console.log(`shiny plates: ${Object.keys(shiny).length} indexed, card copies: ${Object.keys(cards).length}`);
}

run();
