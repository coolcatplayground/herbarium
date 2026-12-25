// Regenerates everything the site knows from PokéAPI, so that no visitor's
// browser ever has to ask for it. Run after PokéAPI gains new Grass-types, or
// the entries of a new game:
//
//   npm run roster:refresh
//
// It writes, and all of it is committed:
//   src/data/dex.json                   a line per specimen: what the gallery, the
//                                       key, the hall and the rooms read
//   public/dex/<name>.json              that specimen's sheet: measurements, stats,
//                                       dex entries, line of descent
//   src/data/__fixtures__/roster.json   the names the completeness test checks
//
// The asking used to happen in the browser: about 150 requests to open the
// gallery, 390 to open the key. One that failed left its specimen marked as
// plain Grass, in the wrong room, and localStorage kept it that way on every
// later visit. Here a request that fails stops the script and nothing is
// written, and a change arrives as a diff to review.
//
// The filters deliberately live here rather than being shared: a change to them
// shows up in that same diff instead of silently redefining the collection.
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import sizeForms, { HIDDEN_SIZE_FORMS } from "../src/data/sizeForms.js";
import { COMPANIONS } from "../src/data/companions.js";

const API = "https://pokeapi.co/api/v2";
const SHEETS = new URL("../public/dex/", import.meta.url);

// Purely cosmetic reskins, not biologically or typing-distinct variants.
const COSMETIC = ["-gmax", "-totem", "-cap", "-cosplay", "-starter", "-battle-bond", "-ash"];

const GENERATIONS = {
  "generation-i": "Kanto (Gen I)",
  "generation-ii": "Johto (Gen II)",
  "generation-iii": "Hoenn (Gen III)",
  "generation-iv": "Sinnoh (Gen IV)",
  "generation-v": "Unova (Gen V)",
  "generation-vi": "Kalos (Gen VI)",
  "generation-vii": "Alola (Gen VII)",
  "generation-viii": "Galar (Gen VIII)",
  "generation-ix": "Paldea (Gen IX)",
};

const asked = new Map();
function get(path) {
  if (!asked.has(path)) {
    asked.set(path, (async () => {
      for (let attempt = 1; ; attempt++) {
        const res = await fetch(`${API}/${path}`).catch(() => null);
        if (res?.ok) return res.json();
        if (attempt === 4) throw new Error(`PokéAPI would not give ${path} (${res ? res.status : "no answer"})`);
        await new Promise((r) => setTimeout(r, attempt * 1500));
      }
    })());
  }
  return asked.get(path);
}

const idOf = (url) => Number(url.split("/").filter(Boolean).pop());
const english = (list) => (list || []).filter((e) => e.language.name === "en");

// Only what the sheet prints. PokéAPI's own record of one Pokémon runs to
// 300 KB, nearly all of it moves.
const trimPokemon = (p) => ({
  id: p.id,
  name: p.name,
  height: p.height,
  weight: p.weight,
  types: p.types.map((t) => t.type.name),
  stats: p.stats.map((s) => [s.stat.name, s.base_stat]),
  shiny: Boolean(p.sprites.other?.["official-artwork"]?.front_shiny),
});

const trimChain = (node) => ({
  name: node.species.name,
  id: idOf(node.species.url),
  how: node.evolution_details[0]
    ? {
        level: node.evolution_details[0].min_level ?? undefined,
        item: node.evolution_details[0].item?.name,
        friendship: node.evolution_details[0].min_happiness ?? undefined,
        trigger: node.evolution_details[0].trigger?.name,
      }
    : undefined,
  next: node.evolves_to.map(trimChain),
});

// A species' depth in its own chain, in the key's words.
function stageOf(chain, name) {
  let at = -1;
  let deepest = 0;
  (function walk(node, depth) {
    if (node.name === name) at = depth;
    deepest = Math.max(deepest, depth);
    node.next.forEach((n) => walk(n, depth + 1));
  })(chain, 0);
  if (at < 0) throw new Error(`${name} is not in its own evolution chain`);
  if (deepest === 0) return "Does Not Evolve";
  return at === 0 ? "Base Stage" : at === deepest ? "Final Stage" : "Middle Stage";
}

