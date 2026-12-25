import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseManuscripts } from "./manuscriptsLoader";
import { shelve, spineTitle } from "./readingShelves";

const file = (p) => new URL(`../../public/${p}`, import.meta.url);
const papers = parseManuscripts(readFileSync(file("manuscripts.txt"), "utf8"));

describe("the Reading Room's shelves", () => {
  it("hold every paper once", () => {
    const stood = shelve(papers).flatMap((s) => s.books.map((b) => b.paper.id));
    expect(stood.toSorted()).toEqual(papers.map((p) => p.id).toSorted());
  });

  it("have every binding and plant on file", () => {
    for (const s of shelve(papers)) for (const p of [s.stand, ...s.books.map((b) => b.spine.src)]) expect(existsSync(file(p)), p).toBe(true);
  });

  it("take in a new paper without being told about it", () => {
    const added = { id: "new-2027", title: "A long title about something entirely unexpected: with more to say", authors: "", year: "2027", relatedSpecimen: "roselia" };
    const shelf = shelve([...papers, added])[0];
    expect(shelf.books.at(-1)).toMatchObject({ paper: added, title: "A long title about something entirely\u2026" });
  });

  it("put nothing on a spine that the paper's title doesn't say", () => {
    const words = (t) => t.toLowerCase().match(/[a-z0-9]+/g);
    for (const p of papers) for (const w of words(spineTitle(p))) expect(words(p.title), `${p.id}: ${w}`).toContain(w);
  });
});
