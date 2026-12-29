import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// The way to clear the furniture out of a room and look at its painting.
export default function RoomPeek() {
  const [bare, setBare] = useState(false);

  // The class lives on <body> rather than in React's tree because what it
  // hides — the header, the footer, the page's own content — sits outside this
  // component entirely.
  useEffect(() => {
    document.body.classList.toggle("room-only", bare);
    return () => document.body.classList.remove("room-only");
  }, [bare]);

  // Leaving has to be possible without finding the button again.
  useEffect(() => {
    if (!bare) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setBare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bare]);

  // Portalled to <body> so that hiding the page cannot hide the control
  // that brings it back. The button is the one thing that must survive
  // whatever it does.
  return createPortal(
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
  );
}