const roster = (await get("type/grass")).pokemon
  .map((p) => p.pokemon.name)
  .filter((name) => !COSMETIC.some((s) => name.includes(s)))
  .filter((name) => !HIDDEN_SIZE_FORMS.has(name));

async function collect(name) {
  const pokemon = await get(`pokemon/${name}`);
  const species = await get(`pokemon-species/${pokemon.species.name}`);
  const chain = trimChain((await get(`evolution-chain/${idOf(species.evolution_chain.url)}`)).chain);
  const generation = GENERATIONS[species.generation.name];
  if (!generation) throw new Error(`${name} is from ${species.generation.name}, which has no label here yet`);

  const sizes = {};
  for (const v of sizeForms[name]?.variants ?? []) sizes[v.name] = trimPokemon(await get(`pokemon/${v.name}`));

  return {
    line: {
      name,
      id: pokemon.id,
      no: species.id,
      species: species.name,
      // The species' ordinary form, as opposed to a Mega or a regional one.
      base: species.varieties.find((v) => v.is_default)?.pokemon.name === name,
      type: pokemon.types.map((t) => t.type.name).find((t) => t !== "grass") ?? null,
      stage: stageOf(chain, species.name),
      generation,
    },
    sheet: {
      pokemon: trimPokemon(pokemon),
      ...(Object.keys(sizes).length ? { sizes } : {}),
      genus: english(species.genera)[0]?.genus ?? "",
      entries: english(species.flavor_text_entries).map((e) => [e.version.name, e.flavor_text]),
      chain,
    },
  };
}

const found = [];
const queue = [...roster];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (queue.length) found.push(await collect(queue.shift()));
  })
);
// By number, a form right behind its species.
found.sort((a, b) => a.line.no - b.line.no || a.line.id - b.line.id);

// Pictured here without being held here: the ancestors that are not Grass-types,
// and the insects in the Case Files. fetch-sprites.mjs brings their thumbnails.
const held = new Set(found.map((f) => f.line.species));
const pictured = new Set(Object.values(COMPANIONS));
for (const { sheet, line } of found) {
  (function walk(node, trail) {
    const path = [...trail, node];
    if (node.name === line.species) path.filter((n) => !held.has(n.name)).forEach((n) => pictured.add(n.id));
    node.next.forEach((n) => walk(n, path));
  })(sheet.chain, []);
}

// The gourd sizes shown on another specimen's face, which need pictures too.
const sizes = found
  .flatMap(({ sheet }) => Object.values(sheet.sizes ?? {}))
  .filter((p) => HIDDEN_SIZE_FORMS.has(p.name))
  .map((p) => p.id)
  .sort((a, b) => a - b);

// Everything answered. Only now is anything written.
const today = new Date().toISOString().slice(0, 10);
await writeFile(
  new URL("../src/data/dex.json", import.meta.url),
  `{\n"generated": "${today}",\n"specimens": [\n${found.map((f) => JSON.stringify(f.line)).join(",\n")}\n],\n"sizes": ${JSON.stringify(sizes)},\n"pictured": ${JSON.stringify([...pictured].sort((a, b) => a - b))}\n}\n`
);

await mkdir(SHEETS, { recursive: true });
const current = new Set(found.map((f) => `${f.line.name}.json`));
for (const f of await readdir(SHEETS)) if (!current.has(f)) await rm(new URL(f, SHEETS));
for (const { line, sheet } of found) await writeFile(new URL(`${line.name}.json`, SHEETS), JSON.stringify(sheet) + "\n");

const names = found.map((f) => f.line).sort((a, b) => a.id - b.id).map((l) => l.name);
await writeFile(
  new URL("../src/data/__fixtures__/roster.json", import.meta.url),
  JSON.stringify({ generated: today, count: names.length, roster: names }, null, 2) + "\n"
);

console.log(`${found.length} specimens, ${pictured.size} others pictured, ${asked.size} questions asked`);
