import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SPECIMENS, findSpecimen, formatNo } from "./collection";
import { specimenName } from "./specimenName";
import { searchCollection } from "./searchCollection";
import { COMPANIONS } from "./companions";
import { annotateLineage, buildBibliography, buildLineage, getPokedexRecord } from "../api/pokeapi";
import dex from "./dex.json";
import roster from "./__fixtures__/roster.json";

const sheetFile = (name) => new URL(`../../public/dex/${name}.json`, import.meta.url);
const sheet = (name) => JSON.parse(readFileSync(sheetFile(name), "utf8"));

// The site carries its own facts, so a gap in them is a gap on a page. These
// are the ways one could open without anybody noticing.
describe("the facts the site carries", () => {
  it("cover the same specimens the notes are written for", () => {
    expect(SPECIMENS.map((s) => s.name).sort()).toEqual([...roster.roster].sort());
  });

  it("have a sheet for every specimen, and none left over", () => {
    const files = readdirSync(new URL("../../public/dex/", import.meta.url)).map((f) => f.replace(".json", ""));
    expect(files.sort()).toEqual(SPECIMENS.map((s) => s.name).sort());
  });

  it("agree with their own sheets", () => {
    for (const s of SPECIMENS) {
      const { pokemon, genus, entries } = sheet(s.name);
      expect(pokemon.id, s.name).toBe(s.id);
      expect(pokemon.types, s.name).toContain("grass");
      expect(pokemon.types.find((t) => t !== "grass") ?? null, s.name).toBe(s.type);
      expect(pokemon.stats.length, s.name).toBe(6);
      expect(genus, s.name).toBeTruthy();
      expect(entries.length, s.name).toBeGreaterThan(0);
    }
  });

  // "Legends Za ()" stood in the citations of 31 specimens for as long as the
  // game was missing from the list of releases.
  it("cite only games that have a proper title and a year", () => {
    for (const s of SPECIMENS) {
      for (const source of buildBibliography(getPokedexRecord(sheet(s.name).entries))) {
        expect(source.year, `${s.name}: ${source.title}`).toBeGreaterThan(1995);
        expect(source.title, s.name).toMatch(/^Pokémon /);
      }
    }
  });

  it("know a picture for everyone who is shown without being held", () => {
    const held = new Set(SPECIMENS.map((s) => s.id));
    const pictured = new Set(dex.pictured);
    for (const id of Object.values(COMPANIONS)) expect(pictured.has(id)).toBe(true);
    for (const s of SPECIMENS) {
      for (const node of annotateLineage(buildLineage(sheet(s.name).chain, s.species))) {
        expect(held.has(node.id) || pictured.has(node.id), `${s.name}: ${node.name}`).toBe(true);
      }
    }
  });
});

describe("a line of descent", () => {
  const line = (name) => {
    const s = findSpecimen(name);
    return annotateLineage(buildLineage(sheet(s.name).chain, s.species));
  };

  it("runs from root to mature form, with the Mega beside its species", () => {
    const l = line("bulbasaur");
    expect(l.map((n) => n.name)).toEqual(["bulbasaur", "ivysaur", "venusaur"]);
    expect(l[2].trigger).toBe("at level 32");
    expect(l[2].forms.map((f) => f.name)).toEqual(["venusaur-mega"]);
  });

  it("keeps an ancestor that isn't held, unlinked, and drops the siblings that aren't", () => {
    const [eevee, leafeon] = line("leafeon");
    expect(eevee).toMatchObject({ name: "eevee", inCollection: false });
    expect(leafeon).toMatchObject({ name: "leafeon", inCollection: true, siblings: [] });
  });

  it("points at the form the collection holds", () => {
    expect(line("voltorb-hisui").map((n) => n.name)).toEqual(["voltorb-hisui", "electrode-hisui"]);
  });
});

