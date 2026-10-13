import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { readdirSync } from "node:fs";
import { derivePalette, hexToRgb, labToRgb, mapColour, paletteFor, recolour, rgbToHex, rgbToLab, FIG_OPEN, FIG_CLOSE } from "./shiny.mjs";

// A shiny plate is the plain plate with its colours moved the way the
// specimen's artwork moves them. What has to hold: the colour arithmetic is
// sound, a change is carried across as a change, anything that is not the
// specimen's colour is left alone, the fig. 2 and any mask or filter are never
// touched, and every palette on file has been rendered.

const palettes = JSON.parse(readFileSync(new URL("./shiny-palettes.json", import.meta.url), "utf8"));
const overridesUrl = new URL("./shiny-overrides.json", import.meta.url);
const overrides = existsSync(overridesUrl) ? JSON.parse(readFileSync(overridesUrl, "utf8")) : {};

describe("colour", () => {
  it("goes to Lab and back without drifting", () => {
    for (const hex of ["#000000", "#ffffff", "#3a2e22", "#8ac878", "#d8281e", "#5a8ed4"]) {
      expect(rgbToHex(labToRgb(rgbToLab(hexToRgb(hex))))).toBe(hex);
    }
  });

  it("reads three-digit hex", () => {
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
  });
});

