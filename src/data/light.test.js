import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { CARD_WIDTHS, HABITAT_WIDTHS, ROOMS, cardSet, caseSet, habitatSet, roomFile } from "./light";
import { HABITATS } from "./habitatMap";
import { TITLE_SHOT } from "./introFilm";
import { slowConnection } from "./connection";
import cards from "./plateCards.json";

// A light copy that is missing costs a visitor nothing but a failed request and
// the heavy picture after it, so nobody would ever report one.
const pub = (p) => new URL(`../../public/${p}`, import.meta.url);
const here = (p) => existsSync(pub(p));
const files = (set) => set.split(", ").map((s) => s.split(" ")[0]);
const FIX = "run: npm run light";

describe("the light copies are on the shelf", () => {
  it("of every habitat, each at half the weight or less by its first size", () => {
    for (const h of HABITATS) {
      const set = files(habitatSet(h.image));
      expect(set).toHaveLength(HABITAT_WIDTHS.length);
      for (const f of set) expect(here(f), `${f}, ${FIX}`).toBe(true);
      expect(statSync(pub(set[0])).size, set[0]).toBeLessThan(statSync(pub(h.image)).size / 2);
    }
  });

  it("of every plate's card", () => {
    for (const card of Object.values(cards)) for (const f of files(cardSet(`plates/card/${card}`))) expect(here(f), `${f}, ${FIX}`).toBe(true);
  });

  it("of every room, both the whole of it and what a phone sees", () => {
    for (const { image, focus } of ROOMS) {
      expect(here(image), image).toBe(true);
      expect(here(roomFile(image)), `${roomFile(image)}, ${FIX}`).toBe(true);
      if (focus) expect(here(roomFile(image, focus)), `${roomFile(image, focus)}, ${FIX}`).toBe(true);
    }
    expect(ROOMS.map((r) => r.image)).toContain(TITLE_SHOT);
  });

  it("of the concept sheets and the map's lens", () => {
    for (const f of readdirSync(pub("concepts")).filter((n) => n.endsWith(".jpg"))) expect(here(`concepts/${f.replace(".jpg", ".avif")}`), `${f}, ${FIX}`).toBe(true);
    expect(here("map/lens.avif")).toBe(true);
  });
});

it("every page's room is listed with the place its phone copy was cut from", () => {
  let seen = 0;
  for (const folder of ["pages", "components"])
    for (const f of readdirSync(new URL(`../${folder}/`, import.meta.url)).filter((n) => n.endsWith(".jsx")))
      for (const [, image, , focus] of readFileSync(new URL(`../${folder}/${f}`, import.meta.url), "utf8").matchAll(/<RoomBackdrop image="([^"]+)"( focus="([^"]+)")?/g)) {
        seen++;
        expect(ROOMS, `${f}: ${image} at ${focus ?? "50%"}`).toContainEqual({ image, focus: focus ?? "50%" });
      }
  expect(seen).toBeGreaterThanOrEqual(10);
});

describe("addresses", () => {
  it("keep whatever stands in front of them", () => {
    expect(cardSet("/herbarium/plates/card/oddish.webp")).toBe(CARD_WIDTHS.map((w) => `/herbarium/plates/card/avif/oddish-${w}.avif ${w}w`).join(", "));
    expect(caseSet("./plates/venusaur-mega.avif")).toBe("./plates/card/avif/venusaur-mega-640.avif 640w, ./plates/venusaur-mega.avif 1500w");
    expect(habitatSet("habitats/water.jpg", "./")).toMatch(/^\.\/habitats\/avif\/water-720\.avif 720w, /);
    expect(roomFile("rooms/key-hall.webp", "2%")).toBe("rooms/avif/key-hall-tall-2.avif");
  });

  it("are not guessed for a picture with no light copy", () => {
    for (const src of ["./sprites/1.png", "./sprites/thumb/1.webp", "./plates/shiny/oddish.avif", "./plates/card/shiny/oddish.webp", null, undefined]) {
      expect(cardSet(src), src).toBeNull();
      expect(caseSet(src), src).toBeNull();
    }
  });
});

describe("a slow connection", () => {
  it("is one that says so", () => {
    expect(slowConnection({ effectiveType: "3g", downlink: 2 })).toBe(true);
    expect(slowConnection({ effectiveType: "4g", downlink: 0.9 })).toBe(true);
    expect(slowConnection({ effectiveType: "4g", downlink: 10, saveData: true })).toBe(true);
  });

  it("is not one that is quick, or has not been measured, or keeps it to itself", () => {
    expect(slowConnection({ effectiveType: "4g", downlink: 10, saveData: false })).toBe(false);
    expect(slowConnection({ effectiveType: "4g", downlink: 1.45 })).toBe(false);
    expect(slowConnection({ effectiveType: "4g", downlink: 0 })).toBe(false);
    expect(slowConnection(undefined)).toBe(false);
  });
});
