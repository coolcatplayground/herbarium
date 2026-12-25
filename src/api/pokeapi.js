import { SPECIMENS } from "../data/collection";

// What the site knows about a Pokémon came from PokéAPI, but no page asks it
// anything: `npm run roster:refresh` collects the facts once and they travel
// with the site. Lists read src/data/collection.js; a specimen's face opens the
// one sheet it needs, here.
const sheets = new Map();

export function loadSheet(name) {
  if (!sheets.has(name)) {
    const sheet = fetch(`${import.meta.env.BASE_URL}dex/${name}.json`).then((res) => {
      if (!res.ok) throw new Error(`${res.status}`);
      return res.json();
    });
    // Only an answer is kept. A failure is forgotten, so coming back asks again.
    sheet.catch(() => sheets.delete(name));
    sheets.set(name, sheet);
  }
  return sheets.get(name);
}

// Official-artwork sprite URL for a given National Dex id. Shared by every
// page/component that shows a Pokémon sprite, so there's one source of
// truth for the sprite path.
// Sprites are served from our own origin rather than hotlinked. See
// scripts/fetch-sprites.mjs: raw.githubusercontent is a source host that
// rate-limits, so a public site pulling ~300 images per visitor from it would
// start blanking glass cases as soon as it got traffic.
const SPRITE_REMOTE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export function spriteUrl(id, shiny = false) {
  return `${import.meta.env.BASE_URL}sprites/${id}${shiny ? "-shiny" : ""}.png`;
}

// The small copy, for anywhere a sprite is painted at list size. The full
// artwork is 475x475 and averages 125 KB; a gallery card paints it at about
// 162 CSS pixels and the Grafting Bench at 22, so every list view was pulling
// roughly ten times the pixels it could show. These are 320px WebP at about 8%
// of the file — see the note in scripts/fetch-sprites.mjs.
//
// The specimen sheet deliberately does NOT use this: it is the one place the
// artwork is the point, and it also carries the shiny toggle, which has no
// thumbnail.
export function thumbUrl(id) {
  return `${import.meta.env.BASE_URL}sprites/thumb/${id}.webp`;
}

export function remoteSpriteUrl(id, shiny = false) {
  return `${SPRITE_REMOTE}/${shiny ? "shiny/" : ""}${id}.png`;
}

// Falls back to the upstream copy if a local sprite is missing — which happens
// on a fresh clone before `npm run sprites` has been run, and would otherwise
// look like a broken site to anyone starting the project up for the first time.
// Guarded so a genuinely dead image cannot loop between the two.
export function onSpriteError(event) {
  const img = event.currentTarget;

  // A missing thumbnail steps down to the full local artwork first, not
  // straight to the network — on a fresh clone that file is usually there,
  // since the thumbnails are generated from it.
  //
  // Its own flag, deliberately. Sharing `spriteFallback` would let the
  // thumbnail step consume the single fallback anyone gets, and the local
  // artwork would never have its turn.
  const thumb = img.src.match(/sprites\/thumb\/([\w-]+)\.webp$/);
  if (thumb && !img.dataset.thumbFallback) {
    img.dataset.thumbFallback = "1";
    img.src = `${import.meta.env.BASE_URL}sprites/${thumb[1]}.png`;
    return;
  }

  if (img.dataset.spriteFallback) return;
  img.dataset.spriteFallback = "1";
  // Seasonal forms are stored as home-<slug>[-shiny].png and come from a
  // different upstream directory than the official artwork.
  const home = img.src.match(/sprites\/home-([\w-]+?)(-shiny)?\.png$/);
  if (home) {
    img.src = `${SPRITE_REMOTE.replace("official-artwork", "home")}/${home[2] ? "shiny/" : ""}${home[1]}.png`;
    return;
  }
  const art = img.src.match(/sprites\/(\d+)(-shiny)?\.png$/);
  if (art) img.src = remoteSpriteUrl(art[1], Boolean(art[2]));
}


