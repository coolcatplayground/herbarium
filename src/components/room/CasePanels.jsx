import { dayInWords } from "../../data/notebook";
import { useCases } from "../../data/caseLog";
import Picture from "../Picture";

const painted = (f) => `${import.meta.env.BASE_URL}${f}`;
// where two hang in a row, and the last of three across both (room.css)
const TWO = "(min-width: 680px) and (max-width: 999px)";

// The cases on the bench, each as a window into its own first picture. Pressed, it opens into
// the case; `finds` is how many things there are to find in one that can be investigated.
export default function CasePanels({ cases, now, onOpen, onNear }) {
  const log = useCases();
  return (
    <ul className="case-panels">
      {cases.map(({ key, number, label, asks, picture, wide, finds }) => {
        const { found = [], filed } = log[key] ?? {};
        return (
          <li key={key}>
            <button
              type="button"
              className="case-panel"
              aria-current={now === key || undefined}
              onPointerEnter={() => onNear(key)}
              onFocus={() => onNear(key)}
              onClick={(e) => onOpen(key, e.currentTarget.querySelector(".case-panel__picture").getBoundingClientRect())}
            >
              <span className="case-panel__picture">
                <Picture src={painted(`${picture}.webp`)} light={[...(wide ? [{ srcSet: painted(`${wide}.avif`), media: TWO }] : []), painted(`${picture}.avif`)]} alt="" />
              </span>
              <span className="case-panel__words">
                <span className="case-panel__case mono">Case {number}</span>
                <strong>{asks}</strong>
                <span className="case-panel__label">{label}</span>
                {!finds && <span className="case-panel__state" aria-hidden="true">&nbsp;</span>}
                {finds && (
                  <span className="case-panel__state">
                    <span className="case-panel__rings" aria-hidden="true">
                      {finds.map((who) => <i key={who}>{found.includes(who) && <img src={painted(`room/found-${who}.webp`)} alt="" />}</i>)}
                    </span>
                    {filed ? `Filed on ${dayInWords(filed)}` : found.length ? `${found.length} of ${finds.length} found` : "Nobody has looked yet"}
                  </span>
                )}
              </span>
              <span className="framed__moulding" aria-hidden="true" style={{ borderImageSource: `url(${painted("frames/green.webp")})` }} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
