import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { specimenName } from "../data/specimenName";
import DoiLink from "./DoiLink";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A paper taken off the shelf and opened: what it is on the left page, what it has
// to do with Pokémon on the right.
//
// The book comes out of its own place on the shelf (`from`, the spine that was
// pressed), turns its cover to the reader and opens. A native modal <dialog>, like
// the plate viewer, and closed the same way: always through `onClose`, so that the
// parent decides and the unmount shuts it.
export default function OpenBook({ shelf, book, from, previous, next, onTurn, onClose }) {
  const dialog = useRef(null);
  const volume = useRef(null);
  const title = useRef(null);
  const [open, setOpen] = useState(calm);
  const { paper, spine } = book;

  // Before it is measured below: a dialog that is not open yet has no place.
  useLayoutEffect(() => {
    const d = dialog.current;
    const opener = document.activeElement;
    if (!d.open) d.showModal();
    title.current.focus({ preventScroll: true });
    return () => {
      if (d.open) d.close();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    if (calm()) return;
    const to = volume.current.getBoundingClientRect();
    const at = from?.getBoundingClientRect();
    const start = at?.width
      ? `translate(${at.left + at.width / 2 - to.left - to.width / 2}px, ${at.top + at.height / 2 - to.top - to.height / 2}px) scale(${Math.min(0.7, at.height / to.height)}) rotateY(-64deg)`
      : "translateY(60px) scale(0.8)";
    const flight = volume.current.parentElement.animate(
      [{ transform: start, opacity: at?.width ? 1 : 0 }, { transform: "none", opacity: 1 }],
      { duration: 460, easing: "cubic-bezier(.25, .8, .3, 1)" },
    );
    const cover = setTimeout(() => setOpen(true), 330);
    return () => {
      flight.cancel();
      clearTimeout(cover);
    };
    // Only once, as it leaves the shelf: turning to a neighbour keeps the book open.
  }, [from]);

  // A new book starts at the top of its page.
  useEffect(() => {
    dialog.current.scrollTop = 0;
    title.current.focus({ preventScroll: true });
  }, [paper.id]);

  function onKeyDown(e) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowRight" && next) onTurn(next.paper.id);
    else if (e.key === "ArrowLeft" && previous) onTurn(previous.paper.id);
    else return;
    e.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      className="reader"
      aria-labelledby="reader-title"
      style={{ "--cloth": spine.cloth }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
      // the room around the book is the dialog itself
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="reader__table">
        <div ref={volume} className="volume" data-open={open || undefined}>
          <div className="volume__leaf">
            <div className="volume__page volume__page--left">
              <div className="volume__text" key={paper.id}>
                <p className="eyebrow">{shelf.number ? `Case ${shelf.number}, ${shelf.label}` : shelf.label}</p>
                <h3 ref={title} id="reader-title" tabIndex={-1}>{paper.title}</h3>
                {/* a name and its initials stay on one line */}
                <p className="volume__authors">{paper.authors.split(", ").map((a) => a.replaceAll(" ", "\u00a0")).join(", ")}</p>
                <p className="mono volume__source">{[paper.year, paper.journal].filter(Boolean).join(" · ")}</p>
                <p className="volume__source">
                  <DoiLink doi={paper.doi} />
                </p>
                {paper.openAccess && (
                  <span className="mono volume__access" title="Free to read in full, no paywall or institutional login required">
                    Open Access
                  </span>
                )}
              </div>
              <img className="volume__vignette" src={`${import.meta.env.BASE_URL}${shelf.stand ?? shelf.plant}`} alt="" />
            </div>
            <div className="volume__cover" aria-hidden="true">
              <span>{book.title}</span>
            </div>
          </div>
          <div className="volume__board">
            <div className="volume__page volume__page--right">
              <div className="volume__text" key={paper.id}>
                <p className="eyebrow">The Pok&eacute;mon Connection</p>
                <p className="volume__connection">{paper.connection}</p>
                <p className="volume__links">
                  <a href={paper.link} target="_blank" rel="noreferrer" className="contact-button contact-button--primary">
                    Read the paper &#8599;
                  </a>
                  {paper.relatedSpecimen && (
                    <Link to={`/specimen/${paper.relatedSpecimen}`} className="mono volume__specimen">
                      See {specimenName(paper.relatedSpecimen)} on the specimen page &rarr;
                    </Link>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="reader__bar">
        <button type="button" className="reader__turn" disabled={!previous} onClick={() => onTurn(previous.paper.id)}>
          <span aria-hidden="true">&larr;</span>
          <span className="reader__name">{previous?.title}</span>
          <span className="sr-only">the book before</span>
        </button>
        <button type="button" className="reader__close" onClick={onClose}>
          Put it back
        </button>
        <button type="button" className="reader__turn" disabled={!next} onClick={() => onTurn(next.paper.id)}>
          <span className="reader__name">{next?.title}</span>
          <span aria-hidden="true">&rarr;</span>
          <span className="sr-only">the book after</span>
        </button>
      </div>
    </dialog>
  );
}
