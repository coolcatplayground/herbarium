import { useRef, useState } from "react";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import DoiLink from "./DoiLink";
import MoreSources from "./MoreSources";
import PoisonStory from "./poison/PoisonStory";
import { SOURCES, WAYS } from "../data/poisonStory";

// Three real, independently-evolved strategies insects use against toxic
// plant compounds. None of the three cited papers studies Vileplume or
// anything like it — each is cited only for the real mechanism, the same
// "grounded citation, speculative application" pattern used for Roselia's
// blue-arm theory. The toxins involved differ across the three real
// studies too (alkaloids for the enzymatic case, cardenolides for the
// other two) — that's honest: these are three real answers to the general
// problem of "a pollinator needs to survive a plant's toxic chemistry,"
// not three papers about one toxin.
//
// "examples" below are Pokémon-world pattern matches, not the specimen
// this Case File is built on — Vileplume itself isn't bound to any one
// strategy. Where a cohabitat claim is made, it's checked directly against
// the games' own wild-encounter tables (see cohabitat.note on each), not
// invented. Where no such claim is made, the example is included for
// strategy fit alone and says so.
const STRATEGIES = [
  {
    key: "detox",
    label: "Enzymatic Detoxification",
    tagline: "Break the toxin down before it acts",
    manuscriptId: "haas-2023-cyp336-detox",
    summary: [
      {
        tag: "Mechanism",
        text: "A family of cytochrome P450 enzymes (CYP336) intercepts the toxin in the gut and metabolizes it into an inactive form before it ever reaches its target.",
      },
      {
        tag: "What the studies found",
        text: "Bees, wasps and their relatives have all held on to the same family of detox enzymes across 281 million years of going their separate ways. Each line kept it independently, for the same job: clearing plant poisons out of nectar and pollen.",
      },
      {
        tag: "Trade-off",
        text: "Detox enzymes are metabolically expensive to run continuously and only work on toxins the enzyme has evolved to recognize \u2014 a new toxin structure can slip past entirely.",
      },
      {
        tag: "When it is too much",
        text: "An enzyme can only work so fast. Nectar in nature holds up to 5 parts of nicotine in a million, and that does bees no harm. At ten times as much the studies disagree: one found fewer bees alive after three weeks (47 of 100 instead of 61), others saw no difference. At 400 times as much, half of the bees died within two days. That the enzymes run out is our own conclusion from how fast they work. None of these studies watched it happen.",
      },
    ],
    examples: [
      {
        name: "Beedrill",
        pokemonName: "beedrill",
        rationale:
          "That work is about bees and wasps, and Beedrill is Kanto's most direct stand-in for them. Its whole design is built around a stinger that handles poison offensively, which suits a body that breaks toxins down rather than one that merely puts up with them.",
        cohabitat: {
          location: "Kanto Route 24",
          games: "Pok\u00e9mon Red, Blue & Yellow (1996/1998) \u2014 Generation I",
          companions: ["weedle", "oddish"],
          note: "The very first route in the series where these two appear together: Weedle (Beedrill's pre-evolution) and Oddish are both wild tall-grass encounters on Route 24 in the original Gen I games, per the games' own encounter tables \u2014 a checkable detail, not a guess.",
        },
      },
    ],
  },
  {
    key: "insensitivity",
    label: "Target-Site Insensitivity",
    tagline: "Redesign the lock so the toxin's key doesn't fit",
    manuscriptId: "dobler-2012-atpase-convergence",
    summary: [
      {
        tag: "Mechanism",
        text: "The toxin works by grabbing onto one specific spot on a protein the insect's cells depend on \u2014 here, the sodium pump that keeps nerve and muscle cells firing correctly. That's a lock-and-key fit: the toxin is shaped to grab that one spot. Insects that happened to have a slightly different shape right at that one spot \u2014 close enough that the pump still does its normal job, different enough that the toxin can't grab on \u2014 survived exposure that would otherwise kill them. Over generations, that slightly-different shape spread. The pump keeps working exactly as before; it's just no longer a lock the toxin's key fits.",
      },
      {
        tag: "What the studies found",
        text: "Insects from six unrelated groups were checked, and the same small handful of changes turned up again and again in the same few spots \u2014 separate lineages each finding the same fix on their own, rather than inheriting it from a shared ancestor.",
      },
      {
        tag: "Trade-off",
        text: "This only closes off the one lock the toxin was using. The toxin is still absorbed into the body and still circulating in the hemolymph, the fluid insects have in place of blood \u2014 if it can harm the insect through any other route, insensitivity at this one site does nothing to stop it.",
      },
      {
        tag: "When it is too much",
        text: "One study went looking, and found no limit. Milkweed bugs got food with none of the poison, or with one of three strengths of it, the last five times the first. On all three they grew faster than without, and the more there was, the more of it they stored in their bodies. A relative with the usual pump, the firebug, grew far worse on the same food. But there was a price: mothers that ate the poison all their lives had fewer young.",
      },
    ],
    examples: [
      {
        name: "Butterfree",
        pokemonName: "butterfree",
        rationale:
          "The real animal most associated with target-site insensitivity to plant toxins is, itself, a butterfly \u2014 the monarch. Butterfree is the direct Kanto analogue, and unlike Beedrill or Venomoth it's built around drinking nectar directly rather than stinging or storing, which fits a strategy that lets the toxin circulate rather than breaking it down or hoarding it.",
        cohabitat: {
          location: "Kanto Route 24",
          games: "Pok\u00e9mon Red, Blue & Yellow (1996/1998) \u2014 Generation I",
          companions: ["caterpie", "oddish"],
          note: "The very first route in the series where these two appear together: Caterpie (Butterfree's pre-evolution) and Oddish are both wild tall-grass encounters on Route 24 in the original Gen I games, per the games' own encounter tables.",
        },
      },
    ],
  },
  {
    key: "sequestration",
    label: "Sequestration",
    tagline: "Store the toxin, don't fight it",
    manuscriptId: "agrawal-2021-monarch-sequestration-cost",
    summary: [
      {
        tag: "Mechanism",
        text: "Instead of breaking the toxin down or resisting it, the insect selectively absorbs and stores it unmodified (or lightly converted) in its own tissues, repurposing the plant's weapon as its own defense against predators.",
      },
      {
        tag: "What the studies found",
        text: "Monarch caterpillars are choosy about which of milkweed's poisons they keep, and they turn the most dangerous one into a safer form before storing it. It is not free: caterpillars that do this grow measurably more slowly.",
      },
      {
        tag: "Trade-off",
        text: "Sequestration isn't free \u2014 the 2021 study is explicit that heavier sequestration directly predicted slower caterpillar growth. Carrying the toxin costs something, even successfully stored.",
      },
      {
        tag: "When it is too much",
        text: "It fills up. Raised on milkweeds with little poison, monarchs hold more of it than the leaves do. On the most poisonous ones they stop at about 3 grams in every kilogram of their dry weight, and store no more. Some of the rest goes straight through and leaves with the droppings, some is turned into something else on the way.",
      },
    ],
    examples: [
      {
        name: "Venomoth",
        pokemonName: "venomoth",
        rationale:
          "A poison-type moth that stores toxins defensively is exactly the sequestration shape \u2014 Venomoth's own Pok\u00e9dex flavor text already describes its wing scales as toxic to the touch, which reads as stored, weaponized toxin rather than a detox byproduct.",
        cohabitat: {
          location: "Kanto Route 24",
          games: "Pok\u00e9mon Red, Blue & Yellow (1996/1998) \u2014 Generation I",
          companions: ["venonat", "oddish"],
          note: "The very first route in the series where these two appear together: Venonat (Venomoth's pre-evolution) and Oddish are both wild tall-grass encounters on Route 24 in the original Gen I games, per the games' own encounter tables.",
        },
      },
      {
        name: "Dustox",
        pokemonName: "dustox",
        rationale:
          "A second, independent real-world pattern match rather than a coincidence: Dustox is a separate Bug/Poison moth line from a different region (Hoenn) that converges on the same design logic as Venomoth \u2014 poison-type moth, toxin worn as a defense rather than processed away.",
        cohabitat: {
          location: null,
          note: "Unlike Beedrill, Butterfree, and Venomoth's pre-evolutions, Dustox's own pre-evolution, Wurmple, doesn't cohabit with Oddish in any generation checked so far \u2014 Wurmple is Hoenn-native (introduced in Ruby & Sapphire) and Oddish's Hoenn routes and Wurmple's don't overlap. No \"first shared route\" exists to point to here, so none is claimed \u2014 Dustox is included for the strategy fit alone.",
        },
      },
    ],
  },
];

