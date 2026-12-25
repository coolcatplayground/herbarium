import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { loadManuscripts } from "../data/manuscriptsLoader";
import { shelve } from "../data/readingShelves";
import useDocumentTitle from "../hooks/useDocumentTitle";
import Bookshelf from "../components/Bookshelf";
import OpenBook from "../components/OpenBook";
import RoomBackdrop from "../components/RoomBackdrop";

export default function Manuscripts() {
  useDocumentTitle("The Reading Room");
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState(null);
  // The book being read is part of the address, as ?paper=<id>. A specimen face
  // links to the papers about it that way, and Back puts a book on the shelf again
  // instead of leaving the room.
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const sought = params.get("paper");
  const pressed = useRef(null);

  useEffect(() => {
    let cancelled = false;
    loadManuscripts()
      .then((data) => !cancelled && setEntries(data))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const shelves = useMemo(() => shelve(entries ?? []), [entries]);
  const books = useMemo(() => shelves.flatMap((shelf) => shelf.books.map((book) => ({ shelf, book }))), [shelves]);
  const at = books.findIndex(({ book }) => book.paper.id === sought);

  const goTo = (id, options) => navigate({ search: id ? `?paper=${id}` : "" }, { preventScrollReset: true, ...options });
  function open(id, spine) {
    pressed.current = spine;
    goTo(id, { state: { fromShelf: true } });
  }
  function close() {
    // Opened here, it is one step back. Opened by a link from elsewhere, back
    // would leave the room, so the book is only taken out of the address.
    if (location.state?.fromShelf) navigate(-1);
    else goTo(null, { replace: true });
  }

  return (
    <div className="container threshold reading-page">
      <RoomBackdrop image="rooms/reading-room.webp" focus="100%" />
      <section className="page-intro placard reading-page__intro">
        <p className="eyebrow">The Reading Room</p>
        <h2 style={{ fontSize: "var(--step3)" }}>Real Manuscripts, Grass-Type Ideas</h2>
        <p style={{ color: "var(--ink-soft)" }}>
          Actual, published agriculture and plant-science research, each paired with one idea for
          how it maps onto the Pok&eacute;mon world. The papers are real and linked directly to
          their source &mdash; the connections are our own reading, not the authors'.
        </p>
        <p className="mono" style={{ fontSize: "0.78rem", color: "var(--botanical-green-deep)" }}>
          Open access only &mdash; every link here is free to read in full, no institutional login required.
        </p>
      </section>

      {books.length > 0 ? (
        <Bookshelf shelves={shelves} out={books[at]?.book.paper.id} onOpen={open} />
      ) : (
        <p className="placard placard--quiet" style={{ color: error ? "var(--specimen-red)" : "var(--ink-soft)" }}>
          {error ? (
            <>Couldn't load the reading list ({error}).</>
          ) : entries ? (
            <>
              Nothing here yet &mdash; add an entry to <span className="mono">public/manuscripts.txt</span>.
            </>
          ) : (
            <>Pulling books from the shelf&hellip;</>
          )}
        </p>
      )}

      {at >= 0 && (
        <OpenBook
          {...books[at]}
          from={pressed.current}
          previous={books[at - 1]?.book}
          next={books[at + 1]?.book}
          onTurn={(id) => goTo(id, { replace: true, state: location.state })}
          onClose={close}
        />
      )}
    </div>
  );
}
