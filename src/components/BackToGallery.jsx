import { Link } from "react-router-dom";

// The way back to the place on the wall a visitor left, not to its beginning.
// `short` drops to one word on a phone, where it shares its line.
export default function BackToGallery({ className = "", style, short }) {
  return (
    <Link to="/" state={{ back: true }} className={className} style={style} aria-label={short ? "Back to the gallery" : undefined}>
      &larr; {short ? (
        <>
          <span className="on-wide">Back to the gallery</span>
          <span className="on-phone">Gallery</span>
        </>
      ) : (
        "Back to the gallery"
      )}
    </Link>
  );
}
