import { INK, MARKS } from "../data/marks";

// A habitat's ink stamp. The picture is only a mask and the ink is a colour, so
// one engraving serves on paper, on a tab and on a map. `small` is the bolder cut
// for anything under about 40 pixels.
export default function Postmark({ habitat, small = false, className = "", style }) {
  const image = `url(${import.meta.env.BASE_URL}notebook/marks/${small ? "small" : habitat}.webp)`;
  return (
    <span
      className={`postmark${small ? " postmark--small" : ""}${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      style={{
        "--dye": INK[habitat],
        WebkitMaskImage: image,
        maskImage: image,
        ...(small && { "--along": `${(MARKS.indexOf(habitat) / (MARKS.length - 1)) * 100}%` }),
        ...style,
      }}
    />
  );
}