// Each version mapped to the release it belongs to and the year that release
// reached English-speaking players — the entries being cited are the English
// ones, so the English date is the honest one to print.
//
// Paired versions are grouped deliberately rather than derived from the year,
// because year alone gets 2022 wrong: Legends: Arceus and Scarlet & Violet
// share it but are not the same publication.
const RELEASES = {
  red: ["Pokémon Red & Blue", 1998],
  blue: ["Pokémon Red & Blue", 1998],
  yellow: ["Pokémon Yellow", 1999],
  gold: ["Pokémon Gold & Silver", 2000],
  silver: ["Pokémon Gold & Silver", 2000],
  crystal: ["Pokémon Crystal", 2001],
  ruby: ["Pokémon Ruby & Sapphire", 2003],
  sapphire: ["Pokémon Ruby & Sapphire", 2003],
  firered: ["Pokémon FireRed & LeafGreen", 2004],
  leafgreen: ["Pokémon FireRed & LeafGreen", 2004],
  emerald: ["Pokémon Emerald", 2005],
  diamond: ["Pokémon Diamond & Pearl", 2007],
  pearl: ["Pokémon Diamond & Pearl", 2007],
  platinum: ["Pokémon Platinum", 2009],
  heartgold: ["Pokémon HeartGold & SoulSilver", 2010],
  soulsilver: ["Pokémon HeartGold & SoulSilver", 2010],
  black: ["Pokémon Black & White", 2011],
  white: ["Pokémon Black & White", 2011],
  "black-2": ["Pokémon Black 2 & White 2", 2012],
  "white-2": ["Pokémon Black 2 & White 2", 2012],
  x: ["Pokémon X & Y", 2013],
  y: ["Pokémon X & Y", 2013],
  "omega-ruby": ["Pokémon Omega Ruby & Alpha Sapphire", 2014],
  "alpha-sapphire": ["Pokémon Omega Ruby & Alpha Sapphire", 2014],
  sun: ["Pokémon Sun & Moon", 2016],
  moon: ["Pokémon Sun & Moon", 2016],
  "ultra-sun": ["Pokémon Ultra Sun & Ultra Moon", 2017],
  "ultra-moon": ["Pokémon Ultra Sun & Ultra Moon", 2017],
  "lets-go-pikachu": ["Pokémon Let's Go, Pikachu! & Let's Go, Eevee!", 2018],
  "lets-go-eevee": ["Pokémon Let's Go, Pikachu! & Let's Go, Eevee!", 2018],
  sword: ["Pokémon Sword & Shield", 2019],
  shield: ["Pokémon Sword & Shield", 2019],
  "brilliant-diamond": ["Pokémon Brilliant Diamond & Shining Pearl", 2021],
  "shining-pearl": ["Pokémon Brilliant Diamond & Shining Pearl", 2021],
  "legends-arceus": ["Pokémon Legends: Arceus", 2022],
  scarlet: ["Pokémon Scarlet & Violet", 2022],
  violet: ["Pokémon Scarlet & Violet", 2022],
  "legends-za": ["Pokémon Legends: Z-A", 2025],
};

// Short names for a single version, used to label a passage when the two
// halves of one release disagree — Sword and Shield ship different text for
// the same species more often than not.
const VERSION_SHORT = {
  "black-2": "Black 2",
  "white-2": "White 2",
  "omega-ruby": "Omega Ruby",
  "alpha-sapphire": "Alpha Sapphire",
  "ultra-sun": "Ultra Sun",
  "ultra-moon": "Ultra Moon",
  "lets-go-pikachu": "Let's Go, Pikachu!",
  "lets-go-eevee": "Let's Go, Eevee!",
  "legends-arceus": "Legends: Arceus",
  "legends-za": "Legends: Z-A",
  "brilliant-diamond": "Brilliant Diamond",
  "shining-pearl": "Shining Pearl",
  firered: "FireRed",
  leafgreen: "LeafGreen",
  heartgold: "HeartGold",
  soulsilver: "SoulSilver",
};

