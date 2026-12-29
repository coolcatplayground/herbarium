import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FileCover from "./FileCover";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const painted = (path) => `${import.meta.env.BASE_URL}${path}`;

// A case file taken out of the cabinet and opened: what the case asks inside the
// lid, and its papers, which come up out of the box as books.
//
// It comes from its own place on the shelf (`from`, the file that was pressed), swings
// its cover open, and then the books rise behind the front wall. A native modal
// <dialog> and closed the same way as OpenBook, which opens on top of this one.
export default function OpenFile({ file, from, previous, next, onTurn, onTake, onClose }) {
  const dialog = useRef(null);
  const folder = useRef(null);
  const title = useRef(null);
  const [open, setOpen] = useState(calm);
  const [pointed, setPointed] = useState(null);
  const part = (name) => `url(${painted(`library/files/${file.cloth.name}/${name}.webp`)})`;
  const book = file.books.find(({ paper }) => paper.id === pointed);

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
    const to = folder.current.getBoundingClientRect();
    const at = from?.getBoundingClientRect();
    // shut, it stands in the middle and is half as wide as open; on a phone it is one page
    const wide = to.width / getComputedStyle(folder.current).getPropertyValue("--pages");
    const start = at?.width
      ? `translate(${at.left + at.width / 2 - to.left - to.width / 2}px, ${at.top + at.height / 2 - to.top - to.height / 2}px) scale(${at.width / wide})`
      : "translateY(60px) scale(0.8)";
    const flight = folder.current.parentElement.animate(
      [{ transform: start, opacity: at?.width ? 1 : 0 }, { transform: "none", opacity: 1 }],
      { duration: 480, easing: "cubic-bezier(.25, .8, .3, 1)" },
    );
    const cover = setTimeout(() => setOpen(true), 360);
    return () => {
      flight.cancel();
      clearTimeout(cover);
    };
    // Only once, as it leaves the shelf: turning to a neighbour keeps the file open.
  }, [from]);

  useEffect(() => {
    dialog.current.scrollTop = 0;
    title.current.focus({ preventScroll: true });
  }, [file.key]);

  function onKeyDown(e) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowRight" && next) onTurn(next.key);
    else if (e.key === "ArrowLeft" && previous) onTurn(previous.key);
    else return;
    e.preventDefault();
  }
  const name = (f) => (f.number ? `Case ${f.number}` : f.label);

  return (
    <dialog
      ref={dialog}
      className="reader reader--file"
      aria-labelledby="file-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
      // the room around the file is the dialog itself
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="reader__table">
        <div ref={folder} className="folder" data-open={open || undefined} style={{ "--cloth": file.cloth.on }}>
          <div className="folder__lid" style={{ borderImageSource: part("lid") }}>
            <div className="folder__page" key={file.key}>
              <p className="eyebrow">{[file.number && `Case ${file.number}`, file.asks && file.label].filter(Boolean).join(", ")}</p>
              <h3 ref={title} id="file-title" tabIndex={-1}>{file.asks ?? file.label}</h3>
              <img className="folder__plant" src={painted(file.plant)} alt="" />
              {file.about && <p className="folder__about">{file.about}</p>}
              {file.number && (
                <p className="folder__way">
                  <Link to={`/grafting-bench?case=${file.key}`}>
                    See it on the Grafting Bench&nbsp;<span aria-hidden="true">&rarr;</span>
                  </Link>
                </p>
              )}
            </div>
            <div className="folder__cover" aria-hidden="true">
              <FileCover file={file} sizes="490px" />
            </div>
          </div>
          <div className="folder__box" style={{ borderImageSource: part("tray") }}>
            <ul className="folder__books" key={file.key} style={{ "--n": file.books.length }} aria-label="The papers of this case">
              {file.books.map(({ paper, title: words, spine }, i) => (
                <li key={paper.id} className="book" style={{ "--i": i, "--w": spine.width, "--h": spine.height, "--from": `${spine.label[0]}%`, "--long": `${spine.label[1]}%` }}>
                  <button
                    type="button"
                    aria-label={`${paper.title}, ${paper.authors}, ${paper.year}`}
                    onClick={(e) => onTake(paper.id, e.currentTarget)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setPointed(paper.id)}
                    onPointerLeave={() => setPointed(null)}
                    onFocus={() => setPointed(paper.id)}
                    onBlur={() => setPointed(null)}
                  >
                    <img src={painted(spine.src)} alt="" />
                    <span className="book__label">
                      <span className="book__title">{words}</span>
                      <span className="book__year mono">{paper.year}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {file.stand && <img className="folder__stand" src={painted(file.stand)} alt="" />}
            <div className="folder__front" style={{ borderImageSource: part("front") }} aria-hidden="true">
              <p className="folder__slip" style={{ borderImageSource: `url(${painted("library/files/label.webp")})` }}>
                {book ? (
                  <>
                    <strong>{book.paper.title}</strong>
                    <span className="mono">{[book.paper.authors.split(",")[0].split(" ")[0] + (book.paper.authors.includes(",") ? " et al." : ""), book.paper.year].join(", ")}</span>
                  </>
                ) : (
                  <>
                    <strong>{file.books.length === 1 ? "One real paper" : `${file.books.length} real papers`}, free to read</strong>
                    <span className="mono">Take one out</span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="reader__bar">
        <button type="button" className="reader__turn" disabled={!previous} onClick={() => onTurn(previous.key)}>
          <span aria-hidden="true">&larr;</span>
          <span className="reader__name">{previous && name(previous)}</span>
          <span className="sr-only">the file before</span>
        </button>
        <button type="button" className="reader__close" onClick={onClose}>
          Put it back
        </button>
        <button type="button" className="reader__turn" disabled={!next} onClick={() => onTurn(next.key)}>
          <span className="reader__name">{next && name(next)}</span>
          <span aria-hidden="true">&rarr;</span>
          <span className="sr-only">the file after</span>
        </button>
      </div>
    </dialog>
  );
}
