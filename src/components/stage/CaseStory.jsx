import { useCallback, useEffect, useRef, useState } from "react";
import { slowConnection } from "../../data/connection";
import OneOf from "./OneOf";
import { holdOthers, join } from "./players";

// A case, told and then handed over. What is told, and everything else that is
// particular to one case, comes with `story` (data/petalStory.js, shinyStory.js,
// droughtStory.js); the few lines around it are in PetalStory.jsx and
// DroughtStory.jsx.
//
// The stage shows the plant from outside, or goes in as far as single cells. The
// story runs through all of it, so what the visitor can turn below has been seen
// at work by the time it is theirs. After that the same stage answers to them.
//
// A voice reads the story out, and the words light up as it says them. The
// recording is exactly as long as the story, so a second of the one is a second
// of the other, and while it speaks the picture keeps to its time.
//
// What draws is a file of its own, fetched when the case comes into view (on a
// slow connection: when somebody asks). Until then, and wherever it cannot run,
// a plain picture stands here (`poster`), which knows the visitor's settings too.

// whether somebody has asked for silence, here or on an earlier visit
const QUIET = "cc-herbarium-voice-off";
const quietBefore = () => {
  try {
    return window.localStorage.getItem(QUIET) === "1";
  } catch {
    return false;
  }
};

const asks = (query) => window.matchMedia?.(query).matches ?? false;
function useMedia(query) {
  const [yes, setYes] = useState(() => asks(query));
  useEffect(() => {
    const m = window.matchMedia(query), look = () => setYes(m.matches);
    look();
    m.addEventListener("change", look);
    return () => m.removeEventListener("change", look);
  }, [query]);
  return yes;
}

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const nothing = {};

