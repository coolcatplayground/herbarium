import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import GeneExpressionConsole from "../components/GeneExpressionConsole";
import SucculenceConsole from "../components/SucculenceConsole";
import { SOURCES as SHINY } from "../data/shinyStory";
import { SOURCES as DROUGHT } from "../data/droughtStory";
import { SPECIMENS } from "../data/collection";
import { COMPANIONS } from "../data/companions";
import graftingCases from "../data/graftingCases";
import { specimenName } from "../data/specimenName";
import { loadManuscripts } from "../data/manuscriptsLoader";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";
import DoiLink from "../components/DoiLink";
import MoreSources from "../components/MoreSources";
import CasePanels from "../components/room/CasePanels";

// Every picture a case can show, by picture number: the specimens held here and
// the insects that only appear beside them.
const SPRITE_IDS = { ...COMPANIONS, ...Object.fromEntries(SPECIMENS.map((s) => [s.name, s.id])) };

// Each case is grounded in a real specimen's own field note (see
// public/field-notes.txt) and real, open-access research — not invented
// placeholders. Each case's supporting citation is fetched live from
// manuscripts.txt (see manuscriptId below) rather than duplicated here
// as hardcoded text.
const TRAITS = {
  pigment: {
    label: "Roselia's Flower Pigment",
    caseNumber: "01",
    specimenName: "roselia",
    manuscriptId: "lu-2021-rose-anthocyanin",
    interactionType: "expression",
    finds: ["make", "keep", "move"],
    also: SHINY,
    summary: [
      {
        tag: "Abstract",
        text: "A light-pink miniature rose was compared with a naturally deep-pink version of itself. The deeper colour did not come from one gene switching on. Three separate stages had all been turned up together: making the pigment, keeping it from breaking down, and moving it into the cell\u2019s storage compartment.",
      },
      {
        tag: "Hypothesis",
        text: "If Roselia's bloom intensity runs on the same real mechanism, tuning expression across these same three stages should reproduce the same pale-to-deep gradient.",
      },
      {
        tag: "Result",
        text: "A gene-expression model explains variation within one individual \u2014 exactly what Roselia's own two-flower, two-color design calls for. A Punnett square only explains variation between separate individuals from a cross, which makes it the wrong tool here.",
      },
    ],
  },
  succulence: {
    label: "Cacnea's Water Economy",
    caseNumber: "02",
    specimenName: "cacnea",
    manuscriptId: "fraderasoler-2022-succulent-cell-walls",
    interactionType: "succulence",
    finds: ["fold", "night", "shut"],
    also: DROUGHT,
    summary: [
      {
        tag: "Abstract",
        text: "A succulent holds water in tissue whose cell walls can fold inward and refill without tearing — the plant visibly shrinks as it empties, then swells again when the rain comes. Quite separately, some plants open their pores at night rather than in the heat of the day, taking in carbon dioxide while the air is cool and damp and spending it the next morning behind closed pores. Two different mechanisms, each studied on its own.",
      },
      {
        tag: "Hypothesis",
        text: "A real plant doesn't tune itself mid-drought \u2014 it meets the dry season already built a certain way, and the season does the rest. So the honest test isn't adjusting two mechanisms against each other; it's fixing a specimen's build and running time forward to see which day it fails on, and why.",
      },
      {
        tag: "Result",
        text: "Storage and timing fail in genuinely different ways, which only becomes visible once time is running: a rigid-walled specimen ruptures with water still in the tank, while a well-built one survives by entering CAM idling and earning nothing for weeks. Surviving and growing turn out to be separate outcomes \u2014 and the same storage-plus-timing combination shows up independently across 80-plus unrelated real plant families, and in a second, unrelated cactus Pok\u00e9mon.",
      },
    ],
  },
  toxinResistance: {
    label: "Vileplume's Toxic Pollen",
    caseNumber: "03",
    specimenName: "vileplume",
    manuscriptId: "haas-2023-cyp336-detox",
    finds: ["bee", "bug", "worm"],
    wide: true, // it is the last of them, see CasePanels
    summary: [
      {
        tag: "Abstract",
        text: "Insects have arrived at three separate ways of living with a toxic plant, each evolved independently: break the poison down before it does harm, change the part of the body the poison grabs onto so it no longer fits, or swallow the poison and store it for your own use. Three answers to one problem \u2014 not three competing theories about one answer.",
      },
      {
        tag: "Hypothesis",
        text: "Vileplume's pollen is framed, in-universe, as toxic enough to be genuinely dangerous, not just an allergen. If something regularly handled it, real biology says it would need one of these three strategies (or more than one at once) to survive \u2014 which fits best?",
      },
      {
        tag: "Result",
        text: "There isn't one right answer to test against \u2014 real biology has already solved this problem three separate ways, and a real community around one toxic plant can easily run several of these strategies side by side in different species. The roster is the case itself, not a verdict.",
      },
    ],
    journal: "Truth is, nobody's actually run any of these three tests on Vileplume's own pollen \u2014 we don't know which mechanism a real specimen would need, or even how many different toxins are packed into one flower. It's entirely possible it isn't one clean toxin at all, but a cocktail: something an enzymatic-detox insect could shrug off, sitting right next to a compound only a target-site-insensitive insect could survive. A single real flower producing several structurally different defenses at once isn't far-fetched \u2014 plenty of real plants do exactly that. Filing this case as an open research proposal, not a conclusion. The actual test subject is still out in the field.",
  },
};

