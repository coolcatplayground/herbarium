// A paper's DOI, printed the way a reference list prints it and linked to the
// resolver. "Read the paper" says where to click; the DOI says what the paper
// is, in the one form that finds it anywhere, so a reader can check a citation
// without trusting this site's link.
export default function DoiLink({ doi, style }) {
  if (!doi) return null;
  return (
    <a
      className="mono doi-link"
      href={`https://doi.org/${doi}`}
      target="_blank"
      rel="noreferrer"
      style={style}
    >
      doi:{doi}
    </a>
  );
}
