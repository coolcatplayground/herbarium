import { Link } from "react-router-dom";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { plateCardUrl } from "../data/plates";
import RoomBackdrop from "../components/RoomBackdrop";
import Picture from "../components/Picture";
import StaffWall from "../components/StaffWall";
import { cardSet } from "../data/light";

// ─────────────────────────────────────────────────────────────────────────────
// Everything inside CURATOR is plain text and safe to rewrite by hand.
// ─────────────────────────────────────────────────────────────────────────────
const CURATOR = {
  name: "The Curator",
  role: "Curator, CC Herbarium",
  // Source art is cc-curator.png in the repo root, encoded to this path by
  // scripts/encode-portrait.ps1. Set to null to go back to the empty frame.
  portrait: "portraits/cc.jpg",
  // Written out rather than assembled from the name, because the name does not
  // describe the picture and a screen reader gets nothing from "portrait of
  // The Curator".
  portraitAlt:
    "The curator: a cat's face sculpted in milk foam, ears and all, sitting on a glass of Thai iced tea.",
  // Where to reach the curator. Rendered as a mailto: link; set it back to null
  // and the section says plainly that there is no address yet.
  email: "coolcatruby128@gmail.com",
  // Each entry is one placard paragraph. `lead` (optional) renders in bold
  // ahead of the text.
  bio: [
    {
      text: "Welcome to the herbarium. I’m the curator, which means I write the labels, dust the glass cases and settle arguments about taxonomy. Please don’t tap on the glass. The Bellsprout startle easily.",
    },
    {
      lead: "On the founding of the collection.",
      text: "The first field expedition was conducted in Pokémon Red, in Japanese, a language the curator could not read at the time. Field methods were therefore primitive. To reach the seventh gym, every statue in the abandoned mansion was investigated by pressing A at it until something clicked. The archive records this as “thorough.”",
    },
    {
      lead: "Specimen No. 001: Oddish.",
      text: "Collected ahead of the fourth gym, where Erica uses Poison Powder with the unshakeable confidence of someone who has never met a Poison type. The specimen, at level 14, could not be poisoned, and Absorbed her entire team. It later matured into a Vileplume of about level 80 and completed the Elite Four on Struggle alone, having run out of PP. It remains the founding specimen of this herbarium and is not available for loan.",
    },
    {
      lead: "Curatorial qualifications.",
      text: "Field assistant on expeditions from coastline to mountain to wetland, mostly after aquatic mosses and carnivorous plants. This was followed by a doctorate in plant genome editing, a discipline in which nothing funny happens because everything follows protocol. A lasting side effect is that the curator now sees plants that look like creatures everywhere. The institution does not consider this a problem.",
    },
    {
      lead: "Construction.",
      text: "The herbarium stood unbuilt for years for lack of carpenters. It was finally raised with the help of Mr. AI Carpenter. The curator supplied the botany, the labels and the stubbornness, and Mr. AI Carpenter did the carpentry.",
    },
    {
      lead: "Staff and facilities.",
      text: "Four cats. One is head of security, usually asleep on duty. The other three, a carpenter, a painter and a singer, turned up for work one day, and the institution has decided not to ask who hired them. Refreshments are Thai tea, as seen in the official portrait. After hours, the curator can be found battling on Showdown or exploring uncharted regions.",
    },
  ],
};

const picture = (path) => `${import.meta.env.BASE_URL}${path}`;

// What lies in the margin beside a paragraph, by the paragraph's place in the bio:
// the founding specimen, something pressed on an expedition, and a signature left
// by the head of security.
const MARGIN = {
  2: (
    <Link to="/specimen/oddish" className="letter__print" aria-label="Oddish, specimen page">
      <Picture src={plateCardUrl("oddish")} light={cardSet(plateCardUrl("oddish"))} sizes="180px" alt="" />
    </Link>
  ),
  3: <img className="letter__sprig" src={picture("letter/sprig.webp")} alt="" />,
  5: <img className="letter__paw" src={picture("letter/paw.webp")} alt="" />,
};

// The page is a letter from the curator: a sheet of writing paper with the portrait
// clipped to it, sealed at the foot, and an envelope for the answer.
export default function About() {
  useDocumentTitle("Curator's Note");
  return (
    <div className="container threshold letter-page">
      <RoomBackdrop image="rooms/curator-room.webp" focus="98%" />
      <article className="letter">
        <header className="letter__head">
          <p className="eyebrow">About This Collection</p>
          <h2>Curator&rsquo;s Note</h2>
          <p>
            CC Herbarium catalogs every Grass-type Pokémon alongside a real plant-biology or genetics
            concept its design echoes. Roster data, sprites, stats, and evolution chains come to us
            from{" "}
            <a href="https://pokeapi.co" target="_blank" rel="noreferrer">
              PokéAPI
            </a>
            . The botanical annotations and the Grafting Bench&rsquo;s case files are our own writing and
            research, grown out of a plant genetics background and a lifelong Pokédex habit.
          </p>
        </header>

        {CURATOR.portrait && (
          <figure className="letter__portrait">
            <img className="letter__clip" src={picture("letter/clip.webp")} alt="" />
            <img src={picture(CURATOR.portrait)} alt={CURATOR.portraitAlt} />
          </figure>
        )}

        <div className="letter__body">
          {CURATOR.bio.map((para, n) => (
            <section key={para.text.slice(0, 32)} className="letter__part" data-first={n === 0 || undefined}>
              {(para.lead || MARGIN[n]) && (
                <div className="letter__margin">
                  {para.lead && <h3>{para.lead}</h3>}
                  {MARGIN[n]}
                </div>
              )}
              <p>{para.text}</p>
            </section>
          ))}
        </div>

        <footer className="letter__foot">
          <img className="letter__seal" src={picture("letter/seal.webp")} alt="" />
          <p>
            <span className="letter__signature">{CURATOR.name}</span>
            <span className="mono letter__role">{CURATOR.role}</span>
          </p>
          <img className="letter__pen" src={picture("letter/pen.webp")} alt="" />
        </footer>

        <p className="letter__small">
          This is a non-commercial fan project. Pokémon and all related properties are trademarks of
          Nintendo, Game Freak, and Creatures Inc. No affiliation is implied.
        </p>
      </article>

      <StaffWall />

      <section className="reply">
        <img className="reply__envelope" src={picture("letter/envelope.webp")} alt="" />
        <div>
          <p>
            Corrections are welcome and so is argument. If a placard has the botany wrong, if a
            citation is attached to the wrong game, or if you know the paper that settles something
            this collection has left open, the curator would rather hear it than not.
          </p>
          <div className="reply__address">
            {/* The link and the address, side by side rather than one or the
                other. A bare mailto: does nothing visible for the many visitors
                whose browser has no mail client wired to it, and they are given
                no clue why. So the address is printed as selectable text beside
                the link, which is a convenience for people it works for and never
                the only way through. */}
            {CURATOR.email ? (
              <>
                <a href={`mailto:${CURATOR.email}`} className="contact-button contact-button--primary">
                  Write to the curator
                </a>
                <span className="mono">{CURATOR.email}</span>
              </>
            ) : (
              <>
                <span className="contact-button" aria-disabled="true" style={{ color: "var(--ink-soft)", cursor: "default" }}>
                  Write to the curator
                </span>
                <span className="mono">address coming soon</span>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
