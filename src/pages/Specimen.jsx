import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useParams, Link, Navigate } from "react-router-dom";
import {
  loadSheet,
  buildLineage,
  annotateLineage,
  getFlavorText,
  getPokedexRecord,
  buildBibliography,
  shortVersion,
  spriteUrl,
  onSpriteError,
} from "../api/pokeapi";
import { findSpecimen, formatNo } from "../data/collection";
import { specimenName } from "../data/specimenName";
import { getSpecimenNote } from "../data/specimenNote";
import { loadFieldNotes } from "../data/fieldNotesLoader";
import { getHabitat, habitatSlug } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import TypeBadge from "../components/TypeBadge";
import BackToGallery from "../components/BackToGallery";
import { StepBar, StepCards } from "../components/StepAlong";
import SpecimenCase from "../components/SpecimenCase";
import PlateViewer from "../components/PlateViewer";
import DoiLink from "../components/DoiLink";
import { loadManuscripts } from "../data/manuscriptsLoader";
import GrowthLineage from "../components/GrowthLineage";
import WrongTurn from "../components/WrongTurn";
import graftingCases from "../data/graftingCases";
import { getSizeGroup, SIZE_FORM_PARENT } from "../data/sizeForms";
import { getSeasonGroup, seasonSpriteUrl } from "../data/seasonForms";
import { plateUrl, shinyPlateUrl } from "../data/plates";
import { hangWall, standingBeside } from "../data/galleryWall";
import { lastPlace, movedAlong, rememberPlace } from "../data/galleryPlace";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";

const STAT_LABELS = {
  hp: "Vigor (HP)",
  attack: "Attack",
  defense: "Defense",
  "special-attack": "Sp. Attack",
  "special-defense": "Sp. Defense",
  speed: "Speed",
};

// Every sheet read so far, whole. A page whose sheet is already here opens at
// once, which is what makes walking along the wall feel like walking: the
// neighbours are fetched while the visitor reads.
const opened = new Map();
function openSheet(slug) {
  if (opened.has(slug)) return Promise.resolve();
  return Promise.all([loadSheet(slug), loadFieldNotes(), loadHabitatOverrides()]).then(([sheet, notes, overrides]) => {
    opened.set(slug, { sheet, notes, overrides });
  });
}

