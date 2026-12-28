import { useCallback, useEffect, useRef, useState } from "react";
import RoseSwatch from "../RoseSwatch";
import { slowConnection } from "../../data/connection";
import { CHAPTERS, FOCUS, LABELS, LENGTH, PLACES, liveAt, storyAt } from "../../data/petalStory";
import { DEEP_RED, PALE, STAGES, pigment, roseColor } from "../../data/pigmentModel";
import { words as SPOKEN } from "../../data/petalVoice.json";

// Case 01, told and then handed over.
//
// The stage shows a rose, the cells of its petal, or the inside of one cell. The
// story runs through all three and moves the sliders while it does, so what they
// mean has been seen by the time they are the visitor's. After that the same
// stage answers to them.
//
// A voice reads the story out, and the words light up as it says them. The
// recording is exactly as long as the story, so a second of the one is a second
// of the other, and while it speaks the picture keeps to its time.
//
// What draws is a file of its own, fetched when the case comes into view (on a
// slow connection: when somebody asks). Until then, and wherever it cannot run,
// the rose stands here as a picture and takes the sliders' colour as it always did.

const VIEWS = [["rose", "Rose"], ["petal", "Petal"], ["cell", "Cell"]];
const DEPTH = { rose: 0, petal: 1, cell: 2 };
const MINUTES = "under 2 min";
// whether somebody has asked for silence, here or on an earlier visit
const QUIET = "cc-herbarium-voice-off";
const quietBefore = () => {
  try {
    return window.localStorage.getItem(QUIET) === "1";
  } catch {
    return false;
  }
};
// which slider a chapter is about
const ABOUT = { make: 0, keep: 1, move: 2 };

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

