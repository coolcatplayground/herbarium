// Case 01's model of a rose's colour. The console works it out for the sliders
// and the animation above them shows it, so it lives where both can ask.

export const STAGES = [
  {
    key: "biosynthesis",
    label: "Biosynthesis",
    genes: "CHS, DFR",
    description: "Raw anthocyanin production. CHS is the rate-limiting first enzyme in the whole pathway \u2014 the paper's real mutant had this and every other biosynthesis gene upregulated except ANS.",
  },
  {
    key: "stabilization",
    label: "Stabilization",
    genes: "UFGT / GT1, glycosylation genes",
    description: "Raw anthocyanin is chemically unstable and degrades fast. Glycosylation locks it into a stable, transportable form \u2014 without this step, pigment made upstream never survives to accumulate.",
  },
  {
    key: "transport",
    label: "Vacuolar Transport",
    genes: "TT12 (MATE family)",
    description: "Even stabilized pigment is invisible until it's actively pumped into the cell's vacuole. The real mutant had eight TT12 transporter genes upregulated \u2014 pigment has to be made AND moved to actually show as color.",
  },
];

export const START = { biosynthesis: 70, stabilization: 50, transport: 40 };

export const PALE = "#f6dde4";
export const DEEP_RED = "#8c1f3a";
// The same red in sap that is less sour: a shade cooler, still red.
export const COOL_RED = "#85244f";
// Delphinidin in sap as sour as a real rose's: the right pigment, and it still reads as
// a muddy violet-red.
export const MUDDY = "#802856";
// A muted violet-blue, not a saturated sky blue — real engineered "blue"
// roses (e.g. Suntory's Applause) read as lavender-mauve, not vivid blue,
// because residual red pigment and imperfect pH shift keep it from ever
// being a clean blue. Modeling a fully saturated blue would overstate what
// the real mechanism actually produces.
export const DEEP_BLUE = "#5b4b8a";
// A genuinely clean blue, distinct from the muddy DEEP_BLUE above — only
// reachable in this model by also clearing the competing red pigment via
// the decomposition slider, since that's the one lever no real rose paper
// actually tests (real breeders want MORE color, not a degradation pathway
// that removes it).
export const TRUE_BLUE = "#2f4fa0";
// Deep purple-red for the Shiny form's left arm — grounded directly in
// Cheng et al. 2024's real black-red rose data, not new speculation.
export const DEEP_PURPLE = "#3d0f24";
// Near-black with a whisper of violet undertone, matching the real finding
// that "black" plant organs are, on inspection, extremely dense dark
// purple rather than a true black pigment.
export const NEAR_BLACK = "#17121e";

export function lerpColor(a, b, t) {
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const round = (x) => Math.round(x).toString(16).padStart(2, "0");
  return `#${round(ar + (br - ar) * t)}${round(ag + (bg - ag) * t)}${round(ab + (bb - ab) * t)}`;
}

// Bottleneck model: overall pigment output can't exceed whatever stage is
// most limiting, softened slightly by the other two stages — a rough
// stand-in for how real rate-limiting steps work in a biosynthetic
// pathway, not a literal simulation.
export function pigment(levels) {
  const values = STAGES.map((s) => levels[s.key]);
  const least = Math.min(...values);
  const average = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    intensity: Math.round(least * 0.7 + average * 0.3),
    bottleneck: STAGES.find((s) => levels[s.key] === least),
  };
}

export const roseColor = (intensity) => lerpColor(PALE, DEEP_RED, intensity / 100);

// The blue-arm theory reuses the SAME pigment-amount math (intensity) as
// the real sliders above — the theory isn't a separate system, it's the
// same real pathway with hypothetical steps bolted on, matching how Lee
// et al. 2025 needed to add F3'5'H AND pH-shifting NHX genes together,
// not either alone.
//
// Decomposition only matters once there's actual blue pigment to reveal —
// clearing red pigment with nothing behind it just gets back to pale, not
// blue, so this is gated by delphinidin rather than acting alone. And what it
// reveals is only blue where the sap is not sour, so the pH gates it as well.
export function blueArm(intensity, delphinidin, ph, decomposition) {
  const blue = delphinidin / 100, sweet = ph / 100;
  const cleanup = (decomposition / 100) * blue * (0.25 + 0.75 * sweet);
  const held = lerpColor(lerpColor(DEEP_RED, COOL_RED, sweet), lerpColor(MUDDY, DEEP_BLUE, sweet), blue);
  const hue = lerpColor(held, TRUE_BLUE, cleanup);
  return { cleanup, hue, color: lerpColor(PALE, hue, intensity / 100) };
}

// What the theorized arm looks like in words, and which of the three levers it is still
// waiting for: places in these two lists, because the page keeps room for all of them.
export const READS = ["Still pink", "Still pink, a shade cooler", "Reads as muddy violet-red", "Reads as lavender, like the real blue roses", "Reads as clean blue"];
export const MISSING = ["Still missing: the blue pigment itself", "Still missing: sap that is less sour", "Still missing: the leftover red, cleared away", "Nothing is missing any more"];
export function blueVerdict(delphinidin, ph, decomposition) {
  const { cleanup } = blueArm(100, delphinidin, ph, decomposition);
  if (delphinidin <= 40) return { reads: ph > 40 ? 1 : 0, missing: 0 };
  if (cleanup > 0.6) return { reads: 4, missing: 3 };
  return ph <= 50 ? { reads: 2, missing: 1 } : { reads: 3, missing: 2 };
}

// Shiny left arm reuses the exact same real intensity math — the paper
// this grounds shows a ~1.75x concentration jump (1400 vs 800 µg/g) for
// black-red vs pink roses, same pigment types throughout. No new
// mechanism, just the same real pathway pushed further.
export const shinyRed = (intensity) => lerpColor(PALE, DEEP_PURPLE, intensity / 100);

// Shiny right arm extends the blue theory with a fourth, also-hypothetical
// lever: suppressing a competing pathway (flavone biosynthesis), the real
// second mechanism found alongside high anthocyanin in black-pigmented
// species. Gated the same way as decomposition — only matters once
// there's already meaningful blue pigment to darken.
export function shinyBlue(intensity, delphinidin, ph, decomposition, flavoneSuppression) {
  const { hue } = blueArm(intensity, delphinidin, ph, decomposition);
  return lerpColor(PALE, lerpColor(hue, NEAR_BLACK, (flavoneSuppression / 100) * (delphinidin / 100)), intensity / 100);
}