export default function Specimen() {
  const { name } = useParams();
  const location = useLocation();
  // Whatever the address says, this is the specimen it means: its own name, a
  // species name, a number, or a size that is shown on another one's face. Null
  // when the collection holds nothing by that name.
  const specimen = findSpecimen(SIZE_FORM_PARENT[name] ?? name);
  const slug = specimen?.name;
  useDocumentTitle(specimen ? specimenName(slug) : "Not Held Here");

  const [, setArrived] = useState(null);
  const [failed, setFailed] = useState(null);
  const data = opened.get(slug) ?? null;
  const error = failed && failed.slug === slug ? failed.message : null;
  const [showShiny, setShowShiny] = useState(false);
  const [viewing, setViewing] = useState(false);
  // Size classes (Pumpkaboo/Gourgeist) live on the canonical specimen's face
  // rather than as their own gallery panels, and their measurements travel in
  // its sheet; `activeSize` picks which one drives the page.
  const sizeGroup = getSizeGroup(slug);
  const [activeSize, setActiveSize] = useState(slug);
  // Seasonal forms (Deerling/Sawsbuck) are appearance-only — see
  // data/seasonForms.js — so unlike size classes they change nothing on the
  // sheet except the specimen standing in the case.
  const seasonGroup = getSeasonGroup(slug);
  const [activeSeason, setActiveSeason] = useState(0);

  // Before the first paint, so the last specimen's choices never show on this one.
  useLayoutEffect(() => {
    setActiveSize(slug);
    setActiveSeason(0);
    setViewing(false);
  }, [slug]);
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setFailed(null);
    openSheet(slug)
      .then(() => !cancelled && setArrived(slug))
      .catch((e) => !cancelled && setFailed({ slug, message: e.message }));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const beside = useMemo(() => (data ? standingBeside(slug, hangWall(data), lastPlace()) : null), [data, slug]);
  const walking = location.state?.walk === true;
  useEffect(() => {
    if (walking && beside?.onTheirWall) rememberPlace(movedAlong(lastPlace(), slug));
  }, [walking, beside, slug]);
  // Both neighbours' sheets, which are small, and the next one's picture. The
  // picture waits a moment, so it never holds up the one on the page.
  useEffect(() => {
    if (!beside) return;
    for (const s of [beside.next, beside.previous]) if (s) openSheet(s.name).catch(() => {});
    if (!beside.next || navigator.connection?.saveData) return;
    const picture = plateUrl(beside.next.name) ?? spriteUrl(beside.next.id);
    const timer = setTimeout(() => {
      new Image().src = picture;
    }, 900);
    return () => clearTimeout(timer);
  }, [beside]);

  // The Reading Room's papers, so a specimen face can list the ones paired
  // with it. Loaded apart from the sheet: a missing reading list costs this
  // one section, never the page.
  const [papers, setPapers] = useState([]);
  useEffect(() => {
    let cancelled = false;
    loadManuscripts()
      .then((list) => !cancelled && setPapers(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!specimen) {
    return (
      <WrongTurn heading="Not held here">
        There is no &ldquo;{name}&rdquo; in this collection. The herbarium keeps Grass-types only, and
        their Mega and regional forms where the form changes something.
      </WrongTurn>
    );
  }
  // One address per organism, so nothing is left standing at an old one.
  if (slug !== name) return <Navigate to={`/specimen/${slug}`} replace />;

  if (error) {
    return (
      <div className="container" style={{ padding: "60px 24px" }}>
        <p style={{ color: "var(--specimen-red)" }}>
          Couldn&rsquo;t open the sheet for {specimenName(slug)} ({error}). Try refreshing.
        </p>
        <BackToGallery />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container" style={{ padding: "60px 24px" }}>
        <p className="mono" style={{ color: "var(--ink-soft)" }}>Retrieving specimen sheet&hellip;</p>
      </div>
    );
  }

  const { sheet, notes, overrides } = data;
  const lineage = annotateLineage(buildLineage(sheet.chain, specimen.species));
  const pokedexRecord = getPokedexRecord(sheet.entries);
  // `canonical` is the specimen this face belongs to; `pokemon` is whichever
  // size class is currently selected. Identity (catalogue number, field note,
  // habitat, typing, evolution) stays with the canonical entry — those are
  // species-level and don't change with fruit size. Only what genuinely
  // differs follows the selection: sprite, measurements and stats.
  const canonical = sheet.pokemon;
  const pokemon = sheet.sizes?.[activeSize] ?? canonical;
  const note = getSpecimenNote(canonical.name, canonical.id, notes);
  // Some species' *default* form carries a suffix anyway — the collection's
  // Wormadam is `wormadam-plant`, its Shaymin is `shaymin-land` — so the note
  // written for the species is written for this exact specimen, and telling
  // the reader it "wasn't written for this form" is simply untrue. Only a
  // genuine alternate form gets the caveat.
  const borrowedFromSpecies = note.inherited && !specimen.base;
  // Only a curator's reading counts as a counterpart: an uncatalogued
  // specimen's analogue is a placeholder picked by hash, and "N/A" is the
  // honest answer for the one mechanical hybrid.
  const counterpart =
    note.curated && !borrowedFromSpecies && note.plantAnalogue && !/^(n\/a|uncategorized)/i.test(note.plantAnalogue)
      ? note.plantAnalogue
      : null;
  const habitat = getHabitat(specimen.type, overrides[canonical.name]);
  // A plate where one is drawn, and for the shiny view the same plate in the
  // shiny colours, so the toggle recolours the drawing instead of swapping it
  // for a picture of the creature. The shiny artwork stands in only where no
  // shiny plate has been rendered.
  const sprite = plateUrl(pokemon.name) ?? spriteUrl(pokemon.id);
  const shinySprite = pokemon.shiny
    ? (shinyPlateUrl(pokemon.name) ?? spriteUrl(pokemon.id, true))
    : null;
  // A seasonal specimen is drawn from the HOME set for every season, spring
  // included, so the four are actually comparable — official artwork exists
  // for the spring form alone. Everything else keeps its painted portrait.
  const seasonSlug = seasonGroup?.variants[activeSeason]?.slug;
  const displaySprite = seasonSlug
    ? seasonSpriteUrl(seasonSlug, showShiny && Boolean(shinySprite))
    : showShiny && shinySprite
      ? shinySprite
      : sprite;

  return (
    <div className="container" style={{ padding: "40px 24px 100px" }}>
      {/* The table the sheet is lying on, seen from above. */}
      <RoomBackdrop image="rooms/mounting-room.webp" />
      <div className="sheet-top">
        <BackToGallery short className="mono room-tag" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", textDecoration: "none" }} />
        <StepBar beside={beside} />
      </div>

      <div className="specimen-split">
        <div className="plate-frame" style={{ padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
            <span className="mono" style={{ fontSize: "0.72rem" }}>{formatNo(specimen.no)}</span>
            <span className="mono" style={{ fontSize: "0.72rem", color: "var(--moss)" }}>
              {borrowedFromSpecies ? "base-species note" : note.curated ? "curated" : "uncatalogued"}
            </span>
          </div>
          <div className="case-zoom" style={{ marginBottom: "14px" }}>
            {/* No catalogue number on the plate — it already sits at the top
                of this card, and prefixing it forced every name onto two
                lines at ~6px, which is below reading size. */}
            <SpecimenCase key={slug} sprite={displaySprite} name={pokemon.name} onSpriteError={onSpriteError} />
            {/* The case is the thing to click: it opens the plate full size
                (see PlateViewer), since at case size the fine work is lost. */}
            <button
              type="button"
              className="case-zoom__trigger"
              aria-label={`Enlarge the plate of ${specimenName(pokemon.name)}`}
              onClick={() => setViewing(true)}
            />
            <span className="case-zoom__hint mono" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
              Enlarge
            </span>
          </div>
          {viewing && <PlateViewer src={displaySprite} name={pokemon.name} onClose={() => setViewing(false)} />}
          {shinySprite && (
            <div style={{ display: "flex", gap: "6px", marginBottom: "14px" }}>
              <button
                onClick={() => setShowShiny(false)}
                className="mono"
                style={{
                  flex: 1,
                  padding: "6px 0",
                  fontSize: "0.7rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  cursor: "pointer",
                  border: "1px solid var(--paper-shadow)",
                  borderRadius: "999px",
                  background: !showShiny ? "var(--botanical-green-deep)" : "var(--paper-light)",
                  color: !showShiny ? "var(--paper-light)" : "var(--ink-soft)",
                }}
              >
                Normal
              </button>
              <button
                onClick={() => setShowShiny(true)}
                className="mono"
                style={{
                  flex: 1,
                  padding: "6px 0",
                  fontSize: "0.7rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  cursor: "pointer",
                  border: "1px solid var(--paper-shadow)",
                  borderRadius: "999px",
                  background: showShiny ? "var(--specimen-red)" : "var(--paper-light)",
                  color: showShiny ? "var(--paper-light)" : "var(--ink-soft)",
                }}
              >
                Shiny
              </button>
            </div>
          )}

          {sizeGroup && (
            <div style={{ marginBottom: "14px" }}>
              <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "6px" }}>
                {sizeGroup.axis}
              </p>
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }} role="group" aria-label={sizeGroup.axis}>
                {sizeGroup.variants.map((v) => {
                  const active = v.name === activeSize;
                  return (
                    <button
                      key={v.name}
                      onClick={() => setActiveSize(v.name)}
                      aria-pressed={active}
                      className="mono"
                      style={{
                        flex: "1 1 0",
                        padding: "6px 4px",
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        cursor: "pointer",
                        border: "1px solid var(--paper-shadow)",
                        borderRadius: "999px",
                        background: active ? "var(--botanical-green-deep)" : "var(--paper-light)",
                        color: active ? "var(--paper-light)" : "var(--ink-soft)",
                      }}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
              <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "8px 0 0" }}>
                {sizeGroup.note}
              </p>
            </div>
          )}

          {seasonGroup && (
            <div style={{ marginBottom: "14px" }}>
              <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "6px" }}>
                {seasonGroup.axis}
              </p>
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }} role="group" aria-label={seasonGroup.axis}>
                {seasonGroup.variants.map((v, i) => {
                  const active = i === activeSeason;
                  return (
                    <button
                      key={v.slug}
                      onClick={() => setActiveSeason(i)}
                      aria-pressed={active}
                      className="mono"
                      style={{
                        flex: "1 1 0",
                        padding: "6px 4px",
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        cursor: "pointer",
                        border: "1px solid var(--paper-shadow)",
                        borderRadius: "999px",
                        background: active ? "var(--botanical-green-deep)" : "var(--paper-light)",
                        color: active ? "var(--paper-light)" : "var(--ink-soft)",
                      }}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
              <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "8px 0 0" }}>
                {seasonGroup.note}
              </p>
            </div>
          )}

          <div style={{ display: "flex", gap: "6px", marginBottom: "8px", flexWrap: "wrap" }}>
            {canonical.types.map((t) => (
              <TypeBadge key={t} type={t} size="md" />
            ))}
          </div>
          <hr className="hairline" style={{ margin: "12px 0" }} />
          <dl className="mono" style={{ fontSize: "0.78rem", display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px" }}>
            <dt style={{ color: "var(--ink-soft)" }}>Height</dt>
            <dd style={{ margin: 0 }}>{(pokemon.height / 10).toFixed(1)} m</dd>
            <dt style={{ color: "var(--ink-soft)" }}>Mass</dt>
            <dd style={{ margin: 0 }}>{(pokemon.weight / 10).toFixed(1)} kg</dd>
            <dt style={{ color: "var(--ink-soft)" }}>Genus</dt>
            <dd style={{ margin: 0 }}>{sheet.genus || "\u2014"}</dd>
          </dl>
          <hr className="hairline" style={{ margin: "16px 0" }} />
          <GrowthLineage lineage={lineage} currentSpecies={specimen.species} />
        </div>

        <div>
          {/* The heading block is the one part of this column printed straight
              onto the room — everything below it already sits on a plate frame.
              Over the case room the name, binomial and flavour text were
              reading against display cabinets, so they get a mount of their own. */}
          <div className="placard" style={{ marginBottom: "18px" }}>
            <p className="eyebrow" style={{ marginBottom: "4px" }}>{note.geneticConcept}</p>
            <h2 style={{ fontSize: "var(--step3)", marginBottom: "0.15em" }}>
              {specimenName(pokemon.name)}
            </h2>
            <p className="mono" style={{ fontStyle: "italic", color: "var(--botanical-green)", margin: "0 0 10px" }}>
              {note.binomial}
            </p>
            {/* The question most people arrive with — what real plant is this?
                — answered up here, under the name, rather than left in the
                heading of the field note below. Said once: the field note's
                own heading drops it when this line carries it. */}
            {counterpart && (
              <p className="counterpart">
                <span className="counterpart__label mono">Real-world counterpart</span>
                <span className="counterpart__value">{counterpart}</span>
              </p>
            )}
            <p style={{ color: "var(--ink-soft)", margin: 0 }}>{getFlavorText(sheet.entries)}</p>
          </div>

          <div className="plate-frame" style={{ padding: "18px 20px", marginTop: "18px" }}>
            <p className="eyebrow" style={{ marginBottom: "8px" }}>
              Field Note{counterpart ? "" : <> &mdash; {note.plantAnalogue}</>}
            </p>
            <p style={{ margin: 0 }}>{note.note}</p>
            {borrowedFromSpecies && (
              <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "10px 0 0" }}>
                Written for {specimenName(note.inheritedFrom)} as a species, not for this form specifically &mdash;
                the botany still applies, but anything unique to this form isn&rsquo;t covered yet.
              </p>
            )}
          </div>

          {/* The observation record, kept separate from the field note above:
              one consolidates what has been reported about this species, the
              other is the curator's botanical reading of it — collection data
              and determination, the way a real herbarium sheet separates them.
              The sources are listed from the live data rather than typed by
              hand, so the citation can't drift out of date. */}
          {note.record && (
            <div className="plate-frame" style={{ padding: "18px 20px", marginTop: "16px" }}>
              <p className="eyebrow" style={{ marginBottom: "8px" }}>
                Collected Observations
              </p>
              <p style={{ margin: 0 }}>{note.record}</p>

              {/* Cited the way the Reading Room cites a paper: one line per
                  publication, oldest first. A Pokédex entry is a primary
                  source for this collection, so it gets the same treatment as
                  any other — not a parenthetical afterthought. */}
              {pokedexRecord.length > 0 && (() => {
                const sources = buildBibliography(pokedexRecord);

                // Each citation opens to the passage it's citing. A reference
                // you can't consult isn't much of a reference — and a release
                // can print more than one, since paired versions often differ,
                // so every passage is shown with the versions carrying it
                // rather than one being picked and the other dropped.
                const list = (
                  <ol
                    style={{
                      margin: "8px 0 0",
                      paddingLeft: "1.2em",
                      fontSize: "0.72rem",
                      color: "var(--ink-soft)",
                      lineHeight: 1.7,
                    }}
                  >
                    {sources.map((s) => (
                      <li key={s.title} style={{ marginBottom: "4px" }}>
                        <details>
                          <summary className="mono" style={{ cursor: "pointer" }}>
                            <span style={{ fontStyle: "italic" }}>{s.title}</span>
                            {s.year ? ` (${s.year})` : ""}. Pokédex entry.
                          </summary>
                          {s.passages.map((passage) => (
                            <blockquote
                              key={passage.text}
                              style={{
                                margin: "6px 0 8px",
                                padding: "8px 12px",
                                borderLeft: "2px solid var(--paper-shadow)",
                                background: "var(--paper)",
                                borderRadius: "0 6px 6px 0",
                                color: "var(--ink)",
                                fontSize: "0.82rem",
                                lineHeight: 1.5,
                              }}
                            >
                              {passage.text}
                              {s.passages.length > 1 && (
                                <span
                                  className="mono"
                                  style={{ display: "block", marginTop: "5px", fontSize: "0.7rem", color: "var(--ink-soft)" }}
                                >
                                  &mdash; {passage.versions.map(shortVersion).join(", ")}
                                </span>
                              )}
                            </blockquote>
                          ))}
                        </details>
                      </li>
                    ))}
                  </ol>
                );

                return (
                  <div style={{ marginTop: "14px", paddingTop: "12px", borderTop: "1px dashed var(--paper-shadow)" }}>
                    {/* A species catalogued since 1998 can carry eighteen
                        citations, which ran to most of a phone screen before
                        the habitat panel. The full list stays — a reference
                        section that hides its sources isn't one — but long
                        ones fold away behind their own summary. */}
                    {sources.length > 6 ? (
                      <details>
                        <summary
                          className="mono"
                          style={{ fontSize: "0.7rem", color: "var(--botanical-green-deep)", cursor: "pointer" }}
                        >
                          Citations &mdash; {sources[0].title} ({sources[0].year}) through{" "}
                          {sources[sources.length - 1].title} ({sources[sources.length - 1].year})
                        </summary>
                        {list}
                      </details>
                    ) : (
                      <>
                        <p className="eyebrow" style={{ fontSize: "0.85rem", margin: 0 }}>
                          Citations
                        </p>
                        {list}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <div className="plate-frame" style={{ padding: "18px 20px", marginTop: "16px" }}>
            <p className="eyebrow" style={{ marginBottom: "8px" }}>
              Likely Habitat &mdash; {habitat.name} {habitat.overridden && <span style={{ color: "var(--specimen-red)" }}>(manual)</span>}
            </p>
            <p style={{ margin: 0 }}>{habitat.description}</p>

            {/* What this particular specimen contributes to the category, as
                opposed to what the category is. Written per form, so a Mega or
                regional variant filed under a different habitat than its base
                species gets its own reading rather than inheriting one. */}
            {note.habitatNote && (
              <div
                style={{
                  marginTop: "12px",
                  paddingTop: "12px",
                  borderTop: "1px dashed var(--paper-shadow)",
                }}
              >
                <p className="eyebrow" style={{ fontSize: "0.88rem", marginBottom: "4px" }}>
                  Why It&rsquo;s Filed Here
                </p>
                <p style={{ margin: 0 }}>{note.habitatNote}</p>
              </div>
            )}

            <Link
              to={`/habitat/${habitatSlug(habitat.name)}`}
              className="mono"
              style={{
                display: "inline-block",
                marginTop: "12px",
                fontSize: "0.72rem",
                color: "var(--botanical-green-deep)",
                textDecoration: "none",
                border: "1px solid var(--botanical-green)",
                borderRadius: "999px",
                padding: "4px 12px",
              }}
            >
              &rarr; See the whole habitat
            </Link>

          </div>

          {graftingCases[canonical.name] && (
            <div className="plate-frame" style={{ padding: "18px 20px", marginTop: "16px", borderStyle: "dashed" }}>
              <p className="eyebrow" style={{ marginBottom: "8px" }}>Case Study</p>
              <p style={{ margin: "0 0 10px" }}>
                This specimen's {graftingCases[canonical.name].label.toLowerCase()} is the subject of
                a full case file on the Grafting Bench &mdash; real research, checked against a
                worked interactive model.
              </p>
              <Link
                to={`/grafting-bench?case=${graftingCases[canonical.name].caseKey}`}
                className="mono"
                style={{
                  fontSize: "0.72rem",
                  color: "var(--specimen-red)",
                  textDecoration: "none",
                  border: "1px solid var(--specimen-red)",
                  borderRadius: "999px",
                  padding: "4px 12px",
                }}
              >
                &rarr; Case {graftingCases[canonical.name].caseNumber}: {graftingCases[canonical.name].label}
              </Link>
            </div>
          )}

          {/* The published research the Reading Room pairs with this
              specimen, cited in full. The pairing itself — why this paper and
              this specimen — is written once, in the Reading Room, and each
              entry links straight to it. */}
          {(() => {
            const reading = papers.filter((p) => p.relatedSpecimen === canonical.name);
            if (!reading.length) return null;
            return (
              <div className="plate-frame" style={{ padding: "18px 20px", marginTop: "16px" }}>
                <p className="eyebrow" style={{ marginBottom: "4px" }}>Further Reading</p>
                <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "0 0 12px" }}>
                  Open-access research the Reading Room pairs with this specimen
                </p>
                <ol style={{ margin: 0, paddingLeft: "1.2em", display: "grid", gap: "12px" }}>
                  {reading.map((p) => (
                    <li key={p.id}>
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontWeight: 600, color: "var(--ink)", textDecorationColor: "var(--paper-shadow)" }}
                      >
                        {p.title}
                      </a>
                      <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "2px 0 0" }}>
                        {[p.authors, p.year, p.journal].filter(Boolean).join(" · ")}
                      </p>
                      <p style={{ margin: "2px 0 0", display: "flex", gap: "12px", flexWrap: "wrap" }}>
                        <DoiLink doi={p.doi} />
                        <Link
                          to={`/manuscripts?paper=${p.id}`}
                          className="mono"
                          style={{ fontSize: "0.72rem", color: "var(--specimen-red)", textDecoration: "none" }}
                        >
                          &rarr; why it&rsquo;s paired with {specimenName(pokemon.name)}
                        </Link>
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })()}

          {/* Measurements was the one section on this sheet without a frame,
              which predates the room but shows up badly against it — the stat
              labels were the last thing left printed on the wall. Framing it
              fixes that and makes the column consistent: every section here is
              now a mounted card. */}
          <div className="plate-frame" style={{ marginTop: "26px", padding: "18px 20px" }}>
            <p className="eyebrow" style={{ marginBottom: "10px" }}>Measurements</p>
            <div style={{ display: "grid", gap: "8px" }}>
              {pokemon.stats.map(([stat, value]) => (
                <div key={stat} style={{ display: "grid", gridTemplateColumns: "120px 1fr auto", alignItems: "center", gap: "10px" }}>
                  <span className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)" }}>
                    {STAT_LABELS[stat] || stat}
                  </span>
                  <div style={{ background: "var(--paper)", border: "1px solid var(--paper-line)", borderRadius: "999px", height: "8px", overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${Math.min(100, (value / 180) * 100)}%`,
                        height: "100%",
                        background: "var(--botanical-green)",
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                  <span className="mono" style={{ fontSize: "0.72rem" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      <StepCards beside={beside} />
    </div>
  );
}
