import CaseStory from "../stage/CaseStory";
import { STORY } from "../../data/droughtStory";
import { words } from "../../data/droughtVoice.json";
import { BUILDS, MAX_DAYS } from "../../data/droughtModel";

// Case 02 on its stage: a cactus on a dry plain, its water cells, one of its
// pores. During the story it is a cactus like any other; after it, it is the one
// the visitor has built, and it lives through the visitor's drought.
const engine = () => import("./stage");

// The round clock in the corner: the day of the drought, and a ring of what water
// is left. The stage keeps it up to date, thirty times a second in a story.
function turnRound(el, st, stage) {
  if (!st.gauge) return;
  const { day, full, drinks } = st.gauge, number = el.querySelector("[data-day]");
  el.style.setProperty("--full", Math.max(0, drinks ? stage.now.full : full).toFixed(3));
  if (number.textContent !== String(day)) number.textContent = day;
}
const clock = () => (
  <svg className="drought__clock" viewBox="0 0 100 100">
    <circle className="drought__ring" cx="50" cy="50" r="41" />
    <circle className="drought__water" cx="50" cy="50" r="41" pathLength="1" />
    <text x="50" y="37">day</text>
    <text x="50" y="65" data-day="">0</text>
  </svg>
);

const DRYING = [["full", 67], ["half", 34], ["empty", -1]];

// specimen: how it is built, and what the drought has made of it so far
// onStart: the story begins, so a season that is running stops
export default function DroughtStory({ specimen, onStart, children }) {
  const { build, sim } = specimen, { capacity } = BUILDS.find((b) => b.key === build), pct = (sim.water / capacity) * 100;
  const [state] = DRYING.find(([, from]) => pct >= from), base = import.meta.env.BASE_URL;
  return (
    <CaseStory
      story={STORY}
      spoken={words}
      engine={engine}
      values={specimen}
      onStart={onStart}
      poster={
        <div className="petal__poster drought__poster" style={{ backgroundImage: `url(${base}drought/plain.webp)` }}>
          <img src={`${base}cases/cactus-${state}.webp`} alt={STORY.scene({ view: "cactus", values: specimen })} data-state={state} />
        </div>
      }
      round={clock}
      turnRound={turnRound}
      reading={
        <>
          <p>
            Drought day <strong>{sim.day}</strong>
            {sim.day >= MAX_DAYS && " of 45"}
          </p>
          <p className={pct < 35 ? "petal__held" : undefined}>reserve {Math.round(pct)}%</p>
        </>
      }
    >
      {({ take }) => children(take)}
    </CaseStory>
  );
}
