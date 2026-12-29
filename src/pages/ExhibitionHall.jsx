import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SPECIMENS } from "../data/collection";
import { getHabitat, HABITATS } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import TypeBadge from "../components/TypeBadge";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";
import Picture from "../components/Picture";
import { habitatSet } from "../data/light";
import Postmark from "../components/Postmark";
import { useNotebook } from "../data/notebook";
import { tally } from "../data/notebookLeaves";
import useShelves from "../hooks/useShelves";

// The index of habitat rooms. Each card is a doorway into one wing; the room
// itself lives at /habitat/:slug.
//
// Rooms with an illustration sort first — a hall shows its finished exhibits
// before the ones still being hung — and the rest say plainly that the art is
// still in preparation rather than pretending to be complete.
export default function ExhibitionHall() {
  useDocumentTitle("The Exhibition Hall");

  const [overrides, setOverrides] = useState(null);
  useEffect(() => {
    let cancelled = false;
    loadHabitatOverrides().then((ov) => !cancelled && setOverrides(ov));
    return () => {
      cancelled = true;
    };
  }, []);

  // Counted by habitat *name* so hand-overridden specimens land in the room
  // they're actually filed under.
  const counts = useMemo(() => {
    const tally = {};
    if (!overrides) return tally;
    SPECIMENS.forEach((s) => {
      const { name } = getHabitat(s.type, overrides[s.name]);
      tally[name] = (tally[name] || 0) + 1;
    });
    return tally;
  }, [overrides]);

  const rooms = useMemo(() => {
    return [...HABITATS].sort((a, b) => {
      if (Boolean(a.image) !== Boolean(b.image)) return a.image ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, []);

  const { seen } = useNotebook();
  const shelves = useShelves();
  const metIn = (key) => {
    const shelf = shelves?.find((s) => s.habitat.key === key);
    return shelf ? tally(shelf.specimens, seen) : { found: 0 };
  };

  const illustrated = rooms.filter((r) => r.image).length;

  // The rooms arrive rather than being there already.
  //
  // Armed from JS, and only after a frame, so the hidden starting state never
  // exists for anyone whose JS did not run — without this the whole grid would
  // simply be invisible rather than animated. Skipped outright for anyone who
  // has asked for less motion; they get the cards immediately, which is the
  // correct answer rather than a degraded one.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Each card lights as it comes into view, so the invitation happens where
  // the reader is looking rather than all at once above the fold.
  useEffect(() => {
    if (!armed) return;
    const cards = document.querySelectorAll(".hall-grid.is-armed .hall-room");
    if (!cards.length) return;
    if (!("IntersectionObserver" in window)) {
      cards.forEach((c) => c.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    cards.forEach((c) => io.observe(c));

    // Backstop. Arming hides the grid; the observer is what brings it back, so
    // anything that stops the observer firing would leave eighteen invisible
    // rooms on the page. This is not hypothetical — requestAnimationFrame and
    // observer callbacks both go quiet in a tab that is not compositing, which
    // is exactly where nobody is watching to notice.
    // After a second and a half the rooms simply appear, animated or not. The
    // worst case this allows is a reveal that did not play; the worst case it
    // removes is a hall with nothing in it.
    const backstop = setTimeout(() => {
      cards.forEach((c) => c.classList.add("is-in"));
    }, 1500);

    return () => {
      io.disconnect();
      clearTimeout(backstop);
    };
  }, [armed, rooms.length, counts]);

  return (
    <div className="container threshold" style={{ padding: "40px 24px 90px" }}>
      <RoomBackdrop image="rooms/exhibition-hall.webp" />
      <section className="page-intro placard">
        <p className="eyebrow">Through the Far Doors</p>
        <h2 style={{ fontSize: "var(--step3)" }}>The Exhibition Hall</h2>
        <p style={{ color: "var(--ink-soft)" }}>
          The gallery keeps every specimen under glass, one case at a time. The hall does the
          opposite: it puts them back where they grow. Each room below takes one habitat, paints the
          place, and sets out the specimens that belong to it &mdash; each with a placard on what it
          contributes to that particular way of making a living.
        </p>
        {/* Only while there is something left to paint. */}
        {illustrated < rooms.length && (
          <p className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-soft)" }}>
            {illustrated} of {rooms.length} rooms illustrated so far.
          </p>
        )}
      </section>

      <div className={`hall-grid${armed ? " is-armed" : ""}`}>
        {rooms.map((room, i) => {
          const residents = counts[room.name];
          const met = metIn(room.key);
          return (
            <Link
              key={room.slug}
              to={`/habitat/${room.slug}`}
              className="hall-room"
              style={{ "--stagger": `${(i % 6) * 70}ms` }}
            >
              <div className="hall-room__picture">
                {room.image ? (
                  <Picture
                    src={`${import.meta.env.BASE_URL}${room.image}`}
                    light={habitatSet(room.image, import.meta.env.BASE_URL)}
                    sizes="(max-width: 700px) calc(100vw - 85px), (max-width: 1228px) calc(50vw - 84px), 497px"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block" }}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    style={{
                      aspectRatio: "16 / 9",
                      background:
                        "repeating-linear-gradient(135deg, var(--paper) 0 12px, var(--paper-light) 12px 24px)",
                      borderBottom: "1px solid var(--paper-shadow)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <span className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)" }}>
                      illustration in preparation
                    </span>
                  </div>
                )}
              </div>

              <div className="hall-room__label">
                <h3 style={{ margin: 0, fontSize: "1rem" }}>{room.name}</h3>
                {/* What the room is about, in plain words — the name alone is
                    a curator's category and tells a newcomer very little. */}
                <p style={{ margin: 0, fontSize: "0.88rem", fontWeight: 600, color: "var(--botanical-green-deep)", lineHeight: 1.35 }}>
                  {room.topic}
                </p>

                {/* The pairing each room is read from. Worth the space here
                    more than anywhere else: eighteen botanical names are slow
                    to scan, eighteen type pairs are instant. Unlabelled, like
                    the room pages — the badges say it without help. */}
                <div
                  style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center" }}
                  aria-label={
                    room.key === "none"
                      ? "Read from Grass typing alone, with no secondary type"
                      : `Read from the Grass and ${room.key} type pairing`
                  }
                >
                  <TypeBadge type="grass" size="sm" />
                  {room.key !== "none" && <TypeBadge type={room.key} size="sm" />}
                </div>

                <p className="mono" style={{ margin: 0, fontSize: "0.72rem", color: "var(--specimen-red)" }}>
                  {residents === undefined
                    ? "counting…"
                    : `${residents} specimen${residents === 1 ? "" : "s"}`}
                  {met.found > 0 && (
                    <span className="met met--room">
                      <Postmark habitat={room.key} small />
                      <span>{met.complete ? `all ${met.held}` : met.found} in your notebook</span>
                      {met.complete && <img src={`${import.meta.env.BASE_URL}letter/seal.webp`} alt="complete" width="20" height="21" />}
                    </span>
                  )}
                </p>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-soft)" }}>
                  {room.description.split(/(?<=\.)\s/)[0]}
                </p>
              </div>
              {/* the frame the same painting hangs in, in its own room */}
              <span className="framed__moulding" aria-hidden="true" style={{ borderImageSource: `url(${import.meta.env.BASE_URL}frames/green.webp)` }} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
