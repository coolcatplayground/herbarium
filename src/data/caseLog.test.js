import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map();
vi.stubGlobal("window", { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, addEventListener() {}, removeEventListener() {} });
const { file, found, parseCases, readCase, writeCase } = await import("./caseLog");

describe("what a visitor has found in a case", () => {
  beforeEach(() => store.clear());

  it("is kept from one visit to the next", () => {
    writeCase("toxinResistance", { guess: "break" });
    found("toxinResistance", "bee");
    found("toxinResistance", "bee");
    found("toxinResistance", "worm");
    file("toxinResistance", "bug", "2026-12-31");
    expect(readCase("toxinResistance")).toEqual({ guess: "break", found: ["bee", "worm"], theory: "bug", filed: "2026-12-31" });
    expect(parseCases(store.get("cc-herbarium-cases")).toxinResistance.filed).toBe("2026-12-31");
  });
  it("can be begun afresh, without touching another case", () => {
    writeCase("pigment", { guess: "more" });
    writeCase("toxinResistance", { guess: "keep" });
    writeCase("toxinResistance", null);
    expect(readCase("toxinResistance")).toEqual({ found: [] });
    expect(readCase("pigment").guess).toBe("more");
  });
  it("lets nothing in that a case cannot hold", () => {
    expect(parseCases("not a file")).toEqual({});
    expect(parseCases('{"cases":{"a b":{"guess":"x"},"ok":{"guess":"<b>","found":["bee",7,"bee"],"filed":"yesterday"},"none":null}}')).toEqual({ ok: { found: ["bee"] } });
  });
});
