import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import BackToGallery from "../components/BackToGallery";
import NotebookPlace from "../components/NotebookPlace";
import Picture from "../components/Picture";
import Postmark from "../components/Postmark";
import RoomBackdrop from "../components/RoomBackdrop";
import { SPECIMENS } from "../data/collection";
import { habitatSet } from "../data/light";
import { INK } from "../data/marks";
import { countStamps, dayInWords, isKept, startNewNotebook, useNotebook } from "../data/notebook";
import { addressOf, clueFor, findOpening, openings, shelveSpecimens, tally } from "../data/notebookLeaves";
import { getSpecimenNote } from "../data/specimenNote";
import { MEOWS, WAITING } from "../data/meows";
import { SECURITY, STAFF } from "../data/staff";
import { forgetCats, hasMet, overheard, useStrolls, waiting } from "../data/strolls";
import useDocumentTitle from "../hooks/useDocumentTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import useNotebookFiles from "../hooks/useNotebookFiles";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const share = (found, held) => ({ "--done": `${(found / held) * 100}%` });

// The place somebody opened a specimen from, and how high it stood on their
// screen, so that Back puts the same place under their thumb again.
let leftAt = null;

/* ---- what is written on the pages ---- */

function Welcome({ seen, notebook }) {
  const count = countStamps(seen);
  const days = Object.values(seen).sort();
  // One they have not met, drawn when the page is opened and not again.
  const [draw] = useState(() => Math.random());
  const missing = SPECIMENS.filter((s) => !Object.hasOwn(seen, s.name));
  const stranger = missing[Math.floor(draw * missing.length)];
  const [asking, setAsking] = useState(false);
  return (
    <div className="welcome">
      <Link to="/about?staff=claude" className="lender" title="Claude Code, carpenter, front desk">
        <img src={painted("staff/claude-face.webp")} alt="" width="144" height="144" />
        <span className="eyebrow">Lent at the front desk</span>
      </Link>
      <h2 tabIndex={-1}>Visitor&rsquo;s Notebook</h2>
      <p>
        Stop at a specimen for a moment and it leaves its stamp in here, with the day you met. Every habitat has a leaf,
        and every specimen has a place on it. Where a place is still empty, the curator has pencilled in a clue: the real
        plant to look for.
      </p>
      <p className="tally" style={share(count, SPECIMENS.length)}>
        <strong>{count}</strong> of {SPECIMENS.length} stamped
      </p>
      {days.length > 0 && <p className="aside">Begun on {dayInWords(days[0])}.</p>}
      {stranger && (
        <Link to={`/specimen/${stranger.name}`} className="paper-button">
          {count ? "Show me one I have not met" : "Show me my first specimen"}
        </Link>
      )}
      <div className="welcome__foot">
        <p className="aside">
          {notebook.kept
            ? "It is kept in this browser and nowhere else. Nobody can read it but you, and another phone or computer has a notebook of its own."
            : "This browser does not let a page keep anything, so the notebook will be empty again next time."}
        </p>
        {count > 0 &&
          (asking ? (
            <p className="aside" role="group" aria-label="Start a new notebook?">
              This clears {count === 1 ? "its one stamp" : `all ${count} stamps`} and what the cats have said, for good.{" "}
              <button type="button" className="quiet-button" onClick={() => setAsking(false)}>
                Keep them
              </button>{" "}
              <button
                type="button"
                className="quiet-button quiet-button--red"
                onClick={() => {
                  setAsking(false);
                  startNewNotebook();
                  forgetCats();
                }}
              >
                Clear them
              </button>
            </p>
          ) : (
            <button type="button" className="quiet-button" onClick={() => setAsking(true)}>
              Start a new notebook
            </button>
          ))}
      </div>
    </div>
  );
}

const CATS = [SECURITY, ...STAFF];
const metSoFar = (strolls) => CATS.filter((c) => hasMet(strolls, c.id)).length;
const pointer = () => window.matchMedia("(hover: hover)").matches;

