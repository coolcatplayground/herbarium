import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import { SPECIMENS, formatNo } from "../data/collection";
import { AXES, SKIP, answerSlug, pictureOf, picturesFor, walkKey } from "../data/determination";
import { getHabitat } from "../data/habitatMap";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import { plateCardUrl } from "../data/plates";
import { specimenName } from "../data/specimenName";
import useDocumentTitle from "../hooks/useDocumentTitle";
import useMediaQuery from "../hooks/useMediaQuery";
import BackToGallery from "../components/BackToGallery";
import RoomBackdrop from "../components/RoomBackdrop";
import SpecimenCase from "../components/SpecimenCase";
import SpecimenTray from "../components/SpecimenTray";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;

// One question, answered by picking a picture. Pointing at an answer lights up
// what it would leave in the tray.
function Question({ step, onAnswer, onPoint, heading }) {
  const { axis, choices } = step;
  return (
    <>
      <p className="eyebrow trail__label">{axis.label}</p>
      <div className="trail__ask">
        <h3 ref={heading} tabIndex={-1}>{axis.question}</h3>
        <button type="button" className="paper-button mono" onClick={() => onAnswer(step, SKIP)}>
          Skip this character
        </button>
      </div>
      <ul className="choices" data-axis={axis.param}>
        {choices.map(({ value, count }, i) => (
          <li key={value} style={{ "--turn": `${i * 26}ms` }}>
            <button
              type="button"
              className="choice"
              onPointerEnter={(e) => e.pointerType === "mouse" && onPoint(value)}
              onPointerLeave={() => onPoint(null)}
              onFocus={() => onPoint(value)}
              onBlur={() => onPoint(null)}
              onClick={(e) => onAnswer(step, value, e.currentTarget.querySelector("img"))}
            >
              {pictureOf(axis, value) && <img src={painted(pictureOf(axis, value))} alt="" />}
              <span className="choice__label">
                <span>{value}</span>
                <span className="choice__count mono">
                  {count}
                  <span className="sr-only">{count === 1 ? " specimen" : " specimens"}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// A question already behind you: what was answered, and the way back to it.
function Answered({ step, onChange }) {
  const { axis, status, value, size } = step;
  const picture = value && pictureOf(axis, value);
  return (
    <div className="trail__answer">
      <span className="trail__picture" data-axis={axis.param}>
        {picture && <img src={painted(picture)} alt="" />}
      </span>
      <p>
        <span className="trail__label mono">{axis.label}</span>
        {status === "skipped" ? (
          <span className="trail__value trail__value--quiet">Skipped</span>
        ) : (
          <span className="trail__value">{value}</span>
        )}
      </p>
      {status === "settled" ? (
        <span className="trail__same mono">the same for all {size}</span>
      ) : (
        <button type="button" className="paper-button mono" onClick={() => onChange(step)}>
          change<span className="sr-only"> {axis.label}</span>
        </button>
      )}
    </div>
  );
}

// A real sheet carries a slip for every determination ever made of it: what it
// was found to be, by whom, and when.
function Determined({ specimen, heading }) {
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <section className="slip">
      <SpecimenCase
        sprite={plateCardUrl(specimen.name) ?? thumbUrl(specimen.id)}
        name={specimen.name}
        onSpriteError={onSpriteError}
      />
      <div>
        <p className="eyebrow">Determined</p>
        <h3 ref={heading} tabIndex={-1}>{specimenName(specimen.name)}</h3>
        <p className="mono slip__line">{formatNo(specimen.no)}</p>
        <p className="mono slip__line">Det. a visitor, {today}</p>
        <Link to={`/specimen/${specimen.name}`} className="contact-button contact-button--primary">
          Open its sheet
        </Link>
      </div>
    </section>
  );
}

export default function DeterminationKey() {
  useDocumentTitle("The Determination Key");
  // The answers live in the address, so Back takes the last one back, and coming
  // home from a specimen's page finds the trail as it was left.
  const [params, setParams] = useSearchParams();
  const [pointed, setPointed] = useState(null);
  const small = useMediaQuery("(max-width: 1000px)");
  const table = useRef(null);
  const sheet = useRef(null);
  const heading = useRef(null);
  // The picture just picked, and where it was: it travels to its place on the trail.
  const flight = useRef(null);

  // The key has to read habitats the same way the gallery does, overrides
  // included — otherwise Cacnea keys out as unspecialised here while its own
  // specimen face and the gallery both file it under nocturnal-function. Null
  // until they are read: a question asked before then has the wrong answers.
  const [habitatOverrides, setHabitatOverrides] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadHabitatOverrides().then((o) => !cancelled && setHabitatOverrides(o));
    return () => {
      cancelled = true;
    };
  }, []);

  const specimens = useMemo(() => {
    if (!habitatOverrides) return [];
    return SPECIMENS.map((s) => ({ ...s, habitatName: getHabitat(s.type, habitatOverrides[s.name]).name }));
  }, [habitatOverrides]);

  const { steps, pool, status } = useMemo(() => walkKey(specimens, (axis) => params.get(axis.param)), [specimens, params]);
  const asking = steps.find((s) => s.status === "asking");
  const lit = useMemo(
    () => (asking && pointed ? new Set(pool.filter((s) => s[asking.axis.key] === pointed).map((s) => s.name)) : null),
    [asking, pointed, pool],
  );

  // Gives an answer, or with none takes it back; either way whatever was said
  // after it no longer holds.
  function answer(step, value, picture) {
    const next = {};
    for (const s of steps.slice(0, step.index)) {
      if (s.status === "answered" || s.status === "skipped") next[s.axis.param] = params.get(s.axis.param);
    }
    if (value) next[step.axis.param] = value === SKIP ? SKIP : answerSlug(value);
    flight.current = { index: step.index, from: picture?.getBoundingClientRect() };
    setPointed(null);
    setParams(next);
  }

  // After an answer the list of pictures it was picked from is gone, and with it
  // the place the reader was looking at and the button that had the focus. So the
  // picture flies to the trail, the next question comes into view, and the focus
  // goes along.
  useLayoutEffect(() => {
    const flown = flight.current;
    flight.current = null;
    if (!flown || !heading.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = sheet.current.querySelectorAll(".trail__picture")[flown.index]?.querySelector("img");
    if (flown.from && to && !calm) {
      const at = to.getBoundingClientRect();
      const dx = flown.from.left + flown.from.width / 2 - at.left - at.width / 2;
      const dy = flown.from.top + flown.from.height / 2 - at.top - at.height / 2;
      to.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${flown.from.width / at.width})`, zIndex: 5 }, { transform: "none", zIndex: 5 }],
        { duration: 620, easing: "cubic-bezier(.3, .8, .25, 1)" },
      );
    }
    heading.current.focus({ preventScroll: true });
    // On a small screen the tray stands above the questions, and what the answer
    // did to it is half the point, so there the view opens on the tray.
    const asked = heading.current.closest(".trail");
    const view = small && asked ? table.current.querySelector(".key__tray") : sheet.current;
    if (view.getBoundingClientRect().top < 80 || heading.current.getBoundingClientRect().bottom > window.innerHeight - 160) {
      view.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
  }, [params, small]);

  // The next question's pictures, fetched while this one is being thought about.
  const next = asking && AXES[asking.index + 1];
  useEffect(() => {
    if (next) for (const p of picturesFor(next)) new Image().src = painted(p);
  }, [next]);

  return (
    <div className="container threshold key-page">
      <RoomBackdrop image="rooms/key-hall.webp" focus="2%" />
      {/* The key is reached from the gallery's filter row rather than the nav,
          so it carries its own way back. */}
      <BackToGallery className="mono room-tag key-page__back" />
      <div ref={table} className="key" data-status={status}>
        <section className="page-intro placard key-page__intro">
          <p className="eyebrow">Determinavit</p>
          <h2>The Determination Key</h2>
          <p>
            Real herbaria call this process determination &mdash; working out what a specimen actually
            is, and leaving a record of how you got there.
          </p>
          <details className="fold">
            <summary>A note on how to read this</summary>
            <p>
              We've laid it out the way a printed identification key traditionally is: nested, one
              step revealed under the last, narrowing the field with each answer you give. A couple of
              steps here offer more than two options at once, which technically makes this a
              polytomous key rather than a strictly binary dichotomous one &mdash; and unlike paper,
              you can always go back and change an earlier answer without starting over.
            </p>
            <p>
              The four characters below sort by classification &mdash; type pairing, evolutionary
              stage, generation, and form &mdash; not by what a specimen actually looks like. A true
              botanical key leans on leaf shape and growth habit instead, which is a slower,
              one-by-one kind of looking we haven't done for the whole roster yet. Think of this as
              the first pass, with the visual work still ahead of us.
            </p>
          </details>
        </section>

        <div ref={sheet} className="plate-frame key__sheet">
          {!habitatOverrides ? (
            <p className="mono" style={{ color: "var(--ink-soft)", margin: 0 }}>
              Opening the key&hellip;
            </p>
          ) : (
            <>
              <ol className="trail">
                {steps.map((step) => (
                  <li key={step.axis.key} className="trail__stop" data-status={step.status}>
                    <span className="trail__knot mono" aria-hidden="true">{step.index + 1}</span>
                    {step.status === "asking" ? (
                      <Question step={step} onAnswer={answer} onPoint={setPointed} heading={heading} />
                    ) : (
                      <Answered step={step} onChange={(s) => answer(s, null)} />
                    )}
                  </li>
                ))}
              </ol>

              {status === "determined" && <Determined specimen={pool[0]} heading={heading} />}
              {status === "exhausted" && (
                <section className="key__limit">
                  <h3 ref={heading} tabIndex={-1}>{pool.length} specimens fit</h3>
                  <p>
                    Every character here has been answered or skipped, and {pool.length} specimens
                    still land in exactly the same spot. That's a real limit of sorting by
                    classification alone &mdash; telling them apart from here would take an actual
                    look at leaf shape and growth habit, not just what's on file.
                  </p>
                </section>
              )}
              {steps.length > 1 && (
                <button type="button" className="paper-button mono key__again" onClick={() => answer(steps[0], null)}>
                  Start over
                </button>
              )}
            </>
          )}
        </div>

        <aside className="framed key__tray" aria-label="The specimens still possible">
          <div className="framed__picture">
            <SpecimenTray pool={pool} lit={lit} named={status !== "asking"} few={small ? 3 : 12} height={small ? 164 : 470} />
          </div>
          <span
            className="framed__moulding"
            aria-hidden="true"
            style={{ borderImageSource: `url(${painted("frames/green.webp")})` }}
          />
          <p className="brass key__count mono" role="status">
            {!habitatOverrides ? "…" : status === "determined" ? "Determined" : `${pool.length} candidates ${status === "asking" ? "so far" : "left"}`}
          </p>
        </aside>
      </div>
    </div>
  );
}
