import { useEffect, useRef, useState } from "react";
import { onSpriteError, thumbUrl } from "../../api/pokeapi";
import { COMPANIONS } from "../../data/companions";
import { dayInWords } from "../../data/notebook";
import Fading from "./Fading";
import Slide from "./Slide";
import { sound } from "./sounds";

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;

// The case file, open on the workbench. Its first page is the visitor's: the three slides, their
// guess, their bet, and one question nobody has answered. The others are the case's own texts.
// The page is as large as the window lets it be, and what does not fit is scrolled inside it.
const DOWN = [{ transform: "none" }, { transform: "translateY(102%)" }];
const THINGS = ["twig", "twine", "shavings", "fern", "pencil", "knife"];

export default function Desk({ play, log, pages, page, onPage, said, onFile, onAgain, onClose, onNext }) {
  const { ROOM, INSECTS, ORDER, GUESSES } = play, paper = useRef(null), title = useRef(null);
  const [theory, setTheory] = useState(log.theory ?? null), [stamping, setStamping] = useState(false);
  const all = ORDER.every((who) => log.found.includes(who)), guess = GUESSES.find((g) => g.key === log.guess), filed = Boolean(log.filed);

  useEffect(() => {
    paper.current.scrollTop = 0;
    title.current?.focus({ preventScroll: true });
  }, [page]);
  // what is said when it is laid open for the first time
  const spoken = useRef(false);
  useEffect(() => {
    if (spoken.current || page !== "found" || !all || filed) return undefined;
    spoken.current = true;
    const first = guess ? `end-${guess.key}` : "end", a = setTimeout(() => said(first), 900), b = setTimeout(() => said("ask"), 900 + play.lasts(first) * 1000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [page, all, filed, guess, said, play]);

  const stamp = (e) => {
    if (!theory || stamping) return;
    // from where it stands to the corner of the slide it is pressed on
    const from = e.currentTarget.getBoundingClientRect(), to = paper.current.querySelector("[data-theory]").getBoundingClientRect(), way = [to.right - 62 - from.left - from.width / 2, to.top + 116 - from.bottom + from.height * 0.16];
    e.currentTarget.style.setProperty("--dx", `${way[0].toFixed(0)}px`);
    e.currentTarget.style.setProperty("--dy", `${way[1].toFixed(0)}px`);
    setStamping(true);
    // it comes down after 0.55 s, and that is when the ink is there
    setTimeout(() => {
      sound("stamp");
      onFile(theory);
    }, 560);
    setTimeout(() => said("filed"), 1500);
    setTimeout(() => setStamping(false), 1300);
  };

  return (
    <Fading as="section" className="desk" leaves={DOWN} lasts={420} aria-label="The case file" style={{ backgroundImage: `image-set(url(${painted("room/wood.avif")}) type("image/avif"), url(${painted("room/wood.webp")}) type("image/webp"))` }}>
      {THINGS.map((name) => <img key={name} className={`desk__thing desk__thing--${name}`} src={painted(`room/${name}.webp`)} alt="" />)}
      <div className="folder-open" style={{ borderImageSource: `url(${painted("room/folder.webp")})` }}>
        <div className="folder-open__tabs" role="tablist" aria-label="Pages of the file">
          {[["found", "What you found", "Found"], ...pages.map((p) => [p.key, p.name, p.short])].map(([key, name, short]) => (
            <button key={key} type="button" role="tab" aria-selected={page === key} onClick={() => { sound("paper"); onPage(key); }} aria-label={name}>
              <span className="folder-open__long">{name}</span>
              <span className="folder-open__short">{short}</span>
            </button>
          ))}
        </div>
        <div className="folder-open__paper" ref={paper} role="tabpanel">
          {page === "found" ? (
            <div className="findings">
              <header className="findings__head">
                <div>
                  <p className="findings__case">Case {ROOM.number}, {ROOM.label}</p>
                  <h2 ref={title} tabIndex={-1}>{ROOM.asks}</h2>
                </div>
                <img src={painted(`plates/card/${ROOM.specimen}.webp`)} alt="" />
              </header>
              {all && (
                <div className="findings__ask">
                  <h3>Which of them could live with Vileplume?</h3>
                  <p>{filed ? "Nobody has tried it yet, so the case stays open, with your theory in it." : "Nobody has tried it yet. Choose one, and stamp the page."}</p>
                </div>
              )}
              <ul className="findings__three">
                {ORDER.map((who) => {
                  const it = INSECTS[who], found = log.found.includes(who), mine = guess?.who === who;
                  return (
                    <li key={who} data-found={found || undefined} data-theory={theory === who || undefined}>
                      <Slide insect={it} who={who} found={found} large />
                      {found ? (
                        <dl>
                          <div><dt>Its limit</dt><dd>{it.limit}</dd></div>
                          <div><dt>The price</dt><dd>{it.price}</dd></div>
                          <div className="findings__game">
                            <dt>In the games</dt>
                            <dd>{it.pokemon.map((name) => <span key={name}><img src={thumbUrl(COMPANIONS[name])} alt="" width="40" height="40" onError={onSpriteError} />{name[0].toUpperCase() + name.slice(1)}</span>)}</dd>
                          </div>
                        </dl>
                      ) : <p className="findings__open">Look at it through the lens first.</p>}
                      {mine && <span className="findings__mine">{"\u201c"}{guess.name}{"\u201d"}: my guess</span>}
                      {all && (
                        <button type="button" className="findings__pick" aria-pressed={theory === who} disabled={filed} onClick={() => { sound("pencil"); setTheory(who); }}>
                          {theory === who ? "My theory" : "I think this one"}
                        </button>
                      )}
                      {theory === who && (
                        <span className="inkprint" data-on={filed || undefined} aria-hidden={!filed}>
                          <b>Case open</b>
                          <i>{log.filed ? dayInWords(log.filed, true) : ""}</i>
                          <b>CC Herbarium</b>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {filed && (
                <div className="findings__row">
                  {onNext && <button type="button" className="enamel-button" onClick={onNext.go}>{onNext.name}</button>}
                  <button type="button" className="slip-button" onClick={onClose}>Back to the bench</button>
                  <button type="button" className="slip-button" onClick={onAgain}>Start this case afresh</button>
                </div>
              )}
            </div>
          ) : (
            <div className="file-page">
              <h2 ref={title} tabIndex={-1}>{pages.find((p) => p.key === page).title}</h2>
              {pages.find((p) => p.key === page).body}
            </div>
          )}
        </div>
      </div>
      <img className="desk__ink" src={painted("room/ink.webp")} alt="" data-page={page} />
      {page === "found" && all && !filed ? (
        <button type="button" className="desk__stamp" data-ready={theory ? "" : undefined} data-down={stamping || undefined} disabled={!theory} onClick={stamp}>
          <img src={painted("room/stamp.webp")} alt="" />
          <span>Stamp it</span>
        </button>
      ) : <img className="desk__stamp" src={painted("room/stamp.webp")} alt="" data-page={page} />}
    </Fading>
  );
}
