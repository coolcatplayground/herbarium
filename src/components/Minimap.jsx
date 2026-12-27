import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Picture from "./Picture";
import { useLocation, useNavigate } from "react-router-dom";
import { HABITATS } from "../data/habitatMap";
import { SPECIMENS } from "../data/collection";
import { PLAN, PLOTS, ROOMS, placeOf, walk } from "../data/floorPlan";
import { specimenName } from "../data/specimenName";

const picture = (name) => `${import.meta.env.BASE_URL}map/${name}.webp`;
const percent = ([x, y]) => ({ left: `${(x / PLAN) * 100}%`, top: `${(y / PLAN) * 100}%` });

// One specimen lies on the mounting table each day, the same one for everybody.
const DAY = 24 * 60 * 60 * 1000;
const onTheTable = () => SPECIMENS[(Math.floor(Date.now() / DAY) * 37) % SPECIMENS.length];

// Head of security. Asleep on duty until somebody changes rooms.
function Cat({ innerRef }) {
  return (
    <span ref={innerRef} className="cat" aria-hidden="true">
      <span className="cat__ring" />
      <img className="cat__asleep" src={picture("cat-asleep")} alt="" />
      {/* two steps, shown in turn */}
      <span className="cat__awake">
        <img src={picture("cat-walk-1")} alt="" />
        <img src={picture("cat-walk-2")} alt="" />
      </span>
    </span>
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
  const here = placeOf(pathname, HABITATS);
  const plot = HABITATS.find((h) => h.key === here.plot);
  const hereName = plot ? plot.name : pathname === "/key" || here.room !== "key" ? ROOMS[here.room].label : "the garden, by the front door";

  const lens = useRef(null);
  const world = useRef(null);
  const small = useRef(null);
  const large = useRef(null);
  const sheet = useRef(null);
  const last = useRef(null);
  // Set when a room was chosen on the map itself: then it stays open to watch
  // the cat walk there, and folds up once it has arrived.
  const closing = useRef(false);

  const put = useCallback(([x, y]) => {
    for (const cat of [small.current, large.current]) if (cat) Object.assign(cat.style, percent([x, y]));
    // The lens follows the cat and stops at the edge of the plan.
    const l = lens.current.clientWidth;
    const w = world.current.offsetWidth;
    const pan = (v) => Math.min(0, Math.max(l - w, l / 2 - (v / PLAN) * w));
    world.current.style.transform = `translate(${pan(x)}px, ${pan(y)}px)`;
  }, []);

  useEffect(() => {
    const now = placeOf(pathname, HABITATS);
    const from = last.current;
    last.current = now;
    const settle = () => {
      put(now.at);
      if (!closing.current) return undefined;
      closing.current = false;
      return setTimeout(() => setOpen(false), 420);
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!from || still || (from.at[0] === now.at[0] && from.at[1] === now.at[1])) {
      const id = settle();
      return () => clearTimeout(id);
    }

    const path = walk(from, now);
    const lengths = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]));
    const whole = lengths.reduce((a, b) => a + b, 0);
    const time = Math.min(1700, 420 + whole * 1.25);
    const cats = [small.current, large.current].filter(Boolean);
    cats.forEach((c) => (c.dataset.awake = "yes"));
    const start = performance.now();
    let frame = 0;
    let after = 0;
    const step = (t) => {
      const p = Math.min(1, (t - start) / time);
      // Off softly, and softly to a stop.
      let gone = whole * (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
      let i = 0;
      while (i < lengths.length - 1 && gone > lengths[i]) gone -= lengths[i++];
      const k = lengths[i] ? Math.min(1, gone / lengths[i]) : 1;
      put([path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]);
      // It is painted walking to the right. Straight up or down it keeps its side.
      const across = path[i + 1][0] - path[i][0];
      if (Math.abs(across) > 4) cats.forEach((c) => (c.dataset.facing = across < 0 ? "left" : "right"));
      if (p < 1) return void (frame = requestAnimationFrame(step));
      cats.forEach((c) => delete c.dataset.awake);
      after = settle();
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(after);
      cats.forEach((c) => delete c.dataset.awake);
      // Interrupted halfway, the next walk still starts from a real place.
      put(now.at);
    };
  }, [pathname, put]);

  useEffect(() => {
    const again = () => put(last.current.at);
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [put]);

  const fold = useCallback(() => {
    closing.current = false;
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
    put(last.current.at);
    sheet.current.querySelector("[aria-current]")?.focus({ preventScroll: true });
  }, [open, put]);

  function go(to) {
    if (to === pathname) return fold();
    closing.current = true;
    navigate(to);
  }

  const table = onTheTable();
  const rooms = Object.entries(ROOMS).map(([id, r]) => ({
    ...r,
    id,
    to: r.to ?? `/specimen/${table.name}`,
    title: r.to ? r.label : `${r.label}: today's specimen is ${specimenName(table.name)}`,
    current: id === here.room && !plot && pathname !== "/nowhere" && (id !== "key" || pathname === "/key"),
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
            <Cat innerRef={small} />
          </span>
        </span>
      </button>

      {open && (
        <>
          <div className="map__scrim" aria-hidden="true" onClick={fold} />
          <section ref={sheet} className="map__sheet" role="dialog" aria-label="Map of the herbarium">
            <div className="map__plan">
              <img src={picture("plan")} alt="" width={PLAN} height={PLAN} />
              <svg viewBox={`0 0 ${PLAN} ${PLAN}`}>
                {rooms.map((r) => (
                  <a
                    key={r.id}
                    href={`#${r.to}`}
                    className="map__room"
                    aria-label={r.title}
                    aria-current={r.current ? "page" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      go(r.to);
                    }}
                  >
                    <title>{r.title}</title>
                    <path d={r.shape} />
                  </a>
                ))}
                {HABITATS.map((h) => (
                  <a
                    key={h.key}
                    href={`#/habitat/${h.slug}`}
                    className="map__plot"
                    aria-label={h.name}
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
              </svg>
              {rooms.map((r) => (
                <span key={r.id} className="map__tag" aria-hidden="true" data-room={r.id} data-here={r.current || undefined} style={percent(r.tag)}>
                  {r.label}
                </span>
              ))}
              {pointed && (
                <span className="map__tag map__tag--plot" aria-hidden="true" style={percent(PLOTS[pointed.key])}>
                  {pointed.name}
                </span>
              )}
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
