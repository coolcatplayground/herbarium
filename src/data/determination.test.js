import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SPECIMENS } from "./collection";
import { AXES, SKIP, answerSlug, pictureOf, walkKey } from "./determination";
import { getHabitat } from "./habitatMap";
import { parseHabitatOverrides } from "./habitatOverridesLoader";

const file = (p) => new URL(`../../public/${p}`, import.meta.url);
const overrides = parseHabitatOverrides(readFileSync(file("habitat-overrides.txt"), "utf8"));
const specimens = SPECIMENS.map((s) => ({ ...s, habitatName: getHabitat(s.type, overrides[s.name]).name }));
const walk = (answers) => walkKey(specimens, (axis) => answers[axis.param] ?? null);

describe("the determination key", () => {
  it("leads to every specimen in the collection", () => {
    for (const s of specimens) {
      const answers = Object.fromEntries(AXES.map((a) => [a.param, answerSlug(s[a.key])]));
      const { pool, status } = walk(answers);
      expect(pool.map((p) => p.name), s.name).toContain(s.name);
      expect(status, s.name).not.toBe("asking");
    }
  });

  it("only asks what can narrow the field, and offers only what is there", () => {
    const visit = (answers) => {
      const { steps, pool, status } = walk(answers);
      expect(pool.length).toBeGreaterThan(0);
      if (status !== "asking") return;
      const { axis, choices } = steps.at(-1);
      expect(choices.length).toBeGreaterThan(1);
      expect(choices.reduce((n, c) => n + c.count, 0)).toBe(pool.length);
      for (const c of choices) visit({ ...answers, [axis.param]: answerSlug(c.value) });
      visit({ ...answers, [axis.param]: SKIP });
    };
    visit({});
  });

  it("asks again when the address holds an answer nothing fits", () => {
    expect(walk({ habitat: "the-moon" }).steps).toHaveLength(1);
    expect(walk({ habitat: "the-moon", stage: "base-stage" }).pool).toHaveLength(specimens.length);
  });

  it("keeps the whole collection when everything is skipped", () => {
    const { pool, status } = walk(Object.fromEntries(AXES.map((a) => [a.param, SKIP])));
    expect([pool.length, status]).toEqual([specimens.length, "exhausted"]);
  });

  it("has a picture on file for every answer in the collection", () => {
    for (const axis of AXES) {
      for (const value of new Set(specimens.map((s) => s[axis.key]))) {
        const picture = pictureOf(axis, value);
        expect(picture && existsSync(file(picture)), value).toBe(true);
      }
    }
  });
});
