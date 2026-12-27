import { describe, expect, it } from "vitest";
import { opening } from "./opening";
import { HABITATS } from "./habitatMap";

describe("the opening of a text", () => {
  it("stops at the end of a sentence, once there is enough", () => {
    const first = "A sentence that is long enough on its own to tell somebody what the rest of it is about, in full.";
    expect(opening(`${first} Another.`)).toBe(first);
  });

  it("goes on past a very short first sentence", () => {
    expect(opening("Short. Then a little more to say. The end.")).toBe("Short. Then a little more to say. The end.");
  });

  it("leaves a very long second sentence for later", () => {
    const first = "The soil does most of the work in this room, and it is serpentine.";
    expect(opening(`${first} ${"word ".repeat(80)}end.`)).toBe(first);
  });

  it("gives back a text without a full stop as it is", () => {
    expect(opening("no stop at all")).toBe("no stop at all");
  });

  it.each(HABITATS.map((h) => [h.name, h.description]))("%s opens in a line or two", (_, text) => {
    const start = opening(text);
    expect(text.startsWith(start)).toBe(true);
    expect(start).toMatch(/[.!?]["”’)]*$/);
    expect(start.length).toBeGreaterThan(45);
    expect(start.length).toBeLessThanOrEqual(260);
    // the rest carries on with a new sentence, not halfway through one
    expect(text.slice(start.length).trim()).toMatch(/^["“‘(]?[A-Z]/);
  });
});
