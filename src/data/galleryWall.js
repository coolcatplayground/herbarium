// The wall as the Gallery hangs it, and the order somebody walks along it. The
// Gallery and a specimen's own page both ask here, so "next" on the page is the
// case that stands next on the wall.
import { SPECIMENS } from "./collection";
import { searchCollection } from "./searchCollection";
import { getSpecimenNote } from "./specimenNote";
import { getHabitat } from "./habitatMap";

export function hangWall({ notes, overrides }) {
  return SPECIMENS.map((s) => ({
    ...s,
    note: getSpecimenNote(s.name, s.id, notes),
    habitat: getHabitat(s.type, overrides[s.name]),
  }));
}

export function chooseFrom(wall, query = "", room = "all") {
  return searchCollection(room === "all" ? wall : wall.filter((s) => s.habitat.name === room), query);
}

// Who stands either side of a specimen. Along the visitor's own search or
// habitat when the specimen is part of it, and along the whole wall when it is
// not: they may have come from the Key, or wandered off to a relative.
export function standingBeside(name, wall, place) {
  const query = place?.query?.trim() ?? "";
  const room = place?.room ?? "all";
  const chosen = chooseFrom(wall, query, room);
  const chosenHolds = chosen.some((s) => s.name === name);
  const narrowed = chosenHolds && chosen.length > 1 && chosen.length < wall.length;
  const row = narrowed ? chosen : wall;
  const i = row.findIndex((s) => s.name === name);
  if (i < 0) return null;
  const asked = query && `\u201c${query}\u201d`;
  return {
    at: i + 1,
    of: row.length,
    among: narrowed ? [asked, room !== "all" && room].filter(Boolean).join(" in ") : null,
    previous: row[i - 1] ?? null,
    next: row[i + 1] ?? null,
    // whether the Gallery, as they left it, has this case on the wall
    onTheirWall: chosenHolds,
  };
}
