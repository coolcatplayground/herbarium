import { Link } from "react-router-dom";
import { onSpriteError, thumbUrl } from "../../api/pokeapi";
import { specimenName } from "../../data/specimenName";
import DoiLink from "../DoiLink";

// What the pages of the case files have in common.

export function SpeciesChip({ name, pokemonName, spriteIds }) {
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

// One paper, with the way to it.
export function Paper({ paper }) {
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
// Several of them, each under what it is there for: [[name, id], ...]
export function Papers({ of, manuscripts }) {
  return of.map(([name, id]) => (
    <div key={id} className="file-paper">
      <p className="eyebrow">{name}</p>
      <Paper paper={manuscripts[id]} />
    </div>
  ));
}

// Short texts beside each other, each with a word over it.
export function Notes({ of }) {
  return (
    <div className="case-summary">
      {of.map(([tag, text]) => (
        <p key={tag}><span className="eyebrow">{tag}</span>{text}</p>
      ))}
    </div>
  );
}

// The first page of every file: what the case is about, and the journal.
export function Study({ summary, specimen, children }) {
  return (
    <>
      <Notes of={summary.map((s) => [s.tag, s.text])} />
      {specimen && (
        <p className="file-page__link">
          <Link to={`/specimen/${specimen}`} className="mono">&rarr; see {specimenName(specimen)}&rsquo;s full field note</Link>
        </p>
      )}
      <div className="case-journal">
        <p className="eyebrow">From the Field Journal</p>
        <p>{children}</p>
      </div>
    </>
  );
}
