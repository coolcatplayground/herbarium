import { describe, it, expect } from "vitest";
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseFieldNotes } from "./fieldNotesLoader";
import plates from "./plates.json";
import {
  CHAPTERS,
  CUTS,
  DURATION,
  HELD,
  LEAD,
  RESTS_ON,
  STORY,
  TITLE,
  TITLE_SHOT,
  TRANSCRIPT,
  chapterAt,
} from "./introFilm";
import { formatNo } from "./collection";

// The film is the first thing on the site, so the ways it can go wrong that
// matter most are saying something the collection doesn't, saying it too fast to
// read, and not being there. All three are checked here rather than by watching
// eight minutes of it.

const pub = (p) => fileURLToPath(new URL(`../../public/${p}`, import.meta.url));
const raw = readFileSync(pub("field-notes.txt"), "utf8").replace(/\r\n?/g, "\n");
const notes = parseFieldNotes(raw);
// A specimen's whole entry: note, placard and record.
const entry = (slug) => raw.split(/^### /m).find((b) => b.startsWith(`${slug}\n`)) ?? "";

describe("the film says only what the collection says", () => {
  for (const s of HELD) {
    it(`${formatNo(s.no)}'s "${s.cf}" rests on ${s.slug}'s own entry`, () => {
      expect(notes[s.slug], `no field note for ${s.slug}`).toBeTruthy();
      expect(RESTS_ON[s.slug], `nothing listed for ${s.slug} to rest on`).toBeTruthy();
      for (const words of RESTS_ON[s.slug]) expect(entry(s.slug)).toContain(words);
    });
  }

  it("shows only specimens the Gallery has a plate for, and each of them once", () => {
    for (const s of HELD) expect(plates, s.slug).toHaveProperty(s.slug);
    expect(new Set(HELD.map((s) => s.slug)).size).toBe(HELD.length);
  });

  it("never names the creature — only the part, and the number", () => {
    const onScreen = [
      ...CHAPTERS.flatMap((c) => [c.name, c.when, ...c.captions.map((q) => q.text)]),
      ...HELD.flatMap((s) => [s.part, s.cf]),
      TITLE.name,
      TITLE.sub,
      TITLE.stamp,
    ].join(" ").toLowerCase();
    for (const s of HELD) expect(onScreen).not.toContain(s.slug.split("-")[0]);
  });

  it("numbers specimens the way the Gallery cards do", () => {
    expect(formatNo(1)).toBe("NO. 0001");
    expect(formatNo(952)).toBe("NO. 0952");
  });
});

describe("the film can be read at the speed it plays", () => {
  // A generous reading rate for a short caption: 0.3s a word, plus most of a
  // second to notice it has changed at all.
  // Punctuation standing alone — a dash, an ampersand — is not a word.
  const needed = (text) => 0.8 + 0.3 * text.split(/\s+/).filter((w) => /\w/.test(w)).length;

  for (const c of CHAPTERS.flatMap((q) => q.captions)) {
    it(`"${c.text}" stays up long enough`, () => {
      expect(c.out - c.in).toBeGreaterThanOrEqual(needed(c.text));
    });
  }

  it("leaves each specimen's label up long enough to read", () => {
    for (const s of HELD) expect(s.out - s.in, s.slug).toBeGreaterThanOrEqual(needed(`${s.part} ${s.cf}`));
  });

  it("puts every cue inside the running time, in order", () => {
    const starts = CHAPTERS.map((c) => c.at);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(starts[0]).toBeCloseTo(LEAD, 1);
    expect(LEAD + STORY).toBeLessThan(DURATION);
    const cues = CHAPTERS.flatMap((c) => c.captions);
    cues.forEach((c, i) => {
      expect(c.in).toBeGreaterThan(LEAD);
      expect(c.out).toBeLessThan(DURATION);
      if (i) expect(c.in, c.text).toBeGreaterThanOrEqual(cues[i - 1].out);
    });
  });
});

describe("the film is here", () => {
  it("in both cuts, each with a picture to show while it loads", () => {
    for (const { video, poster } of Object.values(CUTS)) {
      expect(existsSync(pub(video)), video).toBe(true);
      expect(existsSync(pub(poster)), poster).toBe(true);
      expect(statSync(pub(poster)).size, poster).toBeLessThan(200_000);
    }
    expect(existsSync(pub(TITLE_SHOT))).toBe(true);
  });

  it("and light enough for the repo to take", () => {
    // GitHub refuses a file over 100 MB outright, and a refused push takes every
    // other change down with it.
    for (const { video } of Object.values(CUTS)) expect(statSync(pub(video)).size, video).toBeLessThan(95_000_000);
  });

  it("with its index at the front, so it can start before it has arrived", () => {
    for (const { video } of Object.values(CUTS)) {
      const start = Buffer.alloc(4096);
      const f = openSync(pub(video));
      readSync(f, start);
      closeSync(f);
      const head = start.toString("latin1");
      expect(head.indexOf("moov"), video).toBeGreaterThan(0);
      expect(head.includes("mdat"), video).toBe(false);
    }
  });
});

describe("the vine", () => {
  it("knows which chapter it is standing in", () => {
    expect(chapterAt(0)).toBe(CHAPTERS[0]);
    for (const c of CHAPTERS) expect(chapterAt(c.at + 0.5)).toBe(c);
    expect(chapterAt(DURATION)).toBe(CHAPTERS.at(-1));
  });
});

describe("the transcript", () => {
  it("carries every line of the film, in order", () => {
    const lines = [
      ...CHAPTERS.flatMap((c) => [c.name, ...c.captions.map((q) => q.text), ...(c.specimen ? [c.specimen.part, c.specimen.cf] : [])]),
      TITLE.name,
      TITLE.stamp,
    ];
    let from = 0;
    for (const l of lines) {
      const at = TRANSCRIPT.indexOf(l, from);
      expect(at, l).toBeGreaterThanOrEqual(0);
      from = at + l.length;
    }
  });
});
