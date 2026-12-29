// How the notebook is laid out: a leaf for each habitat, with a place for every
// specimen filed there, between a page of contents and the last page.
import { SPECIMENS } from "./collection";
import { HABITATS, getHabitat } from "./habitatMap";
import { countStamps } from "./notebook";

// As many stamps as one page takes. The largest room fills three.
export const PAGE = 16;

const BY_NAME = [...HABITATS].sort((a, b) => a.name.localeCompare(b.name));

// The same rule the hall files by, name against name, so a specimen moved by hand
// is looked for where it really stands. One sent to a room that does not exist
// would be impossible to collect: it keeps the place its type gives it.
export function habitatOf(specimen, overrides = {}) {
  const { name } = getHabitat(specimen.type, overrides[specimen.name]);
  return HABITATS.find((h) => h.name === name) ?? HABITATS.find((h) => h.name === getHabitat(specimen.type).name);
}

export function shelveSpecimens(overrides, specimens = SPECIMENS) {
  const shelves = BY_NAME.map((habitat) => ({ habitat, specimens: [] }));
  for (const s of specimens) {
    const { key } = habitatOf(s, overrides);
    shelves.find((shelf) => shelf.habitat.key === key).specimens.push(s);
  }
  return shelves;
}

export function tally(specimens, seen) {
  const days = specimens.filter((s) => Object.hasOwn(seen, s.name)).map((s) => seen[s.name]).sort();
  return {
    held: specimens.length,
    found: days.length,
    complete: specimens.length > 0 && days.length === specimens.length,
    first: days[0] ?? null,
    last: days.at(-1) ?? null,
  };
}

// The openings of the notebook in order. Open flat it shows two pages, so a room
// with more than one page of stamps goes on overleaf; on a phone there is one
// long page to a habitat.
export function openings(shelves, wide) {
  const leaves = shelves.flatMap(({ habitat, specimens }, i) => {
    const leaf = { kind: "habitat", habitat, number: i + 1, specimens };
    if (!wide) return [{ ...leaf, id: habitat.slug, sheet: 1, pages: [specimens] }];
    const first = { ...leaf, id: habitat.slug, sheet: 1, pages: [specimens.slice(0, PAGE)] };
    const rest = [];
    for (let at = PAGE; at < specimens.length; at += 2 * PAGE) {
      const sheet = rest.length + 2;
      rest.push({ ...leaf, id: `${habitat.slug}/${sheet}`, sheet, pages: [specimens.slice(at, at + PAGE), specimens.slice(at + PAGE, at + 2 * PAGE)] });
    }
    return [first, ...rest];
  });
  return [{ kind: "contents", id: "contents" }, ...leaves, { kind: "cats", id: "the-cats" }, { kind: "last", id: "last" }];
}

// The opening an address means. A second sheet only exists where the notebook lies
// flat; anywhere else, and for any address it does not know, there is a page that
// makes sense.
export function findOpening(all, leaf, sheet) {
  const asked = leaf ? all.findIndex((o) => o.id === (Number(sheet) > 1 ? `${leaf}/${sheet}` : leaf)) : 0;
  return Math.max(0, asked >= 0 ? asked : all.findIndex((o) => o.id === leaf));
}

export function addressOf(opening) {
  if (opening.kind === "contents") return "";
  const [leaf, sheet] = opening.id.split("/");
  return `?leaf=${leaf}${sheet ? `&sheet=${sheet}` : ""}`;
}

// Where a specimen's stamp is, for whoever wants to be shown it.
export function leafOf(specimen, shelves) {
  const shelf = shelves.find((s) => s.specimens.some((q) => q.name === specimen));
  return shelf ? `/notebook?leaf=${shelf.habitat.slug}` : "/notebook";
}

// What is pencilled in an empty place: the real plant to look for, as the field
// note has it, without its Latin and its second thoughts.
export function clueFor(note) {
  const plant = note?.curated ? (note.plantAnalogue ?? "") : "";
  if (/^uncategorized/i.test(plant)) return null;
  const words = plant
    .replace(/^n\/a\s*[—-]\s*/i, "")
    .replace(/\s*\([^)]*\)/g, "")
    .split(/\s+[/—]\s+/)[0]
    .trim();
  return words || null;
}

// Whether a stamp was the last one its room was waiting for.
export function roomCompletedBy(name, shelves, seen) {
  const shelf = shelves.find((s) => s.specimens.some((q) => q.name === name));
  return shelf && countStamps(seen, shelf.specimens) === shelf.specimens.length ? shelf.habitat : null;
}
