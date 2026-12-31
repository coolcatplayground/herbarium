import { useRef } from "react";
import { writeCase } from "../../data/caseLog";
import Fading from "./Fading";
import { sound } from "./sounds";
import useTick, { write } from "./ticks";

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;

// The trial of Case 01: three colours to mix. Each helper in the cell has a plate with a brass
// knob where it stands, and what is turned up there is seen in the water, and in the round
// window that shows the rose from outside.
const NAMES = {
  make: ["Enzymes", "turn up"], keep: ["Sugar helpers", "turn up"], move: ["Gates", "turn up"],
  pigment: ["Blue pigment", "add it", ["none", "it is there"]],
  sap: ["The sap", "make it less sour", ["very sour", "less sour"]],
  clear: ["The last red", "clear it away", ["still there", "cleared away"]],
  rival: ["Rival line", "shut it", ["takes its share", "shut"]],
};
// Which knobs hang there in a beat, and which of them wait to be turned.
function platesIn({ id }, { KNOBS, actOf }, on) {
  const act = actOf(id), all = KNOBS[act];
  if (id === "end") return [];
  if (id.startsWith("free-")) return all.map((k) => [k, "free"]);
  if (act === "red") return all.map((k) => [k, id === "bet" ? "bet" : on[k] || id === "all" ? "up" : "press"]);
  const far = { "blue-1": 0, "blue-2": 1, "blue-3": 2, "blue-4": 3, "black-1": 0, "black-2": 1 }[id];
  return all.slice(0, far + 1).map((k, i) => [k, i < far ? "up" : "press"]);
}

export function Over({ play, beat, log, go, now }) {
  const plates = useRef({}), states = useRef({}), { id } = beat;
  const list = platesIn(beat, play, now.current.on);
  useTick(now, (n, stage, { tall, below }) => {
    const levels = play.levelsOf(n.v), crew = play.crewOf(levels, tall), stuck = play.stuckAt(levels), [w, h] = n.size;
    for (const [k] of list) {
      const el = plates.current[k];
      if (!el) continue;
      const [u, v] = play.platesOf(n.size, tall)[k], [x, y] = play.inParts(n.size, tall) ? [u * w, v * h] : stage?.where(u, v) ?? [w * (0.2 + 0.3 * list.findIndex((p) => p[0] === k)), h * 0.5], half = [el.offsetWidth / 2 + 10, el.offsetHeight / 2 + 10];
      el.style.transform = `translate(${Math.min(w - half[0], Math.max(half[0], x)).toFixed(1)}px, ${Math.min(h - half[1] - (below ? 16 : 0), Math.max(half[1], y)).toFixed(1)}px) translate(-50%, -50%)`;
      el.style.setProperty("--turn", `${(-132 + 264 * n.v[k]).toFixed(1)}deg`);
      el.toggleAttribute("data-stuck", stuck === k && !["bet", "all"].includes(id));
      write(states.current[k], crew[k] ?? NAMES[k][2][Number(n.v[k] > 0.5)]);
    }
  });
  const press = (k) => {
    if (id === "bet") {
      writeCase(play.ROOM.key, { bet: k });
      return go({ id: `one-${k}` });
    }
    now.current.on[k] = 1;
    go({ id: { two: "all", "blue-1": "blue-2", "blue-2": "blue-3", "blue-3": "blue-4", "black-1": "black-2" }[id] ?? "two" });
  };
  return (
    <Fading className="caseroom__knobs">
      {list.map(([k, how]) => (
        <Fading key={k} ref={(el) => void (plates.current[k] = el)} className="knob-plate" data-how={how} data-knob={k}>
          <img className="knob" src={painted("room/knob.webp")} alt="" />
          <span className="knob-plate__words">
            <strong>{NAMES[k][0]}</strong>
            {how === "bet" ? <span className="knob-plate__ask">this one?</span> : <span ref={(el) => void (states.current[k] = el)} />}
            {how === "press" && <span className="knob-plate__press">{NAMES[k][1]}</span>}
          </span>
          {how === "free" && <input type="range" min="0" max="1" step="0.01" defaultValue={now.current.on[k]} aria-label={NAMES[k][0]} onChange={(e) => (now.current.on[k] = Number(e.target.value))} onPointerUp={() => sound("knob")} />}
          {log.bet === k && !["bet", "all"].includes(id) && play.actOf(id) === "red" && how !== "free" && <span className="knob-plate__mine">my bet</span>}
          {(how === "bet" || how === "press") && <button type="button" className="knob-plate__button" aria-label={how === "bet" ? `${NAMES[k][0]}, this one` : `${NAMES[k][0]}: ${NAMES[k][1]}`} onClick={() => press(k)} />}
        </Fading>
      ))}
    </Fading>
  );
}

// Three petals without colour lie on the paper. Each takes on what has been mixed for it.
const PETAL = `url(${painted("room/petal.webp")})`;
const PETALS = [["red", "Red hand", "deep pink"], ["blue", "Blue hand", "blue"], ["black", "Shiny, right hand", "almost black"]];
export function Paper({ play, beat, go, now, away }) {
  const petals = useRef({}), { id } = beat, act = PETALS.findIndex(([key]) => key === play.actOf(id)), done = { all: 1, "blue-4": 2, "black-2": 3, end: 3 }[id] ?? (id.startsWith("free-") ? 3 : act), free = id === "end" || id.startsWith("free-");
  useTick(now, (n) => {
    // the one that is being mixed has the colour of this moment, the others what they came to
    const { left, right } = play.coloursOf(play.levelsOf(n.v));
    PETALS.forEach(([key], i) => petals.current[key]?.style.setProperty("--tint", i !== act || id === "end" ? play.MIXED[key] : key === "red" ? left : right));
  });
  return (
    <Fading className="petals" lasts={away} role="group" aria-label="Three colours to mix">
      {PETALS.map(([key, name, colour], i) => {
        const inside = (
          <>
            <span className="petals__one" ref={(el) => void (petals.current[key] = el)} data-on={i < done || (i === act && id !== "bet") || undefined} style={{ "--tint": play.MIXED[key], WebkitMaskImage: PETAL, maskImage: PETAL }}><img src={painted("room/petal.webp")} alt="" /></span>
            <span className="petals__name"><strong>{name}</strong><span>{i < done ? colour : i === act ? "being mixed" : "to come"}</span></span>
          </>
        );
        return free ? <button key={key} type="button" className="petals__spot" data-now={id === `free-${key}` || undefined} aria-label={`${name}: turn the knobs yourself`} onClick={() => go({ id: `free-${key}` })}>{inside}</button> : <div key={key} className="petals__spot" data-now={i === act || undefined}>{inside}</div>;
      })}
    </Fading>
  );
}
