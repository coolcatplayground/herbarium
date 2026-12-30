import { useRef } from "react";
import CaseStory from "../stage/CaseStory";
import { DOSE, STORY } from "../../data/poisonStory";
import { words } from "../../data/poisonVoice.json";
import { ROOM, inside } from "./life";

// Case 03 on its stage: a poisonous flower, and three insects that live with a
// poison like that, each in its own way. After the story the visitor picks one of
// them and gives it some.
const engine = () => import("./stage");

// The round window in the corner: how much of the poison is in the insect now.
const window_ = () => (
  <svg className="drought__clock poison__window" viewBox="0 0 100 100">
    <circle className="drought__ring" cx="50" cy="50" r="41" />
    <circle className="poison__ring" cx="50" cy="50" r="41" pathLength="1" />
    <text x="50" y="37">inside</text>
    <text x="50" y="65" data-day="">0</text>
  </svg>
);

// What has become of it so far. `n` grains are inside at this moment.
const count = (way, dose, n) => ({ detox: `broken ${Math.max(0, dose * DOSE - n)}`, insensitivity: `in its hemolymph ${n}`, sequestration: `stored ${n}` })[way];

// way: which of the three; dose: how often it was given poison
// onStart: the story begins, and ends at an insect that has not been given any yet
export default function PoisonStory({ way, dose, onStart, children }) {
  const values = useRef(null), said = useRef(null), base = import.meta.env.BASE_URL;
  if (values.current?.way !== way || values.current?.dose !== dose) values.current = { way, dose };

  function turnRound(el, st, stage) {
    // told, it is there only while the whole insect is in sight
    const there = st.live || st.gauge ? "" : "0";
    if (el.style.opacity !== there) el.style.opacity = there;
    if (there) return;
    const feed = st.gauge ?? stage.feed, n = feed?.way ? inside(feed.way, feed.now, feed.born) : 0, number = el.querySelector("[data-day]");
    if (number.textContent !== String(n)) {
      number.textContent = n;
      el.style.setProperty("--full", (n / 10).toFixed(2));
    }
    if (said.current && st.live) {
      const text = feed?.way === way ? count(way, dose, n) : count(way, 0, 0);
      if (said.current.textContent !== text) said.current.textContent = text;
    }
  }

  return (
    <CaseStory
      story={STORY}
      spoken={words}
      engine={engine}
      values={values.current}
      onStart={onStart}
      poster={
        <div className="petal__poster poison__poster" style={{ backgroundImage: `url(${base}poison/plain.webp)` }}>
          {/* only where nothing can be drawn: the insect in its meadow */}
          <span style={{ backgroundImage: `url(${base}poison/meadow.webp)` }} />
          <img src={`${base}cases/${way}.webp`} alt={STORY.scene({ view: "insect", values: values.current })} loading="lazy" />
        </div>
      }
      round={window_}
      turnRound={turnRound}
      reading={
        <>
          <p>
            grains given <strong>{dose * DOSE}</strong>
          </p>
          <p className="petal__held">
            <span ref={said} className="poison__count" />
            <span className="poison__end">{count(way, dose, way === "detox" ? 0 : Math.min(way === "sequestration" ? ROOM : Infinity, dose * DOSE))}</span>
          </p>
        </>
      }
    >
      {children}
    </CaseStory>
  );
}
