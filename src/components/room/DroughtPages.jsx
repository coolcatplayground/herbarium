import { BUILDS, MAX_DAYS, MODES, SCHEDULES } from "../../data/droughtModel";
import { NINE } from "../../data/droughtRoom";
import { SOURCES } from "../../data/droughtStory";
import MoreSources from "../MoreSources";
import { Notes, Papers, SpeciesChip, Study } from "./pages";

// The texts of Case 02, as the pages of its file (Desk.jsx). They stood on the page of the
// Grafting Bench before, beside a drought that one ran for one plant at a time.

function AnalogueCard({ name, pokemonName, family, blurb, spriteIds }) {
  return (
    <div className="case-example">
      <SpeciesChip name={name} pokemonName={pokemonName} spriteIds={spriteIds} />
      <div>
        <p style={{ margin: "0 0 2px", fontWeight: 700 }}>
          {name} <span className="mono" style={{ fontWeight: 400, fontSize: "0.74rem", color: "var(--specimen-red)" }}>{family}</span>
        </p>
        <p style={{ margin: 0 }}>{blurb}</p>
      </div>
    </div>
  );
}

// The same plant at three points of a drought, painted to one scale because the
// shrinking is the point.
const DRYING = [["full", "Full", 376, 495], ["half", "Half empty", 292, 458], ["empty", "Nearly empty", 238, 432]];
function DryingCactus() {
  return (
    <figure className="drying">
      <div className="drying__row">
        {DRYING.map(([key, label, width, height]) => (
          <div key={key} className="drying__stage" data-now style={{ flexGrow: width }}>
            <img src={`${import.meta.env.BASE_URL}cases/cactus-${key}.webp`} alt={`A barrel cactus cut open, ${label.toLowerCase()} of water`} width={width} height={height} loading="lazy" />
            <span className="mono">{label}</span>
          </div>
        ))}
      </div>
      <figcaption>As the reserve falls the ribs fold and the water tissue goes slack, and nothing has to tear.</figcaption>
    </figure>
  );
}

const Choice = ({ of: { label, sub, note } }) => (
  <section className="file-lever">
    <h3>{label} <span className="mono">({sub})</span></h3>
    <p>{note}</p>
  </section>
);

export default function droughtPages({ summary, manuscripts, spriteIds }) {
  return [
    {
      key: "study", name: "The study", short: "Study", title: "What this case is about",
      body: (
        <Study summary={summary} specimen="cacnea">
          Run a rigid cortex on an obligate CAM schedule and watch what actually kills it: it
          ruptures on day nine with 13% of its water still in the tank. Flawless stomatal timing
          doesn&rsquo;t save tissue that can&rsquo;t fold as it empties &mdash; the two
          mechanisms fail in genuinely different ways, and only one of those failures is about
          running out of water. Then try every combination. Exactly one reaches the rains: deep
          elastic parenchyma committed to nocturnal uptake from day one. The facultative build
          misses by three days, which is the honest result rather than a tuned one &mdash; in an
          unbroken drought, commitment beats flexibility, and the reason real facultative CAM
          plants exist is that most climates aren&rsquo;t unbroken droughts. They&rsquo;re
          variable, and switching only pays when there&rsquo;s something to switch back to.
          Worth noting what the winner actually earned: it survives by spending most of the
          season sealed shut, gaining nothing. Surviving and growing come apart entirely, and a
          real desert plant spends most of its life on the wrong side of that gap.
        </Study>
      ),
    },
    {
      key: "how", name: "How it works", short: "Ways", title: "Where Each Mechanism Comes From",
      body: (
        <>
          <Notes
            of={[
              ["Storage", <>A succulent&rsquo;s water store depends on cell walls that can fold inward as they empty and swell again as they fill, without the tissue tearing itself apart on the way. That is the whole difference between the rigid and elastic builds: both run dry, but only one of them ruptures getting there.</>],
              ["Timing", <>A plant that opens its pores at night instead of during the day loses far less water, because the night air is cool and damp. It takes in the day&rsquo;s carbon dioxide in the dark, banks it, and spends it the next morning with its pores shut. Growers are actively trying to breed this into crops for drought resistance.</>],
              ["Idling", <>CAM idling is a documented extreme of that same pathway: under severe drought the stomata stop opening at all, day or night, and the plant cycles its own respiratory CO2 behind them. Net carbon gain is zero &mdash; it isn&rsquo;t growing, it&rsquo;s waiting &mdash; but the tissue stays alive and can resume within hours of rain. It is a state a specimen enters over time, which is why this case is a calendar rather than a set of dials.</>],
            ]}
          />
          <DryingCactus />
        </>
      ),
    },
    {
      key: "nine", name: "Nine plants", short: "Plants", title: "Run the Drought",
      body: (
        <>
          <p>
            A real succulent doesn&rsquo;t adjust itself to survive a dry season &mdash; it arrives at the
            drought already built a certain way, and then the drought happens to it.
          </p>
          <div className="file-table">
            <table>
              <thead><tr><th scope="col">Storage architecture</th>{SCHEDULES.map((s) => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead>
              <tbody>
                {BUILDS.map((b) => (
                  <tr key={b.key}>
                    <th scope="row">{b.label}</th>
                    {SCHEDULES.map((s) => {
                      const p = NINE.find((x) => x.build === b.key && x.schedule === s.key);
                      return <td key={s.key} data-name={s.label} data-lives={!p.dead || undefined}><strong>Day {p.day}</strong> {p.dead ? (p.torn ? `ruptured, ${p.left}% still in the tank` : "desiccated") : "reached the rains"}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="file-page__part">Storage Architecture</h3>
          {BUILDS.map((b) => <Choice key={b.key} of={b} />)}
          <h3 className="file-page__part">Photosynthetic Schedule</h3>
          {SCHEDULES.map((s) => <Choice key={s.key} of={s} />)}
          <h3 className="file-page__part">What it does on its own as the reserve falls</h3>
          <Notes of={Object.values(MODES).map((m) => [m.label, m.detail])} />
          <p className="mono file-page__small">
            Rates here are illustrative stand-ins chosen to preserve the real ordering between these
            mechanisms &mdash; not a physiological prediction for any actual plant. The rains come on day {MAX_DAYS}.
          </p>
        </>
      ),
    },
    {
      key: "games", name: "In the games", short: "Games", title: "Not Just One Cactus",
      body: (
        <>
          <p>
            Storing water this way is not a cactus invention. More than eighty separate plant families
            have arrived at it independently, none of them copying the others &mdash; which is what
            makes it worth taking seriously as a design rather than a quirk. Two Pok&eacute;mon give
            this case a second look at it, beyond Cacnea&rsquo;s own line.
          </p>
          <div className="file-games">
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
        </>
      ),
    },
    {
      key: "papers", name: "Papers", short: "Papers", title: "Where All This Comes From",
      body: (
        <>
          <Papers manuscripts={manuscripts} of={[["Walls that fold", "fraderasoler-2022-succulent-cell-walls"], ["Eighty families, one design", "fraderasoler-2022-succulent-syndrome-convergence"]]} />
          <MoreSources of={SOURCES} />
        </>
      ),
    },
  ];
}
