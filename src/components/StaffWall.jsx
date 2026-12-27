import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { STAFF } from "../data/staff";
import Picture from "./Picture";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;

// The staff files, pinned up beside the curator's letter, each with a photograph. The letter counts
// one cat and stays as the curator wrote it; this says what has happened since.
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
        <h2 id="staff-heading">Three More Cats</h2>
        <p>
          The letter counts one cat on the staff. This was accurate at the time of writing. Three more have since reported
          for work, and the institution has decided not to ask who hired them. Head of security has been informed, and is
          asleep.
        </p>
      </div>
      <ul className="staff__wall">
        {STAFF.map((s) => (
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
