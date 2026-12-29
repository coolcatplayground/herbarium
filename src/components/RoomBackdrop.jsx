import Picture from "./Picture";
import RoomPeek from "./RoomPeek";
import { TALL, roomFile } from "../data/light";
import { HOME, LIVES_IN, emptied, isOut, useStrolls } from "../data/strolls";

// The room a page is standing in, and a way to clear the furniture out of it.
//
// Fixed rather than scrolled: the hall does not slide away when you look down
// at a specimen sheet, any more than a real room would. It sits behind
// everything and the page's own surfaces — placards, plate frames, tags —
// carry the contrast, so nothing is ever read against a bookcase.
//
// Pages opt in. Every page has a painted room today, but a backdrop that
// appeared somewhere by accident would look like a bug rather than a choice.
//
// `focus` is for a phone, which sees a quarter of the painting's width: how far
// along it to stand, so that a visitor meets the sunset and not a table leg. It is
// sent only that part (see data/light.js, which has to list the same focus).
//
// Where one of the cats is painted at work and is out just now, it is the same room with
// an empty chair.
export default function RoomBackdrop({ image: painting, focus = "50%" }) {
  const { trip } = useStrolls();
  const cat = LIVES_IN[painting];
  const image = cat && isOut(trip, cat) && trip.room !== HOME[cat] ? emptied(painting) : painting;

  if (!image) return null;
  const base = import.meta.env.BASE_URL;

  return (
    <>
      {/* Hidden from assistive tech: it carries atmosphere, not information,
          and the page has already said which room it is by its heading. */}
      <div className="room" aria-hidden="true" style={{ "--focus": focus }}>
        <Picture
          src={`${base}${image}`}
          light={[
            { srcSet: `${base}${roomFile(image, focus)}`, media: `(max-aspect-ratio: ${TALL * 100}/100)` },
            { srcSet: `${base}${roomFile(image)}` },
          ]}
          alt=""
        />
      </div>

      <RoomPeek />
    </>
  );
}
