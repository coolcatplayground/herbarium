import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLOTHS, COVER_WIDTHS } from "./caseCloths";
import cases from "./graftingCases";
import { parseManuscripts } from "./manuscriptsLoader";
import { shelve, spineTitle } from "./readingShelves";

const file = (p) => new URL(`../../public/${p}`, import.meta.url);
const papers = parseManuscripts(readFileSync(file("manuscripts.txt"), "utf8"));
const FIX = "run: node scripts/import-casefile.mjs";

describe("the Reading Room's case files", () => {
  it("hold every paper once", () => {
    const kept = shelve(papers).flatMap((f) => f.books.map((b) => b.paper.id));
    expect(kept.toSorted()).toEqual(papers.map((p) => p.id).toSorted());
  });

  it("are one for every case, in their order, and one for the rest", () => {
    expect(shelve(papers).map((f) => f.key)).toEqual([...Object.values(cases).map((c) => c.caseKey), "further"]);
  });

  it("say what they ask and what is in them, in few words", () => {
    for (const f of shelve(papers)) {
      expect(f.asks, f.key).toMatch(/\?$/);
      expect(f.asks.length, f.key).toBeLessThan(60);
      expect(f.about.length, f.key).toBeLessThan(200);
    }
  });

  it("have every picture they need", () => {
    for (const f of shelve(papers)) {
      for (const p of [f.stand, f.plant, ...f.books.map((b) => b.spine.src)]) expect(existsSync(file(p)), p).toBe(true);
      if (f.specimen) expect(existsSync(file(f.plant.replace(".webp", ".avif"))), `${f.plant}, ${FIX}`).toBe(true);
    }
    for (const cloth of Object.keys(CLOTHS)) for (const p of ["cover.webp", "lid.webp", "tray.webp", "tray-small.webp", "front.webp", ...COVER_WIDTHS.map((w) => `cover-${w}.avif`)]) expect(existsSync(file(`library/files/${cloth}/${p}`)), `${cloth}/${p}, ${FIX}`).toBe(true);
  });

  it("are light enough to stand on a phone's shelf", () => {
    const shown = shelve(papers).map((f) => statSync(file(`library/files/${f.cloth.name}/cover-480.avif`)).size + statSync(file(f.specimen ? f.plant.replace(".webp", ".avif") : f.plant)).size);
    expect(shown.reduce((a, b) => a + b)).toBeLessThan(400e3);
  });

  it("take in a new paper without being told about it", () => {
    const added = { id: "new-2027", title: "A long title about something entirely unexpected: with more to say", authors: "", year: "2027", relatedSpecimen: "roselia" };
    const first = shelve([...papers, added])[0];
    expect(first.books.at(-1)).toMatchObject({ paper: added, title: "A long title about something entirely\u2026" });
  });

  it("make room for a new case without being told about it", () => {
    const more = { ...cases, ...Object.fromEntries(["parasect", "wo-chien", "jumpluff", "trevenant", "breloom", "tropius"].map((s, i) => [s, { caseKey: s, caseNumber: `0${i + 4}`, label: s }])) };
    const added = Object.keys(more).slice(3).flatMap((s) => [1, 2, 3].map((n) => ({ id: `${s}-${n}`, title: `Paper ${n}`, authors: "", year: "2027", relatedSpecimen: s })));
    const files = shelve([...papers, ...added], more);
    expect(files).toHaveLength(10);
    // no two that stand beside each other, or under each other, wear the same cloth
    files.forEach((f, i) => [1, 2, 4].forEach((n) => files[i + n] && expect(files[i + n].cloth.name, `${f.key} and ${files[i + n].key}`).not.toBe(f.cloth.name)));
    for (const f of files) for (const { spine } of f.books) expect(existsSync(file(spine.src)), spine.src).toBe(true);
    const parasect = files.find((f) => f.key === "parasect");
    expect(parasect).toMatchObject({ number: "04", plant: "library/files/plants/parasect.webp", stand: null });
    // and the papers that name it leave the loose ones for it
    expect(parasect.books.length).toBeGreaterThan(3);
    expect(new Set(parasect.books.map((b) => b.spine.src)).size).toBe(parasect.books.length);
  });

  it("put nothing on a spine that the paper's title doesn't say", () => {
    const words = (t) => t.toLowerCase().match(/[a-z0-9]+/g);
    for (const p of papers) for (const w of words(spineTitle(p))) expect(words(p.title), `${p.id}: ${w}`).toContain(w);
  });
});
