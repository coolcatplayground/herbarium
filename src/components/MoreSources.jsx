import DoiLink from "./DoiLink";

// What a case's animation says beyond the case's own paper, and where to look it up.
export default function MoreSources({ of: sources }) {
  return (
    <div className="case-sources">
      <p>Also behind the animation</p>
      <ul>
        {sources.map((s) => (
          <li key={s.doi}>
            {s.says}
            <span className="mono">
              {s.who} &middot; {s.year} &middot; {s.journal}&ensp;<DoiLink doi={s.doi} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
