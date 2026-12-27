import { useState } from "react";
import { Link } from "react-router-dom";
import Picture from "./Picture";
import { cardSet } from "../data/light";
import Met from "./Met";
import { TypeIcon, TYPE_BADGE } from "./TypeIcon";
import { onSpriteError } from "../api/pokeapi";
import { onPlateError } from "../data/plates";
import { specimenName } from "../data/specimenName";

const GLASS = `url(${import.meta.env.BASE_URL}glass-panel.webp)`;

// The Gallery's card on a phone, where two or three stand in a row.
//
// The large card's case is a photograph with the name engraved at 7% of its
// width: at this size that is five pixels. So the same case is taken apart. The
// glass is cut from the photograph and made taller, which gives the specimen
// the room, and the base is drawn, with a plate as wide as the name needs. What
// the card leaves out, the habitat, is the first thing on the specimen's page.
export default function SmallCard({ no, name, sprite, note, types, tiny, yours, met }) {
  const [failed, setFailed] = useState(false);
  return (
    <Link to={`/specimen/${name}`} state={{ walk: true }} data-specimen={name} className={`small-card plate-frame${yours ? " is-yours" : ""}`}>
      <span className="small-card__top mono">
        <span className="small-card__no">
          {tiny ? "" : "No. "}{String(no).padStart(4, "0")}
          {met && <Met {...met} />}
        </span>
        <span className="small-card__types">
          {types.map((t) => (
            <span key={t} role="img" aria-label={t} title={t} style={{ background: TYPE_BADGE[t]?.background }}>
              <TypeIcon type={t} size={12} color={TYPE_BADGE[t]?.ink} />
            </span>
          ))}
        </span>
      </span>
      <span className="small-card__glass" style={{ backgroundImage: GLASS }}>
        {sprite && !failed ? (
          <Picture
            src={sprite}
            light={cardSet(sprite)}
            sizes={tiny ? "24vw" : "31vw"}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (onPlateError(e)) return;
              if (e.currentTarget.dataset.spriteFallback) setFailed(true);
              else onSpriteError(e);
            }}
          />
        ) : (
          <span className="mono">no plate</span>
        )}
      </span>
      <span className="small-card__base">
        <h3>{specimenName(name)}</h3>
      </span>
      {!tiny && (
        <span className="small-card__binomial mono">
          {note.binomial}
          {!note.curated && " (uncat.)"}
          {note.inherited && " (base note)"}
        </span>
      )}
    </Link>
  );
}