// engine: fetches the file that draws; paint: what it is told once, at the start
// values: how everything stands that the visitor can set; setValues: for a story
//   that moves it while it runs; extra: whatever else the story asks about
// poster: the plain picture; round: the small one in the corner, and turnRound,
//   which keeps it up to date; reading: what can be read off, in the strip below
// onStart: called when somebody has the story told, with whether the picture moves
// children: what lies under all this. It is given `take`, to be called when the
//   visitor lays a hand on something, `look`, to go to another view, the view we are
//   in, which chapter is being told, and whether the picture moves by itself
export default function CaseStory({ story, spoken, engine: fetchEngine, paint = nothing, values, setValues, extra = nothing, poster, round, turnRound, reading, onStart, children }) {
  const CHAPTERS = story.chapters, DEPTH = useRef(Object.fromEntries(story.views.map(([key, , depth]) => [key, depth])));
  const box = useRef(null), canvas = useRef(null), corner = useRef(null), track = useRef(null), tags = useRef([]);
  const engine = useRef(null), voice = useRef(null), said = useRef(null);
  const tall = useMedia("(max-width: 760px)"), still = useMedia("(prefers-reduced-motion: reduce)");
  const shape = tall ? "tall" : "wide", first = story.views[0][0];

  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false); // false, true, or "never"
  const [near, setNear] = useState(false); // on the screen right now
  const [telling, setTelling] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [view, setView] = useState(first);
  const [told, setTold] = useState(false);
  const [again, setAgain] = useState(0); // how often it had to be set up anew
  const asked = useRef(false); // Play was pressed before the stage was ready
  const [quiet, setQuiet] = useState(quietBefore);

  // what the running clock needs to read, and what it alone writes
  const now = useRef({ t: 0, depth: 0, from: 0, to: 0, tween: 1, focus: { ...story.home?.(shape) }, touched: -9, which: null, yours: values, last: null, quality: 1, slow: 0, frames: 0, sent: 0, redrawn: 0, idle: 0, size: [1, 1], waiting: false });
  const props = useRef({});
  useEffect(() => {
    props.current = { values, setValues, extra, tall, still, quiet, turnRound, onStart };
  });

  // ---- fetching it, once the case is near
  useEffect(() => {
    const far = new IntersectionObserver(([e]) => e.isIntersecting && !slowConnection() && setWanted(true), { rootMargin: "500px" });
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { threshold: 0.02 });
    far.observe(box.current);
    seen.observe(box.current.firstElementChild);
    return () => {
      far.disconnect();
      seen.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!wanted) return;
    let off = false, made = null;
    (async () => {
      const { createStage, loadArt } = await fetchEngine();
      const art = await loadArt(import.meta.env.BASE_URL, tall);
      if (off) return;
      const onLost = (what) => {
        if (off) return;
        // what the story had turned goes back to where the visitor left it
        const n = now.current;
        if (n.telling) props.current.setValues?.(n.yours);
        Object.assign(n, { telling: false, depth: 0, from: 0, to: 0, tween: 1 });
        setTelling(false);
        setPlaying(false);
        setView(first);
        if (what === "card" && again < 2) setAgain(again + 1);
        else setReady("never");
      };
      made = createStage(canvas.current, art, { tall, light: tall, onLost, ...paint });
      if (!made) throw new Error("this browser cannot draw it");
      await made.prepared();
      if (off) return;
      engine.current = made;
      setReady(true);
    })().catch((why) => {
      if (off) return;
      console.warn("This case stays a picture:", why.message);
      setReady("never");
    });
    return () => {
      off = true;
      engine.current = null;
      made?.destroy();
      setReady(false);
    };
  }, [wanted, tall, again, fetchEngine, paint, first]);

  // ---- what the stage should show at this moment
  const state = useCallback(() => {
    const n = now.current, p = props.current;
    if (n.telling) return story.at(n.t, { tall: p.tall, yours: n.yours, ...p.extra }).stage;
    return story.live({ depth: n.depth, values: p.values, focus: story.home && { ...n.focus }, tall: p.tall, still: p.still, ...p.extra });
  }, [story]);

  const label = useCallback((st) => {
    // a label has its time in the chapter, or where the visitor's own runs by itself, in that
    const n = now.current, p = props.current, c = CHAPTERS[n.chapter ?? 0], local = n.telling ? n.t - c.from : engine.current.second;
    const timely = (it) => (n.telling ? local > it[3] && local < it[4] : local === undefined || (!(local < it[3]) && !(local >= it[4])));
    const list = story.labels({ shape: p.tall ? "tall" : "wide", chapter: n.telling ? c.id : null, depth: n.telling ? st.depth : n.to, values: p.values });
    tags.current.forEach((el, i) => {
      if (!el) return;
      // no names on a picture whose painting is still on its way
      const it = list[i], on = it && story.rests(st) && engine.current.arrived !== false && timely(it);
      el.dataset.on = Boolean(on);
      if (!on) return;
      // a label stays whole, also when what it names is half out of the picture
      if (el.measured !== el.textContent) Object.assign(el, { measured: el.textContent, half: [el.offsetWidth / 2 + 6, el.offsetHeight / 2 + 6] });
      const [w, h] = n.size, at = engine.current.where(it[1], it[2]), x = Math.min(w - el.half[0], Math.max(el.half[0], at[0]));
      let y = Math.min(h - el.half[1], Math.max(el.half[1], at[1]));
      // and on a phone it keeps below the small round picture in the corner
      const r = p.tall && corner.current?.dataset.on === "true" && corner.current.style.opacity !== "0" && corner.current;
      if (r) n.round ??= [r.offsetLeft, r.offsetTop + r.offsetHeight];
      if (r && x + el.half[0] > n.round[0]) y = Math.max(y, n.round[1] + el.half[1]);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
    if (corner.current) p.turnRound?.(corner.current, st, engine.current);
  }, [story, CHAPTERS]);

  const show = useCallback(() => {
    if (!engine.current) return;
    const st = state();
    engine.current.draw(st);
    label(st);
  }, [state, label]);

  // A picture without movement: what lives inside has lived for a while, unseen.
  const resettle = useRef(null);
  const settle = useCallback((seconds = 5) => {
    if (!engine.current) return;
    const st = state();
    engine.current.fade(1);
    if (story.inside(st) || st.live) for (let i = 0; i < seconds * 24; i++) engine.current.step(1 / 24, st);
    else engine.current.step(1 / 60, st);
    show();
    // what it should show has not all arrived yet: once more in a moment
    clearTimeout(now.current.again);
    if (!engine.current.inside) now.current.again = setTimeout(() => resettle.current?.(seconds), 500);
  }, [state, show, story]);
  useEffect(() => {
    const n = now.current;
    resettle.current = settle;
    return () => clearTimeout(n.again);
  }, [settle]);

  // ---- the voice
  // The words up to this moment are said, the rest are still to come.
  const light = useCallback((t) => {
    if (!said.current) return;
    const n = now.current, times = spoken[CHAPTERS[n.chapter ?? 0].id] ?? [], local = t - CHAPTERS[n.chapter ?? 0].from;
    let k = 0;
    while (k < times.length && times[k] <= local + 0.06) k++;
    [...said.current.children].forEach((el, i) => i < k !== (el.dataset.said === "true") && (el.dataset.said = i < k));
  }, [CHAPTERS, spoken]);

  // It may only start from a press of a button, so every button that starts or
  // moves the story comes through here at once.
  const speak = useCallback((on) => {
    const v = voice.current;
    if (!v) return;
    if (!on) return v.pause();
    const t = now.current.t;
    if (Math.abs(v.currentTime - t) > 0.15) v.currentTime = t;
    v.play().catch(() => {}); // not allowed, or not there: the story goes on without it
  }, []);

  useEffect(() => {
    if (!telling) return;
    const look = () => {
      const on = telling && (playing || still) && !quiet && near && !document.hidden;
      if (!on || !still) speak(on);
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      speak(false);
    };
  }, [telling, playing, quiet, near, still, speak]);

  const wait = useCallback(() => {
    const n = now.current;
    if (!n.telling) return;
    speak(false);
    n.playing = false;
    setPlaying(false);
  }, [speak]);
  useEffect(() => join(wait), [wait]);

  // Without movement each step has its own words, and then waits.
  useEffect(() => {
    if (!telling || !still || quiet) return;
    const v = voice.current, c = CHAPTERS[chapter], end = c.from + (spoken[c.id]?.at(-1) ?? 0) + 1.4;
    const hear = () => {
      light(v.currentTime);
      if (v.currentTime >= Math.min(end, c.from + c.seconds)) v.pause();
    };
    v.currentTime = c.from + 0.3;
    v.play().catch(() => {});
    v.addEventListener("timeupdate", hear);
    return () => v.removeEventListener("timeupdate", hear);
  }, [telling, still, quiet, chapter, light, CHAPTERS, spoken]);

  // ---- its size
  useEffect(() => {
    if (ready !== true) return;
    const el = canvas.current.parentElement;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      Object.assign(now.current, { size: [w, h], round: null });
      const most = Math.sqrt((tall ? 0.9e6 : 2.3e6) / (w * h));
      engine.current?.resize(w, h, Math.min(window.devicePixelRatio || 1, 2, most) * now.current.quality);
      show();
    };
    now.current.fit = fit;
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ready, tall, show]);

  // ---- the clock
  // A story may move what is the visitor's while it runs, and gives it back.
  const publish = useCallback((next, force) => {
    const n = now.current, p = props.current;
    if (!next || !p.setValues || (!force && performance.now() - n.sent < 60)) return;
    const whole = Object.fromEntries(Object.entries(next).map(([key, x]) => [key, Math.round(x)]));
    if (Object.keys(whole).every((key) => whole[key] === p.values[key])) return;
    n.sent = performance.now();
    p.setValues(whole);
  }, []);

  const hand = useCallback((to) => {
    // the story is over, or was interrupted: from here on it is the visitor's
    const n = now.current, depth = DEPTH.current[to];
    Object.assign(n, { telling: false, depth, from: depth, to: depth, tween: 1, focus: { ...story.home?.(props.current.tall ? "tall" : "wide") } });
    setTelling(false);
    setPlaying(false);
    setView(to);
  }, [story]);

  useEffect(() => {
    if (ready !== true || !near || still) return;
    const n = now.current;
    let raf = 0, last = performance.now();
    const frame = (time) => {
      raf = requestAnimationFrame(frame);
      // sixty pictures a second are enough, also on a screen that shows twice as many
      if (time - last < 11.5) return;
      const took = time - last, dt = Math.min(took / 1000, 0.05), stage = engine.current, p = props.current;
      last = time;
      if (!stage || document.hidden) return;

      // A device that cannot keep up gets a coarser picture rather than a jerky one,
      // though not while one picture gives way to another: that would be cut short.
      if (took < 250) {
        n.slow += took;
        if (++n.frames >= 50 && !stage.fading) {
          if (n.slow / n.frames > 25 && n.quality > 0.55) {
            n.quality *= 0.8;
            n.fit?.();
          }
          n.slow = n.frames = 0;
        }
      }

      if (n.telling && !n.playing) {
        // held: the same picture again, now and then, so that it stays the last one drawn
        if (stage.fading || time - n.redrawn > 120) {
          n.redrawn = time;
          stage.fade(dt);
          show();
        }
        return;
      }
      if (n.telling) {
        // no walking inside before the inside is there
        const early = !stage.inside && n.t > story.needs, v = voice.current;
        if (early !== n.waiting) {
          n.waiting = early;
          if (!p.quiet) speak(!early);
        }
        // the ear notices a gap sooner than the eye, so the picture follows the voice
        const off = v && !v.paused && v.readyState > 2 ? v.currentTime - n.t : 0;
        if (Math.abs(off) > 1.5) speak(true);
        if (!early) n.t += dt * (Math.abs(off) > 1.5 ? 1 : 1 + Math.max(-0.6, Math.min(0.6, off * 2)));
        if (n.t >= story.length) {
          publish(story.leaves?.(n.yours), true);
          setTold(true);
          hand(story.ends);
          return;
        }
        const s = story.at(n.t, { tall: p.tall, yours: n.yours, ...p.extra }), c = CHAPTERS[s.chapter];
        if (s.chapter !== n.chapter) {
          n.chapter = s.chapter;
          setChapter(s.chapter);
        }
        track.current?.style.setProperty("--along", ((n.t - c.from) / c.seconds).toFixed(3));
        publish(s.levels);
        light(n.t);
        stage.step(dt, s.stage);
        stage.draw(s.stage);
        label(s.stage);
        return;
      }

      if (n.tween < 1) {
        n.tween = Math.min(1, n.tween + dt / ((story.unhurried ?? 2.2) * Math.abs(n.to - n.from) ** 0.8));
        n.depth = n.from + (n.to - n.from) * ((n.tween + smooth(n.tween)) / 2);
      }
      if (story.home) {
        // lean toward the place whose slider is moving, then back
        const shape_ = p.tall ? "tall" : "wide", home = story.home(shape_), lean = n.which && time - n.touched < 2600 ? story.home(shape_, n.which) : null, k = 1 - Math.exp(-dt * 2.2);
        for (const key in home) n.focus[key] += ((lean ? home[key] + (lean[key] - home[key]) * (story.leaning ?? 0.5) : home[key]) - n.focus[key]) * k;
      }
      const st = state();
      if (n.depth === 0 && n.tween === 1 && ++n.idle % 20 === 0) stage.warm(st);
      stage.step(dt, st);
      stage.draw(st);
      label(st);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ready, near, still, state, label, publish, hand, show, light, speak, story, CHAPTERS]);

  // without movement: a new picture whenever something was changed
  useEffect(() => {
    if (ready !== true || !still || telling) return;
    const n = now.current;
    n.depth = n.to = DEPTH.current[view];
    const soon = setTimeout(() => settle(6), 140);
    return () => clearTimeout(soon);
  }, [ready, still, telling, view, values, extra, settle]);

  // and once more as soon as the labels have their new words, which may be longer:
  // with movement the next picture puts them right, here there is none
  useEffect(() => {
    if (ready === true && still) show();
  }, [ready, still, telling, chapter, view, show]);

  // back from another tab: the picture is drawn once more, in case it was let go
  useEffect(() => {
    if (ready !== true) return;
    const back = () => !document.hidden && show();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [ready, show]);

  // ---- what the visitor can do
  const goTo = useCallback((i) => {
    const n = now.current, c = CHAPTERS[i], stage = engine.current, p = props.current;
    if (!stage) return;
    const was = state();
    stage.cut(was);
    n.t = c.from + (still ? c.still : 0.02);
    n.chapter = i;
    if (!still && n.playing && !p.quiet) speak(true);
    setChapter(i);
    track.current?.style.setProperty("--along", still ? "1" : "0");
    const s = story.at(n.t, { tall, yours: n.yours, ...p.extra });
    publish(s.levels, true);
    if (story.inside(s.stage)) stage.restart();
    if (still) settle(7);
    else {
      stage.step(1 / 60, s.stage);
      show();
    }
  }, [state, still, tall, publish, settle, show, speak, story, CHAPTERS]);

  // stage, words and what can be turned all belong together, so all of it comes into view
  const bring = useCallback(() => {
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-height")) || 68, r = box.current.getBoundingClientRect();
    const foot = (box.current.querySelector(story.keep) ?? box.current).getBoundingClientRect().bottom + 12;
    if (r.top < bar || foot > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - bar - 8, behavior: still ? "auto" : "smooth" });
  }, [still, story]);

  const start = useCallback(() => {
    if (!engine.current) {
      asked.current = true;
      // a phone lets a voice speak later only if it was woken by the press itself
      if (!props.current.quiet) voice.current?.play().then(() => voice.current?.pause(), () => {});
      setWanted(true);
      return;
    }
    const n = now.current;
    holdOthers(wait);
    props.current.onStart?.(!still);
    n.yours = props.current.values;
    engine.current.cut(state());
    n.telling = true;
    n.playing = !still;
    setTelling(true);
    setPlaying(!still);
    goTo(0);
    bring();
  }, [state, still, goTo, bring, wait]);

  useEffect(() => {
    if (ready !== true || !asked.current) return;
    asked.current = false;
    start();
  }, [ready, start]);

  const pause = () => {
    if (!playing) holdOthers(wait);
    now.current.playing = !playing;
    if (!quiet) speak(!playing);
    setPlaying(!playing);
  };
  const hush = () => {
    if (quiet && (playing || still)) speak(true);
    setQuiet(!quiet);
    try {
      window.localStorage.setItem(QUIET, quiet ? "0" : "1");
    } catch {
      /* then it is asked again next time */
    }
  };
  const leave = () => {
    engine.current?.cut(state());
    publish(story.leaves?.(now.current.yours), true);
    setTold(true);
    hand(story.ends);
    engine.current?.restart();
  };
  const look = (to) => {
    const n = now.current;
    setView(to);
    Object.assign(n, { from: n.depth, to: DEPTH.current[to], tween: 0 });
    if (n.from === n.to) n.tween = 1;
  };
  // A hand on something below: the story ends here, and the stage stays where it is.
  const take = (which) => {
    const n = now.current;
    holdOthers(wait);
    n.touched = performance.now();
    n.which = which;
    if (!telling) return;
    const d = state().depth;
    engine.current?.cut(state());
    setTold(true);
    hand(story.viewAt(d));
  };
  const stir = (e) => {
    const n = now.current, r = canvas.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (engine.current && n.last && story.rests(state()) && story.inside(state())) engine.current.stir(x, y, x - n.last[0], y - n.last[1]);
    n.last = [x, y];
  };

  const c = CHAPTERS[chapter], drawn = ready === true, about = telling ? c.id : null;
  // somebody who has begun on their own is watching: the invitation keeps to a corner
  const aside = Boolean(story.busy?.(values, view));
  const hint = story.hint({ view, told, drawn, values });
  const lines = story.labels({ shape, chapter: about, depth: DEPTH.current[view], values });
  const scene = telling ? `${c.title}. ${c.say}` : story.scene({ view, values });

  // It says what it will do, as every toggle here does. On a phone there is no
  // room for it in the row, so it lies on the picture.
  const voiceButton = (
    <button type="button" className="petal__btn petal__btn--wide petal__voice" onClick={hush}>
      <OneOf now={quiet ? 0 : 1} of={["Voice on", "Voice off"]} />
    </button>
  );

  return (
    <div className="petal" ref={box} data-story={story.id} data-telling={telling}>
      <div className="petal__stage" data-drawn={drawn} data-plain={ready === "never"} data-water={telling ? story.stirred.includes(c.id) : story.stirred.includes(view)} onPointerMove={stir} onPointerLeave={() => (now.current.last = null)}>
        {poster}
        <canvas key={`${shape} ${again}`} ref={canvas} className="petal__canvas" role="img" aria-label={scene} />
        {drawn && (
          <>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} ref={(el) => void (tags.current[i] = el)} className="petal__tag mono" data-on="false" data-stuck={Boolean(!telling && lines[i]?.[5])} aria-hidden="true">
                {lines[i]?.[0]}
              </span>
            ))}
            {round && (
              <div className="petal__outside" ref={corner} data-on={telling ? story.round.includes(c.id) : story.round.includes(view)} aria-hidden="true">
                {round(about)}
              </div>
            )}
          </>
        )}
        {telling && tall && voiceButton}
        {!telling && !told && ready !== "never" && (
          <button key={aside} type="button" className="petal__begin" data-aside={aside} onClick={start}>
            <span className="petal__go">
              <span aria-hidden="true">▶</span> {still ? story.words.step : story.words.play}
            </span>{" "}
            {!still && <small>{quiet ? story.words.minutes : `${story.words.minutes}, with voice`}</small>}
          </button>
        )}
      </div>

      <audio ref={voice} src={`${import.meta.env.BASE_URL}${story.voice}.mp3`} preload="none" />

      <div className="petal__strip">
        {telling ? (
          <>
            {/* read out by the voice, or else by whatever reads the page */}
            <div className="petal__say" aria-live={quiet ? "polite" : "off"}>
              <p className="petal__title">
                {c.title}
                {c.badge && <span className="petal__theory mono">{c.badge}</span>}
              </p>
              <p key={c.id} ref={said} className="petal__words" data-aloud={!quiet}>
                {c.say.split(" ").map((w, i) => (
                  <span key={i}>{w} </span>
                ))}
              </p>
            </div>
            <div className="petal__controls">
              <button type="button" className="petal__btn" onClick={() => goTo(Math.max(0, chapter - 1))} disabled={chapter === 0} aria-label="Back one chapter">
                ←
              </button>
              {!still && (
                <button type="button" className="petal__btn petal__btn--wide" onClick={pause}>
                  <OneOf now={playing ? 0 : 1} of={["Pause", "Play"]} />
                </button>
              )}
              <button type="button" className="petal__btn" onClick={() => (chapter === CHAPTERS.length - 1 ? leave() : goTo(chapter + 1))} aria-label="On to the next chapter">
                →
              </button>
              {!tall && voiceButton}
              <button type="button" className="petal__btn petal__btn--wide" onClick={leave}>
                <span className="petal__long">{story.words.leave}</span>
                <span className="petal__short">{story.words.short}</span>
              </button>
            </div>
            <ol className="petal__track" ref={track}>
              {CHAPTERS.map((x, i) => (
                <li key={x.id} style={{ flexGrow: x.seconds }} data-is={i < chapter ? "past" : i === chapter ? "now" : "next"}>
                  <button type="button" onClick={() => goTo(i)} aria-label={x.title} aria-current={i === chapter ? "step" : undefined} title={x.title} />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            {/* where they change by themselves, new words come up softly, and are read out */}
            <div className="petal__say" data-speaks={story.speaks} aria-live={story.speaks ? "polite" : undefined}>
              <p key={story.speaks && hint[0]} className="petal__title">{hint[0]}</p>
              <p key={story.speaks && hint[1]}>{hint[1]}</p>
            </div>
            <div className="petal__reading mono">{reading}</div>
            {drawn && (
              <div className="petal__views" role="group" aria-label="What to look at">
                {story.views.map(([key, name]) => (
                  <button key={key} type="button" className="petal__btn" aria-pressed={view === key} onClick={() => look(key)}>
                    {name}
                  </button>
                ))}
                {told && (
                  <button type="button" className="petal__btn petal__again" onClick={start}>
                    Replay
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {children({ take, look, view, about, moves: drawn && !still })}
    </div>
  );
}