// The cats, who are met and not stamped. Whoever has not come by yet is only a shape,
// with a clue in pencil like the specimens.
function Cats({ who, onAsk }) {
  const strolls = useStrolls();
  const shared = overheard("all", strolls.said, pointer());
  return (
    <div className="cats">
      <p className="eyebrow">No stamps for these</p>
      <h2 tabIndex={-1}>The Cats</h2>
      <p>
        They are met, not collected: now and then one of them turns up in a room where it has no business. What it says
        goes in here.
      </p>
      <ul className="cats__met">
        {CATS.map(({ id, name, clue }) => {
          const { held, lines } = overheard(id, strolls.said);
          const known = hasMet(strolls, id);
          return (
            <li key={id}>
              <button type="button" className="cats__one" data-cat={id} data-met={known || undefined} aria-pressed={who === id} onClick={() => onAsk(id)}>
                <span className="cats__photo">
                  <img src={painted(`staff/visit/${id}-shut.webp`)} alt="" width="512" height="512" />
                </span>
                <strong>{known ? name : "Not met yet"}</strong>
                {known ? <span className="mono cats__count">{lines.length} of {held} lines</span> : <span className="cats__clue">{clue}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="quiet-button cats__all" aria-pressed={who === "all"} onClick={() => onAsk("all")}>
        What any of the four may say <span className="mono">{shared.lines.length} of {shared.held}</span>
      </button>
    </div>
  );
}

const FEW = 11; // so many lines go on a page before somebody asks for the rest
const COUNTED = ["", "one", "two", "three", "four"];
function clueTo(who, said) {
  const rest = waiting(who, said, pointer()).slice(0, 3).map(([at, n]) => `${COUNTED[n] ?? "several"} ${WAITING[at]}`);
  if (rest.length) return `Still to hear: ${rest.join(", ")}.`;
  const { held, lines } = overheard(who, said, pointer());
  return lines.length === held ? "That is everything. From here on they repeat themselves." : null;
}
function Overheard({ who }) {
  const strolls = useStrolls();
  const [whole, setWhole] = useState(false);
  const cat = CATS.find((c) => c.id === who);
  const known = !cat || hasMet(strolls, who);
  const day = strolls.met[who];
  const { held, lines } = overheard(who, strolls.said, pointer());
  const clue = known && clueTo(who, strolls.said);
  const shown = whole ? lines : lines.slice(0, FEW);
  return (
    <div className="overheard">
      <p className="eyebrow">Overheard</p>
      <h3>{cat ? (known ? cat.name : "Somebody you have not met") : "Any of the four"}</h3>
      {known && (
        <p className="tally" style={share(lines.length, held)}>
          <strong>{lines.length}</strong> of {held} {cat ? "lines of its own" : "lines"}
          {day && <span className="aside">met on {dayInWords(day)}</span>}
        </p>
      )}
      {lines.length ? (
        <ol>
          {shown.map((l) => (
            <li key={l.id}>
              <q>{cat ? MEOWS[who].sound : "Meow~"}</q> ({l.text})
            </li>
          ))}
        </ol>
      ) : (
        <p>
          {known ? "Nothing yet." : cat.clue} Stay in a room for a minute or two and somebody may come by. Put a hand on
          them, and they say more.
        </p>
      )}
      {lines.length > FEW && (
        <button type="button" className="quiet-button" onClick={() => setWhole((w) => !w)}>
          {whole ? "Only the latest" : `And ${lines.length - FEW} more`}
        </button>
      )}
      {clue && <p className="overheard__clue">{clue}</p>}
    </div>
  );
}

function Contents({ shelves, seen, hop }) {
  const met = metSoFar(useStrolls());
  return (
    <div className="contents">
      <h3 className="eyebrow">Contents</h3>
      <ol>
        {shelves.map(({ habitat, specimens }) => {
          const { found, held, complete } = tally(specimens, seen);
          return (
            <li key={habitat.key}>
              <Link
                {...hop({ kind: "habitat", id: habitat.slug })}
                className="contents__row"
                data-begun={found > 0 || undefined}
                style={{ "--dye": INK[habitat.key], ...share(found, held) }}
              >
                <Postmark habitat={habitat.key} small />
                <span className="contents__name">{habitat.name}</span>
                <span className="contents__count mono">
                  {found} of {held}
                </span>
                {complete && <img src={painted("letter/seal.webp")} alt="complete" width="22" height="23" />}
              </Link>
            </li>
          );
        })}
        <li>
          <Link {...hop({ kind: "cats", id: "the-cats" })} className="contents__row" data-begun={met > 0 || undefined} style={{ "--dye": "#6b5a48", ...share(met, CATS.length) }}>
            <img className="contents__paw" src={painted("letter/paw.webp")} alt="" width="215" height="220" />
            <span className="contents__name">The cats</span>
            <span className="contents__count mono">
              {met} of {CATS.length}
            </span>
          </Link>
        </li>
      </ol>
    </div>
  );
}

function Introduction({ habitat, specimens, seen }) {
  const { found, held, complete, last } = tally(specimens, seen);
  return (
    <div className="chapter">
      <p className="eyebrow">{habitat.topic}</p>
      <h2 tabIndex={-1}>{habitat.name}</h2>
      <div className="chapter__view">
        <Link to={`/habitat/${habitat.slug}`} tabIndex={-1} aria-hidden="true">
          <Picture src={painted(habitat.image)} light={habitatSet(habitat.image, import.meta.env.BASE_URL)} sizes="(max-width: 700px) calc(100vw - 90px), 420px" alt="" decoding="async" />
        </Link>
        <img className="chapter__tape" src={painted("notebook/tape.webp")} alt="" width="320" height="65" />
        {complete && <img className="chapter__seal" src={painted("letter/seal.webp")} alt="Sealed: this leaf is complete" width="245" height="260" />}
      </div>
      <div className="chapter__foot">
        <p className="tally" style={{ "--dye": INK[habitat.key], ...share(found, held) }}>
          <strong>{found}</strong> of {held} stamped
        </p>
        <p className="aside">
          {complete ? `Complete since ${dayInWords(last)}.` : found ? `The latest on ${dayInWords(last)}.` : "Nothing here yet. The clues say which plants to look for."}
        </p>
        <Link to={`/habitat/${habitat.slug}`} className="paper-button">Visit the room</Link>
        {found > 0 && <Postmark habitat={habitat.key} />}
      </div>
    </div>
  );
}

// A room of three gets three large stamps, and a crowded one small ones.
const across = (n) => (n <= 4 ? 2 : n <= 9 ? 3 : 4);

function Stamps({ habitat, held, specimens, seen, notes, turning, wait, head, from = 0 }) {
  return (
    <div className="places-page">
      {head && <p className="places-page__head aside">{head}</p>}
      <ul className="places" data-held={held > 10 ? "many" : "few"} style={{ "--across": across(held) }}>
        {specimens.map((s, i) => (
          <li key={s.name}>
            <NotebookPlace
              specimen={s}
              habitat={habitat.key}
              day={seen[s.name]}
              clue={clueFor(getSpecimenNote(s.name, s.id, notes))}
              at={from + i}
              turning={turning}
              wait={wait}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function LastWords({ seen }) {
  const left = SPECIMENS.length - countStamps(seen);
  return (
    <div className="last">
      <p className="eyebrow">The last page</p>
      <h2 tabIndex={-1}>{left ? "Not quite yet" : "All of them"}</h2>
      {left ? (
        <p>
          The certificate opposite is already written. It is waiting for {left === 1 ? "one more specimen" : `${left} more specimens`}, and
          for security, who signs last and never early.
        </p>
      ) : (
        <p>
          Every specimen in the collection, met in person. The curator is delighted, and security woke up for the occasion,
          signed, and went back to sleep.
        </p>
      )}
      <img className="last__sprig" src={painted("letter/sprig.webp")} alt="" width="378" height="413" />
    </div>
  );
}

function Certificate({ seen }) {
  const { found, held, complete, first, last } = tally(SPECIMENS, seen);
  return (
    <div className="certificate" data-signed={complete || undefined}>
      <p className="certificate__house">CC Herbarium</p>
      <h3>Certificate of Having Looked Properly</h3>
      <p>
        This is to certify that the bearer of this notebook has stopped at every one of the {held} specimens held here, in
        all eighteen habitats
        {complete ? (first === last ? `, on ${dayInWords(last)}` : `, between ${dayInWords(first)} and ${dayInWords(last)}`) : ""}.
      </p>
      <div className="certificate__signed">
        <p>
          <span className="certificate__hand">CC</span>
          <span className="aside">The curator</span>
        </p>
        <p>
          {complete ? <img src={painted("letter/paw.webp")} alt="A paw print" width="215" height="220" /> : <span className="certificate__line" />}
          <span className="aside">Security (a cat)</span>
        </p>
      </div>
      {/* The inspector's word on it, as it stamps everything it checks. */}
      <div className="certificate__foot">
        <p className="verdict" data-ready={complete || undefined}>
          <b>{complete ? "Ready" : "Not ready"}</b>
          <span className="aside">{complete ? "Inspected by Codex" : `${found} of ${held}, says Codex`}</span>
        </p>
        {complete && <img className="certificate__seal" src={painted("letter/seal.webp")} alt="The herbarium's green wax seal" width="245" height="260" />}
      </div>
    </div>
  );
}

/* ---- the notebook they are written in ---- */

export default function Notebook() {
  const files = useNotebookFiles();
  const { seen } = useNotebook();
  const wide = useMediaQuery("(min-width: 1060px)");
  const [params] = useSearchParams();
  const location = useLocation();
  const how = useNavigationType();
  const navigate = useNavigate();

  const shelves = useMemo(() => files && shelveSpecimens(files.overrides), [files]);
  const all = useMemo(() => shelves && openings(shelves, wide), [shelves, wide]);
  const at = all ? findOpening(all, params.get("leaf"), params.get("sheet")) : -1;
  const opening = all?.[at];
  useDocumentTitle(opening?.habitat ? `${opening.habitat.name}, in the Visitor\u2019s Notebook` : "Visitor\u2019s Notebook");

  // The leaf in the air. The address says which opening lies on the table; when it
  // changes, the pages between the two are turned over in one go.
  const [shown, setShown] = useState(null);
  const [turn, setTurn] = useState(null);
  if (opening && shown !== opening.id) {
    const from = all.findIndex((o) => o.id === shown);
    setShown(opening.id);
    setTurn(from < 0 || calm() || document.hidden ? null : { all, from, to: at, n: (turn?.n ?? 0) + 1 });
  }
  const turning = turn?.all === all ? turn : null;
  useEffect(() => {
    if (!turn) return undefined;
    // In case nobody was painting, and the animation never said it was done.
    const timer = setTimeout(() => setTurn(null), 1300);
    return () => clearTimeout(timer);
  }, [turn]);

  // Opening a leaf from the contents is a step, and Back closes it again. Leafing
  // on from there is not one, or Back would have to turn every page once more.
  const hop = (to) => ({
    to: { pathname: "/notebook", search: addressOf(to) },
    ...(opening.kind === "contents" ? { state: { fromContents: true } } : { replace: true, state: location.state }),
  });
  // Going back to the contents they came from is that same step, undone.
  const canClose = location.state?.fromContents === true;
  function leafTo(opened) {
    if (!opened) return;
    if (opened.kind === "contents" && canClose) return void navigate(-1);
    const { to, ...options } = hop(opened);
    navigate(to, options);
  }
  function toContents(e) {
    if (!canClose || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(-1);
  }

  const table = useRef(null);
  const before = useRef(null);
  useLayoutEffect(() => {
    if (!opening) return;
    const first = before.current === null;
    before.current = opening.id;
    if (first) {
      const place = how === "POP" && leftAt && table.current.querySelector(`[data-place="${CSS.escape(leftAt.name)}"]`);
      if (!place) return;
      const { top } = leftAt;
      const put = () => window.scrollTo({ top: place.getBoundingClientRect().top + window.scrollY - top, behavior: "instant" });
      put();
      // A browser going Back also restores a distance of its own, a moment later.
      requestAnimationFrame(put);
      place.focus({ preventScroll: true });
      return;
    }
    // A long page on a phone was left at its foot, and the next begins at its head.
    if (table.current.getBoundingClientRect().top < 0 && !window.matchMedia("(min-width: 1060px)").matches) table.current.scrollIntoView({ block: "start", behavior: "instant" });
    // Whoever pressed something that has gone over with the page is put down at the
    // top of the new one.
    if (document.activeElement === document.body) table.current.querySelector(".album__spread > .leaf h2")?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening?.id]);

  useEffect(() => {
    if (!all) return undefined;
    const onKey = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.target.closest?.("input, textarea, select, dialog, .map")) return;
      if (!all[at + step]) return;
      e.preventDefault();
      leafTo(all[at + step]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // A finger across the page turns it. Not from the very edge, which belongs to
  // the browser's own way back.
  const finger = useRef(null);
  const touch = {
    onTouchStart(e) {
      const { clientX: x, clientY: y } = e.touches[0];
      finger.current = e.touches.length > 1 || x < 26 || x > window.innerWidth - 26 ? null : { x, y, when: e.timeStamp };
    },
    onTouchEnd(e) {
      const from = finger.current;
      finger.current = null;
      if (!from) return;
      const x = e.changedTouches[0].clientX - from.x;
      const y = e.changedTouches[0].clientY - from.y;
      if (Math.abs(x) > 56 && Math.abs(x) > 2 * Math.abs(y) && e.timeStamp - from.when < 700) leafTo(all[at + (x < 0 ? 1 : -1)]);
    },
  };
  function onOpen(e) {
    const place = e.target.closest("[data-place]");
    leftAt = place ? { name: place.dataset.place, top: place.getBoundingClientRect().top } : null;
  }

  // Whose words are on the page of the cats: the one asked for, or whoever spoke last.
  const { said } = useStrolls();
  const [asked, setAsked] = useState(null);
  const latest = said.findLast((id) => !id.startsWith("all/"))?.split("/")[0];
  const who = asked ?? (latest === "patrol" ? SECURITY.id : latest) ?? (said.length ? "all" : SECURITY.id);

  function ask(cat) {
    setAsked(cat);
    // on a phone its words are further down the same page
    if (!wide) requestAnimationFrame(() => table.current?.querySelector(".overheard")?.scrollIntoView({ block: "start", behavior: calm() ? "instant" : "smooth" }));
  }

  // The two pages of an opening. On a phone they are one, the right under the left.
  const stamps = (o, page, extra) => (
    <Stamps habitat={o.habitat} held={o.specimens.length} specimens={page} seen={seen} notes={files.notes} wait={turning ? 900 : 350} {...extra} />
  );
  const left = (o, inTheAir) => {
    if (o.kind === "contents") return <Welcome seen={seen} notebook={{ kept: isKept() }} />;
    if (o.kind === "cats") return <Cats who={who} onAsk={ask} />;
    if (o.kind === "last") return <LastWords seen={seen} />;
    if (o.sheet > 1) return stamps(o, o.pages[0], { turning: inTheAir, head: `${o.habitat.name}, continued` });
    return <Introduction habitat={o.habitat} specimens={o.specimens} seen={seen} />;
  };
  const right = (o, inTheAir) => {
    if (o.kind === "contents") return <Contents shelves={shelves} seen={seen} hop={hop} />;
    if (o.kind === "cats") return <Overheard key={who} who={who} />;
    if (o.kind === "last") return <Certificate seen={seen} />;
    if (o.sheet > 1) return stamps(o, o.pages[1], { turning: inTheAir, from: o.pages[0].length });
    return stamps(o, o.pages[0], { turning: inTheAir });
  };

  const was = turning && all[turning.from];
  const back = Boolean(turning) && turning.to < turning.from;
  const name = (o) => (o !== opening && o.habitat && o.habitat === opening.habitat ? (o.sheet > opening.sheet ? "Overleaf" : "The leaf before") : o.kind === "contents" ? "Contents" : o.kind === "cats" ? "The cats" : o.kind === "last" ? "The last page" : o.sheet > 1 ? `${o.habitat.name}, continued` : o.habitat.name);
  const step = (o, isBack) => {
    const side = isBack ? "step-bar__end step-bar__end--back" : "step-bar__end";
    const arrow = (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={isBack ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
      </svg>
    );
    if (!o) return <span className={side} aria-hidden="true">{arrow}</span>;
    return (
      <Link {...hop(o)} onClick={o.kind === "contents" ? toContents : undefined} rel={isBack ? "prev" : "next"} className={side} aria-label={`${isBack ? "Back to" : "On to"} ${name(o)}`}>
        {arrow}
        <span className="step-bar__name">{name(o)}</span>
      </Link>
    );
  };
  const bar = (label) => (
    <nav className="step-bar mono" aria-label={label}>
      {step(all[at - 1], true)}
      <span className="step-bar__count">{opening.kind === "habitat" ? `leaf ${opening.number} of ${shelves.length}` : name(opening)}</span>
      {step(all[at + 1])}
    </nav>
  );

  return (
    <div className="container notebook-page">
      {/* The front garden: the notebook is lent at the door and read outside. */}
      <RoomBackdrop image="rooms/front-garden.webp" focus="100%" />
      {opening ? (
        <div className="table" ref={table} onClick={onOpen} {...touch}>
          <div className="sheet-top">
            {opening.kind === "contents" ? (
              <BackToGallery short className="mono room-tag" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", textDecoration: "none" }} />
            ) : (
              <Link
                to="/notebook"
                replace
                onClick={toContents}
                className="mono room-tag"
                style={{ fontSize: "0.8rem", color: "var(--ink-soft)", textDecoration: "none" }}
              >
                <span aria-hidden="true">&larr;</span> Contents
              </Link>
            )}
            {bar("Through the notebook")}
          </div>
          <p className="sr-only" role="status">{name(opening)}</p>

          <div className="album" data-flat={wide || undefined} style={{ backgroundImage: `url(${painted("notebook/leather.webp")})` }}>
            {["tl", "tr", "bl", "br"].map((c) => (
              <img key={c} className="album__corner" data-corner={c} src={painted("notebook/corner.webp")} alt="" width="150" height="157" />
            ))}
            <img className="album__ribbon" src={painted("notebook/ribbon.webp")} alt="" width="84" height="286" />
            {wide ? (
              // The opening is on the table from the first moment. While a leaf is in
              // the air, the page it has not reached yet still shows the old one.
              <div className="album__spread">
                <div className="leaf leaf--left" key={`left-${opening.id}`}>{left(opening)}</div>
                <div className="leaf leaf--right" key={`right-${opening.id}`}>{right(opening)}</div>
                {turning && (
                  <Fragment key={turning.n}>
                    <div className={`leaf leaf--${back ? "right" : "left"} album__old`} aria-hidden="true" inert>
                      {back ? right(was, true) : left(was, true)}
                    </div>
                    <div
                      className="album__turning"
                      data-back={back || undefined}
                      aria-hidden="true"
                      inert
                      onAnimationEnd={(e) => e.target === e.currentTarget && setTurn(null)}
                    >
                      <div className="leaf leaf--right">{right(back ? opening : was, true)}</div>
                      <div className="leaf leaf--left">{left(back ? was : opening, true)}</div>
                    </div>
                  </Fragment>
                )}
              </div>
            ) : (
              <div className="album__spread">
                <div className="leaf" key={opening.id}>
                  {left(opening)}
                  {right(opening)}
                </div>
                {turning && (
                  <div
                    key={turning.n}
                    className="album__turning"
                    data-back={back || undefined}
                    aria-hidden="true"
                    inert
                    onAnimationEnd={(e) => e.target === e.currentTarget && setTurn(null)}
                  >
                    <div className="leaf">
                      {left(was, true)}
                      {right(was, true)}
                    </div>
                  </div>
                )}
              </div>
            )}
            {wide && (
              <nav className="album__tabs" aria-label="Leaves">
                {shelves.map(({ habitat, specimens }, i) => {
                  const o = all.findIndex((q) => q.id === habitat.slug);
                  const { found, held, complete } = tally(specimens, seen);
                  const here = opening.habitat?.key === habitat.key;
                  return (
                    <Link
                      key={habitat.key}
                      {...hop(all[o])}
                      className="album__tab"
                      data-side={o < at && !here ? "left" : "right"}
                      data-complete={complete || undefined}
                      aria-current={here ? "page" : undefined}
                      aria-label={`${habitat.name}, ${found} of ${held}`}
                      style={{ "--n": i, "--dye": INK[habitat.key] }}
                    >
                      <Postmark habitat={habitat.key} small />
                      <span className="album__name" aria-hidden="true">{habitat.name}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>
          {!wide && <div className="sheet-foot">{bar("Through the notebook, from the foot of the page")}</div>}
        </div>
      ) : (
        <p className="mono room-tag" style={{ color: "var(--ink-soft)" }}>Opening your notebook&hellip;</p>
      )}
    </div>
  );
}