describe("carrying a palette across", () => {
  // green went orange, black stayed black: Cacnea's shiny, simplified
  const palette = [
    ["#6fae5a", "#e0924a", 0.6],
    ["#1e1a16", "#1e1a16", 0.1],
  ];
  const hue = (hex) => { const [, a, b] = rgbToLab(hexToRgb(hex)); return (Math.atan2(b, a) * 180) / Math.PI; };

  it("turns a colour like the specimen's the way the specimen turns", () => {
    const out = mapColour("#78b464", palette);
    expect(Math.abs(hue(out) - hue("#e0924a"))).toBeLessThan(12);
  });

  it("keeps a plate's lights and shades apart rather than flattening them", () => {
    const light = rgbToLab(hexToRgb(mapColour("#a8d890", palette)))[0];
    const dark = rgbToLab(hexToRgb(mapColour("#3e7a34", palette)))[0];
    expect(light - dark).toBeGreaterThan(20);
  });

  it("leaves a colour the specimen does not have exactly as drawn", () => {
    expect(mapColour("#5a8ed4", palette)).toBe("#5a8ed4"); // the water in a fig. 2
    expect(mapColour("#1e1a16", palette)).toBe("#1e1a16"); // the ink
  });

  it("never tints the ink or the shadow on the ground, even beside a dark shade that changes", () => {
    // Oddish's black-green, which its shiny turns olive
    const darkShade = [["#212d24", "#243613", 0.5]];
    expect(mapColour("#3f3226", darkShade)).toBe("#3f3226"); // the ink
    expect(mapColour("#1c140c", darkShade)).toBe("#1c140c"); // the contact shadow
  });

  it("changes nothing without a palette", () => {
    expect(mapColour("#78b464", [])).toBe("#78b464");
    expect(recolour('<path fill="#78b464"/>', [])).toBe('<path fill="#78b464"/>');
  });

  it("leaves the fig. 2 in its own colours, to its close or to the end", () => {
    const greenToRed = [["#4e9a44", "#b04a42", 1]];
    const svg = `<path fill="#4e9a44"/>${FIG_OPEN}<path fill="#4e9a44"/>${FIG_CLOSE}<path fill="#4e9a44"/>${FIG_OPEN}<path fill="#4e9a44"/>`;
    const parts = recolour(svg, greenToRed).split(/<!--.*?-->/);
    expect(parts.map((p) => p.includes("#4e9a44"))).toEqual([false, true, false, true]);
  });

  it("leaves a gradient only the fig. 2 uses, though it is defined up in <defs>", () => {
    const greenToRed = [["#4e9a44", "#b04a42", 1]];
    const svg =
      '<defs><linearGradient id="leaf"><stop stop-color="#4e9a44"/></linearGradient>' +
      '<linearGradient id="figleaf"><stop stop-color="#4e9a44"/></linearGradient></defs>' +
      `<path fill="url(#leaf)"/>${FIG_OPEN}<path fill="url(#figleaf)"/>`;
    const out = recolour(svg, greenToRed);
    expect(out).toMatch(/id="leaf"><stop stop-color="#(?!4e9a44)/);
    expect(out).toContain('id="figleaf"><stop stop-color="#4e9a44"');
  });

  it("keeps a colour the curator has ruled must not move", () => {
    const greenToRed = [["#4e9a44", "#b04a42", 1]];
    expect(recolour('<path fill="#4e9a44"/>', greenToRed, { keep: ["#4E9A44"] })).toBe('<path fill="#4e9a44"/>');
  });

  it("never touches a mask or a filter, where colour is coverage or arithmetic", () => {
    const whiteToGold = [["#ffffff", "#e8c060", 1]];
    const svg = '<mask id="m"><rect fill="#fff"/><circle fill="#000"/></mask><filter id="f"><feFlood flood-color="#ffffff"/></filter><path fill="#ffffff"/>';
    const out = recolour(svg, whiteToGold);
    expect(out).toContain('<mask id="m"><rect fill="#fff"/><circle fill="#000"/></mask>');
    expect(out).toContain('flood-color="#ffffff"');
    expect(out).not.toContain('<path fill="#ffffff"/>');
  });
});

describe("deriving a palette", () => {
  it("pairs each colour region with what the same pixels became", () => {
    const green = [110, 174, 90], orange = [224, 146, 74], ink = [30, 26, 22];
    const pixels = [...Array(300).fill([green, orange]), ...Array(100).fill([ink, ink])];
    const p = derivePalette(pixels, 4);
    expect(p[0][0]).toBe(rgbToHex(green));
    expect(p[0][1]).toBe(rgbToHex(orange));
    expect(p[0][2]).toBeCloseTo(0.75, 2);
    expect(p.find(([n]) => n === rgbToHex(ink))[1]).toBe(rgbToHex(ink));
  });
});

describe("the shiny palettes on file", () => {
  it("exist for the collection", () => {
    expect(Object.keys(palettes).length).toBeGreaterThan(100);
  });

  it("mark where every plate's fig. 2 begins, so its diagram keeps its colours", () => {
    const unmarked = readdirSync(new URL("./", import.meta.url))
      .filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"))
      .filter((f) => /── fig\. 2|fig\(out/.test(readFileSync(new URL(`./${f}`, import.meta.url), "utf8")))
      .filter((f) => !readFileSync(new URL(`./${f}`, import.meta.url), "utf8").includes(FIG_OPEN));
    expect(unmarked).toEqual([]);
  });

  it("correct only plates that have a palette, with well-formed pairs", () => {
    for (const [slug, o] of Object.entries(overrides)) {
      if (slug === "_about") continue;
      expect(palettes, slug).toHaveProperty(slug);
      for (const [n, s] of o.add || []) expect(`${n} ${s}`).toMatch(/^#[0-9a-f]{6} #[0-9a-f]{6}$/);
      for (const k of o.keep || []) expect(k).toMatch(/^#[0-9a-f]{3,6}$/i);
      expect(paletteFor(slug, palettes, overrides).palette.length).toBe((o.add || []).length + palettes[slug].length);
    }
  });

  for (const [slug, palette] of Object.entries(palettes)) {
    it(`${slug}: is well formed, belongs to a drawn plate, and has been rendered`, () => {
      for (const [n, s, w] of palette) {
        expect(n).toMatch(/^#[0-9a-f]{6}$/);
        expect(s).toMatch(/^#[0-9a-f]{6}$/);
        expect(w).toBeGreaterThan(0);
      }
      expect(existsSync(new URL(`./${slug}.mjs`, import.meta.url)), `no plate module for ${slug}`).toBe(true);
      expect(existsSync(new URL(`../public/plates/shiny/${slug}.avif`, import.meta.url)), "run npm run plates:draw -- --shiny").toBe(true);
      expect(existsSync(new URL(`../public/plates/card/shiny/${slug}.webp`, import.meta.url)), "run npm run plates:draw -- --shiny").toBe(true);
    });
  }
});
