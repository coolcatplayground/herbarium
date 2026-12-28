import { useEffect, useMemo, useState } from "react";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import DroughtStory from "./drought/DroughtStory";
import { BUILDS, MAX_DAYS, MODES, SCHEDULES, initialSim, stepSim } from "../data/droughtModel";

// Cacnea's case is about a drought, and a drought is something that happens
// TO a plant over time — it isn't a set of dials the plant gets to tune. So
// this console deliberately doesn't share Roselia's shape: the specimen is
// built once from real morphological types, and then time is the only thing
// the reader advances. Everything interesting (facultative CAM switching,
// CAM idling, tissue collapse) is a state the specimen ENTERS on its own as
// the reserve falls, which is exactly the part a slider cannot express.
// The stage above it (drought/DroughtStory.jsx) shows the specimen going through it.
//
// Both real mechanisms are still here, they've just moved: storage capacity
// and wall elasticity live in the build, stomatal scheduling plays out in
// the run.

function ChoiceRow({ options, value, onChange, disabled, label }) {
  return (
    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} role="group" aria-label={label}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <button
            key={o.key}
            onClick={() => onChange(o.key)}
            disabled={disabled}
            aria-pressed={active}
            style={{
              flex: "1 1 150px",
              padding: "9px 12px",
              background: active ? "var(--botanical-green-deep)" : "var(--paper)",
              color: active ? "var(--paper-light)" : "var(--ink)",
              border: "1px solid var(--paper-shadow)",
              borderRadius: "10px",
              cursor: disabled ? "not-allowed" : "pointer",
              opacity: disabled && !active ? 0.45 : 1,
              fontFamily: "var(--font-body)",
              fontWeight: active ? 700 : 500,
              fontSize: "0.83rem",
              textAlign: "left",
            }}
          >
            <span style={{ display: "block" }}>{o.label}</span>
            <span
              className="mono"
              style={{
                display: "block",
                fontSize: "0.7rem",
                marginTop: "2px",
                color: active ? "var(--paper)" : "var(--ink-soft)",
              }}
            >
              {o.sub}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function AnalogueCard({ name, pokemonName, family, blurb, spriteIds }) {
  const id = spriteIds[pokemonName];
  return (
    <div className="case-example">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
        {id ? (
          <img src={thumbUrl(id)} alt={name} width={48} height={48} style={{ objectFit: "contain" }} onError={onSpriteError} />
        ) : (
          <div style={{ width: 48, height: 48 }} />
        )}
        <span className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)" }}>{name}</span>
      </div>
      <div>
        <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: "0.9rem" }}>
          {name} <span className="mono" style={{ fontWeight: 400, fontSize: "0.72rem", color: "var(--specimen-red)" }}>{family}</span>
        </p>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--ink-soft)" }}>{blurb}</p>
      </div>
    </div>
  );
}

// The same plant at three points of a drought, painted to one scale because the
// shrinking is the point. It shows an elastic build, so it keeps step with one;
// a rigid cortex can't do any of this, and for that the caption says so.
const DRYING = [
  { key: "full", label: "Full", from: 67, width: 376, height: 495 },
  { key: "half", label: "Half empty", from: 34, width: 292, height: 458 },
  { key: "empty", label: "Nearly empty", from: 0, width: 238, height: 432 },
];

function DryingCactus({ pct, dead, rigid }) {
  const now = dead || rigid ? null : DRYING.find((d) => pct >= d.from) ?? DRYING.at(-1);
  return (
    <figure className="drying">
      <div className="drying__row">
        {DRYING.map((d) => (
          <div key={d.key} className="drying__stage" style={{ flexGrow: d.width }} data-now={now === d || undefined}>
            <img
              src={`${import.meta.env.BASE_URL}cases/cactus-${d.key}.webp`}
              alt={`A barrel cactus cut open, ${d.label.toLowerCase()} of water`}
              width={d.width}
              height={d.height}
              loading="lazy"
            />
            <span className="mono">{d.label}</span>
          </div>
        ))}
      </div>
      <figcaption>
        {rigid
          ? "An elastic build, for comparison: as it empties the ribs fold and the water tissue goes slack. The walls of this one can't."
          : "As the reserve falls the ribs fold and the water tissue goes slack, and nothing has to tear."}
      </figcaption>
    </figure>
  );
}

