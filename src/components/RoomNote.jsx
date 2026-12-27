import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { opening } from "../data/opening";

// The room a specimen is filed in, on the specimen's own page: a small view of
// it and how its text begins. The whole text is about the room, the same for
// everybody in it and three times as long as anything about the specimen, so
// it waits to be asked for.
export default function RoomNote({ room }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const start = opening(room.description);
  const address = `/habitat/${room.slug}`;
  return (
    <div className="room-note">
      <Link className="room-note__view" to={address} tabIndex={-1} aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}habitats/card/${room.key}.webp`} alt="" loading="lazy" decoding="async" />
      </Link>
      <div className="room-note__text">
        <h4 className="room-note__title mono">About the room</h4>
        <p id={id}>{open ? room.description : start}</p>
        <div className="room-note__ways mono">
          {start.length < room.description.length && (
            <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
              {open ? "Show less" : "Read more"}
            </button>
          )}
          <Link to={address}>&rarr; Visit the room</Link>
        </div>
      </div>
    </div>
  );
}