// Cases that open into a room of their own, where one finds out for oneself. The others are
// still read below the panels.
const fetchRoom = { pigment: () => import("../components/room/PetalRoom"), succulence: () => import("../components/room/DroughtRoom"), toxinResistance: () => import("../components/room/PoisonRoom") };
const ROOMS = Object.fromEntries(Object.entries(fetchRoom).map(([key, get]) => [key, lazy(get)]));
const ASKS = Object.fromEntries(Object.values(graftingCases).map((c) => [c.caseKey, c.asks]));
const PANELS = Object.entries(TRAITS).map(([key, t]) => ({ key, number: t.caseNumber, label: t.label, asks: ASKS[key], picture: `cases/panel-${key}`, wide: t.wide && `cases/panel-${key}-wide`, finds: t.finds }));

export default function GraftingBench() {
  useDocumentTitle("The Grafting Bench");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  // The address says which case is open: ?case=pigment. One with a room of its own opens over
  // the bench; the others open below the panels.
  const asked = searchParams.get("case"), requested = TRAITS[asked] ? asked : null;
  const Room = ROOMS[requested], traitKey = Room ? null : requested;
  const [manuscripts, setManuscripts] = useState({});
  const [origin, setOrigin] = useState(null); // the panel a room opened out of
  const pushed = useRef(false); // whether going back leads to the bench

  const open = (key, from = null) => {
    setOrigin(from);
    pushed.current = true;
    navigate(`/grafting-bench?case=${key}`);
  };
  const shut = () => {
    if (pushed.current) navigate(-1);
    else navigate("/grafting-bench", { replace: true });
    pushed.current = false;
  };

  // A case below the panels comes into view when it is asked for, also with the bench
  // already open, when the page itself does not change.
  const drawer = useRef(null);
  useEffect(() => {
    if (traitKey) drawer.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [traitKey]);

  useEffect(() => {
    let cancelled = false;
    loadManuscripts().then((list) => {
      if (cancelled) return;
      const byId = {};
      list.forEach((m) => {
        byId[m.id] = m;
      });
      setManuscripts(byId);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const trait = TRAITS[traitKey];
  const citation = trait && manuscripts[trait.manuscriptId];

  return (
    <div className="container threshold grafting-page" style={{ padding: "40px 24px 100px" }}>
      <RoomBackdrop image="rooms/grafting-bench.webp" focus="75%" />
      <section className="page-intro placard">
        <p className="eyebrow">Where Two Things Meet</p>
        <h2 style={{ fontSize: "var(--step3)" }}>The Grafting Bench</h2>
        <p style={{ color: "var(--ink-soft)" }}>
          A graft only takes when the tissue underneath is actually compatible &mdash; force two
          incompatible species together and it fails cleanly rather than pretending to succeed.
          This bench runs the same test on Pok&eacute;mon's world: take a real study, hold it up
          against a specimen already in the Herbarium, and see how far it actually reaches. Some
          cases graft clean all the way through &mdash; a real mechanism, applied directly. Others
          only reach partway, and the case says so rather than forcing the rest.
        </p>
      </section>

      {/* The cases come right after the room: the first thing on this page that can be
          pressed. What the second card used to say stands on the strip above them. */}
      <section className="bench-cases placard">
        <h2>Case Files</h2>
        <p>
          Pull up a stool. Every case starts the same way: a real specimen from the Herbarium and
          a real, open-access paper. After that, all bets are off &mdash; some end with satisfying
          answers, others with better questions.
        </p>
      </section>
      <CasePanels cases={PANELS} now={traitKey} onOpen={open} onNear={(key) => fetchRoom[key]?.()} />
      {Room && (
        <Suspense fallback={null}>
          <Room
            key={requested}
            origin={origin}
            onClose={shut}
            file={{ summary: TRAITS[requested].summary, journal: TRAITS[requested].journal, manuscripts, spriteIds: SPRITE_IDS }}
          />
        </Suspense>
      )}

      {trait && (
        <div ref={drawer} className="plate-frame case-file bench-case">
          <div style={{ marginBottom: "20px" }}>
            <p className="eyebrow" style={{ marginBottom: "4px" }}>
              Case {trait.caseNumber} &mdash; {trait.label}
            </p>
            <Link
              to={`/specimen/${trait.specimenName}`}
              className="mono"
              style={{ fontSize: "0.7rem", color: "var(--specimen-red)", textDecoration: "none" }}
            >
              &rarr; see {specimenName(trait.specimenName)}&rsquo;s full field note
            </Link>
          </div>

          {/* The instrument comes before the argument for it.
              Measured in the browser rather than judged by eye: with the
              Abstract/Hypothesis/Result block sitting above, the first control on
              this page was at 1467px and the specimen diagram at 1761px — past
              two full screens at a 720px viewport, with nothing touchable visible
              on the first one. A visitor decided whether to stay before reaching
              anything they could press. Each console carries its own one-line
              framing, so nothing is orphaned by the move.

              It also stops the case spoiling itself: "Result" describes what the
              console is about to show you. Read before, it is a spoiler; read
              after, it is the payoff. */}
          {trait.interactionType === "expression" ? <GeneExpressionConsole /> : <SucculenceConsole spriteIds={SPRITE_IDS} />}

          <div className="case-summary">
            {trait.summary.map((s) => (
              <p key={s.tag} style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>
                <span className="eyebrow">{s.tag}</span>
                {s.text}
              </p>
            ))}
          </div>

          {/* The way from what is said here to the papers behind it: a claim nobody can check is
              exactly what this project's Reading Room exists to avoid. */}
          <div style={{ marginTop: "24px", padding: "16px 18px", background: "var(--paper)", borderRadius: "10px", border: "1px solid var(--paper-shadow)" }}>
            <p className="eyebrow" style={{ margin: "0 0 8px" }}>Supporting Literature</p>
            {citation ? (
              <>
                <p style={{ margin: "0 0 4px", fontWeight: 600, fontSize: "0.9rem" }}>{citation.title}</p>
                <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "0 0 4px" }}>
                  {[citation.authors, citation.year, citation.journal].filter(Boolean).join(" \u00b7 ")}
                </p>
                <p style={{ margin: "0 0 10px" }}>
                  <DoiLink doi={citation.doi} />
                </p>
                <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                  <a
                    href={citation.link}
                    target="_blank"
                    rel="noreferrer"
                    className="mono"
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--botanical-green-deep)",
                      textDecoration: "none",
                      border: "1px solid var(--botanical-green)",
                      borderRadius: "999px",
                      padding: "4px 12px",
                    }}
                  >
                    Read the paper &#8599;
                  </a>
                  <Link to={`/manuscripts?paper=${citation.id}`} className="mono" style={{ fontSize: "0.72rem", color: "var(--specimen-red)", textDecoration: "none" }}>
                    &rarr; full entry in the Reading Room
                  </Link>
                </div>
              </>
            ) : (
              <p className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", margin: 0 }}>Loading citation&hellip;</p>
            )}
            {/* what the animation says beyond that paper */}
            {trait.also && <MoreSources of={trait.also} />}
          </div>

          <div className="case-journal">
            <p className="eyebrow" style={{ marginBottom: "8px" }}>From the Field Journal</p>
            {trait.interactionType === "expression" ? (
              <p style={{ margin: 0 }}>
                Notice that pushing any single slider to 100 doesn't guarantee a deep color if the
                other two stay low &mdash; the bottleneck label tracks whichever stage is currently
                most limiting. That's how real biosynthetic pathways behave: output is capped by the
                most restrictive step, not the average of all of them, which is exactly why the real
                paper singles out CHS as "the primary rate-limiting enzyme" rather than treating all
                fifteen differentially expressed genes as equally important.
              </p>
            ) : (
              <p style={{ margin: 0 }}>
                Run a rigid cortex on an obligate CAM schedule and watch what actually kills it: it
                ruptures on day nine with 13% of its water still in the tank. Flawless stomatal timing
                doesn&rsquo;t save tissue that can&rsquo;t fold as it empties &mdash; the two
                mechanisms fail in genuinely different ways, and only one of those failures is about
                running out of water. Then try every combination. Exactly one reaches the rains: deep
                elastic parenchyma committed to nocturnal uptake from day one. The facultative build
                misses by three days, which is the honest result rather than a tuned one &mdash; in an
                unbroken drought, commitment beats flexibility, and the reason real facultative CAM
                plants exist is that most climates aren&rsquo;t unbroken droughts. They&rsquo;re
                variable, and switching only pays when there&rsquo;s something to switch back to.
                Worth noting what the winner actually earned: it survives by spending most of the
                season sealed shut, gaining nothing. Surviving and growing come apart entirely, and a
                real desert plant spends most of its life on the wrong side of that gap.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
