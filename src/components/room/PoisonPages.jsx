import { onSpriteError, thumbUrl } from "../../api/pokeapi";
import { SOURCES, WAYS } from "../../data/poisonStory";
import { STRATEGIES } from "../../data/poisonWays";
import DoiLink from "../DoiLink";
import MoreSources from "../MoreSources";

function SpeciesChip({ name, pokemonName, spriteIds }) {
  const id = spriteIds[pokemonName];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", width: "64px" }}>
      {id ? (
        <img src={thumbUrl(id)} alt={name} width={48} height={48} style={{ objectFit: "contain" }} onError={onSpriteError} />
      ) : (
        <div style={{ width: 48, height: 48 }} />
      )}
      <span className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)", textAlign: "center" }}>{name}</span>
    </div>
  );
}

function CohabitatPanel({ cohabitat, spriteIds }) {
  if (!cohabitat) return null;

  if (!cohabitat.location) {
    // No verified shared route — say so plainly instead of implying one.
    return (
      <div className="case-example__note" style={{ marginTop: "12px", padding: "12px 14px", background: "var(--paper)", borderRadius: "10px", border: "1px dashed var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "4px" }}>In-Game Distribution</p>
        <p style={{ fontSize: "0.88rem", color: "var(--ink-soft)", margin: 0 }}>{cohabitat.note}</p>
      </div>
    );
  }

  return (
    <div className="case-example__note" style={{ marginTop: "12px", padding: "14px 16px", background: "var(--paper)", borderRadius: "10px", border: "1px solid var(--paper-shadow)" }}>
      <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "8px" }}>
        In-Game Distribution &mdash; {cohabitat.location} <span style={{ color: "var(--ink-soft)", fontWeight: 400 }}>({cohabitat.games})</span>
      </p>
      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "8px" }}>
        {cohabitat.companions.map((n) => (
          <SpeciesChip key={n} name={n[0].toUpperCase() + n.slice(1)} pokemonName={n} spriteIds={spriteIds} />
        ))}
      </div>
      <p style={{ fontSize: "0.88rem", color: "var(--ink-soft)", margin: 0 }}>{cohabitat.note}</p>
    </div>
  );
}

// One paper, with the way to it.
function Paper({ paper }) {
  if (!paper) return <p className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", margin: 0 }}>Loading citation&hellip;</p>;
  return (
    <div className="paper-entry">
      <p style={{ margin: "0 0 4px", fontWeight: 600, fontSize: "0.95rem" }}>{paper.title}</p>
      <p className="mono" style={{ fontSize: "0.74rem", color: "var(--ink-soft)", margin: "0 0 4px" }}>
        {[paper.authors, paper.year, paper.journal].filter(Boolean).join(" \u00b7 ")}
      </p>
      <p style={{ margin: 0 }}>
        <DoiLink doi={paper.doi} />{" "}
        <a href={paper.link} target="_blank" rel="noreferrer" className="mono paper-entry__link">Read the paper &#8599;</a>
      </p>
    </div>
  );
}

// The texts of Case 03, as the pages of its file (Desk.jsx). Every word of them stood on the
// page of the Grafting Bench before; only where they stand is new.
export default function poisonPages({ summary, journal, manuscripts, spriteIds }) {
  return [
    {
      key: "study", name: "The study", short: "Study", title: "What this case is about",
      body: (
        <>
          <div className="case-summary">
            {summary.map((s) => (
              <p key={s.tag}><span className="eyebrow">{s.tag}</span>{s.text}</p>
            ))}
          </div>
          <div className="case-journal">
            <p className="eyebrow">From the Field Journal</p>
            <p>{journal}</p>
          </div>
        </>
      ),
    },
    {
      key: "ways", name: "Three ways", short: "Ways", title: "Three Real Answers to One Problem",
      body: (
        <>
          <p>
            A pollinator or herbivore that regularly encounters a toxic plant has to survive it somehow.
            Real biology has independently found (at least) three different working answers.
          </p>
          {STRATEGIES.map((s) => (
            <section key={s.key} className="file-way">
              <header>
                <img src={`${import.meta.env.BASE_URL}poison/${WAYS[s.key].animal}-small.webp`} alt="" width="108" height="72" />
                <div>
                  <h3>{s.label}</h3>
                  <p>{WAYS[s.key].name}. {s.tagline}.</p>
                </div>
              </header>
              <div className="file-way__text">
                {s.summary.map((t) => (
                  <p key={t.tag}><span className="eyebrow">{t.tag}</span>{t.text}</p>
                ))}
              </div>
            </section>
          ))}
        </>
      ),
    },
    {
      key: "games", name: "In the games", short: "Games", title: "Who Might Actually Use This",
      body: (
        <div className="file-games">
          {STRATEGIES.flatMap((s) => s.examples.map((ex) => (
            <div key={ex.name} className="case-example">
              <SpeciesChip name={ex.name} pokemonName={ex.pokemonName} spriteIds={spriteIds} />
              <div>
                <p style={{ fontWeight: 700, margin: "0 0 4px" }}>{ex.name} <span className="mono" style={{ fontWeight: 400, fontSize: "0.74rem", color: "var(--specimen-red)" }}>{s.label}</span></p>
                <p style={{ margin: 0 }}>{ex.rationale}</p>
                <CohabitatPanel cohabitat={ex.cohabitat} spriteIds={spriteIds} />
              </div>
            </div>
          )))}
        </div>
      ),
    },
    {
      key: "papers", name: "Papers", short: "Papers", title: "Where All This Comes From",
      body: (
        <>
          {STRATEGIES.map((s) => (
            <div key={s.key} className="file-paper">
              <p className="eyebrow">{s.label}</p>
              <Paper paper={manuscripts[s.manuscriptId]} />
            </div>
          ))}
          <MoreSources of={SOURCES} />
        </>
      ),
    },
  ];
}
