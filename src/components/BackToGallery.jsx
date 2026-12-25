import { Link } from "react-router-dom";

// The way back to the place on the wall a visitor left, not to its beginning.
export default function BackToGallery({ className = "", style }) {
  return (
    <Link to="/" state={{ back: true }} className={className} style={style}>
      &larr; Back to the gallery
    </Link>
  );
}
