import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { HABITATS } from "../data/habitatMap";
import graftingCases from "../data/graftingCases";
import { SPECIMENS } from "../data/collection";
import { countStamps, useNotebook } from "../data/notebook";

// The section names are deliberately thematic — a Reading Room and a Grafting
// Bench, not "Papers" and "Case Studies" — which reads well once you know the
// place and tells a first-time visitor nothing. Rather than flatten them into
// plainer labels, each tab opens a window onto its room when it is pointed at:
// the painting, a line on what is kept there, and the doors that lead further
// in. The poetry stays and the wayfinding still works.
//
// Glyphs are drawn on a 24x24 grid, stroke-only in currentColor, so they
// inherit the tab's color without needing two variants.
export const GLYPHS = {
  // stacked panels — the gallery of specimen cases
  specimens: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  // a branching fork — the shape of a dichotomous key
  key: "M12 20V13M12 13 6 8M12 13l6-5M6 8V4M18 8V4",
  // two stems joined into one — a graft union
  graft: "M12 20v-6M12 14 7 9V4M12 14l5-5V4M9 12h6",
  // an open book
  reading: "M12 6c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2ZM12 6v13",
  // a seedling breaking soil
  propagation: "M12 21v-8M12 13c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 13c3 0 5-2 5-5-3 0-5 2-5 5ZM5 21h14",
  // a framed scene on a wall — the habitat rooms
  exhibition: "M3 5h18v12H3zM3 17l5-5 3 3 4-4 5 4M8.5 9.5h.01",
  // the tag on a piece of evidence
  evidence: "M9 3h6l4 5v13H5V8zM12 7.6h.01M9 13h6M9 17h4",
  // a pencil over a page
  notes: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4",
  // the small-screen menu, shut and open
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
};

const HABITAT_DOORS = [...HABITATS]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((h) => ({ to: `/habitat/${h.slug}`, label: h.name, medal: `habitats/peek/${h.key}.webp` }));
const CASE_DOORS = Object.values(graftingCases).map((c) => ({
  to: `/grafting-bench?case=${c.caseKey}`,
  label: c.label,
  number: c.caseNumber,
}));

// The Determination Key deliberately isn't here. It's a finding aid, not a
// place — you reach for it while browsing specimens, so it lives beside the
// search and habitat filters in the gallery instead. The nav holds rooms.
//
// `inside` is the start of the addresses that belong to a room without being
// it: a specimen's face stands in the Gallery and a habitat in the hall, so
// their tab stays lit and nobody loses their place by walking in.
const ITEMS = [
  { to: "/", label: "Specimens", glyph: "specimens", room: "herbarium-hall", inside: "/specimen/", hint: "Browse every Grass-type specimen in the collection" },
  { to: "/exhibition", label: "Exhibition Hall", glyph: "exhibition", room: "exhibition-hall", inside: "/habitat/", hint: "Eighteen habitat rooms, with the specimens shown where they grow", doors: HABITAT_DOORS },
  { to: "/grafting-bench", label: "Grafting Bench", glyph: "graft", room: "grafting-bench", hint: "Case files pairing a specimen with real published research", doors: CASE_DOORS },
  { to: "/manuscripts", label: "Reading Room", glyph: "reading", room: "reading-room", hint: "The open-access papers behind the annotations" },
  { to: "/future-species", label: "Propagation Bench", glyph: "propagation", room: "propagation-bench", hint: "Speculative specimens grown from real botany" },
  { to: "/evidence-room", label: "Evidence Room", glyph: "evidence", room: "evidence-room", hint: "The curator\u2019s office, and a sealed box with a mystery in it" },
  // Deliberately not "Field Notes": a Field Note is the per-specimen botanical
  // reading on a specimen face, and reusing the phrase for the about page made
  // one term mean two things in the same navigation.
  { to: "/about", label: "Curator's Note", glyph: "notes", room: "curator-room", hint: "About this collection, its curator, and how it was put together" },
];

const picture = (path) => `${import.meta.env.BASE_URL}${path}`;
const windowOnto = (item) => picture(`rooms/peek/${item.room}.webp`);

function NavGlyph({ name }) {
  return (
    <svg
      className="glyph"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* pathLength lets the stylesheet draw it stroke by stroke */}
      <path d={GLYPHS[name]} pathLength="1" />
    </svg>
  );
}

