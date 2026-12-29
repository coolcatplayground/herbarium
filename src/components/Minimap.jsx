import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Picture from "./Picture";
import { useLocation, useNavigate } from "react-router-dom";
import { HABITATS } from "../data/habitatMap";
import { SPECIMENS } from "../data/collection";
import { PLAN, PLOTS, ROOMS, placeOf, stretch, walk } from "../data/floorPlan";
import { specimenName } from "../data/specimenName";
import { useNotebook } from "../data/notebook";
import { tally } from "../data/notebookLeaves";
import useShelves from "../hooks/useShelves";
import { STAFF } from "../data/staff";
import { MEOWS } from "../data/meows";
import { OFF, isOut, useStrolls } from "../data/strolls";

const picture = (name) => `${import.meta.env.BASE_URL}map/${name}.webp`;
const percent = ([x, y]) => ({ left: `${(x / PLAN) * 100}%`, top: `${(y / PLAN) * 100}%` });

// One specimen lies on the mounting table each day, the same one for everybody.
const DAY = 24 * 60 * 60 * 1000;
const onTheTable = () => SPECIMENS[(Math.floor(Date.now() / DAY) * 37) % SPECIMENS.length];

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// From one place to another through the doors, in `time(length)` ms. `step` is told every
// spot on the way and how far to the right it leads. Gives back a way to call it off.
function wander(from, to, time, step, done) {
  const way = stretch(walk(from, to));
  const whole = time(way.whole);
  const start = performance.now();
  let frame = requestAnimationFrame(function go(t) {
    const p = Math.min(1, Math.max(0, t - start) / whole);
    step(way.at(p));
    if (p < 1) frame = requestAnimationFrame(go);
    else done();
  });
  return () => cancelAnimationFrame(frame);
}

// Where the visitor is: a ring of light on the floor.
function You({ innerRef }) {
  return (
    <span ref={innerRef} className="you" aria-hidden="true">
      <span className="cat__ring" />
    </span>
  );
}

// Head of security. Lies in the visitor's ring, asleep on duty, until somebody changes
// rooms or it goes on patrol.
function Cat({ innerRef }) {
  return (
    <span ref={innerRef} className="cat" aria-hidden="true">
      <img className="cat__asleep" src={picture("cat-asleep")} alt="" />
      {/* two steps, shown in turn */}
      <span className="cat__awake">
        <img src={picture("cat-walk-1")} alt="" />
        <img src={picture("cat-walk-2")} alt="" />
      </span>
    </span>
  );
}