export default function PetalStory({ levels, setLevels, left, right }) {
  const box = useRef(null), canvas = useRef(null), bloom = useRef(null), track = useRef(null), tags = useRef([]);
  const engine = useRef(null), voice = useRef(null), said = useRef(null);
  const tall = useMedia("(max-width: 760px)"), still = useMedia("(prefers-reduced-motion: reduce)"), narrow = useMedia("(max-width: 374px)");
  const shape = tall ? "tall" : "wide";

  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false); // false, true, or "never"
  const [near, setNear] = useState(false); // on the screen right now
  const [telling, setTelling] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [view, setView] = useState("rose");
  const [told, setTold] = useState(false);
  const [again, setAgain] = useState(0); // how often it had to be set up anew
  const asked = useRef(false); // Play was pressed before the stage was ready
  const [quiet, setQuiet] = useState(quietBefore);

  // what the running clock needs to read, and what it alone writes
  const now = useRef({ t: 0, depth: 0, from: 0, to: 0, tween: 1, u: 0.76, v: 0.5, zoom: 1, touched: -9, which: -1, yours: levels, last: null, quality: 1, slow: 0, frames: 0, sent: 0, redrawn: 0, idle: 0, size: [1, 1], waiting: false });
  const props = useRef({});
  useEffect(() => {
    props.current = { levels, setLevels, left, right, tall, still, quiet };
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
      const { createStage, loadArt } = await import("./stage");
      const art = await loadArt(import.meta.env.BASE_URL, tall);
      if (off) return;
      const onLost = (what) => {
        if (off) return;
        // what the story had turned goes back to where the visitor left it
        const n = now.current;
        if (n.telling) props.current.setLevels(n.yours);
        Object.assign(n, { telling: false, depth: 0, from: 0, to: 0, tween: 1 });
        setTelling(false);
        setPlaying(false);
        setView("rose");
        if (what === "card" && again < 2) setAgain(again + 1);
        else setReady("never");
      };
      made = createStage(canvas.current, art, { tall, light: tall, pale: PALE, deep: DEEP_RED, onLost });
      if (!made) throw new Error("this browser cannot draw it");
      await made.prepared();
      if (off) return;
      engine.current = made;
      setReady(true);
    })().catch((why) => {
      if (off) return;
      console.warn("Case 01 stays a picture:", why.message);
      setReady("never");
    });
    return () => {
      off = true;
      engine.current = null;
      made?.destroy();
      setReady(false);
    };
  }, [wanted, tall, again]);

  // ---- what the stage should show at this moment
  const state = useCallback(() => {
    const n = now.current, p = props.current;
    if (n.telling) return storyAt(n.t, { tall: p.tall, yours: n.yours, right: p.right }).stage;
    return liveAt({ depth: n.depth, levels: p.levels, left: p.left, right: p.right, focus: { u: n.u, v: n.v, zoom: n.zoom }, tall: p.tall });
  }, []);

  const label = useCallback((st) => {
    const n = now.current, p = props.current, key = p.tall ? "tall" : "wide";
    const c = CHAPTERS[n.chapter ?? 0], list = n.telling ? LABELS[key][c.id] ?? [] : PLACES[key], local = n.t - c.from;
    tags.current.forEach((el, i) => {
      if (!el) return;
      const it = list[i], on = it && st.depth > 1.94 && (!n.telling || (local > it[3] && local < it[4]));
      el.dataset.on = Boolean(on);
      if (!on) return;
      // a label stays whole, also when what it names is half out of the picture
      if (el.measured !== el.textContent) Object.assign(el, { measured: el.textContent, half: [el.offsetWidth / 2 + 6, el.offsetHeight / 2 + 6] });
      const [w, h] = n.size, at = engine.current.where(it[1], it[2]), [x, y] = [Math.min(w - el.half[0], Math.max(el.half[0], at[0])), Math.min(h - el.half[1], Math.max(el.half[1], at[1]))];
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
    if (bloom.current) bloom.current.style.setProperty("--petal", roseColor(engine.current.mean * 100));
  }, []);

  const show = useCallback(() => {
    if (!engine.current) return;
    const st = state();
    engine.current.draw(st);
    label(st);
  }, [state, label]);

  // A picture without movement: the cell has lived for a while, unseen.
  const settle = useCallback((seconds = 5) => {
    if (!engine.current) return;
    const st = state();
    engine.current.fade(1);
    if (st.depth > 1.2) for (let i = 0; i < seconds * 24; i++) engine.current.step(1 / 24, st);
    else engine.current.step(1 / 60, st);
    show();
  }, [state, show]);

  // ---- the voice
  // The words up to this moment are said, the rest are still to come.
  const light = useCallback((t) => {
    if (!said.current) return;
    const n = now.current, times = SPOKEN[CHAPTERS[n.chapter ?? 0].id] ?? [], local = t - CHAPTERS[n.chapter ?? 0].from;
    let k = 0;
    while (k < times.length && times[k] <= local + 0.06) k++;
    [...said.current.children].forEach((el, i) => i < k !== (el.dataset.said === "true") && (el.dataset.said = i < k));
  }, []);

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

  // Without movement each step has its own words, and then waits.
  useEffect(() => {
    if (!telling || !still || quiet) return;
    const v = voice.current, c = CHAPTERS[chapter], end = c.from + (SPOKEN[c.id]?.at(-1) ?? 0) + 1.4;
    const hear = () => {
      light(v.currentTime);
      if (v.currentTime >= Math.min(end, c.from + c.seconds)) v.pause();
    };
    v.currentTime = c.from + 0.3;
    v.play().catch(() => {});
    v.addEventListener("timeupdate", hear);
    return () => v.removeEventListener("timeupdate", hear);
  }, [telling, still, quiet, chapter, light]);

  // ---- its size
  useEffect(() => {
    if (ready !== true) return;
    const el = canvas.current.parentElement;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      now.current.size = [w, h];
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
  const publish = useCallback((next, force) => {
    const n = now.current, p = props.current;
    if (!force && performance.now() - n.sent < 60) return;
    const whole = Object.fromEntries(STAGES.map((s) => [s.key, Math.round(next[s.key])]));
    if (STAGES.every((s) => whole[s.key] === p.levels[s.key])) return;
    n.sent = performance.now();
    p.setLevels(whole);
  }, []);

  const hand = useCallback((to) => {
    // the story is over, or was interrupted: from here on it is the visitor's
    const n = now.current;
    Object.assign(n, { telling: false, depth: DEPTH[to], from: DEPTH[to], to: DEPTH[to], tween: 1, ...FOCUS[props.current.tall ? "tall" : "wide"].all });
    setTelling(false);
    setPlaying(false);
    setView(to);
  }, []);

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

      // A device that cannot keep up gets a coarser picture rather than a jerky one.
      if (took < 250) {
        n.slow += took;
        if (++n.frames === 50) {
          if (n.slow / 50 > 25 && n.quality > 0.55) {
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
        // no walking into the cell before it is there
        const wait = !stage.inside && n.t > CHAPTERS[2].from, v = voice.current;
        if (wait !== n.waiting) {
          n.waiting = wait;
          if (!p.quiet) speak(!wait);
        }
        // the ear notices a gap sooner than the eye, so the picture follows the voice
        const off = v && !v.paused && v.readyState > 2 ? v.currentTime - n.t : 0;
        if (Math.abs(off) > 1.5) speak(true);
        if (!wait) n.t += dt * (Math.abs(off) > 1.5 ? 1 : 1 + Math.max(-0.6, Math.min(0.6, off * 2)));
        if (n.t >= LENGTH) {
          publish(n.yours, true);
          setTold(true);
          hand("cell");
          return;
        }
        const s = storyAt(n.t, { tall: p.tall, yours: n.yours, right: p.right }), c = CHAPTERS[s.chapter];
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
        n.tween = Math.min(1, n.tween + dt / (2.2 * Math.abs(n.to - n.from) ** 0.8));
        n.depth = n.from + (n.to - n.from) * ((n.tween + smooth(n.tween)) / 2);
      }
      // lean toward the stage whose slider is moving, then back
      const F = FOCUS[p.tall ? "tall" : "wide"], lean = n.which >= 0 && time - n.touched < 2600 ? F[["make", "keep", "move"][n.which]] : null, k = 1 - Math.exp(-dt * 2.2);
      for (const key of ["u", "v", "zoom"]) n[key] += ((lean ? F.all[key] + (lean[key] - F.all[key]) * 0.5 : F.all[key]) - n[key]) * k;
      const st = state();
      if (n.depth === 0 && n.tween === 1 && ++n.idle % 20 === 0) stage.warm(st);
      stage.step(dt, st);
      stage.draw(st);
      label(st);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ready, near, still, state, label, publish, hand, show, light, speak]);

  // without movement: a new picture whenever something was changed
  useEffect(() => {
    if (ready !== true || !still || telling) return;
    const n = now.current;
    n.depth = n.to = DEPTH[view];
    const wait = setTimeout(() => settle(6), 140);
    return () => clearTimeout(wait);
  }, [ready, still, telling, view, levels, left, right, settle]);

  // back from another tab: the picture is drawn once more, in case it was let go
  useEffect(() => {
    if (ready !== true) return;
    const back = () => !document.hidden && show();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [ready, show]);

  // ---- what the visitor can do
  const goTo = useCallback((i) => {
    const n = now.current, c = CHAPTERS[i], stage = engine.current;
    if (!stage) return;
    const was = state();
    stage.cut(was);
    n.t = c.from + (still ? c.still : 0.02);
    n.chapter = i;
    if (!still && n.playing && !props.current.quiet) speak(true);
    setChapter(i);
    track.current?.style.setProperty("--along", still ? "1" : "0");
    const s = storyAt(n.t, { tall, yours: n.yours, right });
    publish(s.levels, true);
    if (s.stage.depth > 1.2) stage.restart();
    if (still) settle(7);
    else {
      stage.step(1 / 60, s.stage);
      show();
    }
  }, [state, still, tall, right, publish, settle, show, speak]);

  // stage, words and sliders all belong to the story, so all of them come into view
  const bring = useCallback(() => {
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-height")) || 68, r = box.current.getBoundingClientRect();
    const foot = box.current.querySelector(".case-slider").getBoundingClientRect().bottom + 12;
    if (r.top < bar || foot > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - bar - 8, behavior: still ? "auto" : "smooth" });
  }, [still]);

  const start = useCallback(() => {
    if (!engine.current) {
      asked.current = true;
      // a phone lets a voice speak later only if it was woken by the press itself
      if (!props.current.quiet) voice.current?.play().then(() => voice.current?.pause(), () => {});
      setWanted(true);
      return;
    }
    const n = now.current;
    n.yours = props.current.levels;
    engine.current.cut(state());
    n.telling = true;
    n.playing = !still;
    setTelling(true);
    setPlaying(!still);
    goTo(0);
    bring();
  }, [state, still, goTo, bring]);

  useEffect(() => {
    if (ready !== true || !asked.current) return;
    asked.current = false;
    start();
  }, [ready, start]);

  const pause = () => {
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
    publish(now.current.yours, true);
    setTold(true);
    hand("cell");
    engine.current?.restart();
  };
  const look = (to) => {
    const n = now.current;
    setView(to);
    Object.assign(n, { from: n.depth, to: DEPTH[to], tween: 0 });
    if (n.from === n.to) n.tween = 1;
  };
  const turn = (i, value) => {
    const n = now.current;
    n.touched = performance.now();
    n.which = i;
    if (telling) {
      const d = state().depth;
      engine.current?.cut(state());
      setTold(true);
      hand(d > 1.45 ? "cell" : d > 0.5 ? "petal" : "rose");
    }
    setLevels({ ...levels, [STAGES[i].key]: value });
  };
  const stir = (e) => {
    const n = now.current, r = canvas.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (engine.current && n.last && state().depth > 1.9) engine.current.stir(x, y, x - n.last[0], y - n.last[1]);
    n.last = [x, y];
  };

  const { intensity, bottleneck } = pigment(levels), c = CHAPTERS[chapter];
  const drawn = ready === true, inCell = telling ? ["cell", "make", "keep", "move"].includes(c.id) : view === "cell";
  const hint = !drawn || (view === "rose" && !told) ? ["Pale to deep", drawn ? "Where does a rose keep its colour? Play the case, or go in and look." : "Move the sliders, and the rose follows."] : view === "petal" ? ["Its petal", "Every dome is one cell, and every cell runs the same three stages."] : view === "rose" ? ["The rose", "From out here you see only the result: its colour."] : ["Your turn", "Move a slider, and watch where the pigment gets stuck. You can stir the sap, too."];
  const lines = telling ? LABELS[shape][c.id] ?? [] : PLACES[shape];
  const scene = telling ? `${c.title}. ${c.say}` : view === "rose" ? `Roselia's rose at ${intensity}% pigment intensity` : view === "petal" ? `The cells of the petal at ${intensity}% pigment intensity` : `The inside of a petal cell. Pigment intensity ${intensity}%, held up at ${bottleneck.label}`;

  // It says what it will do, as every toggle here does. On a phone there is no
  // room for it in the row, so it lies on the picture.
  const voiceButton = (
    <button type="button" className="petal__btn petal__btn--wide petal__voice" onClick={hush}>
      {quiet ? "Voice on" : "Voice off"}
    </button>
  );

  return (
    <div className="petal" ref={box} data-telling={telling}>
      <div className="petal__stage" data-drawn={drawn} data-water={inCell} onPointerMove={stir} onPointerLeave={() => (now.current.last = null)}>
        <div className="petal__poster" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}petal/bench.webp)` }}>
          <RoseSwatch left={left} right={right} label={`Roselia's rose at ${intensity}% pigment intensity`} />
        </div>
        <canvas key={`${shape} ${again}`} ref={canvas} className="petal__canvas" role="img" aria-label={scene} />
        {drawn && (
          <>
            {[0, 1, 2].map((i) => (
              <span key={i} ref={(el) => void (tags.current[i] = el)} className="petal__tag mono" data-on="false" data-stuck={!telling && STAGES[i] === bottleneck && intensity < 90} aria-hidden="true">
                {lines[i]?.[0]}
                {!telling && STAGES[i] === bottleneck && intensity < 90 && ": held up here"}
              </span>
            ))}
            <div className="petal__outside" ref={bloom} data-on={inCell} aria-hidden="true">
              <RoseSwatch left="var(--petal)" label="" />
            </div>
          </>
        )}
        {telling && tall && voiceButton}
        {!telling && !told && ready !== "never" && (
          <button type="button" className="petal__begin" onClick={start}>
            <span className="petal__go">
              <span aria-hidden="true">▶</span> {still ? "Step through the case" : "Play the case"}
            </span>{" "}
            {!still && <small>{quiet ? MINUTES : `${MINUTES}, with voice`}</small>}
          </button>
        )}
      </div>

      <audio ref={voice} src={`${import.meta.env.BASE_URL}petal/voice.mp3`} preload="none" />

      <div className="petal__strip">
        {telling ? (
          <>
            {/* read out by the voice, or else by whatever reads the page */}
            <div className="petal__say" aria-live={quiet ? "polite" : "off"}>
              <p className="petal__title">
                {c.title}
                {c.theory && <span className="petal__theory mono">our theory</span>}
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
                  {playing ? "Pause" : "Play"}
                </button>
              )}
              <button type="button" className="petal__btn" onClick={() => (chapter === CHAPTERS.length - 1 ? leave() : goTo(chapter + 1))} aria-label="On to the next chapter">
                →
              </button>
              {!tall && voiceButton}
              <button type="button" className="petal__btn petal__btn--wide" onClick={leave}>
                {narrow ? "Sliders" : "To the sliders"}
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
            <div className="petal__say">
              <p className="petal__title">{hint[0]}</p>
              <p>{hint[1]}</p>
            </div>
            <div className="petal__reading mono">
              <p>
                Pigment intensity <strong>{intensity}%</strong>
              </p>
              <p className="petal__held">Bottleneck: {bottleneck.label}</p>
            </div>
            {drawn && (
              <div className="petal__views" role="group" aria-label="What to look at">
                {VIEWS.map(([key, name]) => (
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

      <div className="petal__sliders">
        {STAGES.map((s, i) => (
          <div key={s.key} className="petal__slider" data-now={telling && ABOUT[c.id] === i}>
            <div className="petal__name">
              <label htmlFor={s.key}>
                {s.label} <span className="mono">({s.genes})</span>
              </label>
              <span className="mono petal__level">{levels[s.key]}%</span>
            </div>
            <input id={s.key} type="range" className="case-slider" min={0} max={100} value={levels[s.key]} onChange={(e) => turn(i, Number(e.target.value))} />
            <p>{s.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
