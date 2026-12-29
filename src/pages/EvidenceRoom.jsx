import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CaseBox from "../components/CaseBox";
import Picture from "../components/Picture";
import RoomPeek from "../components/RoomPeek";
import { BOX, PAINTING, SIGN, THINGS } from "../data/evidence";
import { roomFile } from "../data/light";
import useDocumentTitle from "../hooks/useDocumentTitle";

const base = import.meta.env.BASE_URL;
const place = ([left, top, right, bottom]) => ({ "--l": left, "--t": top, "--w": right - left, "--h": bottom - top });
const NARROW = 900; // up to here the sign makes way for whoever looks around, see evidence.css

// How much of a slip at [left, top] would lie on something, in square pixels.
const covers = ([left, top], { width, height }, on) =>
  Math.max(0, Math.min(left + width, on.right) - Math.max(left, on.left)) * Math.max(0, Math.min(top + height, on.bottom) - Math.max(top, on.top));

// What the curator has to say about a thing: a slip of paper that points to it, above it or
// below, wherever it hides the least of the sign, the box and its tag.
function Slip({ thing }) {
  const slip = useRef(null);
  useLayoutEffect(() => {
    const el = slip.current;
    const room = el.closest(".evidence");
    const rect = (what) => room.querySelector(what).getBoundingClientRect();
    const inside = room.getBoundingClientRect();
    const plane = rect(".evidence__plane");
    const u = plane.width / PAINTING.width;
    const [x, y] = [plane.left + thing.note[0] * u, plane.top + thing.note[1] * u];
    const size = { width: el.offsetWidth, height: el.offsetHeight };
    const bar = Math.max(0, document.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0);
    const [first, last] = [inside.left + 12, inside.right - 12 - size.width];
    const around = [[rect(".casebox__light"), 2], [rect(".casebox__tag"), 2]];
    if (inside.width > NARROW) around.push([rect(".evidence__sign"), 4]);
    let best = null;
    for (const [below, top] of [[false, y - 12 - size.height], [true, y + 14]]) {
      // over the middle of the thing, or as far to one side as its tail still reaches
      for (const slide of [0, 0.3, -0.3, 0.42, -0.42]) {
        const left = Math.max(first, Math.min(last, x - size.width / 2 + slide * size.width));
        const out = Math.max(0, bar + 8 - top) + Math.max(0, top + size.height + 8 - inside.bottom);
        const bad = out * 4000 + around.reduce((sum, [on, k]) => sum + k * covers([left, top], size, on), 0) + (below ? 60 : 0) + Math.abs(slide) * 40;
        if (!best || bad < best.bad) best = { bad, below, dx: left - (x - size.width / 2) };
      }
    }
    el.style.setProperty("--dx", `${best.dx}px`);
    if (best.below) el.dataset.below = "yes";
    else delete el.dataset.below;
  }, [thing]);
  return (
    <div ref={slip} className="evidence__slip" role="status" style={{ "--x": thing.note[0], "--y": thing.note[1] }}>
      <strong>{thing.name}</strong>
      <span>{thing.says}</span>
      {thing.way && <Link to={thing.way.to}>{thing.way.text} &rarr;</Link>}
    </div>
  );
}

// The curator's office. The painting is the page: nothing stands in front of it but the sign
// in the window and the tag on the box. A small screen sees a third of the room and can be
// pushed along it.
export default function EvidenceRoom() {
  useDocumentTitle("The Evidence Room");
  const look = useRef(null);
  const [seen, setSeen] = useState(null);
  const [away, setAway] = useState(false); // on a phone: pushed along the room
  const thing = THINGS.find((t) => t.id === seen);

  // It starts with the box in the middle, and keeps its place when the window changes.
  useLayoutEffect(() => {
    const el = look.current;
    const start = (BOX.at[0] + BOX.at[2]) / 2;
    let middle = start;
    let quiet = 0; // until when a scroll is the window's doing, not the visitor's
    const scale = () => el.scrollWidth / PAINTING.width;
    const put = () => {
      quiet = performance.now() + 250;
      el.scrollLeft = middle * scale() - el.clientWidth / 2;
    };
    const moved = () => {
      if (performance.now() > quiet) middle = (el.scrollLeft + el.clientWidth / 2) / scale();
      setAway(Math.abs(middle - start) * scale() > 48);
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    el.addEventListener("scroll", moved, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", moved);
    };
  }, []);

  useEffect(() => {
    if (!seen) return undefined;
    const onKey = (e) => e.key === "Escape" && setSeen(null);
    const elsewhere = (e) => !e.target.closest?.(".evidence__thing, .evidence__slip") && setSeen(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", elsewhere);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", elsewhere);
    };
  }, [seen]);

  return (
    <div className="evidence" data-looking={away || Boolean(seen) || undefined}>
      <div className="evidence__look" ref={look}>
        <div className="evidence__world">
          <div className="evidence__plane">
          <Picture className="evidence__painting" src={`${base}${PAINTING.image}`} light={`${base}${roomFile(PAINTING.image)}`} alt="" width={PAINTING.width} height={PAINTING.height} />
          <svg className="evidence__fog" viewBox={`0 0 ${PAINTING.width} ${PAINTING.height}`} aria-hidden="true">
            <defs>
              <radialGradient id="fog">
                <stop offset="0" stopColor="#c6d0e2" stopOpacity="0.62" />
                <stop offset="0.5" stopColor="#c6d0e2" stopOpacity="0.26" />
                <stop offset="1" stopColor="#c6d0e2" stopOpacity="0" />
              </radialGradient>
              {/* the two panes, without what stands in front of them */}
              <clipPath id="panes">
                <path d="M834 202 982 197V400H880L866 384 840 356ZM1003 197 1222 189V312L1180 318 1124 344 1100 356 1064 372 1056 400H1003Z" />
              </clipPath>
            </defs>
            <g clipPath="url(#panes)">
              <g className="evidence__drift">
                <ellipse cx="800" cy="352" rx="240" ry="58" fill="url(#fog)" />
                <ellipse cx="1290" cy="300" rx="250" ry="46" fill="url(#fog)" />
              </g>
              <g className="evidence__drift evidence__drift--back">
                <ellipse cx="1060" cy="392" rx="300" ry="44" fill="url(#fog)" />
                <ellipse cx="1430" cy="246" rx="230" ry="36" fill="url(#fog)" />
              </g>
            </g>
          </svg>
          <ul className="evidence__things">
            {THINGS.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="evidence__thing"
                  aria-label={t.name}
                  aria-expanded={t.id === seen}
                  data-thing={t.id}
                  style={place(t.at)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setSeen(t.id)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && !e.relatedTarget?.closest?.(".evidence__slip") && setSeen(null)}
                  onFocus={(e) => e.target.matches(":focus-visible") && setSeen(t.id)}
                  onClick={(e) => setSeen(e.nativeEvent.pointerType === "mouse" || t.id !== seen ? t.id : null)}
                />
              </li>
            ))}
          </ul>
          <CaseBox />
          {thing && <Slip key={thing.id} thing={thing} />}
          </div>
        </div>
      </div>

      <section className="evidence__sign">
        <p className="evidence__above">{SIGN.above}</p>
        <h2>{SIGN.name}</h2>
        <p>{SIGN.text}</p>
        <p className="evidence__swipe mono">Swipe to see the rest of it</p>
      </section>
      <RoomPeek />
    </div>
  );
}