// One of the staff at their post: working quietly, in two frames, until somebody
// points at them. Then they say something, and once more opens their file. A finger
// cannot point, so its first touch is the pointing.
//
// Unless they are out (strolls.js): then their post is empty and they sit in the room
// they went to. Whoever has the map open at the right moment sees them walk.
function OnDuty({ cat, trip, speaking, onSpeak, onFile }) {
  const address = `/about?staff=${cat.id}`;
  const out = trip?.cat === cat.id ? trip.room : null;
  const spot = useMemo(() => (out ? { room: out, at: ROOMS[out].guest } : { room: cat.room, at: cat.at }), [out, cat]);
  const me = useRef(null);
  const before = useRef(spot);
  const [walking, setWalking] = useState(false);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = spot;
    const el = me.current;
    const put = (at) => Object.assign(el.style, percent(at));
    if (from === spot || still()) {
      put(spot.at);
      return undefined;
    }
    setWalking(true);
    const stop = wander(
      from,
      spot,
      (length) => 1100 + length * 3.2, // it is in no hurry
      ({ spot: at, across }) => {
        put(at);
        if (Math.abs(across) > 4) el.dataset.facing = across < 0 ? "left" : "right";
      },
      () => setWalking(false)
    );
    return () => {
      stop();
      setWalking(false);
    };
  }, [spot]);
  return (
    <div
      ref={me}
      className="post"
      data-staff={cat.id}
      data-doing={walking ? "walking" : out ? "visiting" : "working"}
      data-side={spot.at[0] > PLAN * 0.8 ? "left" : spot.at[0] < PLAN * 0.2 ? "right" : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && onSpeak(cat.id)}
      onPointerLeave={(e) => e.pointerType === "mouse" && onSpeak(null)}
    >
      <button type="button" className="post__cat" aria-expanded={speaking} aria-label={`${cat.name}, ${cat.post.toLowerCase()}`} onClick={() => (speaking ? onFile(address) : onSpeak(cat.id))}>
        {walking || out ? (
          <>
            <img src={picture(`${cat.id}-${walking ? "walk-1" : "sits"}`)} alt="" width="150" height="150" />
            {walking && <img src={picture(`${cat.id}-walk-2`)} alt="" width="150" height="150" />}
          </>
        ) : (
          <>
            <img src={picture(`${cat.id}-1`)} alt="" width="150" height="150" />
            <img src={picture(`${cat.id}-2`)} alt="" width="150" height="150" />
          </>
        )}
      </button>
      {speaking && (
        <div className="post__word">
          <strong>{cat.name}</strong>
          <span>{out ? `Visiting: ${ROOMS[out].label}` : cat.post}</span>
          <q>{out ? MEOWS[cat.id].sound : cat.says}</q>
          <a
            href={`#${address}`}
            onClick={(e) => {
              e.preventDefault();
              onFile(address);
            }}
          >
            Staff file
          </a>
        </div>
      )}
    </div>
  );
}

