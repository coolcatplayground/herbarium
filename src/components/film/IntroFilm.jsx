import { useCallback, useEffect, useRef, useState } from "react";
import Picture from "../Picture";
import { slowConnection } from "../../data/connection";
import { roomFile } from "../../data/light";
import { CUTS, DURATION, LEAD, STORY, TITLE, TITLE_SHOT, TRANSCRIPT, chapterAt } from "../../data/introFilm";

// The introduction at the top of the Gallery.
//
// A video in the frame, and the title card behind it. The film plays once per
// visit, silent until somebody asks for its music, and then rests on the title
// in front of the crest with a button to play it again. Anyone who has asked
// their system for reduced motion, or their browser to save data, or is on a slow
// connection, gets the title and the button from the start and is sent nothing.
// Not every browser says how fast it is, so a film that nobody asked for and that
// keeps stopping to wait makes way for the title too.
//
// The video is asked for only when it is about to play. At rest there is no
// <video> on the page at all, so a visitor who has already seen it pays for a
// picture and three lines of type.
//
// The clock is the video's own. Nothing here keeps time: the controls read it
// and the vine moves it.

const SEEN_KEY = "cc-herbarium-intro-seen";

function alreadySeen() {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* a film that replays is a smaller problem than a page that breaks */
  }
}

const asks = (query) => window.matchMedia?.(query).matches ?? false;
const shouldRest = () => asks("(prefers-reduced-motion: reduce)") || slowConnection() || alreadySeen();

// How long the controls stay after the pointer has gone still, in ms. They sit
// over a corner of the picture, and the picture is what people came for.
const LINGER = 2800;
// How long the film may stand still waiting for its next part, in ms.
const PATIENCE = 6000;

