import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { SECURITY, STAFF } from "../data/staff";
import Picture from "./Picture";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;

// The staff files, pinned up beside the curator's letter, each with a photograph: all four cats the
// letter counts, the first of them asleep.
//
// ?staff=<id> is how the map and the notebook point at one of them.
export default function StaffWall() {
  const [params] = useSearchParams();
  const sought = params.get("staff");
  const wall = useRef(null);
  useEffect(() => {
    const card = sought && wall.current.querySelector(`[data-staff="${CSS.escape(sought)}"]`);
    if (!card) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ block: "center", behavior: still ? "instant" : "smooth" });
    card.focus({ preventScroll: true });
  }, [sought]);

  return (
    <section className="staff" ref={wall} aria-labelledby="staff-heading">
      <div className="placard staff__intro">
        <p className="eyebrow">Pinned up beside the letter</p>
        <h2 id="staff-heading">The Staff</h2>
        <p>
          All four cats were asked to sit for a photograph. Three of them sat. Head of security was photographed on duty.
        </p>
      </div>
      <ul className="staff__wall">
        {[SECURITY, ...STAFF].map((s) => (
          <li key={s.id} className="staff__card" data-staff={s.id} data-sought={s.id === sought || undefined} tabIndex={-1}>
            <div className="staff__photo">
              <span className="staff__pin" aria-hidden="true" />
              <Picture src={painted(`staff/${s.id}.webp`)} light={painted(`staff/${s.id}.avif`)} alt={s.alt} width="640" height="800" loading="lazy" decoding="async" />
            </div>
            <h3>{s.name}</h3>
            <p className="mono staff__post">{s.post}</p>
            <p className="staff__record">{s.record}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
