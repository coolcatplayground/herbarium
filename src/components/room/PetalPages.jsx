import { STAGES } from "../../data/pigmentModel";
import { SOURCES } from "../../data/shinyStory";
import MoreSources from "../MoreSources";
import { Notes, Papers, Study } from "./pages";

// The texts of Case 01, as the pages of its file (Desk.jsx). They stood on the page of the
// Grafting Bench before, beside sliders where now there are knobs.

// What is said about a stage or a lever: its name, the genes or enzymes behind it, and what it does.
const Lever = ({ name, genes, children }) => (
  <section className="file-lever">
    <h3>{name} <span className="mono">({genes})</span></h3>
    <p>{children}</p>
  </section>
);

export default function petalPages({ summary, manuscripts }) {
  return [
    {
      key: "study", name: "The study", short: "Study", title: "What this case is about",
      body: (
        <Study summary={summary} specimen="roselia">
          Notice that pushing any single knob to 100 doesn&rsquo;t guarantee a deep color if the
          other two stay low &mdash; the bottleneck label tracks whichever stage is currently
          most limiting. That&rsquo;s how real biosynthetic pathways behave: output is capped by the
          most restrictive step, not the average of all of them, which is exactly why the real
          paper singles out CHS as &ldquo;the primary rate-limiting enzyme&rdquo; rather than treating all
          fifteen differentially expressed genes as equally important.
        </Study>
      ),
    },
    {
      key: "red", name: "The red hand", short: "Red", title: "Three Stages, Turned Up Together",
      body: (
        <>
          <p>
            Adjust expression across the three stages to watch pigment intensity shift from pale
            to deep. This models intensity specifically &mdash; the separate question of red versus blue
            hue is addressed on the next page.
          </p>
          {STAGES.map((s) => <Lever key={s.key} name={s.label} genes={s.genes}>{s.description}</Lever>)}
        </>
      ),
    },
    {
      key: "blue", name: "The blue hand", short: "Blue", title: "Theorizing the Blue Arm",
      body: (
        <>
          <p className="eyebrow file-page__mark">Speculative, Not From the Cited Manuscript</p>
          <Notes
            of={[
              ["Constraint", <>Real roses genetically lack <em>F3&#39;5&#39;H</em>, the enzyme needed to make delphinidin, the anthocyanin most responsible for blue/violet color. No natural rose has ever been blue because of it.</>],
              ["Precedent", <>Engineering a blue-ish rose took inserting a foreign F3&#39;5&#39;H gene <em>and</em> separately raising vacuolar pH via NHX genes &mdash; neither alone was enough, and even that real result reads as muddy lavender, not clean blue, because residual red pigment stays mixed in.</>],
              ["The Missing Lever", <>No real rose paper tests actively clearing the competing red pigment, because no breeder wants it: real roses already suppress an anthocyanin-degrading enzyme via high tannin content, part of why cut roses hold color so long. Reversing that fights the entire goal of rose breeding, which is exactly why it&rsquo;s untested rather than disproven.</>],
            ]}
          />
          <Lever name="Hypothetical Delphinidin Pathway" genes={<>F3&#39;5&#39;H-like activity &mdash; absent in every real rose</>}>
            Nothing in a real rose does this. It is the first of the three knobs, and the other two do little without it.
          </Lever>
          <Lever name="Vacuolar pH Shift" genes="NHX-like activity">
            Rose sap is sour, and in sour sap even the right pigment looks reddish. Delphinidin
            without a matching pH shift reads muddy violet-red, not blue &mdash; real engineered
            blue roses needed pH and pigment addition together, and even then couldn&rsquo;t clear the
            leftover red the way the next lever theorizes.
          </Lever>
          <Lever name="Anthocyanin Decomposition Pathway" genes={<>ADE/POD activity &mdash; naturally suppressed in real roses</>}>
            Models what happens if Roselia&rsquo;s blue arm had much lower tannin content, freeing
            this enzyme to actively clear pigment. The cited paper doesn&rsquo;t show this is
            selective for red-type anthocyanins over blue-type &mdash; treating it as clearing
            mainly the competing red, leaving delphinidin intact, is this theory&rsquo;s own reach
            past what&rsquo;s actually demonstrated.
          </Lever>
          <p>
            Two honest ways this could actually work in Roselia, neither observed in any real
            rose: (1) tissue-specific activation of genes no real rose carries, switched on only
            in the blue arm, or (2) Roselia isn&rsquo;t one genotype at all but a graft chimera &mdash;
            two genetically distinct plant lineages fused into one body, each running its own
            real chemistry. Real botany has a documented example of exactly that: +Laburnocytisus
            adamii, a 19th-century graft-chimera that grows two visually and genetically distinct
            flower types on one plant because it&rsquo;s literally two plants fused, not a mutation.
          </p>
        </>
      ),
    },
    {
      key: "shiny", name: "The shiny one", short: "Shiny", title: "The Shiny Form: Deep Purple & Black",
      body: (
        <>
          <Notes
            of={[
              ["Observation", "Shiny Roselia shifts its left arm from pink to deep purple and its right arm from blue to black."],
              ["Purple", <>No new mechanism required. A real rose cultivar, &ldquo;Black Magic,&rdquo; carries nearly double the anthocyanin concentration of a pink rose (1400 vs 800 &micro;g/g) using the exact same pigment types &mdash; deep purple is the same real pathway above, pushed further, not a separate system.</>],
              ["Black", <>True black pigment doesn&rsquo;t exist in flowers at all &mdash; every studied case is extremely dense anthocyanin read as black by the eye, sometimes paired with suppression of a second, competing pathway (flavone biosynthesis) to darken it further. That&rsquo;s the same two-lever shape as the decomposition slider in the blue theory, extended one step past it.</>],
            ]}
          />
          <Lever name="Hypothetical Flavone Pathway Suppression" genes="a second, real mechanism found alongside high anthocyanin in black-pigmented species">
            Needs the levers from the blue theory already turned up &mdash; suppressing a competing pathway only darkens pigment that&rsquo;s already there to darken.
          </Lever>
          <div className="rose-arms mono">
            <p>Left arm &mdash; driven by biosynthesis, stabilization, and transport</p>
            <p>Right arm &mdash; driven by delphinidin, pH, decomposition, and flavone suppression</p>
          </div>
        </>
      ),
    },
    {
      key: "papers", name: "Papers", short: "Papers", title: "Where All This Comes From",
      body: (
        <>
          <Papers
            manuscripts={manuscripts}
            of={[["Make it, keep it, move it", "lu-2021-rose-anthocyanin"], ["Blue pigment, and less sour sap", "lee-2025-rose-f3-5-h-nhx"], ["How a rose keeps its red", "luo-2017-rose-anthocyanin-degradation"], ["The purple hand", "cheng-2024-rose-black-red-pigmentation"], ["The black hand", "wolff-pucker-2025-black-pigmentation"]]}
          />
          <MoreSources of={SOURCES.filter((s) => !s.doi.includes("plants13233353"))} />
        </>
      ),
    },
  ];
}