describe("an address", () => {
  it("finds a specimen by name, by species and by number", () => {
    expect(findSpecimen("vileplume").name).toBe("vileplume");
    expect(findSpecimen("Vileplume").name).toBe("vileplume");
    expect(findSpecimen("wormadam").name).toBe("wormadam-plant");
    expect(findSpecimen("45").name).toBe("vileplume");
    // two specimens carry number 3, and the ordinary one answers to it
    expect(findSpecimen("3").name).toBe("venusaur");
  });

  it("finds nothing for what isn't held", () => {
    expect(findSpecimen("pikachu")).toBeNull();
    expect(findSpecimen("")).toBeNull();
  });
});

describe("a specimen's name", () => {
  it("is what people call it", () => {
    expect(specimenName("venusaur-mega")).toBe("Mega Venusaur");
    expect(specimenName("exeggutor-alola")).toBe("Alolan Exeggutor");
    expect(specimenName("voltorb-hisui")).toBe("Hisuian Voltorb");
    expect(specimenName("tapu-bulu")).toBe("Tapu Bulu");
    expect(specimenName("pumpkaboo-average")).toBe("Pumpkaboo");
    expect(specimenName("pumpkaboo-super")).toBe("Super Pumpkaboo");
    expect(specimenName("eevee")).toBe("Eevee");
  });

  it("is unique, capitalised, and never a slug", () => {
    const names = SPECIMENS.map((s) => specimenName(s.name));
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) {
      expect(n).toMatch(/^[A-Z]/);
      if (n !== "Wo-Chien") expect(n).not.toContain("-");
    }
  });

  it("goes with its species' number, not PokéAPI's own id", () => {
    expect(formatNo(findSpecimen("venusaur-mega").no)).toBe("NO. 0003");
    for (const s of SPECIMENS) expect(s.no, s.name).toBeLessThan(10000);
  });
});

describe("the gallery's search box", () => {
  const shelf = SPECIMENS.map((s) => ({
    ...s,
    note: { binomial: "", plantAnalogue: s.name === "cacnea" ? "Barrel cactus" : "" },
    habitat: { name: s.type === "water" ? "Wetland & Aquatic" : "Elsewhere", topic: "" },
  }));
  const find = (q) => searchCollection(shelf, q).map((s) => s.name);

  it("answers to the number on a label, however it is written", () => {
    for (const q of ["673", "0673", "#673", "No. 673", "NO. 0673"]) expect(find(q), q).toEqual(["gogoat"]);
    expect(find("3")).toEqual(["venusaur", "venusaur-mega"]);
  });

  it("keeps narrowing while a number is still being typed", () => {
    expect(find("67").length).toBeGreaterThan(1);
    expect(find("67")).toContain("gogoat");
  });

  it("answers to names the way people say them", () => {
    expect(find("mega venusaur")).toEqual(["venusaur-mega"]);
    expect(find("venusaur mega")).toEqual(["venusaur-mega"]);
    expect(find("Alolan")).toEqual(["exeggutor-alola"]);
    expect(find("saur")).toContain("bulbasaur");
  });

  it("answers to a type, a habitat and a real plant", () => {
    expect(find("poison").length).toBeGreaterThan(10);
    expect(find("poison").every((n) => findSpecimen(n).type === "poison")).toBe(true);
    expect(find("wetland")).toContain("lotad");
    expect(find("cactus")).toEqual(["cacnea"]);
    expect(find("grass")).toHaveLength(SPECIMENS.length);
  });

  it("wants every word, and says nothing rather than guessing", () => {
    expect(find("mega poison")).toContain("venusaur-mega");
    expect(find("mega cactus")).toEqual([]);
    expect(find("xyz")).toEqual([]);
    expect(find("(")).toEqual([]);
    expect(find("   ")).toHaveLength(SPECIMENS.length);
  });
});

it("no page asks an outside service for facts", () => {
  const root = new URL("../", import.meta.url);
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.jsx?$/.test(f) && !f.endsWith(".test.js"));
  for (const f of files) {
    const code = readFileSync(new URL(f.replace(/\\/g, "/"), root), "utf8").replace(/\/\/.*$/gm, "");
    expect(code, f).not.toMatch(/fetch\(\s*[`"']https?:/);
    expect(code, f).not.toContain("pokeapi.co/api");
  }
  expect(existsSync(sheetFile("bulbasaur"))).toBe(true);
});
