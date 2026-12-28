// The drought of Case 02 as the case reckons it: how a specimen can be built, and
// what one more day without rain does to it. The console runs it, and the
// animation shows it.

// Length of the dry season. Tuned so that exactly one configuration — full
// succulence committed to nocturnal uptake — reaches the rains, and the
// facultative build misses by three days. That isn't an arbitrary difficulty
// setting: in an unbroken drought, commitment to CAM genuinely does beat
// switching, and the near-miss is the most legible way to show it.
export const MAX_DAYS = 45;

// Water-storage architecture. `capacity` is the tank in abstract units;
// `collapseFloor` is the reserve percentage below which the tissue is under
// real mechanical stress, and `ruptureAfter` is how many consecutive days
// there it survives — the Fradera-Soler point is that elastic walls fold
// and refill without tearing, so a genuinely elastic build never ruptures.
export const BUILDS = [
  {
    key: "rigid",
    label: "Rigid cortex",
    sub: "minimal reserve",
    capacity: 3,
    collapseFloor: 35,
    ruptureAfter: 4,
    note: "Thin, stiff-walled tissue. Very little to draw on, and the walls tear rather than fold once the cells start emptying.",
  },
  {
    key: "moderate",
    label: "Moderate parenchyma",
    sub: "partial elasticity",
    capacity: 6,
    collapseFloor: 20,
    ruptureAfter: 8,
    note: "A real reserve and walls that tolerate some collapse — but past a point the folding does permanent damage.",
  },
  {
    key: "elastic",
    label: "Deep elastic parenchyma",
    sub: "full succulence",
    capacity: 10,
    collapseFloor: 8,
    ruptureAfter: Infinity,
    note: "Thick water-storage tissue whose walls swell and collapse repeatedly without rupturing. The specimen visibly shrinks and is fine.",
  },
];

// Photosynthetic scheduling. Facultative CAM is the interesting one and the
// reason this had to become a simulation: a C3–CAM intermediate looks
// identical to a C3 plant until drought actually arrives and it switches.
export const SCHEDULES = [
  {
    key: "c3",
    label: "C3 — daytime uptake",
    sub: "no CAM pathway",
    note: "Opens stomata in the heat of the day, every day. Under stress it can only shut them and wait — there's no night-uptake pathway to fall back on.",
  },
  {
    key: "facultative",
    label: "Facultative CAM",
    sub: "switches under stress",
    note: "Runs as a C3 plant while water is available, then shifts CO2 uptake to the night once the reserve drops. Real C3–CAM intermediates do exactly this.",
  },
  {
    key: "obligate",
    label: "Obligate CAM",
    sub: "night uptake always",
    note: "Committed to nocturnal uptake from day one. Loses far less water, but gives up the faster carbon gain a C3 schedule gets while conditions are still good.",
  },
];

// Illustrative rates, not a physiological model. What matters pedagogically
// is the ordering: daytime uptake is expensive, nocturnal uptake is much
// cheaper, and sealing up entirely is nearly free but earns nothing.
export const MODES = {
  c3: {
    label: "Daytime uptake",
    detail: "Stomata open in daylight. Maximum carbon gain, maximum water cost.",
    stomata: "day",
    loss: 1.0,
    carbon: 1.0,
    tone: "var(--botanical-green-deep)",
  },
  cam: {
    label: "Nocturnal uptake (CAM)",
    detail: "Stomata open only after dark, when the air is cool and damp. CO2 is banked as acid overnight and spent behind closed stomata the next day.",
    stomata: "night",
    loss: 0.35,
    carbon: 0.45,
    tone: "var(--botanical-green-deep)",
  },
  closed: {
    label: "Stomata shut — wilting",
    detail: "Water stress forces the stomata closed. Nothing comes in, and without a night-uptake pathway there's no way to earn anything while sealed.",
    stomata: "none",
    loss: 0.2,
    carbon: 0,
    tone: "var(--specimen-red)",
  },
  idling: {
    label: "CAM idling",
    detail: "Stomata stay sealed around the clock. The specimen recycles its own respiratory CO2 behind closed stomata — net carbon gain is zero, but the tissue stays alive and can restart within hours of rain.",
    stomata: "none",
    loss: 0.08,
    carbon: 0,
    tone: "var(--specimen-red)",
  },
};

export const CAM_THRESHOLD = 60;
export const IDLE_THRESHOLD = 25;

// Reserve falls monotonically across a run with no rain, so mode follows
// directly from the current reserve — no hysteresis needed.
export function modeFor(scheduleKey, pct) {
  if (scheduleKey === "c3") return pct <= IDLE_THRESHOLD ? "closed" : "c3";
  if (scheduleKey === "obligate") return pct <= IDLE_THRESHOLD ? "idling" : "cam";
  if (pct <= IDLE_THRESHOLD) return "idling";
  if (pct <= CAM_THRESHOLD) return "cam";
  return "c3";
}

export function initialSim(build, schedule) {
  return {
    day: 0,
    water: build.capacity,
    carbon: 0,
    mode: modeFor(schedule.key, 100),
    stressDays: 0,
    dead: false,
    cause: null,
    log: [],
  };
}

export function stepSim(sim, build, schedule) {
  if (sim.dead || sim.day >= MAX_DAYS) return sim;

  const day = sim.day + 1;
  const pctBefore = (sim.water / build.capacity) * 100;
  const mode = modeFor(schedule.key, pctBefore);
  const spec = MODES[mode];

  const water = Math.max(0, sim.water - spec.loss);
  const carbon = sim.carbon + spec.carbon;
  const pct = (water / build.capacity) * 100;

  const underStress = pct < build.collapseFloor;
  const stressDays = underStress ? sim.stressDays + 1 : 0;

  const log = [...sim.log];
  const note = (text, kind) => log.push({ day, text, kind });

  if (mode !== sim.mode) {
    if (mode === "cam") {
      note(
        `Reserve ${Math.round(pct)}%. Uptake shifted to the night — facultative CAM engaged.`,
        "shift"
      );
    } else if (mode === "idling") {
      note(
        `Reserve ${Math.round(pct)}%. Stomata sealed around the clock. Net carbon gain drops to zero — CAM idling.`,
        "alarm"
      );
    } else if (mode === "closed") {
      note(
        `Reserve ${Math.round(pct)}%. Stomata forced shut by water stress. No night pathway to fall back on.`,
        "alarm"
      );
    }
  }

  if (underStress && sim.stressDays === 0) {
    note(
      build.ruptureAfter === Infinity
        ? `Reserve ${Math.round(pct)}%. Cortex visibly shrinking — elastic walls folding inward without tearing.`
        : `Reserve ${Math.round(pct)}%. Tissue under mechanical stress; the walls are starting to buckle.`,
      "stress"
    );
  }

  let dead = false;
  let cause = null;

  if (water <= 0) {
    dead = true;
    cause = "desiccation";
    note("Reserve exhausted. Specimen desiccated.", "death");
  } else if (stressDays >= build.ruptureAfter) {
    dead = true;
    cause = "rupture";
    note(
      "Storage tissue ruptured — the cell walls collapsed past what they could recover from.",
      "death"
    );
  } else if (day >= MAX_DAYS) {
    note(`Day ${MAX_DAYS}. The rains return. Specimen still alive.`, "survive");
  }

  return { day, water, carbon, mode, stressDays, dead, cause, log };
}
