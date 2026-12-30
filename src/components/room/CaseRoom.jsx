import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";
import { file as putAway, found as note, readCase, useCase, writeCase } from "../../data/caseLog";
import { clamp, ease } from "../../data/storyTools";
import OneOf from "../stage/OneOf";
import { holdOthers } from "../stage/players";
import Desk from "./Desk";
import Fading from "./Fading";
import { Glyph, Twig } from "./parts";
import Slide from "./Slide";
import { isQuiet, keepQuiet } from "./quiet";
import { sound, wakeSounds } from "./sounds";

// A case, investigated. It opens over the whole window: the picture is the page, and what
// lies on it are things one could pick up: a brass lens, glass slides, slips of paper.
//
// It goes in beats. Each has something to say, something to show and, now and then, something
// to do; what they are comes with `play` (data/poisonRoom.js), and this file only knows how one
// leads to the next. The stage underneath is the one that also tells the case (stage/pictures.js).
//
// One clock moves everything, and where a voice speaks, the clock keeps to the voice. What
// changes sixty times a second is written straight into the page, not through React.

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;
// The lens in the pixels of its picture: the middle of its glass, and how far that reaches.
const LENS = { size: [915, 903], at: [361.2, 354.2], glass: 292 };
const smoothstep = (a, b, x) => ease((x - a) / (b - a));
const asks = (query) => window.matchMedia?.(query).matches ?? false;
const NOBODY = { bee: 0, bug: 0, worm: 0 };

