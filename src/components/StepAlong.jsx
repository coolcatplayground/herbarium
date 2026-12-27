import { Link } from "react-router-dom";
import Picture from "./Picture";
import { cardSet } from "../data/light";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import { onPlateError, plateCardUrl } from "../data/plates";
import { specimenName } from "../data/specimenName";

// Walking along the wall without going back to it: a small bar at the top of a
// specimen's page, for leafing through, and two cards at the bottom, for
// somebody who has finished reading. Both follow what the visitor had searched
// for or which habitat they had chosen (see data/galleryWall.js).
//
// `walk` marks the step, so that the way back to the Gallery leads to the case
// they have reached.
const step = (s, rel) => ({ to: `/specimen/${s.name}`, state: { walk: true }, rel });

function Chevron({ back }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={back ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
    </svg>
  );
}

// The two ends keep their width when there is nobody further along, so the
// arrow under a thumb never moves.
function End({ s, back }) {
  const side = back ? "step-bar__end step-bar__end--back" : "step-bar__end";
  if (!s) {
    return (
      <span className={side} aria-hidden="true">
        <Chevron back={back} />
      </span>
    );
  }
  const name = specimenName(s.name);
  return (
    <Link {...step(s, back ? "prev" : "next")} className={side} aria-label={`${back ? "Previous" : "Next"} specimen: ${name}`} title={name}>
      <Chevron back={back} />
      <span className="step-bar__name">{name}</span>
    </Link>
  );
}

export function StepBar({ beside }) {
  if (!beside) return null;
  return (
    <nav className="step-bar mono" aria-label="Along the wall">
      <End s={beside.previous} back />
      <span className="step-bar__count">
        <span>{beside.at} of {beside.of}</span>
        {beside.among && <span className="step-bar__among" title={beside.among}>{beside.among}</span>}
      </span>
      <End s={beside.next} />
    </nav>
  );
}

function Card({ s, back }) {
  if (!s) return <span />;
  const picture = plateCardUrl(s.name) ?? thumbUrl(s.id);
  return (
    <Link {...step(s, back ? "prev" : "next")} className={`step-card plate-frame${back ? " step-card--back" : ""}`}>
      <Picture
        src={picture}
        light={cardSet(picture)}
        sizes="(max-width: 640px) 34vw, 116px"
        alt=""
        loading="lazy"
        decoding="async"
        onError={(e) => onPlateError(e) || onSpriteError(e)}
      />
      <span className="step-card__text">
        <span className="step-card__way mono">
          {back && <Chevron back />}
          {back ? "Previous" : "Next"}
          {!back && <Chevron />}
        </span>
        <span className="step-card__name">{specimenName(s.name)}</span>
        <span className="step-card__binomial mono">{s.note.binomial}</span>
      </span>
    </Link>
  );
}

export function StepCards({ beside }) {
  if (!beside) return null;
  return (
    <nav className="step-cards" aria-label="Previous and next specimen">
      <Card key={beside.previous?.name ?? "start"} s={beside.previous} back />
      <Card key={beside.next?.name ?? "end"} s={beside.next} />
    </nav>
  );
}
