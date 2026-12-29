import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { SPECIMENS } from "../data/collection";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import { countStamps, useNotebook } from "../data/notebook";
import { leafOf, roomCompletedBy, shelveSpecimens } from "../data/notebookLeaves";
import { member } from "../data/staff";
import { HOME, hasMet, useStrolls } from "../data/strolls";

// How long a word about a stamp stays up, in ms.
const SAY = 7000;

// The notebook as it is carried: shut, under the map's lens in the corner of
// every page. It gives a small jump when a stamp goes in, and speaks up only when
// there is something to say: the first stamp, the last one of a habitat, and the
// last one of all. The staff do the talking, each in their own department.
export default function NotebookPocket() {
  const { pathname } = useLocation();
  const { seen } = useNotebook();
  const count = countStamps(seen);
  const [jump, setJump] = useState(0);
  const [word, setWord] = useState(null);
  const before = useRef(seen);
  // What the cats say goes into it too. After the first one a visitor has met, and only
  // then, there is a word about it, once the cat has gone.
  const strolls = useStrolls();
  const heard = strolls.said.length;
  const known = Object.keys(HOME).filter((cat) => hasMet(strolls, cat));
  const first = known.length === 1 ? known[0] : null;
  const earlier = useRef(heard);
  useEffect(() => {
    if (heard > earlier.current) setJump((n) => n + 1);
    earlier.current = heard;
  }, [heard]);
  const [began] = useState(known.length > 0);
  useEffect(() => {
    if (!first || began) return undefined;
    const clock = setInterval(() => {
      if (document.querySelector(".visit__cat")) return;
      clearInterval(clock);
      setWord({ who: "claude", to: "/notebook?leaf=the-cats", title: "That was one of the four.", text: "The cats have a page in your notebook, with what they say." });
    }, 1000);
    return () => clearInterval(clock);
  }, [first, began]);

  useEffect(() => {
    const was = before.current;
    before.current = seen;
    const added = Object.keys(seen).filter((n) => !Object.hasOwn(was, n));
    // One at a time is somebody walking round. More is another tab's notebook, or
    // none at all is a new one, and neither is news on this page.
    if (added.length !== 1 || !SPECIMENS.some((s) => s.name === added[0])) return undefined;
    setJump((n) => n + 1);
    let gone = false;
    loadHabitatOverrides().then((overrides) => {
      if (gone) return;
      const shelves = shelveSpecimens(overrides);
      const to = leafOf(added[0], shelves);
      const room = roomCompletedBy(added[0], shelves, seen);
      const total = countStamps(seen);
      if (total === SPECIMENS.length) setWord({ who: "suno", to: "/notebook?leaf=last", title: "That was the last one.", text: `All ${total}. There is a song about it, and something on the last page.` });
      else if (room) setWord({ who: "codex", to, title: "Leaf complete.", text: `${room.name}: everybody met. Nothing to correct.` });
      else if (total === 1) setWord({ who: "claude", to, title: "Your first stamp.", text: "Every specimen you stop at goes into this notebook." });
    });
    return () => {
      gone = true;
    };
  }, [seen]);

  useEffect(() => {
    if (!word) return undefined;
    const timer = setTimeout(() => setWord(null), SAY);
    return () => clearTimeout(timer);
  }, [word]);
  // It was about the page they were on.
  useEffect(() => setWord(null), [pathname]);

  // Lying open on the table, it is not in anybody's pocket.
  if (pathname === "/notebook") return null;

  return createPortal(
    <div className="pocket" data-word={word ? "yes" : "no"}>
      <Link to="/notebook" className="pocket__book" title="Your notebook" aria-label={`Your notebook: ${count} of ${SPECIMENS.length} specimens stamped`}>
        <span key={jump} className={jump ? "pocket__shut is-jumping" : "pocket__shut"}>
          <img src={`${import.meta.env.BASE_URL}notebook/shut.webp`} alt="" width="186" height="300" decoding="async" />
          {count > 0 && <span className="pocket__count" aria-hidden="true">{count}</span>}
        </span>
      </Link>
      <div role="status">
        {word && (
          <Link to={word.to} className="pocket__word">
            <img src={`${import.meta.env.BASE_URL}staff/${word.who}-face.webp`} alt={member(word.who).name} width="144" height="144" />
            <span>
              <strong>{word.title}</strong> {word.text}
            </span>
          </Link>
        )}
      </div>
    </div>,
    document.body,
  );
}
