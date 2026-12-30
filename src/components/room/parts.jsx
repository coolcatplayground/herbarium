// The small drawn things of a case's room.

const GLYPHS = {
  voice: <path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5ZM15 9.2a4 4 0 0 1 0 5.6M17.4 6.8a7.4 7.4 0 0 1 0 10.4" />,
  quiet: <path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5ZM15.4 9.4l5 5.2M20.4 9.4l-5 5.2" />,
  file: <path d="M3.5 18.5v-13h6l2 2.4h9v10.6ZM3.5 10.6h17" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
};
export function Glyph({ name }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  );
}

// How far one has come: a twig, with a leaf for every step that is done.
export function Twig({ steps, at, reached, onGo }) {
  return (
    <nav className="twig" aria-label="The steps of this case">
      <ol style={{ "--at": at / (steps.length - 1) }}>
        {steps.map(([key, name], i) => (
          <li key={key} data-is={i === at ? "now" : i <= reached ? "done" : "next"}>
            <button type="button" disabled={i > reached && key !== "file"} aria-current={i === at ? "step" : undefined} onClick={() => i !== at && onGo(i)}>
              <svg viewBox="0 0 34 30" aria-hidden="true">
                <path className="twig__stalk" d="M17 28C17 24 17 21 17 18" />
                <path className="twig__leaf" d={i % 2 ? "M17 19C10 18 6 12 7 3C15 4 19 11 17 19Z" : "M17 19C24 18 28 12 27 3C19 4 15 11 17 19Z"} />
                <path className="twig__vein" d={i % 2 ? "M16.6 18C14.6 13 11.6 8.6 8.6 5" : "M17.4 18C19.4 13 22.4 8.6 25.4 5"} />
                <circle className="twig__bud" cx="17" cy="25.6" r="3.4" />
              </svg>
              <span>{name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