function SpeciesChip({ name, pokemonName, spriteIds }) {
  const id = spriteIds[pokemonName];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", width: "64px" }}>
      {id ? (
        <img src={thumbUrl(id)} alt={name} width={48} height={48} style={{ objectFit: "contain" }} onError={onSpriteError} />
      ) : (
        <div style={{ width: 48, height: 48 }} />
      )}
      <span className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-soft)", textAlign: "center" }}>{name}</span>
    </div>
  );
}

function CohabitatPanel({ cohabitat, spriteIds }) {
  if (!cohabitat) return null;

  if (!cohabitat.location) {
    // No verified shared route — say so plainly instead of implying one.
    return (
      <div className="case-example__note" style={{ marginTop: "12px", padding: "12px 14px", background: "var(--paper)", borderRadius: "10px", border: "1px dashed var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "4px" }}>In-Game Distribution</p>
        <p style={{ fontSize: "0.88rem", color: "var(--ink-soft)", margin: 0 }}>{cohabitat.note}</p>
      </div>
    );
  }

  return (
    <div className="case-example__note" style={{ marginTop: "12px", padding: "14px 16px", background: "var(--paper)", borderRadius: "10px", border: "1px solid var(--paper-shadow)" }}>
      <p className="eyebrow" style={{ fontSize: "0.85rem", marginBottom: "8px" }}>
        In-Game Distribution &mdash; {cohabitat.location} <span style={{ color: "var(--ink-soft)", fontWeight: 400 }}>({cohabitat.games})</span>
      </p>
      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "8px" }}>
        {cohabitat.companions.map((n) => (
          <SpeciesChip key={n} name={n[0].toUpperCase() + n.slice(1)} pokemonName={n} spriteIds={spriteIds} />
        ))}
      </div>
      <p style={{ fontSize: "0.88rem", color: "var(--ink-soft)", margin: 0 }}>{cohabitat.note}</p>
    </div>
  );
}