export function shortVersion(slug) {
  return VERSION_SHORT[slug] || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatVersion(slug) {
  const known = RELEASES[slug];
  if (known) return known[0];
  return shortVersion(slug);
}

// The record turned into a bibliography: one item per publication, oldest
// first, each carrying the passages it actually printed.
//
// A release can hold more than one passage — the paired versions frequently
// print different text — so each is kept with the versions that carry it,
// rather than silently showing one and dropping the other.
export function buildBibliography(record) {
  const releases = new Map();

  record.forEach(({ text, versions }) => {
    versions.forEach((slug) => {
      const [title, year] = RELEASES[slug] || [formatVersion(slug), null];
      if (!releases.has(title)) releases.set(title, { year, passages: new Map() });
      const release = releases.get(title);
      if (!release.passages.has(text)) release.passages.set(text, []);
      release.passages.get(text).push(slug);
    });
  });

  return [...releases]
    .sort((a, b) => (a[1].year ?? 9999) - (b[1].year ?? 9999))
    .map(([title, { year, passages }]) => ({
      title,
      year,
      cite: year ? `${title} (${year})` : title,
      passages: [...passages].map(([text, versions]) => ({ text, versions })),
    }));
}

// The species' Pokédex record: every distinct English entry, with the games it
// appeared in. Paired versions almost always share wording, so entries are
// de-duplicated by text — Cacnea has 18 English entries but only 8 distinct
// observations, and the count that matters is the second one.
//
// Kept in the order PokéAPI gives them, which runs roughly oldest game first,
// so the record reads as a chronology of observations rather than a pile.
export function getPokedexRecord(entries) {
  const seen = new Map();
  entries.forEach(([version, raw]) => {
    const text = raw.replace(/[\n\f\u00ad]/g, " ").replace(/\s+/g, " ").trim();
    if (!text) return;
    if (!seen.has(text)) seen.set(text, []);
    seen.get(text).push(version);
  });
  return [...seen].map(([text, versions]) => ({ text, versions }));
}

// The entry printed under the name: the first one ever published.
export function getFlavorText(entries) {
  return entries.length ? entries[0][1].replace(/[\n\f\u00ad]/g, " ") : "";
}

// The single line of descent that this specimen actually belongs to: from the
// root of its chain, through the specimen, and on to the end of its own branch.
//
// This is deliberately not the whole family tree. Rendering every branch meant
// Leafeon dragged in all eight Eeveelutions side by side and needed ~480px,
// while a specimen sheet only ever needs to answer "what did this become, and
// what did it come from". Branches not taken aren't discarded silently though —
// each node records its siblings so the divergence can still be named.
//
// Note it walks by *species* name: an alternate form like `venusaur-mega` has
// species `venusaur`, and chain nodes are keyed by species, so matching on the
// roster name would never find the specimen in its own chain.
// Adds collection context to a raw lineage: which nodes are actually specimens
// in this herbarium, and which alternate forms belong to each.
//
// Two things an evolution chain can't tell you on its own:
//
//   1. A chain node isn't necessarily a specimen here. Leafeon's chain root is
//      Eevee, which isn't a Grass-type and so isn't in the collection. Its
//      seven siblings aren't either — a herbarium doesn't keep a Vaporeon — so
//      linking to them was offering pages for things this collection doesn't
//      hold. Siblings not held are dropped; an ancestor not held is kept,
//      because it's real ancestry, but marked and left unlinked.
//
//   2. A chain names *species* while the collection holds *forms*, and the two
//      don't always match: its Pumpkaboo is `pumpkaboo-average`, its Voltorb is
//      only ever Hisuian, and Megas appear in no chain at all. So each species
//      is looked up through the forms held under it, the ordinary one first.
export function annotateLineage(lineage) {
  const heldAs = (species) => {
    const held = SPECIMENS.filter((s) => s.species === species);
    return { held, self: held.find((s) => s.base) ?? held[0] ?? null };
  };

  return lineage.map((node) => {
    const { held, self } = heldAs(node.name);
    return {
      ...node,
      // Label and link by the form the collection holds, so a Hisuian-only line
      // doesn't point at a Voltorb this herbarium doesn't keep.
      name: self?.name ?? node.name,
      id: self?.id ?? node.id,
      speciesName: node.name,
      inCollection: Boolean(self),
      forms: held.filter((s) => s !== self),
      siblings: node.siblings.map((s) => heldAs(s).self).filter(Boolean),
    };
  });
}

export function buildLineage(chain, targetSpeciesName) {
  function labelFor(how) {
    if (!how) return null;
    if (how.level) return `at level ${how.level}`;
    if (how.item) return `via ${how.item.replace(/-/g, " ")}`;
    if (how.trigger === "trade") return "via trade";
    if (how.friendship) return "via high friendship";
    return `via ${how.trigger?.replace(/-/g, " ") || "special condition"}`;
  }
  const nodeOf = (node, siblings) => ({ name: node.name, id: node.id, trigger: labelFor(node.how), siblings });

  // Walk down from the target along its own branch. Where a node forks, follow
  // the first child and record the rest rather than splitting the display.
  function descend(node) {
    const out = [];
    let current = node;
    while (current.next.length > 0) {
      const [next, ...rest] = current.next;
      out.push(nodeOf(next, rest.map((r) => r.name)));
      current = next;
    }
    return out;
  }

  const path = [];
  function findPath(node, siblings) {
    path.push(nodeOf(node, siblings));
    if (node.name === targetSpeciesName) return node;
    for (const next of node.next) {
      const others = node.next.filter((c) => c !== next).map((c) => c.name);
      const hit = findPath(next, others);
      if (hit) return hit;
    }
    path.pop();
    return null;
  }

  const found = findPath(chain, []);
  // Species that aren't in their own chain (data gaps, odd forms) still get a
  // usable line rather than an empty panel.
  if (!found) return [nodeOf(chain, []), ...descend(chain)];
  return [...path, ...descend(found)];
}
