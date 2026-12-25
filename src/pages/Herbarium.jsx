import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { thumbUrl } from "../api/pokeapi";
import { SPECIMENS } from "../data/collection";
import { searchCollection } from "../data/searchCollection";
import { plateCardUrl } from "../data/plates";
import { getSpecimenNote } from "../data/specimenNote";
import { loadFieldNotes } from "../data/fieldNotesLoader";
import { getHabitat } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import { isReturning, lastPlace, rememberPlace, rememberRow, rowOnPhone } from "../data/galleryPlace";
import useDocumentTitle from "../hooks/useDocumentTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import RoomBackdrop from "../components/RoomBackdrop";
import SpecimenCard from "../components/SpecimenCard";
import SmallCard from "../components/SmallCard";
import IntroFilm from "../components/film/IntroFilm";
// The nav's own glyph set, reused so the key's entry point here is visually
// the same object that used to sit in the header.
import { GLYPHS } from "../components/NavHeader";

// The two text files the cards are labelled from. Kept once read, so that on the
// way back the wall is already hung when the page opens.
let readFiles = null;

export default function Herbarium() {
  useDocumentTitle("The Gallery");
  const location = useLocation();
  const how = useNavigationType();
  // The place to put a returning visitor, decided once, as the page opens.
  const [back] = useState(() => (isReturning(location, how) ? lastPlace() : null));
  const [files, setFiles] = useState(readFiles);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState(back?.query ?? "");
  const [habitatFilter, setHabitatFilter] = useState(back?.room ?? "all");
  const onPhone = useMediaQuery("(max-width: 640px)");
  const [row, setRow] = useState(rowOnPhone);
  const wall = useRef(null);

  useEffect(() => {
    if (readFiles) return;
    let cancelled = false;
    Promise.all([loadFieldNotes(), loadHabitatOverrides()])
      .then(([notes, overrides]) => {
        readFiles = { notes, overrides };
        if (!cancelled) setFiles(readFiles);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const specimens = useMemo(() => {
    if (!files) return [];
    return SPECIMENS.map((s) => ({
      ...s,
      note: getSpecimenNote(s.name, s.id, files.notes),
      habitat: getHabitat(s.type, files.overrides[s.name]),
    }));
  }, [files]);

  const habitatOptions = useMemo(() => [...new Set(specimens.map((s) => s.habitat.name))].sort(), [specimens]);

  const filtered = useMemo(() => {
    const room = habitatFilter === "all" ? specimens : specimens.filter((s) => s.habitat.name === habitatFilter);
    return searchCollection(room, query);
  }, [specimens, query, habitatFilter]);

  // Back to the case they opened, at the height it had on their screen. The case
  // rather than the distance: the wall is a different length on a phone that has
  // been turned round. Before the first paint, so nobody sees the page jump.
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (!files || placed.current) return;
    placed.current = true;
    if (!back) return;
    const put = () => {
      const card = back.name && wall.current?.querySelector(`[data-specimen="${CSS.escape(back.name)}"]`);
      window.scrollTo({ top: card ? card.getBoundingClientRect().top + window.scrollY - back.top : (back.y ?? 0), behavior: "instant" });
      card?.focus({ preventScroll: true });
    };
    put();
    // A browser going Back also restores a distance of its own, a moment later.
    requestAnimationFrame(put);
  }, [files, back]);

  // Remember the place while they walk. Opening a case notes which one it was;
  // walking on from there makes that note out of date.
  const place = useRef(null);
  useEffect(() => {
    place.current = { ...(place.current ?? back), query, room: habitatFilter };
    rememberPlace(place.current);
  }, [back, query, habitatFilter]);
  // A layout effect, because it has to stop the moment the wall comes down. An
  // ordinary one stops a little later, and on a slow phone a last note in
  // between recorded the top of the next page as the place.
  const leaving = useRef(false);
  useLayoutEffect(() => {
    let timer = 0;
    let y = 0;
    const note = () => {
      timer = 0;
      if (leaving.current || !place.current) return;
      place.current = { query: place.current.query, room: place.current.room, y };
      rememberPlace(place.current);
    };
    const onScroll = () => {
      y = window.scrollY;
      if (!timer) timer = setTimeout(note, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (!timer) return;
      // gone within a moment of scrolling: write the note now
      clearTimeout(timer);
      note();
    };
  }, []);
  function onOpen(e) {
    const card = e.target.closest("[data-specimen]");
    if (!card) return;
    // The note from the last bit of scrolling may still be on its way, and must
    // not write over this one. A case opened in a new tab leaves them here, so
    // only a click the router has taken up counts.
    leaving.current = e.defaultPrevented;
    place.current = { ...place.current, y: window.scrollY, name: card.dataset.specimen, top: card.getBoundingClientRect().top };
    rememberPlace(place.current);
  }

  const hang = (n) => {
    setRow(n);
    rememberRow(n);
  };

  return (
    <div className="container" style={{ padding: "40px 24px 80px" }}>
      <RoomBackdrop image="rooms/herbarium-hall.jpg" />
      <IntroFilm />
      <section className="page-intro placard" style={{ marginBottom: "36px" }}>
        {/* Reads "Welcome to The Gallery" top-to-bottom while keeping the
            eyebrow-over-heading rhythm every other page uses. */}
        <p className="eyebrow">Welcome to</p>
        <h2 style={{ fontSize: "var(--step3)" }}>The Gallery</h2>
        {/* The `base note` and `uncat.` labels still exist and will appear the
            moment a specimen arrives without a write-up — but every one of the
            145 currently held has its own, so the copy no longer explains
            states a visitor can't see. */}
        <p style={{ color: "var(--ink-soft)" }}>
          Every documented Grass-type specimen, grown under glass and catalogued alongside its
          closest analogue in real plant biology. Megas and regional forms are held as specimens
          in their own right rather than as footnotes to the species they came from &mdash; where
          a form differs in mass, structure or tolerance, the difference is the subject of its
          entry.
        </p>
      </section>

      <div
        style={{
          display: "flex",
          gap: "14px",
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: "28px",
          paddingBottom: "16px",
          borderBottom: "1px solid var(--paper-line)",
        }}
      >
        <input
          type="text"
          aria-label="Search the collection"
          enterKeyHint="search"
          placeholder="Search by name, number, type or plant&hellip;"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            flex: "1 1 280px",
            padding: "10px 12px",
            border: "1px solid var(--ink)",
            background: "var(--paper-light)",
            fontFamily: "var(--font-body)",
            fontSize: "0.9rem",
          }}
        />
        <select
          aria-label="Habitat"
          value={habitatFilter}
          onChange={(e) => setHabitatFilter(e.target.value)}
          className="mono"
          style={{ padding: "8px 10px", fontSize: "0.78rem", border: "1px solid var(--ink)", background: "var(--paper-light)" }}
        >
          <option value="all">All habitats</option>
          {habitatOptions.map((h) => (
            <option key={h} value={h}>{h}</option>
          ))}
        </select>
        {/* Third way into the collection, sitting with the other two. Search
            finds a specimen you can already name and the habitat filter finds
            one by where it lives; the key finds one you can only describe. */}
        <Link
          to="/key"
          className="mono"
          title="Identify a specimen by answering one character at a time"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "9px 13px",
            fontSize: "0.78rem",
            textDecoration: "none",
            color: "var(--botanical-green-deep)",
            border: "1px solid var(--ink)",
            background: "var(--paper-light)",
            whiteSpace: "nowrap",
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
          >
            <path d={GLYPHS.key} />
          </svg>
          Key to specimen
        </Link>
        {files && (
          <span role="status" className="mono room-tag" style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {filtered.length} / {specimens.length} specimens
          </span>
        )}
        {files && onPhone && (
          <div className="row-choice" role="group" aria-label="Specimens in a row">
            {[2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={row === n} aria-label={`${n} in a row`} onClick={() => hang(n)}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  {Array.from({ length: n * n }, (_, i) => {
                    const size = n === 2 ? 7.5 : 4.6;
                    const step = (18 - size) / (n - 1);
                    return <rect key={i} x={1 + (i % n) * step} y={1 + Math.floor(i / n) * step} width={size} height={size} rx="1.2" />;
                  })}
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="placard placard--quiet" style={{ color: "var(--ink-soft)", fontSize: "0.85rem", marginTop: "-2px", marginBottom: "24px" }}>
        Habitat is a pattern read off each specimen's real secondary type, not a game fact &mdash;
        Grass/Water tends to mean wetland flora, Grass/Ground tends to mean deep root systems and
        soil interaction, and Grass/Dark reads as nocturnal-function flora: night-active stomata,
        temperature-sensitive processes, and moth- or bat-pollinated blooms, which is exactly why a
        desert cactus like Cacturne ends up there rather than in an odd spot. Where the typing
        genuinely misreads a specimen, the guess is overridden by hand and labelled as such.
      </p>

      {error && (
        <p style={{ color: "var(--specimen-red)" }}>
          Couldn't open the field notes ({error}). Try refreshing.
        </p>
      )}

      {!files && !error && (
        <p className="mono" style={{ color: "var(--ink-soft)" }}>Unrolling the specimen sheets&hellip;</p>
      )}

      {/* An empty wall says nothing about why. This does, and offers the three
          ways on: other words, the whole collection, or the key. */}
      {files && !filtered.length && (
        <div className="placard" style={{ maxWidth: "620px" }}>
          <p className="eyebrow">Nothing Under Glass</p>
          <p style={{ color: "var(--ink-soft)" }}>
            {query.trim() ? <>No specimen answers to &ldquo;{query.trim()}&rdquo;</> : <>No specimen is filed there</>}
            {query.trim() && habitatFilter !== "all" && <> in {habitatFilter}</>}. A name works, and so
            does the number on a label, a type such as poison, or a real plant such as cactus. If
            you can only describe it, the key to specimen can work it out with you.
          </p>
          <button
            type="button"
            className="paper-button mono"
            onClick={() => {
              setQuery("");
              setHabitatFilter("all");
            }}
          >
            Show the whole collection
          </button>
        </div>
      )}

      <div
        ref={wall}
        className={`gallery-wall${onPhone ? ` gallery-wall--${row}` : ""}`}
        onClick={onOpen}
      >
        {filtered.map((s) => {
          const Card = onPhone ? SmallCard : SpecimenCard;
          return (
            <Card
              key={s.id}
              no={s.no}
              name={s.name}
              sprite={plateCardUrl(s.name) ?? thumbUrl(s.id)}
              note={s.note}
              types={s.type ? ["grass", s.type] : ["grass"]}
              habitat={s.habitat}
              yours={s.name === back?.name}
              {...(onPhone && { tiny: row === 3 })}
            />
          );
        })}
      </div>
    </div>
  );
}
