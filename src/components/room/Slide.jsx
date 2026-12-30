// An old glass slide with a paper label. What was found lies in its ring; until then the label
// only says whose it will be.
const painted = (f) => `${import.meta.env.BASE_URL}${f}`;

export default function Slide({ insect, who, found, here, ring, large }) {
  return (
    <figure className="slide" data-found={found || undefined} data-here={here || undefined} data-large={large || undefined}>
      <span className="slide__ring" ref={ring}>{found && <img src={painted(`room/found-${who}.webp`)} alt="" />}</span>
      <img className="slide__glass" src={painted("room/slide.webp")} alt="" width="1016" height="252" />
      <figcaption>
        <strong>{insect.name}</strong>
        <span>{found ? insect.way : "not looked at yet"}</span>
      </figcaption>
    </figure>
  );
}
