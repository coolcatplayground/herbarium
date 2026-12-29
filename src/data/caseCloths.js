// The cloths a case file can be bound in. All of them come out of one red painting
// (scripts/import-casefile.mjs); `hue` is where its red is turned to, in degrees of
// OKLCH, `strong` and `light` how much colour and light is left. `on` is the same
// cloth as one plain colour, for whatever the stylesheet has to draw itself.
//
// Cases take them in this order. After the last one it starts over: by then the two
// that are alike stand far apart.
export const CLOTHS = {
  rose: { on: "#6b1d22" },
  fern: { hue: 155, strong: 0.62, light: 0.98, on: "#1f4a33" },
  plum: { hue: 322, strong: 0.72, light: 0.94, on: "#4b2250" },
  slate: { hue: 250, strong: 0.6, light: 1.02, on: "#23436a" },
  teal: { hue: 200, strong: 0.55, light: 1, on: "#1b4a52" },
  chestnut: { hue: 58, strong: 0.62, light: 1.05, on: "#6a4318" },
};

// The sizes a cover is kept in, besides the WebP for browsers without AVIF: the
// phone's shelf, the computer's, and the file in the hand.
export const COVER_WIDTHS = [300, 480, 800];