// What a tab shows when it is pointed at.
function Peek({ item, lit }) {
  return (
    <div className={`peek__view${item.doors === HABITAT_DOORS ? " peek__view--wide" : ""}`} key={item.to}>
      <div className="peek__room">
        <div className="peek__pane">
          {lit && <img src={windowOnto(item)} alt="" width="640" height="360" />}
        </div>
        <p className="peek__hint">{item.hint}</p>
      </div>
      {item.doors && (
        <ul className="peek__doors">
          {item.doors.map((d) => (
            <li key={d.to}>
              <Link to={d.to} className="peek__door">
                {d.medal ? (
                  <img src={picture(d.medal)} alt="" width="34" height="34" />
                ) : (
                  <span className="peek__number mono">{d.number}</span>
                )}
                {d.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// The bar steps aside while you read down the page and comes back the moment
// you scroll up, so it is never more than a nudge away and never in the way of
// the paintings. Its state also goes on <html>, for whatever else is sticky.
function useStepAside(held) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let waiting = false;
    const look = () => {
      waiting = false;
      const y = Math.max(0, window.scrollY);
      if (y > 160 && Math.abs(y - last) < 8) return;
      setAway(y > 160 && y > last);
      last = y;
    };
    const onScroll = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(look);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const hidden = away && !held;
  useEffect(() => {
    document.documentElement.dataset.bar = hidden ? "away" : "here";
  }, [hidden]);
  return hidden;
}

export default function NavHeader() {
  const { pathname, search } = useLocation();
  const { seen } = useNotebook();
  const active = ITEMS.find((i) => i.to === pathname || (i.inside && pathname.startsWith(i.inside)))?.to;

  // On a small screen the tabs fold behind one Menu button, which opens the seven
  // rooms as pictures.
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  // On a wide one, the tab whose room is being shown. `shown` keeps the last of
  // them while the panel fades out, so it doesn't empty before it has gone.
  const [peek, setPeek] = useState(null);
  const [shown, setShown] = useState(ITEMS[0]);
  // Its picture waits for the first look; a phone never takes one.
  const [looked, setLooked] = useState(false);
  const [focused, setFocused] = useState(false);
  const away = useStepAside(open || Boolean(peek) || focused);

  const header = useRef(null);
  const list = useRef(null);
  const panel = useRef(null);
  const toggle = useRef(null);
  const tabs = useRef({});
  const timer = useRef(0);

  const show = useCallback((item) => {
    clearTimeout(timer.current);
    if (item) {
      setShown(item);
      setLooked(true);
    }
    setPeek(item?.to ?? null);
  }, []);

  // Walking through any door closes everything behind you.
  useEffect(() => {
    setOpen(false);
    show(null);
  }, [pathname, search, show]);

  useEffect(() => {
    if (!open && !peek) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      // Focus goes back to whatever opened it, or it would be left on nothing.
      if (open) toggle.current?.focus();
      else if (panel.current?.contains(document.activeElement)) tabs.current[peek]?.querySelector("a").focus();
      setOpen(false);
      show(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, peek, show]);

  // One highlight for the room you are in and a paler one for the tab you are
  // pointing at. Each is a single element that glides, rather than a background
  // switched on and off, so the eye can follow it from tab to tab.
  useLayoutEffect(() => {
    const el = list.current;
    const place = () => {
      for (const [mark, to] of [["on", active], ["over", peek]]) {
        const tab = tabs.current[to];
        if (tab) {
          el.style.setProperty(`--${mark}-x`, `${tab.offsetLeft}px`);
          el.style.setProperty(`--${mark}-w`, `${tab.offsetWidth}px`);
        }
        el.dataset[mark] = tab ? "yes" : "no";
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    // The labels change width once their own font arrives.
    document.fonts?.ready.then(place);
    // Only after it stands in the right place, or it would fly in from the left.
    const id = requestAnimationFrame(() => (el.dataset.ready = "yes"));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(id);
    };
  }, [active, peek]);

  // The panel stands under its tab, kept inside the page, and takes the size of
  // what is in it, so moving along the bar reshapes one window instead of
  // opening seven.
  useLayoutEffect(() => {
    if (!peek) return;
    const box = panel.current;
    const view = box.firstElementChild;
    const tab = tabs.current[peek];
    const { width, height } = { width: view.offsetWidth, height: view.offsetHeight };
    const home = box.offsetParent.getBoundingClientRect();
    const under = tab.getBoundingClientRect();
    const left = Math.min(Math.max(0, under.left + under.width / 2 - width / 2 - home.left), home.width - width);
    box.style.setProperty("--w", `${width}px`);
    box.style.setProperty("--h", `${height}px`);
    box.style.setProperty("--x", `${left}px`);
  }, [peek]);

  // Pictures are fetched when the pointer first comes near, not before.
  const warmed = useRef(false);
  function warm() {
    if (warmed.current) return;
    warmed.current = true;
    ITEMS.forEach((i) => (new Image().src = windowOnto(i)));
  }

  // Only a real pointer peeks. A finger means to go there, so it just goes.
  function pointAt(item, e) {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    // A short wait, so that crossing the bar on the way elsewhere opens nothing.
    timer.current = setTimeout(() => show(item), peek ? 50 : 130);
  }
  function lookAway(e) {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(null), 180);
  }

  // The down arrow opens the window from the keyboard and steps inside it.
  function onTabKey(item, e) {
    if (e.key !== "ArrowDown") return;
    e.preventDefault();
    warm();
    show(item);
    requestAnimationFrame(() => panel.current?.querySelector("a")?.focus());
  }

  return (
    <>
      <header
        ref={header}
        className="bar"
        data-away={away || undefined}
        onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
        onBlur={(e) => {
          if (header.current.contains(e.relatedTarget)) return;
          setFocused(false);
          show(null);
        }}
      >
        <div className="container bar__inner">
          <Link to="/" className="bar__mark">
            <h1>CC Herbarium</h1>
          </Link>

          <button
            ref={toggle}
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onPointerDown={() => setOpened(true)}
            onClick={() => {
              setOpened(true);
              setOpen((o) => !o);
            }}
          >
            <NavGlyph name={open ? "close" : "menu"} />
            <span>{open ? "Close" : "Menu"}</span>
          </button>

          <nav
            id="site-nav"
            aria-label="Sections"
            className="site-nav"
            data-open={open}
            onPointerEnter={warm}
            onPointerLeave={lookAway}
          >
            <ul className="site-nav__list" ref={list}>
              {ITEMS.map((item) => (
                <li
                  key={item.to}
                  ref={(el) => {
                    tabs.current[item.to] = el;
                  }}
                  onPointerEnter={(e) => pointAt(item, e)}
                >
                  <Link
                    to={item.to}
                    className="site-nav__link"
                    aria-current={item.to === pathname ? "page" : item.to === active ? "true" : undefined}
                    onKeyDown={(e) => onTabKey(item, e)}
                  >
                    {/* The room itself, for the small-screen menu, once somebody
                        opens it. Not loading="lazy": that counts a closed menu as
                        near enough, and every phone fetched all of them. */}
                    <img className="site-nav__pic" src={opened ? windowOnto(item) : undefined} alt="" width="640" height="360" />
                    <NavGlyph name={item.glyph} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
              {/* Not a room, so it has no tab on a wide screen: there it lies in
                  the corner of every page. A phone puts that corner away while
                  you read, and the menu is where people look for things. */}
              <li className="site-nav__own">
                <Link to="/notebook" className="site-nav__link" aria-current={pathname === "/notebook" ? "page" : undefined}>
                  <img className="site-nav__pic" src={opened ? picture("rooms/peek/front-garden.webp") : undefined} alt="" width="640" height="360" />
                  <img className="site-nav__book" src={opened ? picture("notebook/shut.webp") : undefined} alt="" width="186" height="300" />
                  <span>
                    Your Notebook
                    <span className="site-nav__count">{countStamps(seen)} of {SPECIMENS.length} stamped</span>
                  </span>
                </Link>
              </li>
            </ul>

            <div
              ref={panel}
              className="peek"
              data-open={peek ? "yes" : "no"}
              role="group"
              aria-label={`Inside the ${shown.label}`}
              onPointerEnter={() => clearTimeout(timer.current)}
            >
              <Peek item={shown} lit={looked} />
            </div>
          </nav>
        </div>
      </header>
      {open && <div className="nav-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
    </>
  );
}
