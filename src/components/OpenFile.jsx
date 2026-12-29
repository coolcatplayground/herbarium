import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FileCover from "./FileCover";
import { calm, closed, comeOut, goBack } from "./flight";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;
const place = (file) => document.getElementById(`file-${file.key}`);
const first = (authors) => authors.split(",")[0].split(" ")[0] + (authors.includes(",") ? " et al." : "");

// The file itself: what the case asks inside the lid, and its papers, which stand
// in the box as books. `old` is the one that was open before, on its way out.
function Folder({ file, open, old, folder, title, onTake }) {
  const [pointed, setPointed] = useState(null);
  const part = (name) => `url(${painted(`library/files/${file.cloth.name}/${name}.webp`)})`;
  const book = file.books.find(({ paper }) => paper.id === pointed);
  return (
    <div ref={folder} className="folder" data-open={open || undefined} data-old={old || undefined} inert={old} style={{ "--cloth": file.cloth.on }}>
      <div className="folder__lid" style={{ borderImageSource: part("lid") }}>
        <div className="folder__page">
          <p className="eyebrow">{[file.number && `Case ${file.number}`, file.asks && file.label].filter(Boolean).join(", ")}</p>
          <h3 ref={title} id={old ? undefined : "file-title"} tabIndex={-1}>{file.asks ?? file.label}</h3>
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
        <ul className="folder__books" style={{ "--n": file.books.length }} aria-label="The papers of this case">
          {file.books.map(({ paper, title: words, spine }, i) => (
            <li key={paper.id} className="book" style={{ "--i": i, "--w": spine.width, "--h": spine.height, "--from": `${spine.label[0]}%`, "--long": `${spine.label[1]}%` }}>
              <button
                type="button"
                id={old ? undefined : `paper-${paper.id}`}
                aria-label={`${paper.title}, ${paper.authors}, ${paper.year}`}
                onClick={() => onTake(paper.id)}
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
            <strong>{book ? book.paper.title : `${file.books.length === 1 ? "One real paper" : `${file.books.length} real papers`}, free to read`}</strong>
            <span className="mono">{book ? `${first(book.paper.authors)}, ${book.paper.year}` : "Take one out"}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

// A case file taken out of the cabinet. It comes from its own place on the shelf,
// swings its cover open, and then the books rise behind the front wall. Put back, it
// does the same the other way round. A native modal <dialog>, closed like OpenBook,
// which opens on top of this one.
export default function OpenFile({ file, previous, next, onTurn, onTake, onClose }) {
  const dialog = useRef(null);
  const folder = useRef(null);
  const title = useRef(null);
  const leaving = useRef(false);
  const [open, setOpen] = useState(calm);
  // turning to a neighbour, the new file comes up over the one before
  const [shown, setShown] = useState(file);
  const [was, setWas] = useState(null);
  if (shown !== file) {
    if (shown.key !== file.key && !calm()) setWas(shown);
    setShown(file);
  }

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

  // shut, it is the right half that is seen; on a phone it is one page
  const halves = () => getComputedStyle(folder.current).getPropertyValue("--pages").trim() === "2";
  const begin = useRef(file);
  useLayoutEffect(() => {
    if (calm()) return;
    const flight = comeOut(place(begin.current), folder.current.parentElement, closed(folder.current, halves()));
    const cover = setTimeout(() => setOpen(true), 360);
    return () => {
      flight.cancel();
      clearTimeout(cover);
    };
  }, []);

  useEffect(() => {
    dialog.current.scrollTop = 0;
    title.current.focus({ preventScroll: true });
    const gone = setTimeout(() => setWas(null), 420);
    return () => clearTimeout(gone);
  }, [file.key]);

  function leave() {
    if (calm()) return onClose();
    if (leaving.current) return;
    leaving.current = true;
    dialog.current.dataset.leaving = "";
    const table = folder.current.parentElement, r = table.getBoundingClientRect(), f = folder.current.getBoundingClientRect(), two = halves();
    // where it will be once it is shut: its right half in the middle of the table
    const shut = two ? { left: r.left + r.width / 2 - f.width / 4, top: f.top, width: f.width / 2, height: f.height } : f;
    setOpen(false);
    setTimeout(() => {
      goBack(place(file), table, shut).finished.then(onClose, onClose);
    }, 190);
  }
  function onKeyDown(e) {
    if (e.key === "Escape") leave();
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
        leave();
      }}
      onKeyDown={onKeyDown}
      // the room around the file is the dialog itself
      onClick={(e) => e.target === e.currentTarget && leave()}
    >
      <div className="reader__table">
        {was && <Folder key={`${was.key} before`} file={was} open old />}
        <Folder key={file.key} file={file} open={open} folder={folder} title={title} onTake={onTake} />
      </div>
      <div className="reader__bar">
        <button type="button" className="reader__turn" disabled={!previous} onClick={() => onTurn(previous.key)}>
          <span aria-hidden="true">&larr;</span>
          <span className="reader__name">{previous && name(previous)}</span>
          <span className="sr-only">the file before</span>
        </button>
        <button type="button" className="reader__close" onClick={leave}>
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
