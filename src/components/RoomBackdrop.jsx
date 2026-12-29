import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Picture from "./Picture";
import { TALL, roomFile } from "../data/light";
import { HOME, LIVES_IN, emptied, isOut, useStrolls } from "../data/strolls";

// The room a page is standing in, and a way to clear the furniture out of it.
//
// Fixed rather than scrolled: the hall does not slide away when you look down
// at a specimen sheet, any more than a real room would. It sits behind
// everything and the page's own surfaces — placards, plate frames, tags —
// carry the contrast, so nothing is ever read against a bookcase.
//
// Pages opt in. Every page has a painted room today, but a backdrop that
// appeared somewhere by accident would look like a bug rather than a choice.
//
// `focus` is for a phone, which sees a quarter of the painting's width: how far
// along it to stand, so that a visitor meets the sunset and not a table leg. It is
// sent only that part (see data/light.js, which has to list the same focus).
//
// Where one of the cats is painted at work and is out just now, it is the same room with
// an empty chair.
export default function RoomBackdrop({ image: painting, focus = "50%" }) {
  const [bare, setBare] = useState(false);
  const { trip } = useStrolls();
  const cat = LIVES_IN[painting];
  const image = cat && isOut(trip, cat) && trip.room !== HOME[cat] ? emptied(painting) : painting;

  // The class lives on <body> rather than in React's tree because what it
  // hides — the header, the footer, the page's own content — sits outside this
  // component entirely.
  useEffect(() => {
    document.body.classList.toggle("room-only", bare);
    return () => document.body.classList.remove("room-only");
  }, [bare]);

  // Leaving has to be possible without finding the button again.
  useEffect(() => {
    if (!bare) return;
    const onKey = (e) => {
      if (e.key === "Escape") setBare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bare]);

  if (!image) return null;
  const base = import.meta.env.BASE_URL;

  return (
    <>
      {/* Hidden from assistive tech: it carries atmosphere, not information,
          and the page has already said which room it is by its heading. */}
      <div className="room" aria-hidden="true" style={{ "--focus": focus }}>
        <Picture
          src={`${base}${image}`}
          light={[
            { srcSet: `${base}${roomFile(image, focus)}`, media: `(max-aspect-ratio: ${TALL * 100}/100)` },
            { srcSet: `${base}${roomFile(image)}` },
          ]}
          alt=""
        />
      </div>

      {/* Portalled to <body> so that hiding the page cannot hide the control
          that brings it back. The button is the one thing that must survive
          whatever it does. */}
      {createPortal(
        <button
          type="button"
          className={`room-peek${bare ? " is-bare" : ""}`}
          aria-pressed={bare}
          onClick={() => setBare((b) => !b)}
          title={bare ? "Bring the collection back (Esc)" : "Clear the page and look at the room"}
        >
          <span className="room-peek__glyph" aria-hidden="true" />
          {/* The label says what the button will do next, not what state it is
              in — a toggle's text is only useful as a promise. Both halves are
              the curator speaking: an invitation out to the painting, and an
              invitation back to the work. */}
          <span className="room-peek__text">
            {bare ? "Back to the collection" : "Enjoy the scenery"}
          </span>
        </button>,
        document.body
      )}
    </>
  );
}
