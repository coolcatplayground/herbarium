import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { thumbUrl } from "../api/pokeapi";
import { SPECIMENS } from "../data/collection";
import { searchCollection } from "../data/searchCollection";
import { plateCardUrl } from "../data/plates";
import { getSpecimenNote } from "../data/specimenNote";
import { loadFieldNotes } from "../data/fieldNotesLoader";
import { getHabitat } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";
import SpecimenCard from "../components/SpecimenCard";
import IntroFilm from "../components/film/IntroFilm";
// The nav's own glyph set, reused so the key's entry point here is visually
// the same object that used to sit in the header.
import { GLYPHS } from "../components/NavHeader";

export default function Herbarium() {
  useDocumentTitle("The Gallery");
  // The two text files the cards are labelled from, once they are read.
  const [files, setFiles] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [habitatFilter, setHabitatFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadFieldNotes(), loadHabitatOverrides()])
      .then(([notes, overrides]) => !cancelled && setFiles({ notes, overrides }))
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
        style={{
          display: "grid",
          // Widened from 190px when the specimens moved into glass cases. The
          // case is 4:3 and its cavity is only 61% of that height, so the
          // chrome eats vertical room — at 190px a specimen rendered 69px
          // against the 90px it had in the old flat box.
          //
          // Measured against the 1180px container: this yields four cases per
          // row at 271px each, and a 104px specimen — larger than the old flat
          // layout managed. The catalog was six across before, so the case
          // genuinely costs density; five would need tracks under ~214px,
          // which drops the specimen to ~79px and makes the vitrines cramped.
          // Bigger-and-fewer is the better trade for a wall of cases.
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "16px",
        }}
      >
        {filtered.map((s) => (
          <SpecimenCard
            key={s.id}
            no={s.no}
            name={s.name}
            sprite={plateCardUrl(s.name) ?? thumbUrl(s.id)}
            note={s.note}
            types={s.type ? ["grass", s.type] : ["grass"]}
            habitat={s.habitat}
          />
        ))}
      </div>
    </div>
  );
}
