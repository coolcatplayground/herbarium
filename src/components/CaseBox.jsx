import { useEffect, useRef, useState } from "react";
import { BOX, CASE, PAINTING } from "../data/evidence";
import OneOf from "./stage/OneOf";

const BACK = 5200; // how long an answer stays on the tag, in ms
const [left, top, right, bottom] = BOX.at;

// The box on the desk with its evidence tag, which hangs on a string over the edge of the
// table. Both are one button.
export default function CaseBox() {
  const lines = [CASE.sealed, ...CASE.pressed];
  const [line, setLine] = useState(0);
  const [tries, setTries] = useState(0);
  const last = useRef(0);

  useEffect(() => {
    if (!line) return undefined;
    const timer = setTimeout(() => setLine(0), BACK);
    return () => clearTimeout(timer);
  }, [line, tries]);

  function press() {
    last.current = (last.current % CASE.pressed.length) + 1;
    setLine(last.current);
    setTries((n) => n + 1);
  }

  // it lies on the desk in one loose bend
  const [kx, ky] = BOX.knot, [ex, ey] = BOX.edge, [nx, ny] = BOX.near;
  const strings = {
    far: `M${kx} ${ky}C${kx - 1} ${ky + 38} ${ex + 58} ${ey - 32} ${ex + 24} ${ey - 19}C${ex + 7} ${ey - 12} ${ex} ${ey - 9} ${ex} ${ey + 2}`,
    near: `M${kx} ${ky}C${kx} ${ky + 26} ${nx - 17} ${ny - 26} ${nx - 8} ${ny - 17}C${nx - 2} ${ny - 11} ${nx} ${ny - 8} ${nx} ${ny + 2}`,
  };
  return (
    <button type="button" className="casebox" onClick={press} style={{ "--ex": ex, "--ey": ey, "--nx": nx, "--ny": ny }}>
      <span className="casebox__light" aria-hidden="true" style={{ "--l": left, "--t": top, "--w": right - left, "--h": bottom - top }} />
      <svg className="casebox__string" viewBox={`0 0 ${PAINTING.width} ${PAINTING.height}`} aria-hidden="true">
        {Object.entries(strings).map(([way, d]) => (
          <g key={way} data-way={way}>
            <path className="casebox__shade" d={d} transform="translate(2 3)" />
            <path className="casebox__cord" d={d} />
            <path className="casebox__twist" d={d} />
          </g>
        ))}
      </svg>
      <span className="casebox__hang" key={tries} data-swing={tries > 0 || undefined}>
        <span className="casebox__fall" aria-hidden="true" />
        <span className="casebox__tag">
          <span className="casebox__kind mono">{CASE.kind}</span>
          <span className="casebox__name">{CASE.name}</span>
          <span className="casebox__about">{CASE.about}</span>
          <span className="casebox__line">
            <OneOf now={line} of={lines} />
          </span>
        </span>
      </span>
    </button>
  );
}
