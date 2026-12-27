import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import { cardSet } from "../data/light";
import { tinted } from "../data/marks";
import { dayInWords, isFresh, noLongerFresh } from "../data/notebook";
import { plateCardUrl } from "../data/plates";
import { specimenName } from "../data/specimenName";
import Picture from "./Picture";
import Postmark from "./Postmark";

// Stuck in by hand, so nothing is quite straight; the same hand every time, so a
// page looks the way the visitor left it.
const wobble = (n, seed) => (((Math.sin((n + 1) * seed) * 43758.5453) % 1) + 1) % 1;

// One place in the notebook: the specimen's own stamp, cancelled with the ink of
// its habitat, or a dotted outline with the plant to look for pencilled in.
//
// A stamp that came in since the leaf was last open is stuck in while the visitor
// watches, `wait` ms after the page is there. `turning` marks the copy that is on
// the leaf in the air, where it isn't in its place yet.
export default function NotebookPlace({ specimen, habitat, day, clue, at, wait = 0, turning = false }) {
  const [arriving] = useState(() => Boolean(day) && isFresh(specimen.name) && { "--wait": `${wait}ms` });
  useEffect(() => {
    if (arriving && !turning) noLongerFresh([specimen.name]);
  }, [arriving, turning, specimen.name]);

  const name = specimenName(specimen.name);
  const link = { to: `/specimen/${specimen.name}`, "data-place": specimen.name };
  if (!day) {
    return (
      <Link {...link} className="place place--empty" aria-label={`Number ${specimen.no}, not stamped yet.${clue ? ` Clue: ${clue}.` : ""}`}>
        <span className="place__outline">
          <span className="place__no mono">{specimen.no}</span>
          {/* a slash may break: "Mycorrhizal/parasitic" is wider than a place */}
          {clue && <span className="place__clue">{clue.replaceAll("/", "/\u200b")}</span>}
        </span>
      </Link>
    );
  }
  const picture = plateCardUrl(specimen.name) ?? thumbUrl(specimen.id);
  return (
    <Link
      {...link}
      className={`place${arriving ? (turning ? " is-waiting" : " is-arriving") : ""}`}
      style={{ ...arriving, "--at": at, "--tilt": `${(wobble(specimen.id, 12.9898) * 3.2 - 1.6).toFixed(2)}deg`, "--turn": `${Math.round(wobble(specimen.id, 78.233) * 50 - 25)}deg` }}
    >
      <span className="stamp" style={{ "--ground": tinted(habitat, 0.1), "--deep": tinted(habitat, 0.26), "--line": tinted(habitat, 0.6) }}>
        <span className="stamp__ground">
          <Picture src={picture} light={cardSet(picture)} sizes="180px" alt="" loading="lazy" decoding="async" onError={onSpriteError} />
          <span className="stamp__no">{specimen.no}</span>
        </span>
        <Postmark habitat={habitat} />
      </span>
      <span className="place__name">{name}</span>
      <time className="place__day mono" dateTime={day}>{dayInWords(day, true)}</time>
    </Link>
  );
}
