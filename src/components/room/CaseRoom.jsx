import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";
import { file as putAway, found as note, readCase, useCase, writeCase } from "../../data/caseLog";
import { clamp } from "../../data/storyTools";
import OneOf from "../stage/OneOf";
import Desk from "./Desk";
import Fading from "./Fading";
import { above, begin, glassAt, middleOf, nearest, radiusOf, smoothstep } from "./glass";
import { Glyph, Twig } from "./parts";
import Slide from "./Slide";
import { isQuiet, keepQuiet } from "./quiet";
import { sound, wakeSounds } from "./sounds";

// A case, investigated. It opens over the whole window: the picture is the page, and what
// lies on it are things one could pick up: a brass lens, glass slides, slips of paper.
//
// It goes in beats. Each has something to say, something to show and, now and then, something
// to do. What they are and how one leads to the next comes with `play`, a file for each case
// (data/petalRoom.js, droughtRoom.js, poisonRoom.js); what this file asks of it stands at the
// top of the first of them. The stage underneath is the one that also tells the case.
//
// One clock moves everything, and where a voice speaks, the clock keeps to the voice. What
// changes sixty times a second is written straight into the page, not through React.

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;
// The lens in the pixels of its picture: the middle of its glass, and how far that reaches.
const LENS = { size: [915, 903], at: [361.2, 354.2], glass: 292 };
const asks = (query) => window.matchMedia?.(query).matches ?? false;

