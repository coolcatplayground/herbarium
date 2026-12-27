import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import { SPECIMENS, formatNo } from "../data/collection";
import { specimenName } from "../data/specimenName";
import { plateCardUrl } from "../data/plates";
import { getHabitat, getHabitatBySlug } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import { loadFieldNotes } from "../data/fieldNotesLoader";
import { getSpecimenNote } from "../data/specimenNote";
import PictureFrame from "../components/PictureFrame";
import SpecimenCase from "../components/SpecimenCase";
import TypeBadge from "../components/TypeBadge";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";
import { habitatSet } from "../data/light";
import WrongTurn from "../components/WrongTurn";
import Met from "../components/Met";
import { countStamps, useNotebook } from "../data/notebook";

// A specimen's real-world counterpart, for the room's index. A curator's
// reading only: an uncatalogued specimen's analogue is a placeholder, and the
// one mechanical hybrid has none to give.
function counterpartOf(note) {
  const a = note.plantAnalogue || "";
  if (!note.curated || !a || /^uncategorized/i.test(a)) return "—";
  const none = a.match(/^n\/a\s*[—-]\s*(.+)$/i);
  return none ? `No real counterpart (${none[1]})` : a;
}

// One habitat, presented as an exhibition room rather than a filtered list:
// the illustrated scene, the category's own write-up, and then each specimen
// held here shown in its case beside what it personally contributes.
//
// That last part is the payoff of the two-level habitat writing — the category
// text says what the habitat is, and every placard says why this specimen is
// standing in it.
export default function HabitatExhibition() {
  const { slug } = useParams();
  const habitat = getHabitatBySlug(slug);
  // Titled by the plain subject the room covers, which is what someone types
  // into a search box; the room's own name heads the page.
  useDocumentTitle(habitat ? habitat.topic : "Habitat");

  const { seen } = useNotebook();

  // The two text files the room is written from, once they are read.
  const [files, setFiles] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadHabitatOverrides(), loadFieldNotes()]).then(
      ([overrides, notes]) => !cancelled && setFiles({ overrides, notes })
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Membership is matched on the habitat *name*, not the secondary type, so a
  // hand-overridden specimen (Cacnea is filed under nocturnal-function despite
  // carrying no secondary type at all) turns up in the right room.
  const residents = useMemo(() => {
    if (!files || !habitat) return [];
    return SPECIMENS.filter((s) => getHabitat(s.type, files.overrides[s.name]).name === habitat.name).map((s) => ({
      ...s,
      note: getSpecimenNote(s.name, s.id, files.notes),
    }));
  }, [files, habitat]);

  if (!habitat) {
    return (
      <WrongTurn heading="No room by that name">
        No habitat is catalogued under &ldquo;{slug}&rdquo;. The exhibition hall lists all eighteen.
      </WrongTurn>
    );
  }

  const loading = !files;
  const met = countStamps(seen, residents);

  return (
    <div className="container" style={{ padding: "24px 24px 90px" }}>
      {/* A habitat room is a room inside the hall, so it stands in the hall.
          Its own illustration is already the hero of the page; repeating it
          behind itself would flatten the sense of being somewhere. */}
      <RoomBackdrop image="rooms/exhibition-hall.webp" />
      <Link to="/exhibition" className="mono room-tag" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", textDecoration: "none" }}>
        &larr; Back to the exhibition hall
      </Link>

      {habitat.image && (
        <PictureFrame
          src={`${import.meta.env.BASE_URL}${habitat.image}`}
          light={habitatSet(habitat.image, import.meta.env.BASE_URL)}
          sizes="(max-width: 1228px) calc(100vw - 90px), 1060px"
          alt={`An illustrated scene of ${habitat.name.toLowerCase()}`}
        />
      )}

      <section className="placard" style={{ marginTop: habitat.image ? "26px" : "18px" }}>
        <p className="eyebrow">The Habitat Wing</p>
        <h2 style={{ fontSize: "var(--step3)", marginTop: 0, marginBottom: "4px" }}>{habitat.name}</h2>
        {/* The room's name is the curator's category; this says, in the words
            a visitor would use, what the room is actually about. */}
        {habitat.topic && <p className="habitat-topic">{habitat.topic}</p>}

        {/* The badges carry it on their own — one badge reads as mono-Grass,
            two as a pairing, and a caption saying so was just narrating what
            the reader could already see. The meaning is kept for assistive
            tech, which gets the words rather than the colours. */}
        <div
          style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}
          aria-label={
            habitat.key === "none"
              ? "Read from Grass typing alone, with no secondary type"
              : `Read from the Grass and ${habitat.key} type pairing`
          }
        >
          <TypeBadge type="grass" size="sm" />
          {habitat.key !== "none" && <TypeBadge type={habitat.key} size="sm" />}
        </div>

        <p className="habitat-text">{habitat.description}</p>
      </section>

      {/* An index of the room by the question visitors bring to it: which real
          plant is each of these? Read off each specimen's own field note, so
          it never says more than the note does. */}
      {!loading && residents.length > 0 && (
        <section className="plate-frame" style={{ marginTop: "26px", padding: "18px 20px" }}>
          <p className="eyebrow" style={{ marginBottom: "2px" }}>Real-World Counterparts</p>
          <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "0 0 12px" }}>
            What each specimen in this room echoes in the real world
          </p>
          <table className="counterparts">
            <thead>
              <tr>
                <th scope="col">Specimen</th>
                <th scope="col">Real-world counterpart</th>
              </tr>
            </thead>
            <tbody>
              {residents.map((r) => (
                <tr key={r.name}>
                  <th scope="row">
                    <Link to={`/specimen/${r.name}`}>{specimenName(r.name)}</Link>
                  </th>
                  <td>{counterpartOf(r.note)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={{ marginTop: "40px" }}>
        {/* The roster's own heading is the last thing on this page printed
            straight onto the hall; the specimen entries below carry their own
            frames. It gets the quiet mount rather than a full card, being two
            short lines. */}
        <div className="placard placard--quiet" style={{ marginBottom: "20px" }}>
          <p className="eyebrow" style={{ marginBottom: "4px" }}>
            Held In This Room
          </p>
          <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: 0 }}>
            {loading
              ? "Opening the room…"
              : `${residents.length} specimen${residents.length === 1 ? "" : "s"}`}
            {met > 0 && (
              <>
                {", "}
                <Link to={`/notebook?leaf=${habitat.slug}`} className="met-link">
                  {met === residents.length ? "all" : met} in your notebook
                </Link>
              </>
            )}
          </p>
        </div>

        <div style={{ display: "grid", gap: "18px" }}>
          {residents.map((r) => (
            <article
              key={r.name}
              className="plate-frame resident"
            >
              <Link to={`/specimen/${r.name}`} style={{ textDecoration: "none" }}>
                <SpecimenCase sprite={plateCardUrl(r.name) ?? thumbUrl(r.id)} name={r.name} lazy onSpriteError={onSpriteError} />
              </Link>

              <div>
                <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: 0 }}>
                  {formatNo(r.no)}
                  {seen[r.name] && <Met habitat={habitat.key} day={seen[r.name]} words />}
                </p>
                <h3 style={{ margin: "2px 0 2px", fontSize: "1.05rem" }}>
                  <Link to={`/specimen/${r.name}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
                    {specimenName(r.name)}
                  </Link>
                </h3>
                <p
                  className="mono"
                  style={{ fontSize: "0.75rem", fontStyle: "italic", color: "var(--botanical-green-deep)", margin: "0 0 8px" }}
                >
                  {r.note.binomial}
                </p>

                {r.note.habitatNote ? (
                  <p className="resident__note">{r.note.habitatNote}</p>
                ) : (
                  <p className="mono" style={{ margin: 0, fontSize: "0.75rem", color: "var(--ink-soft)" }}>
                    No placard written for this specimen yet.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
