import { useRef } from "react";
import { writeCase } from "../../data/caseLog";
import { clamp } from "../../data/storyTools";
import Fading from "./Fading";
import useTick, { write } from "./ticks";

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;

// The trial of Case 03: three windows side by side, one for each insect, and more and more of
// the poison in all of them. Over the picture lie their name plates.
export function Over({ play, beat, log, go, now, plain, scrub }) {
  const { ROOM, THINGS, ORDER } = play, states = useRef({}), over = (beat.id === "right" || beat.id === "wrong") && scrub === null;
  useTick(now, (n) => {
    for (const who of ORDER) write(states.current[who], play.standing(who, n.trial));
  });
  return (
    <Fading className="caseroom__panes">
      {ORDER.map((who) => (
        <div key={who} className="pane" style={plain ? { backgroundImage: `url(${painted(play.plainAt({ id: `${who}-1`, who }))})` } : undefined}>
          <span className="pane__plate" data-over={over || undefined}>
            <strong>{THINGS[who].name}</strong>
            {beat.id === "bet" ? <span className="pane__choose">this one?</span> : over ? <span>{play.VERDICT[who]}</span> : <span key="now" ref={(el) => void (states.current[who] = el)}>{play.standing(who, scrub ?? 0)}</span>}
          </span>
          {log.bet === who && beat.id !== "bet" && <span className="pane__mine">my bet</span>}
          {/* over all of it, and gone once the bet is made: the plate itself stays */}
          {beat.id === "bet" && <button type="button" className="pane__press" aria-label={`${THINGS[who].name}, this one`} onClick={() => { writeCase(ROOM.key, { bet: who }); go({ id: "try-1" }); }} />}
        </div>
      ))}
    </Fading>
  );
}

// How much of the poison it is by now: a rail with a knob that goes by itself, and by hand
// afterwards.
export function Paper({ play, beat, go, now, scrub, onScrub, away }) {
  const { TRIAL } = play, scale = useRef(null), mark = { left: `${(TRIAL.more / TRIAL.end) * 100}%` };
  useTick(now, (n) => scale.current?.style.setProperty("--at", clamp(n.trial / TRIAL.end).toFixed(4)));
  const shift = (e) => {
    const t = Number(e.target.value);
    if (beat.id !== "try-2") return onScrub(t);
    // pushed past the mark, it is given; before that the knob goes back by itself
    if (t > TRIAL.more + 0.6) go({ id: "try-3" });
  };
  return (
    <Fading as="label" className="scale" ref={scale} lasts={away}>
      <span className="scale__name">How much of the poison</span>
      <input type="range" min="0" max={TRIAL.end} step="0.05" value={scrub ?? undefined} defaultValue={undefined} aria-label="How much of the poison" disabled={!["try-2", "right", "wrong"].includes(beat.id)} onChange={shift} />
      <span className="scale__rail" aria-hidden="true"><i /><b style={mark}>enough</b><b style={mark}>more</b></span>
    </Fading>
  );
}