// The herbarium's floor plan, the way a game keeps one in the corner: a lens on
// the room you are in, which unfolds into the whole building. Every page is a
// room of it, so it is a second way round, beside the tabs.
export default function Minimap() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // The habitat being pointed at. There is no room on the plan for eighteen
  // names, so only that one is written on it.
  const [pointed, setPointed] = useState(null);
  // Who of them is out.
  const { trip } = useStrolls();
  // The member of staff who is being spoken to.
  const [speaking, setSpeaking] = useState(null);
  const here = placeOf(pathname, HABITATS);
  const plot = HABITATS.find((h) => h.key === here.plot);
  const outside = here.room === "garden" && pathname !== "/notebook";
  const hereName = plot ? plot.name : outside ? "the garden, by the front door" : (ROOMS[here.room].place ?? ROOMS[here.room].label);
  // Which rooms of the hall the visitor has met everybody in, once somebody looks.
  const { seen } = useNotebook();
  const shelves = useShelves(open);
  const progress = Object.fromEntries((shelves ?? []).map((s) => [s.habitat.key, tally(s.specimens, seen)]));

  const lens = useRef(null);
  const world = useRef(null);
  const small = useRef(null);
  const large = useRef(null);
  const smallYou = useRef(null);
  const largeYou = useRef(null);
  const sheet = useRef(null);
  const last = useRef(null);
  // Set when a room was chosen on the map itself: then it stays open to watch
  // the cat walk there, and folds up once it has arrived.
  const closing = useRef(false);

  const putYou = useCallback(([x, y]) => {
    for (const ring of [smallYou.current, largeYou.current]) if (ring) Object.assign(ring.style, percent([x, y]));
    // The lens follows the visitor and stops at the edge of the plan.
    const l = lens.current.clientWidth;
    const w = world.current.offsetWidth;
    const pan = (v) => Math.min(0, Math.max(l - w, l / 2 - (v / PLAN) * w));
    world.current.style.transform = `translate(${pan(x)}px, ${pan(y)}px)`;
  }, []);

  // The cat, and the walk it is on.
  const cat = useRef({ place: null, stop: null });
  const send = useCallback((to, time) => {
    const both = () => [small.current, large.current].filter(Boolean);
    const put = (at) => both().forEach((c) => Object.assign(c.style, percent(at)));
    const lie = () => both().forEach((c) => delete c.dataset.awake);
    const from = cat.current.place;
    cat.current.stop?.();
    cat.current = { place: to, stop: null };
    if (!from || !time || still() || (from.at[0] === to.at[0] && from.at[1] === to.at[1])) return put(to.at);
    both().forEach((c) => (c.dataset.awake = "yes"));
    const stop = wander(
      from,
      to,
      time,
      ({ spot, across }) => {
        put(spot);
        // It is painted walking to the right. Straight up or down it keeps its side.
        if (Math.abs(across) > 4) both().forEach((c) => (c.dataset.facing = across < 0 ? "left" : "right"));
      },
      lie
    );
    cat.current.stop = () => {
      stop();
      lie();
    };
  }, []);

  // On patrol it leaves the visitor's side, a moment after it has said so, and comes back
  // to wherever they are by then.
  const patrol = isOut(trip, "security") ? trip : null;
  const off = patrol ? patrol.at + OFF : 0;
  const [gone, setGone] = useState(() => off > 0 && Date.now() >= off);
  useEffect(() => {
    if (!off || Date.now() >= off) {
      setGone(off > 0);
      return undefined;
    }
    const timer = setTimeout(() => setGone(true), off - Date.now());
    return () => clearTimeout(timer);
  }, [off]);
  const round = patrol && gone ? patrol.room : null;
  const away = useRef(null);
  useEffect(() => {
    const before = away.current;
    away.current = round;
    if (round) send({ room: round, at: ROOMS[round].at }, last.current && ((length) => 900 + length * 3));
    else if (before) send(last.current, (length) => 900 + length * 3);
  }, [round, send]);

  useEffect(() => {
    const now = placeOf(pathname, HABITATS);
    const from = last.current;
    last.current = now;
    let after = 0;
    const settle = () => {
      putYou(now.at);
      if (!closing.current) return;
      closing.current = false;
      after = setTimeout(() => setOpen(false), 420);
    };
    const time = (length) => Math.min(1700, 420 + length * 1.25);
    if (!away.current) send(now, from && time);
    if (!from || still() || (from.at[0] === now.at[0] && from.at[1] === now.at[1])) {
      settle();
      return () => clearTimeout(after);
    }
    const stop = wander(from, now, time, ({ spot }) => putYou(spot), settle);
    return () => {
      stop();
      clearTimeout(after);
      // Interrupted halfway, the next walk still starts from a real place.
      putYou(now.at);
    };
  }, [pathname, putYou, send]);
  useEffect(() => () => cat.current.stop?.(), []);

  useEffect(() => {
    const again = () => putYou(last.current.at);
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [putYou]);

  const fold = useCallback(() => {
    closing.current = false;
    setSpeaking(null);
    if (sheet.current?.contains(document.activeElement)) lens.current.closest("button").focus();
    setOpen(false);
  }, []);

  // M, as in every game that ever had one.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && open) return fold();
      if (e.key.toLowerCase() !== "m" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
      if (open) fold();
      else setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, fold]);

  useEffect(() => {
    if (!open) return;
    putYou(last.current.at);
    if (!cat.current.stop) Object.assign(large.current.style, percent(cat.current.place.at));
    sheet.current.querySelector("[aria-current]")?.focus({ preventScroll: true });
  }, [open, putYou]);

  function go(to) {
    if (to.split("?")[0] === pathname) {
      if (to !== pathname) navigate(to);
      return fold();
    }
    closing.current = true;
    navigate(to);
  }

  const table = onTheTable();
  const rooms = Object.entries(ROOMS).map(([id, r]) => ({
    ...r,
    id,
    to: r.to ?? `/specimen/${table.name}`,
    title: r.to ? r.label : `${r.label}: today's specimen is ${specimenName(table.name)}`,
    current: id === here.room && !plot && !outside,
  }));

  return createPortal(
    <div className="map" data-open={open ? "yes" : "no"}>
      <button
        type="button"
        className="map__lens"
        aria-expanded={open}
        aria-label={`Map of the herbarium. You are in ${hereName}.`}
        title="Map (M)"
        // The full painting is fetched when a hand comes near, not on every page.
        onPointerEnter={() => (new Image().src = picture("plan"))}
        onClick={() => (open ? fold() : setOpen(true))}
      >
        <span className="map__glass" ref={lens}>
          <span className="map__world" ref={world}>
            <Picture src={picture("lens")} light={`${import.meta.env.BASE_URL}map/lens.avif`} alt="" width={PLAN} height={PLAN} decoding="async" />
            <You innerRef={smallYou} />
            <Cat innerRef={small} />
          </span>
        </span>
      </button>

      {open && (
        <>
          <div className="map__scrim" aria-hidden="true" onClick={fold} />
          <section ref={sheet} className="map__sheet" role="dialog" aria-label="Map of the herbarium">
            <div className="map__plan" onClick={(e) => !e.target.closest(".post") && setSpeaking(null)}>
              <img src={picture("plan")} alt="" width={PLAN} height={PLAN} />
              <svg viewBox={`0 0 ${PLAN} ${PLAN}`}>
                {rooms.map((r) => (
                  <a
                    key={r.id}
                    href={`#${r.to}`}
                    className="map__room"
                    data-room={r.id}
                    aria-label={r.title}
                    aria-current={r.current ? "page" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      go(r.to);
                    }}
                  >
                    <title>{r.title}</title>
                    {r.reach && <path className="map__reach" d={r.reach} />}
                    <path d={r.shape} />
                  </a>
                ))}
                {HABITATS.map((h) => (
                  <a
                    key={h.key}
                    href={`#/habitat/${h.slug}`}
                    className="map__plot"
                    aria-label={progress[h.key]?.found ? `${h.name}, ${progress[h.key].found} of ${progress[h.key].held} stamped` : h.name}
                    aria-current={h.key === here.plot ? "page" : undefined}
                    onPointerEnter={() => setPointed(h)}
                    onPointerLeave={() => setPointed(null)}
                    onFocus={() => setPointed(h)}
                    onBlur={() => setPointed(null)}
                    onClick={(e) => {
                      e.preventDefault();
                      go(`/habitat/${h.slug}`);
                    }}
                  >
                    <circle cx={PLOTS[h.key][0]} cy={PLOTS[h.key][1]} r="27" />
                    <circle className="map__pin" cx={PLOTS[h.key][0]} cy={PLOTS[h.key][1]} r="10" />
                  </a>
                ))}
                {/* Gold where the leaf in the notebook is full. Seen on a phone too,
                    where the hall is one button and has no pins. */}
                {HABITATS.filter((h) => progress[h.key]?.complete).map((h) => (
                  <g key={h.key} className="map__done" transform={`translate(${PLOTS[h.key].join(" ")})`} aria-hidden="true">
                    <circle r="21" />
                    <path d="M-10 8C-12-6-2-13 12-12 13 2 5 11-10 8ZM-10 8 3-3" />
                  </g>
                ))}
              </svg>
              {rooms.map((r) => (
                <span key={r.id} className="map__tag" aria-hidden="true" data-room={r.id} data-here={r.current || undefined} style={percent(r.tag)}>
                  {r.label}
                </span>
              ))}
              {pointed && (
                <span className="map__tag map__tag--plot" aria-hidden="true" style={percent(PLOTS[pointed.key])}>
                  {pointed.name}
                  {progress[pointed.key]?.found > 0 && <span className="map__met">{progress[pointed.key].found} of {progress[pointed.key].held}</span>}
                </span>
              )}
              {STAFF.map((s) => (
                <OnDuty key={s.id} cat={s} trip={trip} speaking={speaking === s.id} onSpeak={setSpeaking} onFile={go} />
              ))}
              <You innerRef={largeYou} />
              <Cat innerRef={large} />
            </div>
            <button type="button" className="map__close" aria-label="Fold the map" onClick={fold}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </section>
        </>
      )}
    </div>,
    document.body
  );
}
