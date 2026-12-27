import { useState } from "react";

// An <img> with a lighter copy offered first (see data/light.js). `light` is one
// AVIF srcset, or a list of { srcSet, media } where screens of different shapes
// get different pictures. A browser that cannot show AVIF never asks for it, and
// if the light copy fails to arrive the ordinary one steps in before anybody's
// onError hears of it.
export default function Picture({ light, sizes, onError, ...img }) {
  const [plain, setPlain] = useState(null);
  const sources = !light || plain === img.src ? [] : [light].flat().map((s) => (typeof s === "string" ? { srcSet: s } : s));
  return (
    <picture>
      {sources.map((s) => (
        <source key={s.srcSet} type="image/avif" srcSet={s.srcSet} media={s.media} sizes={sizes} />
      ))}
      <img {...img} onError={(e) => (sources.length ? setPlain(img.src) : onError?.(e))} />
    </picture>
  );
}
