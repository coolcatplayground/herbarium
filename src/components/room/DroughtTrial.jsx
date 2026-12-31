import { useRef } from "react";
import { writeCase } from "../../data/caseLog";
import { clamp } from "../../data/storyTools";
import Fading from "./Fading";
import useTick, { write } from "./ticks";

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;

// The trial of Case 02: nine plants on one plain, three with each kind of wall, and in each three
// one for every way to open its pores. Over the picture lie their names, and what becomes of them.
export function Over({ play, beat, log, go, now, plain }) {
  const { NINE, WALLS } = play, plants = useRef({}), tags = useRef({}), walls = useRef({}), betting = beat.id === "bet";
  useTick(now, (n, stage, { tall }) => {
    const day = play.dayAt(n.trial), spots = stage?.spots(), [w, h] = n.size;
    // when the picture goes closer, a name is gone before its edge or the bar above can cut it
    const flat = h < 480, bar = tall ? (w > 600 ? 74 : 46) : flat ? 66 : 106, seen = (x, half) => clamp((Math.min(x, w - x) - half) / 30);
    NINE.forEach((p, i) => {
      const el = plants.current[p.key], tag = tags.current[p.key];
      if (!el) return;
      write(tag, betting ? "" : play.standing(p, day));
      el.toggleAttribute("data-gone", !betting && p.dead && day >= p.day);
      el.toggleAttribute("data-lives", !betting && !p.dead && day >= play.MAX_DAYS);
      if (!stage) return;
      const { foot: [x, y], high, wide } = spots[i], [l, t] = stage.where(x - wide * 0.5, y + high * 1.06, "field"), [r, b] = stage.where(x + wide * 0.5, y, "field");
      Object.assign(el.style, { left: `${l.toFixed(1)}px`, top: `${t.toFixed(1)}px`, width: `${(r - l).toFixed(1)}px`, height: `${(b - t).toFixed(1)}px` });
      el.style.setProperty("--seen", (seen((l + r) / 2, tall || flat ? 34 : 48) * (tall ? clamp((t - bar - 6) / 10) : 1)).toFixed(2));
    });
    if (!stage) return;
    // the walls' names hang over the three plants, and never behind that bar
    Object.keys(WALLS).forEach((wall, g) => {
      const el = walls.current[wall];
      if (!el) return;
      const { foot: [x, y], high, wide } = spots[g * 3 + (tall ? 0 : 1)], [px, head] = stage.where(tall ? x - wide * 0.62 : x, y + high * (tall ? 1.06 : 1.5), "field"), py = tall ? head - (w < 375 || h < 300 ? 6 : 8) : head;
      el.style.transform = `translate(${px.toFixed(1)}px, ${(tall ? py : Math.max(bar + (flat ? 14 : 18), py)).toFixed(1)}px) translate(${tall ? "0" : "-50%"}, -50%)`;
      el.style.opacity = (tall ? clamp((py - bar - 2) / 10) * clamp((px - 4) / 12) : seen(px, flat ? 62 : 110)).toFixed(2);
    });
  });
  return (
    <Fading className="field" data-plain={plain || undefined}>
      {Object.entries(WALLS).map(([wall, name]) => <span key={wall} ref={(el) => void (walls.current[wall] = el)} className="field__wall">{name}</span>)}
      {NINE.map((p) => (
        <div key={p.key} ref={(el) => void (plants.current[p.key] = el)} className="field__plant" data-wall={p.build}>
          {plain && <img src={painted("cases/cactus-full.webp")} alt="" />}
          <span className="field__tag"><b ref={(el) => void (tags.current[p.key] = el)} /><i>{play.HOURS[p.schedule]}</i></span>
          {log.bet === p.key && !betting && <span className="field__mine">my bet</span>}
          {betting && (
            <button
              type="button"
              className="field__press"
              aria-label={`${play.nameOf(p.key)}, this one`}
              onClick={() => { writeCase(play.ROOM.key, { bet: p.key }); go({ id: "try-1" }); }}
              onPointerEnter={() => (now.current.over = p.key)}
              onPointerLeave={() => (now.current.over = null)}
              onFocus={() => (now.current.over = p.key)}
              onBlur={() => (now.current.over = null)}
            />
          )}
        </div>
      ))}
    </Fading>
  );
}

// Which day of the drought it is: a rail that goes by itself, and by hand afterwards.
export function Paper({ play, beat, now, scrub, onScrub, away }) {
  const { MAX_DAYS } = play, scale = useRef(null), count = useRef(null);
  useTick(now, (n) => {
    const day = beat.id === "bet" ? 0 : play.dayAt(n.trial);
    scale.current?.style.setProperty("--at", (day / MAX_DAYS).toFixed(4));
    write(count.current, `Day ${Math.floor(day)}`);
  });
  return (
    <Fading as="label" className="scale scale--days" ref={scale} lasts={away}>
      <span className="scale__name"><span ref={count}>Day 0</span> without rain</span>
      <span className="scale__note">{play.SUMS[0]} <span>{play.SUMS[1]}</span></span>
      <input type="range" min="0" max={MAX_DAYS} step="0.1" value={scrub !== null ? play.dayAt(scrub) : undefined} defaultValue={undefined} aria-label="Day of the drought" disabled={!["right", "wrong"].includes(beat.id)} onChange={(e) => onScrub(play.secondOf(Number(e.target.value)))} />
      <span className="scale__rail" aria-hidden="true"><i />{play.NINE.filter((p) => p.dead).map((p) => <s key={p.key} style={{ left: `${(p.day / MAX_DAYS) * 100}%` }} />)}<b className="scale__end">rain</b></span>
    </Fading>
  );
}