// Three answers, each in an insect that lives by it. The stage (poison/PoisonStory.jsx)
// tells how they work, and then the visitor picks one. The poison comes to it by itself:
// as much as it can take, and then more than that, because it is there that the three
// differ. The two buttons show how far this has come, and go to either half of it.
const HALVES = ["What it can take", "More than that"];

export default function PollinatorResistanceRoster({ manuscripts, spriteIds = {} }) {
  const [activeKey, setActiveKey] = useState("detox");
  const [run, setRun] = useState({ n: 0, past: false });
  const [part, setPart] = useState(0);
  const bars = useRef(null);
  const active = STRATEGIES.find((s) => s.key === activeKey);
  const citation = manuscripts[active.manuscriptId];

  // Where nothing moves, it does not come little by little: there it has come already.
  const begin = (way, past, moves) => {
    setActiveKey(way);
    setRun((r) => ({ n: r.n + 1, past }));
    setPart(moves ? (past ? 2 : 0) : past ? 3 : 1);
  };

  return (
    <div className="plate-frame case-console">
      <p className="eyebrow" style={{ marginBottom: "4px" }}>Three Real Answers to One Problem</p>
      <p style={{ color: "var(--ink-soft)", marginTop: 0, marginBottom: "20px" }}>
        A pollinator or herbivore that regularly encounters a toxic plant has to survive it somehow.
        Real biology has independently found (at least) three different working answers &mdash;
        select one to see how it actually works and the real study behind it.
      </p>

      <PoisonStory way={activeKey} run={run} part={part} onPart={setPart} bars={bars} onStart={(moves) => begin(activeKey, false, moves)}>
        {({ take, look, view, about, moves }) => {
          // from the flower, or out of the story, it goes to the insect; who is
          // already looking inside one looks inside the next
          const meet = () => {
            take();
            if (about || view === "flower") look("insect");
          };
          return (
            <>
              <div className="poison__run">
                <div className="poison__insects" role="group" aria-label="Three answers to a toxic plant">
                  {STRATEGIES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      className="poison__insect"
                      aria-pressed={s.key === activeKey}
                      onClick={() => {
                        meet();
                        begin(s.key, false, moves);
                      }}
                    >
                      <img src={`${import.meta.env.BASE_URL}poison/${WAYS[s.key].animal}-small.webp`} alt="" width="108" height="72" />
                      <span className="poison__who mono">{WAYS[s.key].name}</span>
                      <span className="poison__label">{s.label}</span>
                      <span className="poison__tagline mono">{s.tagline}</span>
                    </button>
                  ))}
                </div>
                {/* how full they are is the stage's to say, or the page's own where nothing moves */}
                <div className="poison__give" ref={bars} role="group" aria-label="How much poison" style={moves ? undefined : { "--first": part > 0 ? 1 : 0, "--second": part > 1 ? 1 : 0 }}>
                  {HALVES.map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      aria-current={!about && view !== "flower" && part >> 1 === i ? "step" : undefined}
                      onClick={() => {
                        meet();
                        begin(activeKey, i > 0, moves);
                      }}
                    >
                      {name}
                      {/* the same once more on red, laid over it as far as it has come */}
                      <span className="poison__come" aria-hidden="true">{name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="case-summary poison__text">
                {active.summary.map((s) => (
                  <p key={s.tag} style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>
                    <span className="eyebrow">{s.tag}</span>
                    {s.text}
                  </p>
                ))}
              </div>
            </>
          );
        }}
      </PoisonStory>

      <div style={{ marginTop: "22px", paddingTop: "18px", borderTop: "1.5px dashed var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ marginBottom: "10px", color: "var(--specimen-red)" }}>
          Who Might Actually Use This &mdash; Pok&eacute;mon-World Examples
        </p>
        <div style={{ display: "grid", gap: "16px" }}>
          {active.examples.map((ex) => (
            <div
              key={ex.name}
              className="case-example"
            >
              <SpeciesChip name={ex.name} pokemonName={ex.pokemonName} spriteIds={spriteIds} />
              <div>
                <p style={{ fontWeight: 700, margin: "0 0 4px", fontSize: "0.95rem" }}>{ex.name}</p>
                <p style={{ fontSize: "0.9rem", color: "var(--ink-soft)", margin: 0 }}>{ex.rationale}</p>
                <CohabitatPanel cohabitat={ex.cohabitat} spriteIds={spriteIds} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: "22px", padding: "16px 18px", background: "var(--paper)", borderRadius: "10px", border: "1px solid var(--paper-shadow)" }}>
        <p className="eyebrow" style={{ marginBottom: "8px" }}>Citation for This Strategy</p>
        {citation ? (
          <>
            <p style={{ margin: "0 0 4px", fontWeight: 600, fontSize: "0.9rem" }}>{citation.title}</p>
            <p className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-soft)", margin: "0 0 4px" }}>
              {[citation.authors, citation.year, citation.journal].filter(Boolean).join(" \u00b7 ")}
            </p>
            <p style={{ margin: "0 0 10px" }}>
              <DoiLink doi={citation.doi} />
            </p>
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
          </>
        ) : (
          <p className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-soft)", margin: 0 }}>Loading citation&hellip;</p>
        )}
        <MoreSources of={SOURCES} />
      </div>
    </div>
  );
}

