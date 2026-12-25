import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { onSpriteError, thumbUrl } from "../api/pokeapi";
import { SPECIMENS } from "../data/collection";
import { specimenName } from "../data/specimenName";
import { TRAY_COLUMNS, trayRows } from "../data/traySheet";

const ROWS = trayRows(SPECIMENS.length);
// Pictures are drawn at this size and scaled, so that moving and growing are
// transforms and nothing has to be laid out again.
const DRAWN = 96;
const CAPTION = 36;
const LEAST = 84;
const MOST = 210;

// The largest square cell that fits `n` specimens into the tray. With names under
// them they need `least` pixels each; when that many don't fit, the tray grows
// downwards instead.
export function arrange(n, width, height, caption = 0, least = 0) {
  let best = { cols: 1, rows: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.min(width / cols, height / rows - caption);
    if (size > best.size) best = { cols, rows, size };
  }
  if (best.size >= least) return { ...best, size: Math.min(best.size, MOST), height };
  const cols = Math.max(1, Math.floor(width / least));
  const rows = Math.ceil(n / cols);
  const size = width / cols;
  return { cols, rows, size, height: rows * (size + caption) };
}

// The collection laid out in one tray. Whatever an answer rules out leaves it,
// and what is left moves together and grows, until there are few enough to carry
// their names and be opened.
//
// `pool` is what is still possible, `lit` what would be left by the answer being
// pointed at. Names come with `few` or fewer, or with any number once `named`.
export default function SpecimenTray({ pool, lit, named = false, few = 12, height }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [sheet, setSheet] = useState(true);
  // Where each one last lay. One that is ruled out fades where it is; it doesn't
  // fly off to a corner first.
  const places = useRef(new Map());

  // A copy of the site where the sprites have not been fetched yet has no sheet;
  // there the thumbnails step in, which know their own way to a picture.
  useEffect(() => {
    const picture = new Image();
    picture.onerror = () => setSheet(false);
    picture.src = `${import.meta.env.BASE_URL}sprites/tray.webp`;
    return () => (picture.onerror = null);
  }, []);

  useLayoutEffect(() => {
    const measure = () => setWidth(box.current.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const names = named || pool.length <= few;
  const caption = names ? CAPTION : 0;
  const grid = arrange(pool.length, width || 320, height, caption, names ? LEAST : 0);
  const picture = grid.size - (names ? 10 : 2);
  const inset = (grid.size - picture) / 2;
  const line = grid.size + caption;
  const top = Math.max(0, (grid.height - grid.rows * line) / 2);
  pool.forEach((s, i) => {
    const row = Math.floor(i / grid.cols);
    const inRow = row === grid.rows - 1 ? pool.length - row * grid.cols : grid.cols;
    const left = ((width || 320) - inRow * grid.size) / 2;
    places.current.set(s.name, [left + (i % grid.cols) * grid.size, top + row * line]);
  });
  const here = new Set(pool.map((s) => s.name));
  const close = picture > 84 || !sheet;

  return (
    <div ref={box} className="tray__bed" style={{ height: `${Math.round(grid.height)}px`, "--cell": `${grid.size}px` }}>
      <ul className="tray__list" aria-hidden={!names}>
        {SPECIMENS.map((s, i) => {
          const inTray = here.has(s.name);
          const [x, y] = places.current.get(s.name) ?? [0, 0];
          const link = names && inTray;
          return (
            <li
              key={s.name}
              className="tray__item"
              data-out={!inTray || undefined}
              data-dim={(inTray && lit && !lit.has(s.name)) || undefined}
              style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
            >
              <Link to={`/specimen/${s.name}`} tabIndex={link ? undefined : -1} aria-hidden={!link} data-link={link || undefined}>
                <span
                  className="tray__picture"
                  style={{
                    transform: `translate(${inset.toFixed(1)}px, ${inset.toFixed(1)}px) scale(${(picture / DRAWN).toFixed(3)})`,
                    ...(sheet && {
                      backgroundImage: `url(${import.meta.env.BASE_URL}sprites/tray.webp)`,
                      backgroundSize: `${TRAY_COLUMNS * 100}% ${ROWS * 100}%`,
                      backgroundPosition: `${((i % TRAY_COLUMNS) / (TRAY_COLUMNS - 1)) * 100}% ${(Math.floor(i / TRAY_COLUMNS) / (ROWS - 1)) * 100}%`,
                    }),
                  }}
                >
                  {inTray && close && <img src={thumbUrl(s.id)} alt="" onError={onSpriteError} onLoad={(e) => (e.currentTarget.dataset.loaded = "")} />}
                </span>
                {link && <span className="tray__name" style={{ top: `${Math.round(grid.size - 6)}px` }}>{specimenName(s.name)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