export default function IntroFilm() {
  const root = useRef(null);
  const video = useRef(null);
  // what the page paused by itself, and may start again by itself
  const heldByPage = useRef(false);
  // Once a visitor has pressed anything, the film is theirs, however slow.
  const asked = useRef(false);
  const patience = useRef(null);

  // The upright cut for an upright screen, chosen when the film is asked for:
  // changing it halfway would start the film again.
  const [cut, setCut] = useState(() => (asks("(max-width: 640px)") ? CUTS.tall : CUTS.wide));
  // resting · playing · paused
  const [mode, setMode] = useState(() => (shouldRest() ? "resting" : "playing"));
  const [sound, setSound] = useState(false);
  // the title card walks on after the film, but is simply there otherwise
  const [arriving, setArriving] = useState(false);
  const [idle, setIdle] = useState(false);
  const [wide, setWide] = useState(false);
  const [at, setAt] = useState(0);

  const rest = useCallback((arrive) => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    heldByPage.current = false;
    setArriving(arrive);
    setMode("resting");
  }, []);

  // Start whatever has just been put in the frame. A browser may refuse, sound
  // or no sound; then the title is a better thing to look at than a still.
  const mounted = mode !== "resting";
  useEffect(() => {
    if (!mounted) return;
    const v = video.current;
    // opened in a tab behind this one: wait to be looked at
    if (document.hidden) {
      heldByPage.current = true;
      return;
    }
    v.play().catch((e) => {
      if (e.name !== "NotAllowedError") return;
      if (v.muted) return rest(false);
      v.muted = true;
      setSound(false);
      v.play().catch(() => rest(false));
    });
  }, [mounted, rest]);

  const moving = () => clearTimeout(patience.current);
  function waiting() {
    moving();
    if (!asked.current) patience.current = setTimeout(() => !asked.current && !video.current?.paused && rest(true), PATIENCE);
  }
  useEffect(() => () => clearTimeout(patience.current), [mounted]);

  // Asked for by hand, it comes with its music: pressing Play is permission.
  function playFromRest() {
    asked.current = true;
    setCut(asks("(max-width: 640px)") ? CUTS.tall : CUTS.wide);
    setSound(true);
    setArriving(false);
    setAt(0);
    setMode("playing");
  }

  function toggle() {
    asked.current = true;
    const v = video.current;
    // A visitor's pause outranks the page's: scrolling back must not undo it.
    heldByPage.current = false;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }

  // Pause while it is scrolled out of sight or the tab is hidden, and pick up
  // again on return — but only if it was the page that paused it.
  useEffect(() => {
    if (!mounted) return;
    const hold = () => {
      const v = video.current;
      if (v && !v.paused) {
        heldByPage.current = true;
        v.pause();
      }
    };
    const resume = () => {
      if (heldByPage.current && !document.hidden) {
        heldByPage.current = false;
        video.current?.play().catch(() => {});
      }
    };
    const io = new IntersectionObserver(([e]) => (e.intersectionRatio < 0.3 ? hold() : resume()), {
      threshold: [0, 0.3, 0.6],
    });
    io.observe(root.current);
    const onVis = () => (document.hidden ? hold() : resume());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [mounted]);

  // The controls step back once nobody is reaching for them.
  const still = useRef(null);
  const stir = useCallback(() => {
    clearTimeout(still.current);
    setIdle(false);
    still.current = setTimeout(() => setIdle(true), LINGER);
  }, []);
  useEffect(() => {
    if (mode === "playing") stir();
    return () => clearTimeout(still.current);
  }, [mode, stir]);

  useEffect(() => {
    const onChange = () => setWide(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleWide = () => {
    asked.current = true;
    (wide ? document.exitFullscreen() : root.current.requestFullscreen()).catch(() => {});
  };

  const base = import.meta.env.BASE_URL;
  const chapter = chapterAt(at);

  return (
    <section className="film-wrap" aria-labelledby="film-heading">
      <h2 id="film-heading" className="sr-only">
        An introduction to the herbarium
      </h2>
      <p className="sr-only">{TRANSCRIPT}</p>

      <div
        className="film"
        ref={root}
        data-mode={mode}
        data-idle={idle && mode === "playing"}
        onPointerMove={stir}
        onPointerDown={stir}
        onFocus={stir}
      >
        {/* The title card waits behind the film from the start, so that skipping
            finds it there instead of a dark frame and a picture on its way. */}
        <div className="film__stage" data-arriving={arriving} aria-hidden="true">
          <div className="film__shot">
            <Picture src={`${base}${TITLE_SHOT}`} light={`${base}${roomFile(TITLE_SHOT)}`} alt="" decoding="async" />
          </div>
          <div className="film__title">
            <p className="eyebrow">{TITLE.eyebrow}</p>
            <p className="film__title-name">{TITLE.name}</p>
            <p className="film__title-sub">{TITLE.sub}</p>
            <span className="film__stamp">{TITLE.stamp}</span>
          </div>
        </div>

        {mounted && (
          <div className="film__picture">
            <video
              ref={video}
              className="film__video"
              src={`${base}${cut.video}`}
              poster={`${base}${cut.poster}`}
              muted={!sound}
              playsInline
              preload="auto"
              tabIndex={-1}
              aria-hidden="true"
              onPlay={() => {
                markSeen();
                setMode("playing");
              }}
              onWaiting={waiting}
              onPlaying={moving}
              onPause={(e) => !e.currentTarget.ended && !heldByPage.current && setMode("paused")}
              onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
              onEnded={() => rest(true)}
              onError={() => rest(false)}
              // a mouse pauses by clicking the picture; a finger's first touch
              // is only looking for the controls
              onPointerUp={(e) => e.pointerType === "mouse" && e.button === 0 && toggle()}
            />
            {/* The vine is drawn in the picture. This lies exactly over it and
                makes it work: invisible, but a real slider to a keyboard. */}
            <input
              type="range"
              className="film__vine"
              aria-label="Where in the film"
              aria-valuetext={`${chapter.name}, ${chapter.when}`}
              title="Move through the film"
              min={0}
              max={STORY}
              step={0.1}
              value={Math.min(STORY, Math.max(0, at - LEAD))}
              onChange={(e) => {
                asked.current = true;
                const t = Math.min(DURATION - 0.1, LEAD + Number(e.target.value));
                video.current.currentTime = t;
                setAt(t);
              }}
            />
          </div>
        )}

        <div className="film__controls">
          {mounted ? (
            <>
              <button type="button" className="film__btn" onClick={toggle}>
                {mode === "paused" ? "Play" : "Pause"}
              </button>
              {/* Each says what it will do next, as every toggle here does. */}
              <button
                type="button"
                className="film__btn"
                onClick={() => {
                  asked.current = true;
                  setSound((s) => !s);
                }}
              >
                {sound ? "Sound off" : "Sound on"}
              </button>
              {document.fullscreenEnabled && (
                <button type="button" className="film__btn film__btn--wide" onClick={toggleWide}>
                  {wide ? "Back to the frame" : "Full screen"}
                </button>
              )}
              <button type="button" className="film__btn" onClick={() => rest(false)}>
                Skip
              </button>
            </>
          ) : (
            <button type="button" className="film__btn" onClick={playFromRest}>
              {/* It is long enough now that people should know before they press. */}
              <span aria-hidden="true">&#9656; </span>Play the introduction, {Math.round(DURATION / 60)} min
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
