import { describe, it, expect, vi } from "vitest";

// The plate layer exists so the illustrated set can arrive one drawing at a
// time without the collection ever looking half-finished. What has to hold is
// narrow and worth pinning: a specimen with a plate shows it, a specimen
// without falls back silently, and nothing is ever requested that is not in
// the manifest — that last one is why the manifest exists at all, since
// otherwise every undrawn specimen costs a failed request per gallery scroll.

vi.mock("./plates.json", () => ({
  default: {
    bulbasaur: "bulbasaur.webp",
    "venusaur-mega": "venusaur-mega.png",
  },
}));

vi.mock("./shinyPlates.json", () => ({
  default: {
    bulbasaur: "bulbasaur.webp",
    // listed, but with no plain plate beside it
    oddish: "oddish.webp",
  },
}));

vi.mock("./plateCards.json", () => ({
  default: {
    bulbasaur: "bulbasaur.webp",
  },
}));

const { hasPlate, plateUrl, plateCount, shinyPlateUrl, plateCardUrl, plateFallback, onPlateError } = await import("./plates");

describe("a plate the browser cannot show", () => {
  it("falls back to its WebP card, plain or shiny", () => {
    expect(plateFallback("/herbarium/plates/oddish.avif")).toBe("/herbarium/plates/card/oddish.webp");
    expect(plateFallback("./plates/shiny/venusaur-mega.avif")).toBe("./plates/card/shiny/venusaur-mega.webp");
  });

  it("leaves anything else to the caller's own fallback", () => {
    expect(plateFallback("./sprites/1.png")).toBeNull();
    expect(plateFallback("./plates/card/oddish.webp")).toBeNull();
    expect(plateFallback(undefined)).toBeNull();
  });

  it("swaps an image once, and never loops if the card fails too", () => {
    const img = { dataset: {}, src: "", getAttribute: () => "./plates/oddish.avif" };
    expect(onPlateError({ currentTarget: img })).toBe(true);
    expect(img.src).toBe("./plates/card/oddish.webp");
    expect(onPlateError({ currentTarget: img })).toBe(false);
  });
});

describe("card copies", () => {
  it("gives a gallery card the small copy of a plate", () => {
    expect(plateCardUrl("bulbasaur")).toContain("plates/card/bulbasaur.webp");
  });

  it("falls back to the full plate where no card copy exists, so nothing goes missing", () => {
    expect(plateCardUrl("venusaur-mega")).toContain("plates/venusaur-mega.png");
    expect(plateCardUrl("venusaur-mega")).not.toContain("/card/");
  });

  it("returns null for a specimen with no plate at all, so the sprite stands in", () => {
    expect(plateCardUrl("oddish")).toBeNull();
    expect(plateCardUrl(undefined)).toBeNull();
  });
});

describe("shiny plates", () => {
  it("gives the recoloured plate where one has been rendered", () => {
    expect(shinyPlateUrl("bulbasaur")).toContain("plates/shiny/bulbasaur.webp");
    expect(shinyPlateUrl("Bulbasaur")).toContain("plates/shiny/bulbasaur.webp");
  });

  it("returns null where there is none, so the shiny artwork stands in", () => {
    expect(shinyPlateUrl("venusaur-mega")).toBeNull();
    expect(shinyPlateUrl(undefined)).toBeNull();
    expect(shinyPlateUrl("constructor")).toBeNull();
  });

  it("never offers a shiny of a specimen that has no plain plate", () => {
    expect(shinyPlateUrl("oddish")).toBeNull();
  });

  it("does not count shinies as plates drawn", () => {
    expect(plateCount()).toBe(2);
  });
});

describe("plates", () => {
  it("knows which specimens have been drawn", () => {
    expect(hasPlate("bulbasaur")).toBe(true);
    expect(hasPlate("venusaur-mega")).toBe(true);
    expect(hasPlate("oddish")).toBe(false);
  });

  it("returns null rather than a guessed path for a specimen with no plate", () => {
    // The gallery does `plateUrl(name) ?? thumbUrl(id)`, so null is the whole
    // fallback mechanism. A guessed URL here would 404 on 146 cards.
    expect(plateUrl("oddish")).toBeNull();
    expect(plateUrl(undefined)).toBeNull();
    expect(plateUrl("")).toBeNull();
  });

  it("uses the file name from the manifest, not an assumed extension", () => {
    // Plates may be webp, png or svg; the manifest records which, so a png
    // plate is not requested as a webp.
    expect(plateUrl("bulbasaur")).toContain("plates/bulbasaur.webp");
    expect(plateUrl("venusaur-mega")).toContain("plates/venusaur-mega.png");
  });

  it("matches the slug case-insensitively, since names arrive from two places", () => {
    // PokéAPI spells them lowercase and so does field-notes.txt, but the roster
    // passes names through several hands before they reach here.
    expect(hasPlate("Bulbasaur")).toBe(true);
    expect(plateUrl("VENUSAUR-MEGA")).toContain("venusaur-mega.png");
  });

  it("reports how far through the set the collection is", () => {
    expect(plateCount()).toBe(2);
  });

  it("does not confuse a hyphenated form with its base species", () => {
    // venusaur-mega is drawn here and venusaur is not; the walk that
    // specimenNote.js does for text must not happen for pictures, because a
    // Mega's plate is a different drawing.
    expect(hasPlate("venusaur")).toBe(false);
  });
});
