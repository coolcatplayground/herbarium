import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { loadManuscripts } from "../data/manuscriptsLoader";
import { shelve } from "../data/readingShelves";
import useDocumentTitle from "../hooks/useDocumentTitle";
import CaseShelf from "../components/CaseShelf";
import OpenBook from "../components/OpenBook";
import OpenFile from "../components/OpenFile";
import RoomBackdrop from "../components/RoomBackdrop";

export default function Manuscripts() {
  useDocumentTitle("The Reading Room");
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState(null);
  // What is open is part of the address: ?file=<case> a case file, and with
  // &paper=<id> one of its papers on top of it. A specimen face links to the papers
  // about it with ?paper=<id> alone. Back puts away one thing at a time instead of
  // leaving the room.
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pressed = useRef({});

  useEffect(() => {
    let cancelled = false;
    loadManuscripts()
      .then((data) => !cancelled && setEntries(data))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const files = useMemo(() => shelve(entries ?? []), [entries]);
  const sought = params.get("paper");
  const holder = files.find((f) => f.books.some(({ paper }) => paper.id === sought));
  const file = files.find((f) => f.key === params.get("file"));
  const n = files.indexOf(file), at = holder?.books.findIndex(({ paper }) => paper.id === sought);

  const goTo = (to, options) => navigate({ search: new URLSearchParams(to).toString() }, { preventScrollReset: true, ...options });
  function openFile(key, cover) {
    pressed.current.file = cover;
    goTo({ file: key }, { state: { fromShelf: true } });
  }
  function takeOut(id, spine) {
    pressed.current.paper = spine;
    goTo({ file: file.key, paper: id }, { state: { ...location.state, fromFile: true } });
  }
  // Opened here, it is one step back. Opened by a link from elsewhere, back would
  // leave the room: then a book goes into its file, and a file onto the shelf.
  const putBack = (here, to) => (location.state?.[here] ? navigate(-1) : goTo(to, { replace: true }));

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

      {files.length > 0 ? (
        <CaseShelf files={files} out={file?.key} onOpen={openFile} />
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

      {file && (
        <OpenFile
          file={file}
          from={pressed.current.file}
          previous={files[n - 1]}
          next={files[n + 1]}
          onTurn={(key) => goTo({ file: key }, { replace: true, state: location.state })}
          onTake={takeOut}
          onClose={() => putBack("fromShelf", {})}
        />
      )}
      {holder && (
        <OpenBook
          shelf={holder}
          book={holder.books[at]}
          from={pressed.current.paper}
          previous={holder.books[at - 1]}
          next={holder.books[at + 1]}
          onTurn={(id) => goTo({ ...(file && { file: file.key }), paper: id }, { replace: true, state: location.state })}
          onClose={() => putBack("fromFile", { file: holder.key })}
        />
      )}
    </div>
  );
}