// play: the case itself, see above; pages: the texts and papers of the case, for its file
// trial: what lies over the picture and on the paper in the fourth step, { Over, Paper }
// origin: where on the page it was opened from, so that it can grow out of there
// engine: fetches the file that draws
export default function CaseRoom({ play, pages, trial: { Over, Paper }, origin, engine: fetchEngine, onClose, onNext }) {
  const { ROOM, THINGS, ORDER, GUESSES, WATCH } = play;
  const log = useCase(ROOM.key), dialog = useRef(null), box = useRef(null), canvas = useRef(null), lens = useRef(null), hold = useRef(null);
  const rings = useRef({}), picks = useRef({}), tags = useRef([]), said = useRef(null), slip = useRef(null), voice = useRef(null), told = useRef([]), track = useRef(null), shelf = useRef(null);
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

  // what the running clock reads, and what it alone writes; `ticks` are what else goes with it
  const now = useRef(null);
  now.current ??= { beat: { id: "intro" }, t: 0, since: 0, clock: 0, trial: 0, met: false, lift: Object.fromEntries(ORDER.map((who) => [who, 0])), over: null, lens: { x: 0, y: 0, vx: 0, vy: 0, to: null, into: 0, hold: 0, on: 0, who: null }, size: [1, 1], paused: false, spoke: false, quality: 1, slow: 0, frames: 0, ticks: new Set(), ...play.start?.() };
  const props = useRef({});
  useEffect(() => {
    props.current = { quiet, still, tall, below, desk };
  });
  const step = play.step(beat.id);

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
  const hush = useCallback(() => [voice.current, ...told.current].forEach((v) => v?.pause()), []);
  const leaving = useRef(false);
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    hush();
    dialog.current.dataset.leaving = "";
    setTimeout(onClose, props.current.still ? 0 : 420);
  }, [onClose, hush]);

  // ---- the stage
  useLayoutEffect(() => {
    const el = box.current;
    const look = () => {
      now.current.size = [el.clientWidth, el.clientHeight];
      setTall(el.clientWidth / el.clientHeight < (el.clientWidth < 600 ? 1.6 : 1.35));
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
      made = createStage(canvas.current, art, { tall, lens: true, light: tall, onLost: (what) => !off && (what === "card" && again < 2 ? setAgain(again + 1) : setReady("never")) });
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
  const go = useCallback((next) => {
    const n = now.current, was = n.beat, stage = engine.current;
    hush();
    // most pictures lead into the next; where one does not, it gives way to it
    if (stage && !play.leads(was, next)) stage.cut(sceneOf(play, was, n, props.current.tall));
    Object.assign(n, { beat: next, t: 0, spoke: false, paused: false, held: false });
    if (play.seeks(next.id) && !play.seeks(was.id)) Object.assign(n.lens, begin(n.size, props.current.below));
    if (next.id === "into") n.lens.from = { x: n.lens.x, y: n.lens.y, r: radiusOf(n.size), into: n.lens.into };
    if (was.id === "into") n.lens.on = 0; // it has been gone through
    if (next.id === "drop") note(ROOM.key, next.who);
    play.begin(n, next, was, { still: props.current.still });
    const heard = was.id === "drop" ? "slide" : { kept: "pencil", into: "through", guess: "paper", bet: "paper", ...play.HEARD }[next.id];
    if (heard) sound(heard);
    if (next.id === "watch") {
      n.t = WATCH.chapters[next.from ?? 0].from;
      setChapter(next.from ?? 0);
    }
    n.over = null;
    setPaused(false);
    setScrub(null);
    setBeat(next);
    setReached((r) => Math.max(r, play.step(next.id)));
  }, [play, ROOM.key, WATCH, hush]);

  const onward = useCallback((from) => {
    const next = from.id === "watch" ? { id: WATCH.next } : play.next(from, readCase(ROOM.key));
    if (next) go(next);
  }, [go, play, ROOM.key, WATCH]);

  // ---- the voice: one recording with every line in it
  const speak = useCallback((id, at = 0) => {
    if (id === "watch") {
      const n = now.current, c = WATCH.chapters[WATCH.chapterAt(n.t)], v = told.current[c.file];
      told.current.forEach((x) => x !== v && x?.pause());
      if (!v || props.current.quiet) return;
      v.currentTime = c.at + n.t - c.from;
      v.play().catch(() => {});
      return;
    }
    const v = voice.current, l = play.line(id);
    if (!v || props.current.quiet || l.from === undefined) return;
    v.currentTime = l.from + at;
    v.play().catch(() => {}); // not allowed, or not there: the case goes on without it
  }, [play, WATCH]);
  // A phone lets a voice speak later only if a press has woken it.
  const wake = () => {
    wakeSounds(Object.values(play.HEARD));
    if (!quiet) for (const v of [voice.current, ...told.current]) v?.play().then(() => v.pause(), () => {});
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

      const { id, who } = n.beat, watching = id === "watch", c = watching ? WATCH.chapters[WATCH.chapterAt(n.t)] : null, l = watching ? c : play.line(id), w_ = watching ? told.current[c.file] : null;
      const speaking = watching ? w_ && !w_.paused && w_.readyState > 2 : v && !v.paused && l.from !== undefined;
      const reading = p.desk !== null; // the file lies over it: everything waits
      let went = 0;
      n.since += dt;
      if (!n.paused && !reading) {
        const off = !speaking ? 0 : watching ? w_.currentTime - c.at + c.from - n.t : v.currentTime - l.from + play.LEAD - n.t;
        went = dt * (1 + Math.max(-0.6, Math.min(0.6, off * 2)));
        n.t += went;
        if (!p.still) n.clock += went;
        if (watching && c.id !== n.chapter) {
          // another recording begins where another story does
          const was = WATCH.chapters.find((x) => x.id === n.chapter);
          n.chapter = c.id;
          setChapter(WATCH.chapters.indexOf(c));
          if (n.spoke && was && was.file !== c.file) speak(id);
        }
        if (!n.spoke && (watching || n.t >= play.LEAD)) {
          n.spoke = true;
          speak(id);
        }
        if (speaking && !watching && v.currentTime > l.to + 0.3) v.pause();
      }
      play.run(n, n.beat, went, dt, p);

      // ---- the lens: it follows the hand, a little behind it, as a thing with some weight does
      const L = n.lens, r = radiusOf(n.size), seeking = play.seeks(id), found = readCase(ROOM.key).found;
      L.on += ((seeking || id === "into" ? 1 : 0) - L.on) * (1 - Math.exp(-dt * 7));
      if (seeking && L.to && !reading) {
        const k = 1 - Math.exp(-dt * 15), px = L.x;
        L.x += (L.to[0] - L.x) * k;
        L.y += (L.to[1] - L.y) * k;
        L.vx += ((L.x - px) / dt - L.vx) * (1 - Math.exp(-dt * 9));
        const spot = stage ? nearest(play.targets(n.beat, { tall: p.tall, found }), [L.x, L.y], stage.where) : { who: null, far: Infinity };
        // from one place to the next it has to cloud over first
        if (spot.who !== L.who && L.into < 0.04) L.who = spot.who;
        const near = L.taken && spot.who === L.who ? 1 - smoothstep(0.4 * r, 0.92 * r, spot.far) : 0;
        L.into += (near - L.into) * (1 - Math.exp(-dt * 6));
        L.hold = clamp(L.hold + (L.into > 0.7 && n.t > 0.6 ? dt / 0.9 : -dt / 0.35));
        if (L.hold >= 1) go({ id: "into", who: L.who });
        else if (n.t > Math.max(12, play.lasts(id) + 7) && L.into < 0.7) {
          const hint = play.hint(n.beat, found);
          if (hint) go(hint);
        }
      }
      const look = (seeking || id === "into" || id === "drop") && play.behind(who ?? L.who, n.beat, p);
      n.glass = look ? glassAt(n, look, r, rings.current[who], box.current) : null;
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
        // a graphics card takes a moment over what it draws for the first time: better now
        if (id === "intro" && n.since > 1) stage.warm(st);
        stage.step(dt, st);
        if (!reading || n.drawn !== n.beat) stage.draw(st);
        n.drawn = n.beat;
        hang(n, stage, play, p, tags.current, picks.current, [slip.current, shelf.current], watching ? [WATCH.tags(st, c, p.tall), n.t - c.from] : [play.tagsAt(n.beat, p.tall, found), n.t]);
      }
      light(said.current, l, watching ? n.t - c.from : n.t - play.LEAD);
      if (watching) track.current?.style.setProperty("--along", ((n.t - c.from) / c.seconds).toFixed(3));
      n.ticks.forEach((tick) => tick(n, stage, p));

      // into its slide: on a phone it is out of sight sooner, behind the edge of the sheet
      const ends = watching ? WATCH.length : { into: 1.2, drop: p.below ? 0.95 : 1.45, ...play.TAKES }[id] ?? (play.waits(id) ? Infinity : play.lasts(id));
      // nobody is led to a picture that is still on its way
      const there = !stage || play.leadsTo(n.beat).every((name) => stage.has(name));
      if (!n.paused && !reading && there && n.t >= (p.still && ends < 1.3 ? 0.1 : ends)) onward(n.beat);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [play, go, onward, speak, ROOM.key, WATCH]);

  // What was pressed may be gone with the beat it belonged to: the keyboard stays in the case.
  useEffect(() => {
    if (!dialog.current.contains(document.activeElement)) dialog.current.focus({ preventScroll: true });
  }, [beat, desk]);

  // What comes next should be there when it is shown: the three guesses at once, and the desk the
  // case ends on, with its wood and its folder, while the visitor is still looking around.
  useEffect(() => {
    const fetch = (files) => files.forEach((f) => (new Image().src = painted(f)));
    fetch(GUESSES.map((g) => g.picture));
    const t = setTimeout(() => fetch(["wood.avif", "folder.webp", "stamp.webp", "ink.webp", "twig.webp", "twine.webp"].map((f) => `room/${f}`)), 5000);
    return () => clearTimeout(t);
  }, [GUESSES]);

  // Only in a build made for testing (vite build --mode lab): any moment of the case, held still.
  useEffect(() => {
    if (import.meta.env.MODE !== "lab") return;
    window.caseroom = {
      now: now.current, play,
      show(next, { lens: glass, ...state } = {}) {
        go(next);
        Object.assign(now.current, state, { paused: true, spoke: true });
        if (glass) Object.assign(now.current.lens, { to: [glass.x, glass.y], on: 1, taken: true }, glass);
      },
      open: setDesk,
      stage: () => engine.current,
      ready: () => Boolean(engine.current?.inside),
    };
  }, [go, play]);

  // Where a line has been said halfway, it goes on from there.
  const resume = useCallback(() => {
    const n = now.current, l = play.line(n.beat.id);
    if (n.paused) return;
    if (n.beat.id === "watch") speak("watch");
    else if (n.spoke && l.from !== undefined && n.t < l.to - l.from) speak(n.beat.id, Math.max(0, n.t - play.LEAD));
  }, [play, speak]);
  // out of sight it keeps quiet
  useEffect(() => {
    const look = () => (document.hidden ? hush() : resume());
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [hush, resume]);

  // ---- what the visitor can do
  const seeking = play.seeks(beat.id), watching = beat.id === "watch", between = beat.id in play.TAKES || beat.id === "into" || beat.id === "drop";
  const reach = (e) => {
    const n = now.current, r = box.current.getBoundingClientRect(), [w, h] = n.size, y = Math.min(h, e.clientY - r.top);
    Object.assign(n.lens, { taken: true, to: [Math.max(0, Math.min(w, e.clientX - r.left)), Math.max(0, e.pointerType === "mouse" ? y : above(y, n.size))] });
  };
  const showMe = () => {
    const [place] = play.targets(beat, { tall, found: log.found });
    if (ready === "never") go(play.next({ id: "into", who: place.who }, log));
    else Object.assign(now.current.lens, { taken: true, to: middleOf(place, engine.current.where) });
  };
  const pause = () => {
    const n = now.current;
    n.paused = !paused;
    if (n.paused) hush();
    else {
      n.spoke = true;
      resume();
    }
    setPaused(n.paused);
  };
  const toggleVoice = () => {
    const next = !quiet;
    keepQuiet(next);
    setQuiet(next);
    props.current.quiet = next;
    if (next) hush();
    else if (desk === null) resume();
  };
  const openFile = (page = "found") => {
    hush();
    wakeSounds();
    sound("paper");
    setDesk(page);
  };
  const shutFile = () => {
    setDesk(null);
    resume();
  };
  const toStep = (i) => {
    setDesk(null);
    if (i === 4) return openFile();
    go(play.STEPS[i](log));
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
    if (!by || desk !== null || !seeking) return;
    e.preventDefault();
    const L = now.current.lens, [w, h] = now.current.size, [x, y] = L.to ?? [L.x, L.y];
    Object.assign(L, { taken: true, to: [Math.max(0, Math.min(w, x + by[0] * 28)), Math.max(0, Math.min(h, y + by[1] * 28))] });
  };
  const goBack = (t) => {
    Object.assign(now.current, { trial: t, held: true });
    hush();
    setScrub(t);
  };

  // all paper is one sheet on a phone: old words are off it before the new ones can be read
  const away = below ? 120 : undefined, trial = step === 3, plain = ready === "never";
  const shown = scrub !== null ? play.lineAt(scrub) : between ? play.around(beat) : beat.id, l = watching ? WATCH.chapters[chapter] : play.line(shown);
  const extra = !between && scrub === null ? play.mine?.(beat, log) : null, act = !between && play.action(beat.id, log), over = { play, beat, log, go, now, plain, scrub, onScrub: goBack, away };
  const choose = (who) => {
    wake();
    now.current.met = true;
    go({ id: "come", who });
  };
  const button = (name, press, bold) => <button type="button" className={bold ? "enamel-button" : "slip-button"} onClick={press}>{name}</button>;
  const presses = watching ? <>{button(<OneOf now={paused ? 1 : 0} of={["Pause", "Go on"]} />, pause)}{button("Look for yourself", () => go({ id: WATCH.next }))}</>
    : seeking ? button("Show me", showMe)
    : act ? button(act.name, act.file ? () => openFile() : () => go(act.to), true)
    : between || beat.id === "kept" || play.waits(beat.id) ? null
    : <>{button(<OneOf now={paused ? 1 : 0} of={["Pause", "Go on"]} />, pause)}{button(<>Next <span aria-hidden="true">→</span></>, () => onward(beat))}</>;

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="caseroom"
      aria-label={`Case ${ROOM.number}: ${ROOM.asks}`}
      data-case={ROOM.key}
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
        style={{ backgroundImage: `url(${painted((plain && play.plainAt(beat)) || ROOM.plain)})` }}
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

        {plain && play.stillOf(beat) && <img className="caseroom__still" data-round={play.stillOf(beat).startsWith("room/") || undefined} src={painted(play.stillOf(beat))} alt="" />}

        {play.picks(beat.id) && (
          <Fading className="caseroom__picks" data-again={beat.id === "again" || undefined}>
            {ORDER.map((who) => (
              <button key={who} ref={(el) => void (picks.current[who] = el)} type="button" className="pick" data-found={log.found.includes(who) || undefined} onClick={() => choose(who)} onPointerEnter={() => (now.current.over = who)} onPointerLeave={() => (now.current.over = null)} onFocus={() => (now.current.over = who)} onBlur={() => (now.current.over = null)}>
                {plain && <img src={painted(THINGS[who].picture)} alt="" />}
                <span className="pick__name">
                  <span>{(THINGS[who].place ?? THINGS[who].name).split(", ").map((part, i) => <b key={part}>{i > 0 && <i>, </i>}{part}</b>)}</span>
                  <small>{log.found.includes(who) ? THINGS[who].way : "look closely"}</small>
                </span>
              </button>
            ))}
          </Fading>
        )}
        {trial && <Over {...over} />}
      </div>
      {step === 2 && !watching && (
        <Fading className="tray" ref={shelf} lasts={away} role="group" aria-label="What you have found" data-all={play.trayOf(beat.id) || undefined}>
          {ORDER.map((who) => (
            <Slide key={who} thing={THINGS[who]} who={who} found={log.found.includes(who) && !(beat.id === "drop" && beat.who === who)} here={beat.who === who} ring={(el) => void (rings.current[who] = el)} />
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
              <button type="button" className="slip-button" onClick={() => { wake(); go({ id: "watch" }); }}>Just watch, {ROOM.takes}</button>
            </div>
          </Fading>
        ) : (
          <div className="slips" aria-live={quiet ? "polite" : "off"}>
            <Fading as="section" ref={slip} className="card" lasts={away} key={watching ? "watch" : play.slipOf(shown)} data-large={step === 1 || undefined} data-between={between || undefined} data-done={Boolean(act) || watching || undefined}>
              <h2 className="card__title">{l.title}</h2>
              <p key={watching ? chapter : shown} ref={scrub === null && !between ? said : null} className="card__words" data-aloud={!quiet && scrub === null && beat.id !== "drop"}>
                {l.say?.split(" ").map((w, i) => <span key={i}>{w} </span>)}
              </p>
              {l.note && <p className="card__note">{l.note}</p>}
              {extra && <p className="card__mine">{extra}</p>}
              {watching && (
                <ol className="petal__track" ref={track}>
                  {WATCH.chapters.map((x, i) => (
                    <li key={x.id} style={{ flexGrow: x.seconds }} data-is={i < chapter ? "past" : i === chapter ? "now" : "next"}>
                      <button type="button" onClick={() => go({ id: "watch", from: i })} aria-label={x.title} aria-current={i === chapter ? "step" : undefined} title={x.title} />
                    </li>
                  ))}
                </ol>
              )}
              <div className="card__row">{presses}</div>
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
        {trial && <Paper {...over} />}
      </div>

      {desk !== null && (
        <Desk
          play={play}
          log={log}
          pages={pages}
          page={desk}
          onPage={setDesk}
          said={speak}
          onFile={(theory) => putAway(ROOM.key, theory)}
          onAgain={() => { writeCase(ROOM.key, null); setReached(0); Object.assign(now.current, { met: false, ...play.start?.() }); setDesk(null); go({ id: "open" }); }}
          onClose={leave}
          onNext={onNext}
        />
      )}
      <audio ref={voice} src={painted(ROOM.voice)} preload="auto" />
      {WATCH.voices.map((f, i) => <audio key={f} ref={(el) => void (told.current[i] = el)} src={painted(f)} preload="none" />)}
    </dialog>
  );
}

// what the stage shows at this moment
const sceneOf = (play, beat, n, tall) => (beat.id === "watch" ? play.WATCH.at(n.t, tall) : play.stageAt(beat, n, { tall }));

// ---- what hangs on the picture: labels, and the boxes round what can be chosen
function hang(n, stage, play, { tall, below }, tags, picks, [slip, shelf], [list, t]) {
  // the sheet lies a little over the foot of the picture, and the bar over its head
  const [w, h] = [n.size[0], n.size[1] - (below ? 14 : 0)], head = below ? (w > 600 ? 74 : 50) : Math.min(84, Math.max(66, h * 0.14));
  tags.forEach((el, i) => {
    if (!el) return;
    const it = list[i], on = Boolean(it) && stage.arrived && t > it.from && t < it.to;
    if (el.dataset.on !== String(on)) el.dataset.on = on;
    if (!on) return;
    if (el.textContent !== it.name) {
      el.textContent = it.name;
      el.half = [el.offsetWidth / 2 + 8, el.offsetHeight / 2 + 8];
    }
    const at = stage.where(it.at[0], it.at[1], it.scene), y = Math.min(h - el.half[1], Math.max(head + el.half[1], at[1]));
    let x = Math.min(w - el.half[0], Math.max(el.half[0], at[0]));
    // the slip of paper lies in the lower left of a wide picture, the glass slides in the lower
    // right, and no label under them
    if (!below && slip && y + el.half[1] > slip.offsetTop) x = Math.max(x, slip.offsetLeft + slip.offsetWidth + el.half[0]);
    if (!below && shelf && y + el.half[1] > shelf.offsetTop) x = Math.min(x, shelf.offsetLeft - el.half[0]);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  });
  if (!play.picks(n.beat.id)) return;
  for (const who in picks) {
    const el = picks[who];
    if (!el) continue;
    const [a, b, c, d] = play.boxOf(who, { tall, size: n.size, where: stage.where });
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
