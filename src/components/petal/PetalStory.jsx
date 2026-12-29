import { useMemo } from "react";
import RoseSwatch from "../RoseSwatch";
import CaseStory from "../stage/CaseStory";
import { DEEP_RED, PALE } from "../../data/pigmentModel";
import { words as pigmentWords } from "../../data/petalVoice.json";
import { words as shinyWords } from "../../data/petalVoiceShiny.json";

// Case 01 on its stage: part one (data/petalStory.js) and part two, the shiny
// form (data/shinyStory.js). A rose, the cells of its petal, the inside of one.
const WORDS = { pigment: pigmentWords, shiny: shinyWords };
const engine = () => import("./stage");
const PAINT = { pale: PALE, deep: DEEP_RED };
// Which of the two blooms the small round one is, and what colour it has got to.
// On the way in, nothing has run inside the cell yet that could say what is in it.
const turner = (story) => (el, st, stage) => el.style.setProperty("--petal", story.outside(st.depth > 1.2 ? stage.mean : st.sap, st));
const TURN = {};

// levels: where every slider the story touches stands; sliders: the ones that lie
// under this stage; children: what is said between the stage and them.
export default function PetalStory({ story, levels, setLevels, left, right, sliders, children }) {
  const read = story.reading(levels), extra = useMemo(() => ({ left, right }), [left, right]);
  return (
    <CaseStory
      story={story}
      spoken={WORDS[story.id]}
      engine={engine}
      paint={PAINT}
      values={levels}
      setValues={setLevels}
      extra={extra}
      poster={
        <div className="petal__poster" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}petal/bench.webp)` }}>
          <RoseSwatch left={left} right={right} label={read.rose} />
        </div>
      }
      round={(about) => <RoseSwatch {...{ [story.hand(about)]: "var(--petal)" }} label="" />}
      turnRound={(TURN[story.id] ??= turner(story))}
      reading={
        <>
          <p>
            {read.main[0]} <strong>{read.main[1]}</strong>
          </p>
          <p className="petal__held">{read.note}</p>
        </>
      }
    >
      {({ take, about }) => (
        <>
          {children}
          <div className="petal__sliders" data-count={sliders.length}>
            {sliders.map((s) => (
              <div key={s.key} className="petal__slider" data-now={about !== null && story.about[about] === s.key}>
                <div className="petal__name">
                  <label htmlFor={s.key}>
                    {s.label} <span className="mono">({s.genes})</span>
                  </label>
                  <span className="mono petal__level">{levels[s.key]}%</span>
                </div>
                <input
                  id={s.key}
                  type="range"
                  className="case-slider"
                  min={0}
                  max={100}
                  value={levels[s.key]}
                  onChange={(e) => {
                    take(s.key);
                    setLevels({ ...levels, [s.key]: Number(e.target.value) });
                  }}
                />
                <p>{s.description}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </CaseStory>
  );
}
