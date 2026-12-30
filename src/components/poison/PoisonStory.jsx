import { useRef } from "react";
import CaseStory from "../stage/CaseStory";
import { RUN, STORY, heldAt, partAt, tally } from "../../data/poisonStory";
import { words } from "../../data/poisonVoice.json";
import { clamp } from "../../data/storyTools";
import { inside } from "./life";

// Case 03 on its stage: a poisonous flower, and three insects that live with a
// poison like that, each in its own way. After the story the visitor picks one of
// them, and sees how much of the poison it can take, and what more than that does.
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
// Its ring is closed when that is much for this insect; the bug has no such limit.
const MUCH = { detox: 10, insensitivity: 26, sequestration: 10 };

const write = (el, text) => el && el.textContent !== text && (el.textContent = text);
const NOTHING = tally("detox", 0);

// way: which of the three; run: { n, past }, the how-manieth it is, and whether it
//   begins past the limit
// part: how far it has come (0 to 3), and onPart, called when that changes
// bars: what shows the way it has come, in `--first` and `--second` (0 to 1)
// onStart: the story begins, and ends at an insect that has not been given any yet
export default function PoisonStory({ way, run, part, onPart, bars, onStart, children }) {
  const values = useRef(null), read = useRef([]), base = import.meta.env.BASE_URL;
  if (values.current?.way !== way || values.current?.run !== run || values.current?.part !== part) values.current = { way, run, part, ...run };

  function turnRound(el, st, stage) {
    // told, it is there only while the whole insect is in sight
    const there = st.live || st.gauge ? "" : "0";
    if (el.style.opacity !== there) el.style.opacity = there;
    follow(st, stage);
    if (there) return;
    const feed = st.gauge ?? stage.feed, n = feed?.way ? inside(feed.way, feed.now, feed.born) : 0, number = el.querySelector("[data-day]");
    if (number.textContent === String(n)) return;
    number.textContent = n;
    el.style.setProperty("--full", Math.min(1, n / MUCH[feed?.way ?? way]).toFixed(2));
  }

  // The run is the stage's: the page only looks how far it has come.
  function fill(name, x) {
    const now = clamp(x).toFixed(3), style = bars.current?.style;
    if (style && style.getPropertyValue(name) !== now) style.setProperty(name, now);
  }
  function follow(st, stage) {
    if (!st.live) return ["--first", "--second"].forEach((name) => fill(name, 0));
    const t = stage.feed?.way === st.way ? stage.second : st.from, { more, end } = RUN[st.way], at = partAt(st.way, t);
    fill("--first", t / more);
    fill("--second", (t - more) / (end - more));
    tally(st.way, t).forEach((x, i) => write(read.current[i], String(x)));
    if (st.way === way && st.n === run.n && at !== part) onPart(at);
  }

  // where nothing is drawn, the page itself says how it ends
  const still = tally(way, part ? heldAt(way, part > 1) : 0);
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
          {/* two of each: the stage counts in the first, the second is for where there is none */}
          <p className="poison__count">
            <span ref={(el) => void (read.current[0] = el)}>{NOTHING[0]}</span> <strong ref={(el) => void (read.current[1] = el)}>{NOTHING[1]}</strong>
          </p>
          <p className="poison__count petal__held" ref={(el) => void (read.current[2] = el)}>
            {NOTHING[2]}
          </p>
          <p className="poison__end">
            {still[0]} <strong>{still[1]}</strong>
          </p>
          <p className="poison__end petal__held">{still[2]}</p>
        </>
      }
    >
      {children}
    </CaseStory>
  );
}
