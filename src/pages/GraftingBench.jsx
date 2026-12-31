import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { SPECIMENS } from "../data/collection";
import { COMPANIONS } from "../data/companions";
import graftingCases from "../data/graftingCases";
import { readCase } from "../data/caseLog";
import { loadManuscripts } from "../data/manuscriptsLoader";
import useDocumentTitle from "../hooks/useDocumentTitle";
import RoomBackdrop from "../components/RoomBackdrop";
import CasePanels from "../components/room/CasePanels";

// Every picture a case can show, by picture number: the specimens held here and
// the insects that only appear beside them.
const SPRITE_IDS = { ...COMPANIONS, ...Object.fromEntries(SPECIMENS.map((s) => [s.name, s.id])) };

// Each case is grounded in a real specimen's own field note (see
// public/field-notes.txt) and real, open-access research — not invented
// placeholders. The papers behind it are fetched live from manuscripts.txt
// (see the pages of its file, components/room/) rather than duplicated here
// as hardcoded text. `finds` are the three things to be found in it.
const TRAITS = {
  pigment: {
    label: "Roselia's Flower Pigment",
    caseNumber: "01",
    finds: ["make", "keep", "move"],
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
    finds: ["fold", "night", "shut"],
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

// Every case opens into a room of its own, where one finds out for oneself. Its file is
// fetched when somebody comes near it.
const fetchRoom = { pigment: () => import("../components/room/PetalRoom"), succulence: () => import("../components/room/DroughtRoom"), toxinResistance: () => import("../components/room/PoisonRoom") };
const ROOMS = Object.fromEntries(Object.entries(fetchRoom).map(([key, get]) => [key, lazy(get)]));
const ASKS = Object.fromEntries(Object.values(graftingCases).map((c) => [c.caseKey, c.asks]));
const PANELS = Object.entries(TRAITS).map(([key, t]) => ({ key, number: t.caseNumber, label: t.label, asks: ASKS[key], picture: `cases/panel-${key}`, wide: t.wide && `cases/panel-${key}-wide`, finds: t.finds }));

export default function GraftingBench() {
  useDocumentTitle("The Grafting Bench");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  // The address says which case is open, over the bench: ?case=pigment.
  const asked = searchParams.get("case"), open = TRAITS[asked] ? asked : null, Room = ROOMS[open];
  const [manuscripts, setManuscripts] = useState({});
  const [origin, setOrigin] = useState(null); // the panel a room opened out of
  const pushed = useRef(false); // whether going back leads to the bench

  const enter = (key, from = null) => {
    setOrigin(from);
    pushed.current = true;
    navigate(`/grafting-bench?case=${key}`);
  };
  const shut = () => {
    if (pushed.current) navigate(-1);
    else navigate("/grafting-bench", { replace: true });
    pushed.current = false;
  };
  // the next case that has not been put away yet: it takes the place of this one, so that
  // going back still leads to the bench
  const KEYS = Object.keys(TRAITS), later = open && [...KEYS.slice(KEYS.indexOf(open) + 1), ...KEYS.slice(0, KEYS.indexOf(open))].find((key) => !readCase(key).filed);
  const onNext = later && {
    name: `On to Case ${TRAITS[later].caseNumber}`,
    go: () => {
      setOrigin(null);
      navigate(`/grafting-bench?case=${later}`, { replace: true });
    },
  };

  useEffect(() => {
    if (later) fetchRoom[later]();
  }, [later]);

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
      <CasePanels cases={PANELS} onOpen={enter} onNear={(key) => fetchRoom[key]()} />
      {Room && (
        <Suspense fallback={null}>
          <Room
            key={open}
            origin={origin}
            onClose={shut}
            onNext={onNext}
            file={{ summary: TRAITS[open].summary, journal: TRAITS[open].journal, manuscripts, spriteIds: SPRITE_IDS }}
          />
        </Suspense>
      )}
    </div>
  );
}