export default function SucculenceConsole({ spriteIds = {} }) {
  const [buildKey, setBuildKey] = useState("moderate");
  const [scheduleKey, setScheduleKey] = useState("facultative");
  const [playing, setPlaying] = useState(false);

  const build = useMemo(() => BUILDS.find((b) => b.key === buildKey), [buildKey]);
  const schedule = useMemo(() => SCHEDULES.find((s) => s.key === scheduleKey), [scheduleKey]);

  const [sim, setSim] = useState(() => initialSim(build, schedule));

  const finished = sim.dead || sim.day >= MAX_DAYS;

  useEffect(() => {
    if (finished) setPlaying(false);
  }, [finished]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setSim((s) => stepSim(s, build, schedule)), 380);
    return () => clearInterval(id);
  }, [playing, build, schedule]);

  // Changing the build starts a new run — a specimen isn't re-sculpted
  // halfway through a drought.
  const choose = (nextBuild, nextSchedule) => {
    setPlaying(false);
    setBuildKey(nextBuild);
    setScheduleKey(nextSchedule);
    setSim(initialSim(BUILDS.find((b) => b.key === nextBuild), SCHEDULES.find((s) => s.key === nextSchedule)));
  };

  const pct = (sim.water / build.capacity) * 100;
  const modeSpec = MODES[sim.mode];
  const specimen = useMemo(() => ({ build: buildKey, schedule: scheduleKey, sim }), [buildKey, scheduleKey, sim]);
  const started = sim.day > 0;

  return (
    <div
      className="plate-frame case-console"
      // 0 at a full tank, 1 at an empty one — the ramp every drought-tinted
      // rule in tokens.css is built against.
      style={{ "--parched": Math.min(1, Math.max(0, 1 - pct / 100)) }}
    >
      <p className="eyebrow" style={{ marginBottom: "4px" }}>Run the Drought</p>
      <p style={{ color: "var(--ink-soft)", marginTop: 0, marginBottom: "20px" }}>
        A real succulent doesn&rsquo;t adjust itself to survive a dry season &mdash; it arrives at the
        drought already built a certain way, and then the drought happens to it. Build the specimen
        below, then advance the calendar and watch what it does on its own as the reserve falls.
      </p>

      <DroughtStory specimen={specimen} onStart={() => setPlaying(false)}>
        {(take) => (
          <>
            <div className="drought__run">
              <div className="drought__buttons">
                <button
                  onClick={() => {
                    take();
                    setSim((s) => stepSim(s, build, schedule));
                  }}
                  disabled={finished}
                  style={{
                    background: finished ? "var(--paper)" : "var(--botanical-green-deep)",
                    color: finished ? "var(--ink-soft)" : "var(--paper-light)",
                    border: "1px solid var(--paper-shadow)",
                    borderRadius: "999px",
                    cursor: finished ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-body)",
                    fontWeight: 600,
                    fontSize: "0.82rem",
                  }}
                >
                  Advance one day
                </button>
                <button
                  onClick={() => {
                    take();
                    setPlaying((p) => !p);
                  }}
                  disabled={finished}
                  style={{
                    background: "var(--paper)",
                    color: finished ? "var(--ink-soft)" : "var(--ink)",
                    border: "1px solid var(--paper-shadow)",
                    borderRadius: "999px",
                    cursor: finished ? "not-allowed" : "pointer",
                    fontFamily: "var(--font-body)",
                    fontWeight: 600,
                    fontSize: "0.82rem",
                  }}
                >
                  {playing ? "Pause" : "Run the season"}
                </button>
                <button
                  onClick={() => {
                    take();
                    setPlaying(false);
                    setSim(initialSim(build, schedule));
                  }}
                  style={{
                    background: "var(--paper)",
                    border: "1px solid var(--paper-shadow)",
                    borderRadius: "999px",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    fontWeight: 600,
                    fontSize: "0.82rem",
                    color: "var(--ink-soft)",
                  }}
                >
                  Reset
                </button>
              </div>
              <div
                className="drought__bar"
                role="progressbar"
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuetext={`Water reserve ${Math.round(pct)} percent`}
                style={{
                  height: "12px",
                  background: "var(--paper)",
                  border: "1px solid var(--paper-shadow)",
                  borderRadius: "999px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.max(0, pct)}%`,
                    height: "100%",
                    background: pct < build.collapseFloor ? "var(--specimen-red)" : "var(--botanical-green)",
                    opacity: 0.65,
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            </div>
            <div className="drought__mode">
              <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: "0.95rem", color: modeSpec.tone }}>{modeSpec.label}</p>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-soft)" }}>{modeSpec.detail}</p>
            </div>
            {finished && (
              <div
                role="status"
                style={{
                  padding: "12px 14px",
                  borderRadius: "10px",
                  border: `1.5px solid ${sim.dead ? "var(--specimen-red)" : "var(--botanical-green)"}`,
                  background: "var(--paper)",
                }}
              >
                <p className="eyebrow" style={{ margin: "0 0 4px", fontSize: "0.88rem", color: sim.dead ? "var(--specimen-red)" : "var(--botanical-green-deep)" }}>
                  {sim.dead
                    ? sim.cause === "rupture"
                      ? "Lost to tissue rupture"
                      : "Lost to desiccation"
                    : "Reached the rains"}
                </p>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--ink-soft)" }}>
                  {sim.day} day{sim.day === 1 ? "" : "s"} without rain &middot; {sim.carbon.toFixed(1)} units
                  of carbon gained.{" "}
                  {sim.cause === "rupture"
                    ? `The reserve wasn't the binding constraint here — ${Math.round(pct)}% of the water was still in the tank when the walls gave out.`
                    : sim.dead
                    ? `The tank ran dry ${MAX_DAYS - sim.day} day${MAX_DAYS - sim.day === 1 ? "" : "s"} short of the rains.`
                    : "It made it — and spent most of the season sealed shut earning nothing to do it. Staying alive and growing are not the same achievement."}
                </p>
              </div>
            )}
            <div className="drought__choices">
              <div>
                <p className="eyebrow" style={{ fontSize: "0.9rem", marginBottom: "8px" }}>
                  Storage Architecture
                </p>
                <ChoiceRow
                  options={BUILDS}
                  value={buildKey}
                  onChange={(key) => {
                    take();
                    choose(key, scheduleKey);
                  }}
                  disabled={started && !finished}
                  label="Storage architecture"
                />
                <p className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)", marginTop: "6px" }}>
                  {build.note}
                </p>
              </div>
              <div>
                <p className="eyebrow" style={{ fontSize: "0.9rem", marginBottom: "8px" }}>
                  Photosynthetic Schedule
                </p>
                <ChoiceRow
                  options={SCHEDULES}
                  value={scheduleKey}
                  onChange={(key) => {
                    take();
                    choose(buildKey, key);
                  }}
                  disabled={started && !finished}
                  label="Photosynthetic schedule"
                />
                <p className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)", marginTop: "6px" }}>
                  {schedule.note}
                </p>
              </div>
            </div>
          </>
        )}
      </DroughtStory>

      <div className="drought__notes">
        <DryingCactus pct={pct} dead={sim.dead} rigid={buildKey === "rigid"} />
        <div>
        <p className="eyebrow" style={{ marginBottom: "8px" }}>Field Log</p>
        <div
          role="log"
          aria-label="Drought field log"
          style={{
            maxHeight: "160px",
            overflowY: "auto",
            padding: "12px 14px",
            background: "var(--paper)",
            border: "1px solid var(--paper-shadow)",
            borderRadius: "10px",
          }}
        >
          {sim.log.length === 0 ? (
            <p className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-soft)", margin: 0 }}>
              Nothing recorded yet &mdash; advance the calendar to begin the run.
            </p>
          ) : (
            sim.log.map((entry, i) => (
              <p
                key={i}
                className="mono"
                style={{
                  fontSize: "0.74rem",
                  margin: i === 0 ? 0 : "6px 0 0",
                  color:
                    entry.kind === "death" || entry.kind === "alarm"
                      ? "var(--specimen-red)"
                      : "var(--ink-soft)",
                }}
              >
                <span style={{ color: "var(--botanical-green-deep)" }}>Day {entry.day}</span> &mdash;{" "}
                {entry.text}
              </p>
            ))
          )}
        </div>
        </div>
      </div>

      <div style={{ marginTop: "22px", paddingTop: "18px", borderTop: "1.5px dashed var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ marginBottom: "10px" }}>Where each mechanism comes from</p>
        <div className="case-summary">
          <p style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>
            <span className="eyebrow">Storage</span>
            A succulent&rsquo;s water store depends on cell walls that can fold inward as they empty
            and swell again as they fill, without the tissue tearing itself apart on the way. That is
            the whole difference between the rigid and elastic builds above: both run dry, but only
            one of them ruptures getting there.
          </p>
          <p style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>
            <span className="eyebrow">Timing</span>
            A plant that opens its pores at night instead of during the day loses far less water,
            because the night air is cool and damp. It takes in the day&rsquo;s carbon dioxide in the
            dark, banks it, and spends it the next morning with its pores shut. Growers are actively
            trying to breed this into crops for drought resistance.
          </p>
          <p style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>
            <span className="eyebrow">Idling</span>
            CAM idling is a documented extreme of that same pathway: under severe drought the stomata
            stop opening at all, day or night, and the plant cycles its own respiratory CO2 behind
            them. Net carbon gain is zero &mdash; it isn&rsquo;t growing, it&rsquo;s waiting &mdash;
            but the tissue stays alive and can resume within hours of rain. It is a state a specimen
            enters over time, which is why this case is a calendar rather than a set of dials.
          </p>
        </div>
      </div>

      <div style={{ marginTop: "22px", paddingTop: "18px", borderTop: "1.5px dashed var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ marginBottom: "10px", color: "var(--specimen-red)" }}>
          Not just one cactus
        </p>
        <p style={{ fontSize: "0.92rem", color: "var(--ink-soft)", marginTop: 0, marginBottom: "14px" }}>
          Storing water this way is not a cactus invention. More than eighty separate plant families
          have arrived at it independently, none of them copying the others &mdash; which is what
          makes it worth taking seriously as a design rather than a quirk. Two Pok&eacute;mon give
          this case a second look at it, beyond Cacnea&rsquo;s own line.
        </p>
        <div className="case-pair">
          <AnalogueCard
            name="Cacturne"
            pokemonName="cacturne"
            family="Cacnea's own evolution"
            blurb="Cacturne is described as moving and hunting at night and standing still through the day — the CAM-timing side of the case above, acted out as behaviour instead of chemistry. Whatever schedule Cacnea is running, its evolution has committed to it."
            spriteIds={spriteIds}
          />
          <AnalogueCard
            name="Maractus"
            pokemonName="maractus"
            family="Different design lineage"
            blurb="A second, independently-designed cactus Pokémon from a different region and generation entirely. If real succulence keeps re-evolving the same storage-plus-timing combination across 80-plus unrelated plant families, two unrelated cactus Pokémon converging on the same design isn't a coincidence worth explaining away — it's the expected pattern."
            spriteIds={spriteIds}
          />
        </div>
      </div>

      <p className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)", marginTop: "18px", marginBottom: 0 }}>
        Rates here are illustrative stand-ins chosen to preserve the real ordering between these
        mechanisms &mdash; not a physiological prediction for any actual plant.
      </p>
    </div>
  );
}
