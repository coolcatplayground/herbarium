import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dayInWords, stampSpecimen, useNotebook } from "../data/notebook";
import Postmark from "./Postmark";

// How long somebody has to stop at a specimen, in ms, before it counts. Long
// enough that leafing past does not, short enough that reading a name does.
const STAY = 1500;

// The place on a specimen's card where its stamp comes down. Nobody has to press
// anything: a visitor who stays a moment has met the specimen.
export default function StampSpot({ name, habitat }) {
  const { seen } = useNotebook();
  const day = seen[name];
  // stamped just now, while they were looking
  const [pressed, setPressed] = useState(false);

  // Time counts only while the page can be seen: a tab opened behind this one
  // has been opened, not visited.
  useEffect(() => {
    if (day) return undefined;
    let left = STAY;
    let since = 0;
    let timer = 0;
    const go = () => {
      if (document.hidden || timer) return;
      since = performance.now();
      timer = setTimeout(() => stampSpecimen(name) && setPressed(true), left);
    };
    const wait = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      left -= performance.now() - since;
    };
    const onVisibility = () => (document.hidden ? wait() : go());
    go();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      wait();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [day, name]);

  return (
    <div className="spot" data-stamped={day ? "yes" : "no"} data-pressed={pressed || undefined} style={{ "--stay": `${STAY}ms` }}>
      <p className="spot__words mono" role="status">
        {day ? (
          <Link to={`/notebook?leaf=${habitat.slug}`}>
            <span>In your notebook</span> <span className="spot__day">{dayInWords(day, true)}</span>
          </Link>
        ) : (
          <span className="spot__empty">Stay a moment for its stamp</span>
        )}
      </p>
      <span className="spot__ring" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="29.5" />
          <circle className="spot__wait" cx="32" cy="32" r="29.5" pathLength="1" />
        </svg>
        {day && <Postmark habitat={habitat.key} />}
      </span>
    </div>
  );
}