// play: the case itself, see above; pages: the texts and papers of the case, for its file
// origin: where on the page it was opened from, so that it can grow out of there
// engine: fetches the file that draws
export default function CaseRoom({ play, pages, origin, engine: fetchEngine, onClose, onNext }) {
  const { ROOM, INSECTS, ORDER, GUESSES, TRIAL, WATCH } = play;
  const log = useCase(ROOM.key), dialog = useRef(null), box = useRef(null), canvas = useRef(null), lens = useRef(null), hold = useRef(null);
  const rings = useRef({}), picks = useRef({}), tags = useRef([]), said = useRef(null), slip = useRef(null), voice = useRef(null), told = useRef(null), track = useRef(null), scale = useRef(null), states = useRef({});
  const engine = useRef(null), below = useMediaQuery("(max-aspect-ratio: 3/2)"), still = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [beat, setBeat] = useState({ id: "intro" });
  const [ready, setReady] = useState(false); // false, true, or "never"
  const [tall, setTall] = useState(() => asks("(max-aspect-ratio: 11/10)"));
  const [paused, setPaused] = useState(false);
  const [quiet, setQuiet] = useState(isQuiet);
  const [desk, setDesk] = useState(null); // which page of the file lies open
  const [again, setAgain] = useState(0);
  const [scrub, setScrub] = useState(null); // where in the trial somebody has gone back to
  const [chapter, setChapter] = useState(0); // of the told case
  const [reached, setReached] = useState(() => (readCase(ROOM.key).filed ? 4 : 0));

  // what the running clock reads, and what it alone writes
  const now = useRef({ beat: { id: "intro" }, t: 0, since: 0, clock: 0, trial: 0, usual: null, met: false, lift: { ...NOBODY }, over: null, lens: { x: 0, y: 0, vx: 0, vy: 0, to: null, into: 0, hold: 0, on: 0 }, size: [1, 1], paused: false, spoke: false, quality: 1, slow: 0, frames: 0 });
  const props = useRef({});
  useEffect(() => {
    props.current = { quiet, still, tall, below, desk };
  });
  const step = stepOf(beat.id);

  // ---- opening and shutting
  useLayoutEffect(() => {
    const d = dialog.current, opener = document.activeElement, page = document.documentElement;
    if (!d.open) d.showModal();
    d.focus({ preventScroll: true });
    // the page behind it stays where it is, and its scroll bar goes once it is covered
    const cover = setTimeout(() => (page.style.overflow = "hidden"), 620);
    return () => {
      clearTimeout(cover);
      page.style.overflow = "";
      if (d.open) d.close();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);
  const leaving = useRef(false);
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    voice.current?.pause();
    told.current?.pause();
    dialog.current.dataset.leaving = "";
    setTimeout(onClose, props.current.still ? 0 : 420);
  }, [onClose]);

  // ---- the stage
  useLayoutEffect(() => {
    const el = box.current;
    const look = () => {
      now.current.size = [el.clientWidth, el.clientHeight];
      setTall(el.clientWidth / el.clientHeight < 1.35);
      now.current.fit?.();
    };
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let off = false, made = null;
    (async () => {
      const { createStage, loadRoom } = await fetchEngine(), art = await loadRoom(import.meta.env.BASE_URL, tall);
      if (off) return;
      made = createStage(canvas.current, art, { tall, lens: true, onLost: (what) => !off && (what === "card" && again < 2 ? setAgain(again + 1) : setReady("never")) });
      if (!made) throw new Error("this browser cannot draw it");
      await made.prepared();
      if (off) return;
      engine.current = made;
      now.current.fit = () => {
        const [w, h] = now.current.size, most = Math.sqrt((tall ? 1.1e6 : 2.6e6) / (w * h));
        made.resize(w, h, Math.min(window.devicePixelRatio || 1, 2, most) * now.current.quality);
      };
      now.current.fit();
      setReady(true);
    })().catch((why) => {
      if (off) return;
      console.warn("This case is shown without its stage:", why.message);
      setReady("never");
    });
    return () => {
      off = true;
      engine.current = null;
      now.current.fit = null;
      made?.destroy();
      setReady(false);
    };
  }, [tall, again, fetchEngine]);

  // ---- from one beat to the next
  const hush = useCallback(() => {
    voice.current?.pause();
    told.current?.pause();
  }, []);
  const go = useCallback((next) => {
    const n = now.current, was = n.beat, stage = engine.current;
    hush();
    // most pictures lead into the next; where one does not, it gives way to it
    if (stage && !leadsOn(was, next)) stage.cut(sceneOf(play, was, n, props.current.tall));
    Object.assign(n, { beat: next, t: 0, spoke: false, paused: false });
    if (next.id === "come") Object.assign(n, { clock: props.current.still ? 9 : 0, usual: null });
    if (next.id === "bug-1") n.usual = play.usualFrom(n.clock - (props.current.still ? 9 : 0));
    if (next.id.endsWith("-seek")) Object.assign(n.lens, begin(n.size, props.current.below));
    if (next.id === "into") n.lens.from = { x: n.lens.x, y: n.lens.y, r: radiusOf(n.size), into: n.lens.into };
    if (was.id === "into") n.lens.on = 0; // it has been gone through
    if (next.id === "drop") note(ROOM.key, next.who);
    const heard = was.id === "drop" ? "slide" : { kept: "pencil", into: "through", guess: "paper", bet: "paper" }[next.id];
    if (heard) sound(heard);
    if (next.id === "bet") n.trial = 0;
    if (TRIAL.starts[next.id] !== undefined) n.trial = Math.max(n.trial, TRIAL.starts[next.id]);
    if (next.id === "again") n.met = true;
    if (next.id === "watch") {
      n.t = WATCH.chapters[next.from ?? 0].from;
      setChapter(next.from ?? 0);
    }
    n.over = null;
    setPaused(false);
    setScrub(null);
    setBeat(next);
    setReached((r) => Math.max(r, stepOf(next.id)));
  }, [play, ROOM.key, WATCH, hush]);

  const onward = useCallback((from) => {
    const { found: list } = readCase(ROOM.key), rest = ORDER.filter((who) => !list.includes(who)), { who } = from;
    const seen = () => (rest.length ? { id: "again" } : { id: "bet" });
    const next = {
      open: () => ({ id: "guess" }), kept: () => ({ id: "pick" }),
      come: () => ({ id: `${who}-seek`, who }), into: () => ({ id: `${who}-1`, who }),
      "bee-1": () => ({ id: "bee-2", who }), "bee-2": () => ({ id: "drop", who }),
      "bug-1": () => ({ id: "bug-2", who }), "bug-2": () => ({ id: "drop", who }), "bug-3": seen,
      "worm-1": () => ({ id: "drop", who }), "worm-2": seen,
      drop: () => (who === "bee" ? seen() : { id: `${who}-${who === "bug" ? 3 : 2}`, who }),
      "try-1": () => ({ id: "try-2" }), "try-3": () => ({ id: "try-4" }),
      "try-4": () => ({ id: readCase(ROOM.key).bet === "bug" ? "right" : "wrong" }),
      watch: () => ({ id: WATCH.next }),
    }[from.id];
    if (next) go(next());
  }, [go, ORDER, ROOM.key, WATCH]);

  // ---- the voice: one recording with every line in it
  const speak = useCallback((id, at = 0) => {
    if (id === "watch") {
      const v = told.current;
      if (!v || props.current.quiet) return;
      v.currentTime = now.current.t;
      v.play().catch(() => {});
      return;
    }
    const v = voice.current, l = play.line(id);
    if (!v || props.current.quiet || l.from === undefined) return;
    v.currentTime = l.from + at;
    v.play().catch(() => {}); // not allowed, or not there: the case goes on without it
  }, [play]);
  // A phone lets a voice speak later only if a press has woken it.
  const wake = () => {
    holdOthers();
    wakeSounds();
    if (!quiet) for (const v of [voice.current, told.current]) v?.play().then(() => v.pause(), () => {});
  };

  // ---- the clock
  useEffect(() => {
    let raf = 0, last = performance.now();
    const frame = (time) => {
      raf = requestAnimationFrame(frame);
      if (time - last < 11.5) return;
      const took = time - last, dt = Math.min(took / 1000, 0.05), n = now.current, stage = engine.current, p = props.current, v = voice.current;
      last = time;
      if (document.hidden) return;
      // a device that cannot keep up gets a coarser picture rather than a jerky one
      if (stage && took < 250 && !stage.fading) {
        n.slow += took;
        if (++n.frames >= 50) {
          if (n.slow / n.frames > 26 && n.quality > 0.55) {
            n.quality *= 0.8;
            n.fit?.();
          }
          n.slow = n.frames = 0;
        }
      }

      const { id, who } = n.beat, watching = id === "watch", c = watching ? WATCH.chapters[WATCH.at(n.t, p.tall).chapter] : null, l = watching ? { words: WATCH.words[c.id] } : play.line(id), w_ = told.current;
      const speaking = watching ? w_ && !w_.paused && w_.readyState > 2 : v && !v.paused && l.from !== undefined;
      const reading = p.desk !== null; // the file lies over it: everything waits
      n.since += dt;
      if (!n.paused && !reading) {
        const off = !speaking ? 0 : watching ? w_.currentTime - n.t : v.currentTime - l.from + play.LEAD - n.t, dt_ = dt * (1 + Math.max(-0.6, Math.min(0.6, off * 2)));
        n.t += dt_;
        if (!p.still) n.clock += dt_;
        if (p.still && TRIAL.starts[id] !== undefined) n.trial = TRIAL.starts[id] + 3.6;
        // up to where they can take no more, and past it when somebody gives them more
        else if (id.startsWith("try-") || id === "right" || id === "wrong") n.trial = Math.min(id === "try-1" || id === "try-2" ? TRIAL.more - 0.05 : TRIAL.end + 40, n.trial + dt_);
        if (watching && c.id !== n.chapter) {
          n.chapter = c.id;
          setChapter(WATCH.chapters.indexOf(c));
        }
        if (!n.spoke && (watching || n.t >= play.LEAD)) {
          n.spoke = true;
          speak(id);
        }
        if (speaking && !watching && v.currentTime > l.to + 0.3) v.pause();
      }

      // ---- the lens: it follows the hand, a little behind it, as a thing with some weight does
      const L = n.lens, [w, h] = n.size, r = radiusOf(n.size), seeking = id.endsWith("-seek") || id.endsWith("-hint");
      const wants = seeking || id === "into" ? 1 : 0;
      L.on += (wants - L.on) * (1 - Math.exp(-dt * 7));
      if (seeking && L.to && !reading) {
        const k = 1 - Math.exp(-dt * 15), px = L.x;
        L.x += (L.to[0] - L.x) * k;
        L.y += (L.to[1] - L.y) * k;
        L.vx += ((L.x - px) / dt - L.vx) * (1 - Math.exp(-dt * 9));
        const per = h / 1024, far = play.farFrom(who, [(L.x - w / 2) / per + 768, (L.y - h / 2) / per + 512], p.tall) * per;
        const near = 1 - smoothstep(0.4 * r, 0.92 * r, far);
        L.into += (near - L.into) * (1 - Math.exp(-dt * 6));
        L.hold = clamp(L.hold + (L.into > 0.7 && n.t > 0.6 ? dt / 0.9 : -dt / 0.35));
        if (L.hold >= 1) go({ id: "into", who });
        else if (id.endsWith("-seek") && n.t > Math.max(12, play.lasts(id) + 7) && L.into < 0.7) go({ id: `${who}-hint`, who });
      }
      n.glass = glassAt(n, play, r, rings.current, box.current);
      if (lens.current) {
        // gone through, it is out of the picture in a moment
        const g = n.glass, big = g ? g.radius / r : 1, seen = id === "drop" ? 0 : L.on * (1 - smoothstep(1.6, 3.4, big)), k = ((g?.radius ?? r) / LENS.glass), [x, y] = g?.at ?? [L.x, L.y];
        lens.current.style.opacity = seen.toFixed(3);
        lens.current.style.transform = `translate(${(x - LENS.at[0] * k).toFixed(2)}px, ${(y - LENS.at[1] * k).toFixed(2)}px) scale(${k.toFixed(4)}) rotate(${Math.max(-7, Math.min(7, L.vx * -0.006)).toFixed(2)}deg)`;
        if (id === "into") L.hold = Math.max(0, L.hold - dt / 0.4);
        hold.current?.style.setProperty("--hold", L.hold.toFixed(3));
      }
      // whoever is pointed at comes up a little
      for (const name in n.lift) n.lift[name] += ((n.over === name ? 1 : 0) - n.lift[name]) * (1 - Math.exp(-dt * 9));

      if (stage) {
        const st = sceneOf(play, n.beat, n, p.tall);
        stage.step(dt, st);
        if (!reading || n.drawn !== n.beat) stage.draw(st);
        n.drawn = n.beat;
        hang(n, stage, play, p, tags.current, picks.current, slip.current, watching ? [WATCH.tags(st, c.id, p.tall), n.t - c.from] : undefined);
      }
      light(said.current, l, watching ? n.t - c.from : n.t - play.LEAD);
      if (watching) track.current?.style.setProperty("--along", ((n.t - c.from) / c.seconds).toFixed(3));
      if (id.startsWith("try-") || id === "right" || id === "wrong" || id === "bet") {
        scale.current?.style.setProperty("--at", clamp(n.trial / TRIAL.end).toFixed(4));
        for (const name of ORDER) write(states.current[name], play.standing(name, n.trial));
      }

      // into its slide: on a phone it is out of sight sooner, behind the edge of the sheet
      const ends = { come: 1.2, into: 1.2, drop: p.below ? 0.95 : 1.45, watch: WATCH.length }[id] ?? (waits(id) ? Infinity : play.lasts(id));
      // nobody is led to a picture that is still on its way
      const there = !stage || id !== "come" || (stage.has(who) && stage.has(INSECTS[who].behind));
      if (!n.paused && !reading && there && n.t >= (p.still && ends < 1.3 ? 0.1 : ends)) onward(n.beat);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [play, go, onward, speak, ORDER, TRIAL.end, INSECTS, WATCH]);

  // What was pressed may be gone with the beat it belonged to: the keyboard stays in the case.
  useEffect(() => {
    if (!dialog.current.contains(document.activeElement)) dialog.current.focus({ preventScroll: true });
  }, [beat, desk]);

  // Only in a build made for testing (vite build --mode lab): any moment of the case, held still.
  useEffect(() => {
    if (import.meta.env.MODE !== "lab") return;
    window.caseroom = {
      now: now.current,
      show(next, { lens: glass, ...state } = {}) {
        go(next);
        Object.assign(now.current, state, { paused: true, spoke: true });
        if (glass) Object.assign(now.current.lens, { to: [glass.x, glass.y], on: 1 }, glass);
      },
      open: setDesk,
      ready: () => Boolean(engine.current?.inside),
    };
  }, [go]);

  // out of sight it keeps quiet
  useEffect(() => {
    const look = () => {
      const v = voice.current, n = now.current, l = play.line(n.beat.id);
      if (document.hidden) [v, told.current].forEach((x) => x?.pause());
      else if (n.beat.id === "watch") {
        if (!n.paused) speak("watch");
      } else if (n.spoke && !n.paused && l.from !== undefined && n.t < l.to - l.from) speak(n.beat.id, Math.max(0, n.t - play.LEAD));
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [play, speak]);

  // ---- what the visitor can do
  const reach = (e) => {
    const n = now.current, r = box.current.getBoundingClientRect(), [w, h] = n.size, touch = e.pointerType !== "mouse", up = touch ? radiusOf(n.size) * 0.95 : 0;
    n.lens.to = [Math.max(0, Math.min(w, e.clientX - r.left)), Math.max(0, Math.min(h, e.clientY - r.top - up))];
  };
  const showMe = () => {
    const n = now.current, [w, h] = n.size, per = h / 1024, [x, y] = play.placeOf(beat.who, tall);
    n.lens.to = [(x - 768) * per + w / 2, (y - 512) * per + h / 2];
    if (ready === "never") go({ id: `${beat.who}-1`, who: beat.who });
  };
  const pause = () => {
    const n = now.current, l = play.line(beat.id);
    n.paused = !paused;
    if (n.paused) hush();
    else if (beat.id === "watch") speak("watch");
    else if (n.t < l.to - l.from) speak(beat.id, Math.max(0, n.t - play.LEAD));
    setPaused(n.paused);
  };
  const toggleVoice = () => {
    const next = !quiet, n = now.current, l = play.line(beat.id);
    keepQuiet(next);
    setQuiet(next);
    props.current.quiet = next;
    if (next) hush();
    else if (beat.id === "watch") {
      if (!paused) speak("watch");
    } else if (!paused && desk === null && l.from !== undefined && n.t < l.to - l.from) speak(beat.id, Math.max(0, n.t - play.LEAD));
  };
  const openFile = (page = "found") => {
    hush();
    wakeSounds();
    sound("paper");
    setDesk(page);
  };
  const shutFile = () => {
    setDesk(null);
    const n = now.current, l = play.line(n.beat.id);
    if (n.beat.id === "watch") {
      if (!n.paused) speak("watch");
    } else if (n.spoke && !n.paused && l.from !== undefined && n.t < l.to - l.from) speak(n.beat.id, Math.max(0, n.t - play.LEAD));
  };
  const toStep = (i) => {
    setDesk(null);
    if (i === 4) return openFile();
    go([{ id: "open" }, { id: "guess" }, { id: "pick" }, { id: "bet" }][i]);
  };
  // Escape, and the back gesture of a phone: first out of the file, then out of the case.
  const back = (e) => {
    e.preventDefault();
    if (desk !== null && beat.id !== "intro") shutFile();
    else leave();
  };
  const onKey = (e) => {
    if (e.key === "Escape") return back(e);
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by || desk !== null || !(beat.id.endsWith("-seek") || beat.id.endsWith("-hint"))) return;
    e.preventDefault();
    const L = now.current.lens, [w, h] = now.current.size, [x, y] = L.to ?? [L.x, L.y];
    L.to = [Math.max(0, Math.min(w, x + by[0] * 28)), Math.max(0, Math.min(h, y + by[1] * 28))];
  };
  const shift = (e) => {
    const t = Number(e.target.value), n = now.current;
    // pushed past the mark, it is given; before that the knob goes back by itself
    if (beat.id === "try-2") {
      if (t > TRIAL.more + 0.6) go({ id: "try-3" });
      return;
    }
    n.trial = t;
    hush();
    setScrub(t);
  };

  // all paper is one sheet on a phone: old words are off it before the new ones can be read
  const away = below ? 120 : undefined;
  const seeking = beat.id.endsWith("-seek") || beat.id.endsWith("-hint"), trial = step === 3, watching = beat.id === "watch", between = beat.id === "come" || beat.id === "into" || beat.id === "drop";
  const shown = scrub !== null ? play.trialLine(scrub) : between ? play.around(beat) : beat.id, l = watching ? WATCH.chapters[chapter] : play.line(shown), plain = ready === "never";
  const runs = !watching && !between && beat.id !== "kept" && !waits(beat.id);
  const open = (who) => {
    wake();
    now.current.met = true;
    go({ id: "come", who });
  };
  const actions = {
    seek: <button type="button" className="slip-button" onClick={showMe}>Show me</button>,
    runs: (
      <>
        <button type="button" className="slip-button" onClick={pause}><OneOf now={paused ? 1 : 0} of={["Pause", "Go on"]} /></button>
        <button type="button" className="slip-button" onClick={() => onward(beat)}>Next <span aria-hidden="true">→</span></button>
      </>
    ),
    watch: (
      <>
        <button type="button" className="slip-button" onClick={pause}><OneOf now={paused ? 1 : 0} of={["Pause", "Go on"]} /></button>
        <button type="button" className="slip-button" onClick={() => go({ id: WATCH.next })}>Look for yourself</button>
      </>
    ),
    more: <button type="button" className="enamel-button" onClick={() => go({ id: "try-3" })}>Give them more</button>,
    done: <button type="button" className="enamel-button" onClick={() => openFile()}>Put it in the case file</button>,
  };

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="caseroom"
      aria-label={`Case ${ROOM.number}: ${ROOM.asks}`}
      data-beat={beat.id}
      data-step={step}
      data-ready={ready}
      data-tall={tall || undefined}
      style={origin && { "--from": `${origin.top}px ${window.innerWidth - origin.right}px ${window.innerHeight - origin.bottom}px ${origin.left}px` }}
      onCancel={back}
      // a browser may insist on shutting it, and then the page has to know
      onClose={(e) => e.target === dialog.current && leave()}
      onKeyDown={onKey}
    >
      <div
        ref={box}
        className="caseroom__stage"
        data-seeking={seeking || undefined}
        style={{ backgroundImage: `url(${painted((plain && play.plainAt(beat)) || "poison/plain.webp")})` }}
        onPointerMove={(e) => seeking && (e.pointerType === "mouse" || e.buttons > 0) && reach(e)}
        onPointerDown={(e) => {
          if (!seeking || e.target.closest("button")) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          reach(e);
        }}
      >
        <canvas key={`${tall} ${again}`} ref={canvas} className="caseroom__canvas" role="img" aria-label={l.title ? `${l.title}. ${l.say}` : ROOM.asks} />
        <div className="caseroom__dusk" data-on={beat.id === "intro" || undefined} />
        {[0, 1, 2, 3].map((i) => <span key={i} ref={(el) => void (tags.current[i] = el)} className="petal__tag mono" data-on="false" aria-hidden="true" />)}

        {plain && beat.who && <img className="caseroom__still" data-round={/-[123]$/.test(beat.id) || between || undefined} src={painted(play.stillOf(beat))} alt="" />}

        {(beat.id === "pick" || beat.id === "again") && (
          <Fading className="caseroom__picks">
            {ORDER.map((who) => (
              <button key={who} ref={(el) => void (picks.current[who] = el)} type="button" className="pick" data-found={log.found.includes(who) || undefined} onClick={() => open(who)} onPointerEnter={() => (now.current.over = who)} onPointerLeave={() => (now.current.over = null)} onFocus={() => (now.current.over = who)} onBlur={() => (now.current.over = null)}>
                {plain && <img src={painted(`poison/${who}-small.webp`)} alt="" />}
                <span className="pick__name">
                  {INSECTS[who].name}
                  <small>{log.found.includes(who) ? INSECTS[who].way : "look closely"}</small>
                </span>
              </button>
            ))}
          </Fading>
        )}
        {trial && (
          <Fading className="caseroom__panes">
            {ORDER.map((who) => {
              const over = beat.id === "right" || beat.id === "wrong";
              return (
                <div key={who} className="pane" style={plain ? { backgroundImage: `url(${painted(play.plainAt({ id: `${who}-1`, who }))})` } : undefined}>
                  <span className="pane__plate" data-over={(over && scrub === null) || undefined}>
                    <strong>{INSECTS[who].name}</strong>
                    {beat.id === "bet" ? <span className="pane__choose">this one?</span> : over && scrub === null ? <span>{play.VERDICT[who]}</span> : <span key="now" ref={(el) => void (states.current[who] = el)}>{play.standing(who, scrub ?? 0)}</span>}
                  </span>
                  {log.bet === who && beat.id !== "bet" && <span className="pane__mine">my bet</span>}
                  {/* over all of it, and gone once the bet is made: the plate itself stays */}
                  {beat.id === "bet" && <button type="button" className="pane__press" aria-label={`${INSECTS[who].name}, this one`} onClick={() => { writeCase(ROOM.key, { bet: who }); go({ id: "try-1" }); }} />}
                </div>
              );
            })}
          </Fading>
        )}
      </div>
      {step === 2 && !watching && (
        <Fading className="tray" lasts={away} role="group" aria-label="What you have found">
          {ORDER.map((who) => (
            <Slide key={who} insect={INSECTS[who]} who={who} found={log.found.includes(who) && !(beat.id === "drop" && beat.who === who)} here={beat.who === who} ring={(el) => void (rings.current[who] = el)} />
          ))}
        </Fading>
      )}
      <div ref={lens} className="lens" aria-hidden="true">
        <img src={painted("room/lens.webp")} alt="" width={LENS.size[0]} height={LENS.size[1]} />
        <svg ref={hold} className="lens__hold" viewBox="-300 -300 600 600">
          <circle r="281" pathLength="1" />
        </svg>
      </div>

      <header className="caseroom__bar" data-desk={desk !== null || undefined}>
        {desk !== null ? (
          <button type="button" className="enamel-button caseroom__back" onClick={beat.id === "intro" ? () => setDesk(null) : shutFile}><span aria-hidden="true">←</span> Back<span className="caseroom__to"> to the case</span></button>
        ) : (
          <p className="caseroom__plate">
            <span className="mono">Case {ROOM.number}</span>
            <strong>{ROOM.label}</strong>
          </p>
        )}
        {beat.id !== "intro" && !watching && desk === null && <Twig steps={ROOM.steps} at={step} reached={reached} onGo={toStep} />}
        <div className="caseroom__tools">
          <button type="button" aria-label={quiet ? "Voice on" : "Voice off"} title={quiet ? "Voice on" : "Voice off"} onClick={toggleVoice}><Glyph name={quiet ? "quiet" : "voice"} /></button>
          <button type="button" aria-label="The case file" title="The case file" onClick={() => (desk === null ? openFile() : shutFile())}><Glyph name="file" /></button>
          <button type="button" aria-label="Close the case" title="Close the case" onClick={leave}><Glyph name="close" /></button>
        </div>
      </header>

      <div className="caseroom__sheet">
        {beat.id === "intro" ? (
          <Fading as="section" className="opening-card" lasts={away}>
            <p className="opening-card__case">Case {ROOM.number}</p>
            <h2>{ROOM.asks}</h2>
            <p>{log.filed ? "You have put this case away once. It is still open, and so is your file." : ROOM.about}</p>
            <div className="opening-card__row">
              <button type="button" className="enamel-button" onClick={() => { wake(); go({ id: "open" }); }}>{log.filed ? "Look again" : "Investigate"}</button>
              {log.filed && <button type="button" className="slip-button" onClick={() => openFile()}>My case file</button>}
              <button type="button" className="slip-button" onClick={() => { wake(); go({ id: "watch" }); }}>Just watch, 90 seconds</button>
            </div>
          </Fading>
        ) : (
          <div className="slips" aria-live={quiet ? "polite" : "off"}>
            <Fading as="section" ref={slip} className="card" lasts={away} key={shown.replace("-hint", "-seek")} data-large={step === 1 || undefined} data-between={between || undefined} data-done={beat.id === "try-2" || beat.id === "right" || beat.id === "wrong" || watching || undefined}>
              <h2 className="card__title">{l.title}</h2>
              <p key={watching ? chapter : shown} ref={scrub === null && !between ? said : null} className="card__words" data-aloud={!quiet && scrub === null && beat.id !== "drop"}>
                {l.say?.split(" ").map((w, i) => <span key={i}>{w} </span>)}
              </p>
              {l.note && <p className="card__note">{l.note}</p>}
              {beat.id === "wrong" && scrub === null && <p className="card__mine">my bet: the {INSECTS[log.bet]?.name.toLowerCase()}</p>}
              {watching && (
                <ol className="petal__track" ref={track}>
                  {WATCH.chapters.map((x, i) => (
                    <li key={x.id} style={{ flexGrow: x.seconds }} data-is={i < chapter ? "past" : i === chapter ? "now" : "next"}>
                      <button type="button" onClick={() => go({ id: "watch", from: i })} aria-label={x.title} aria-current={i === chapter ? "step" : undefined} title={x.title} />
                    </li>
                  ))}
                </ol>
              )}
              <div className="card__row">{watching ? actions.watch : seeking ? actions.seek : beat.id === "try-2" ? actions.more : beat.id === "right" || beat.id === "wrong" ? actions.done : runs ? actions.runs : null}</div>
            </Fading>
          </div>
        )}

        {(beat.id === "guess" || beat.id === "kept") && (
          <Fading className="guesses" lasts={away} role="group" aria-label="Your guess" data-kept={beat.id === "kept" || undefined}>
            {GUESSES.map((g) => (
              <button key={g.key} type="button" className="guess" aria-pressed={log.guess === g.key} data-kept={(beat.id === "kept" && log.guess === g.key) || undefined} onClick={() => { writeCase(ROOM.key, { guess: g.key }); go({ id: "kept" }); }}>
                <img src={painted(`room/way-${g.key}.webp`)} alt="" />
                <strong>
                  {g.name}
                  <svg className="guess__ring" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M22 54C16 22 72 6 118 9c48 3 70 24 64 48-7 27-62 38-106 34C36 88 8 70 24 42" /></svg>
                </strong>
                <span>{g.about}</span>
              </button>
            ))}
          </Fading>
        )}
        {trial && (
          <Fading as="label" className="scale" ref={scale} lasts={away}>
            <span className="scale__name">How much of the poison</span>
            <input type="range" min="0" max={TRIAL.end} step="0.05" value={scrub ?? undefined} defaultValue={undefined} aria-label="How much of the poison" disabled={!["try-2", "right", "wrong"].includes(beat.id)} onChange={shift} />
            <span className="scale__rail" aria-hidden="true"><i /><b style={{ left: `${(TRIAL.more / TRIAL.end) * 100}%` }}>enough</b><b style={{ left: `${(TRIAL.more / TRIAL.end) * 100}%` }}>more</b></span>
          </Fading>
        )}
      </div>

      {desk !== null && (
        <Desk
          play={play}
          log={log}
          pages={pages}
          page={desk}
          onPage={setDesk}
          said={speak}
          onFile={(who) => putAway(ROOM.key, who)}
          onAgain={() => { writeCase(ROOM.key, null); setReached(0); now.current.met = false; setDesk(null); go({ id: "open" }); }}
          onClose={leave}
          onNext={onNext}
        />
      )}
      <audio ref={voice} src={painted(ROOM.voice)} preload="auto" />
      <audio ref={told} src={painted(WATCH.voice)} preload="none" />
    </dialog>
  );
}

// what the stage shows at this moment
const sceneOf = (play, beat, n, tall) => (beat.id === "watch" ? play.WATCH.at(n.t, tall).stage : play.stageAt(beat, n, { tall }));

// ---- which step a beat belongs to
function stepOf(id) {
  if (id === "intro" || id === "open" || id === "watch") return 0;
  if (id === "guess" || id === "kept") return 1;
  if (id === "bet" || id === "right" || id === "wrong" || id.startsWith("try-")) return 3;
  return 2;
}
// where it is the visitor's turn
const waits = (id) => ["intro", "guess", "pick", "again", "bet", "try-2", "right", "wrong"].includes(id) || id.endsWith("-seek") || id.endsWith("-hint");
// where the picture of one beat is the first of the next
function leadsOn(was, next) {
  if (was.id === "intro" && next.id === "open") return true;
  if (was.who && was.who === next.who) return true;
  const pairs = ["open>guess", "guess>kept", "kept>pick", "pick>come", "again>come", "drop>again", "drop>bet", "again>bet", "bet>try-1"];
  return pairs.includes(`${was.id}>${next.id}`) || (was.id.startsWith("try-") && /^(try-|right|wrong)/.test(next.id));
}

// ---- the lens
// two fifths of the picture's height from rim to rim, or less
export const radiusOf = ([w, h]) => Math.round(Math.max(62, Math.min(h * 0.205, w * 0.19, 172)));
// It is handed in from the lower right, and waits there until somebody takes it.
const begin = ([w, h], below) => ({ x: w + 160, y: h * 0.86, vx: 0, into: 0, hold: 0, to: [w * 0.8, h * (below ? 0.62 : 0.4)] });
// Where it is, what lies in it, and how far one has gone through it.
function glassAt(n, play, r, rings, box) {
  const { id, who } = n.beat, L = n.lens, [w, h] = n.size;
  if (!who || !["into", "drop"].includes(id) && !(id.endsWith("-seek") || id.endsWith("-hint"))) return null;
  const { behind, lens, slide } = play.INSECTS[who], close = (span, radius) => ((2 * radius) / span / h) * 1024, all = Math.hypot(w, h) * 1.04;
  if (id === "into") {
    const k = clamp(n.t / 1.15), e = ease(k), f = L.from, clear_ = f.into + (1 - f.into) * ease(n.t / 0.3);
    return { at: [f.x, f.y], radius: f.r * (all / f.r) ** (k * k * (1.6 - 0.6 * k)), scene: behind, spot: lens.spot, zoom: close(lens.span, f.r), into: clear_, grown: e, thick: 1 - smoothstep(0.05, 0.55, k), dim: 0.16 * f.into + 0.2 * e };
  }
  if (id === "drop") {
    // into the ring of its slide: the whole picture, smaller and smaller
    const a = rings[who]?.getBoundingClientRect(), b = box?.getBoundingClientRect(), to = a ? [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top] : [w * 0.9, h * 0.8], small = a ? a.width / 2 : 24;
    const k = clamp(n.t / 1.3), e = ease(k), m = ease(clamp(k * 1.05)), radius = all * (small / all) ** (1 - (1 - m) ** 1.5);
    return { at: [w / 2 + (to[0] - w / 2) * e, h / 2 + (to[1] - h / 2) * e], radius, scene: behind, spot: slide.spot, zoom: close(slide.span, small), into: 1, grown: 1 - ease(clamp(k * 1.15)), thick: 0, rim: 5 - 2 * k, dim: 0 };
  }
  return { at: [L.x, L.y], radius: r, times: Math.min(2.6, 1.9 * Math.max(1, 520 / h)), scene: behind, spot: lens.spot, zoom: close(lens.span, r), into: L.into, thick: 1, dim: 0.16 * L.into };
}

// ---- what hangs on the picture: labels, and the boxes round what can be chosen
function hang(n, stage, play, { tall, below }, tags, picks, slip, [list, t] = [play.tagsAt(n.beat, tall), n.t]) {
  // the sheet lies a little over the foot of the picture
  const [w, h] = [n.size[0], n.size[1] - (below ? 14 : 0)];
  tags.forEach((el, i) => {
    if (!el) return;
    const it = list[i], on = Boolean(it) && stage.arrived && t > it.from && t < it.to;
    if (el.dataset.on !== String(on)) el.dataset.on = on;
    if (!on) return;
    if (el.textContent !== it.name) {
      el.textContent = it.name;
      el.half = [el.offsetWidth / 2 + 8, el.offsetHeight / 2 + 8];
    }
    const at = stage.where(it.at[0], it.at[1], it.scene), y = Math.min(h - el.half[1], Math.max(el.half[1], at[1]));
    let x = Math.min(w - el.half[0], Math.max(el.half[0], at[0]));
    // the slip of paper lies in the lower left of a wide picture, and no label under it
    if (!below && slip && y + el.half[1] > slip.offsetTop) x = Math.max(x, slip.offsetLeft + slip.offsetWidth + el.half[0]);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  });
  if (n.beat.id !== "pick" && n.beat.id !== "again") return;
  for (const who in picks) {
    const el = picks[who];
    if (!el) continue;
    const [x0, y0, x1, y1] = play.boxOf(who, tall, n.size[0] / n.size[1]), [a, b] = stage.where(x0, y0, "pick"), [c, d] = stage.where(x1, y1, "pick");
    Object.assign(el.style, { left: `${a.toFixed(0)}px`, top: `${b.toFixed(0)}px`, width: `${(c - a).toFixed(0)}px`, height: `${(d - b).toFixed(0)}px` });
  }
}
// The words up to this moment are said, the rest are still to come.
function light(el, { words = [] }, t) {
  if (!el) return;
  let k = 0;
  while (k < words.length && words[k] <= t + 0.06) k++;
  [...el.children].forEach((word, i) => i < k !== (word.dataset.said === "true") && (word.dataset.said = i < k));
}
const write = (el, text) => el && el.textContent !== text && (el.textContent = text);
