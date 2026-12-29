import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { placeOf } from "../data/floorPlan";
import { HABITATS } from "../data/habitatMap";
import { MEOWS } from "../data/meows";
import { SECURITY, STAFF } from "../data/staff";
import { hasSpoken, isWith, saidSoFar, saying, tick, useStrolls } from "../data/strolls";

const LOOKS = ["shut", "open", "blink"];
const picture = (cat, look) => `${import.meta.env.BASE_URL}staff/visit/${cat}-${look}.webp`;
const nameOf = (cat) => [SECURITY, ...STAFF].find((s) => s.id === cat).name;

const ARRIVES = 2200; // after the page is there, in ms
const STAYS = 9500;
const GOES = 480; // the way down, as long as in the stylesheet

// Somebody is in the middle of something: a book is open, the map, a film or a story, or the
// page has been cleared to look at the room.
const busy = () =>
  document.visibilityState !== "visible" ||
  document.querySelector('dialog[open], .map[data-open="yes"], .film[data-mode="playing"], .petal[data-telling="true"], .pocket[data-word="yes"]') !== null ||
  document.body.classList.contains("room-only");

// One of the cats, out for a walk, in the room the visitor is in: it comes up from
// behind the edge of the window, puts its paws on it and says something. Once an outing,
// for as long as it takes to read; who puts a hand on it gets another word.
//
// This is also the clock the outings run by (data/strolls.js), because it is on every page.
export default function VisitingCat() {
  const { pathname } = useLocation();
  const here = placeOf(pathname, HABITATS).room;
  const { trip } = useStrolls();
  // what is being said, and by whom; `turn` starts the meow over
  const [word, setWord] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const turn = useRef(0);

  useEffect(() => {
    const look = () => document.visibilityState === "visible" && tick(here);
    look();
    const clock = setInterval(look, 4000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", look);
    };
  }, [here]);

  const speak = useCallback((cat, room) => {
    const line = saying(cat, room, saidSoFar());
    turn.current += 1;
    setLeaving(false);
    setWord({ cat, ...line, turn: turn.current });
    hasSpoken(line.id);
  }, []);

  const coming = isWith(trip, here) && !trip.met ? trip.cat : null;
  useEffect(() => {
    if (!coming) return undefined;
    let gone = false;
    let timer = 0;
    // all three at once, so that the first meow has a mouth
    const ready = Promise.all(LOOKS.map((look) => Object.assign(new Image(), { src: picture(coming, look) }).decode()));
    const knock = () => {
      if (busy()) timer = setTimeout(knock, 1500);
      else ready.then(() => !gone && speak(coming, here), () => {}); // without its picture it stays away
    };
    timer = setTimeout(knock, ARRIVES);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [coming, here, pathname, speak]);

  // It goes when it has been read, when the visitor does, and on Escape.
  useEffect(() => {
    if (!word) return undefined;
    const timer = setTimeout(() => setLeaving(true), STAYS);
    const onKey = (e) => e.key === "Escape" && setLeaving(true);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [word]);
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => setWord(null), GOES);
    return () => clearTimeout(timer);
  }, [leaving]);
  useEffect(() => setLeaving(true), [pathname]);

  return createPortal(
    <div className="visit" data-cat={word?.cat} data-leaving={leaving || undefined}>
      {word && (
        <button type="button" className="visit__cat" aria-label={`${nameOf(word.cat)} is here. Put a hand on it.`} onClick={() => speak(word.cat, "touched")}>
          {LOOKS.map((look) => (
            // a new turn is a new picture, and its meow starts from the beginning
            <img key={`${look} ${look === "open" ? word.turn : ""}`} className={`visit__${look}`} src={picture(word.cat, look)} alt="" width="512" height="512" />
          ))}
        </button>
      )}
      <div role="status">
        {word && (
          <p key={word.turn} className="visit__word">
            <strong>{nameOf(word.cat)}</strong>
            <q>{MEOWS[word.cat].sound}</q> <span>({word.text})</span>
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
