import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseManuscripts } from "./manuscriptsLoader";
import { HABITATS } from "./habitatMap";

// The pieces of the collection that answer the questions people search with:
// what each habitat room is about, in plain words, and a reference a reader
// can check. Both are hand-written, so both are guarded here.

describe("habitat rooms", () => {
  it("each say what they are about in plain words", () => {
    for (const h of HABITATS) {
      expect(h.topic, h.key).toBeTruthy();
      // a subtitle, not a second description: it leads the page title
      expect(h.topic.length, h.key).toBeLessThanOrEqual(60);
      expect(h.topic, h.key).not.toMatch(/\.$/);
    }
  });

  it("never share a subject", () => {
    const topics = HABITATS.map((h) => h.topic.toLowerCase());
    expect(new Set(topics).size).toBe(topics.length);
  });
});

describe("the Reading Room's citations", () => {
  const raw = readFileSync(new URL("../../public/manuscripts.txt", import.meta.url), "utf8");
  const papers = parseManuscripts(raw);

  it("parse to the papers on the shelf", () => {
    expect(papers.length).toBeGreaterThan(10);
  });

  it("each carry a well-formed DOI, printed bare and linked to the resolver", () => {
    for (const p of papers) {
      expect(p.doi, p.id).toMatch(/^10\.\d{4,9}\/\S+$/);
      expect(p.link, p.id).toBe(`https://doi.org/${p.doi}`);
    }
  });

  it("pair only with specimens by their collection name", () => {
    for (const p of papers.filter((x) => x.relatedSpecimen)) {
      expect(p.relatedSpecimen, p.id).toMatch(/^[a-z0-9-]+$/);
    }
  });
});

describe("a DOI", () => {
  const block = (doi) => `### x\ntitle: T\ndoi: ${doi}\nconnection: C\n### END\n`;

  it("is read bare whether it was written bare or as a link", () => {
    expect(parseManuscripts(block("10.1093/jxb/erac054"))[0].doi).toBe("10.1093/jxb/erac054");
    expect(parseManuscripts(block("https://doi.org/10.1093/jxb/erac054"))[0].doi).toBe("10.1093/jxb/erac054");
  });

  it("is left out rather than printed when it is not one", () => {
    const [p] = parseManuscripts(block("10.xxxx/xxxxxxx"));
    expect(p.doi).toBeNull();
  });
});
