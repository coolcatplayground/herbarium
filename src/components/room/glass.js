// The brass lens, as sums only: how large it is, where it begins, and what it does while one
// goes in through it or while a picture shrinks into its slide.
import { clamp, ease } from "../../data/storyTools";

export const smoothstep = (a, b, x) => ease((x - a) / (b - a));

// two fifths of the picture's height from rim to rim, or less
export const radiusOf = ([w, h]) => Math.round(Math.max(62, Math.min(h * 0.205, w * 0.19, 172)));
// It is handed in from the lower right, and waits there until somebody takes it: before that
// it finds nothing, wherever it lies.
export const begin = ([w, h], below) => ({ x: w + 160, y: h * 0.86, vx: 0, into: 0, hold: 0, who: null, taken: false, to: [w * 0.8, h * (below ? 0.62 : 0.4)] });

// Under a finger one would see nothing of it, so there it floats above it; but the nearer the
// finger is to the lower edge, the less, or nobody could look at what lies down there.
export const above = (y, [w, h]) => {
  const r = radiusOf([w, h]);
  return y - 0.95 * r * clamp(0.1 + (h - y) / (2.4 * r));
};

// Which of the places is nearest to the lens, and how far away it is, in the page's pixels.
// Each comes as { who, line, scene }: a line through the picture of that scene.
export function nearest(places, [x, y], where) {
  let best = { who: null, far: Infinity };
  for (const { who, line, scene } of places) {
    const points = line.map(([u, v]) => where(u, v, scene));
    if (points.length === 1) points.push(points[0]);
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]], dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), far = Math.hypot(x - ax - dx * k, y - ay - dy * k);
      if (far < best.far) best = { who, far };
    }
  }
  return best;
}
// and the middle of a line, for whoever asks to be shown
export function middleOf({ line, scene }, where) {
  const i = (line.length - 1) / 2, [a, b] = [line[Math.floor(i)], line[Math.ceil(i)]];
  return where((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, scene);
}

// Where it is, what lies in it, and how far one has gone through it. `look` is what the case
// says about it: { scene, times, lens: { spot, span }, slide: { spot, span } }, where `span` is
// how much of the scene goes from rim to rim.
export function glassAt(n, look, r, ring, box) {
  const { id } = n.beat, L = n.lens, [w, h] = n.size, close = (span, radius) => (2 * radius) / span / h, all = Math.hypot(w, h) * 1.04;
  const { lens, slide, times = 1.9, ...more } = look;
  if (id === "into") {
    const k = clamp(n.t / 1.15), e = ease(k), f = L.from, clear = f.into + (1 - f.into) * ease(n.t / 0.3);
    return { ...more, at: [f.x, f.y], radius: f.r * (all / f.r) ** (k * k * (1.6 - 0.6 * k)), times: closer(times, h), spot: lens.spot, k: close(lens.span, f.r), into: clear, grown: e, thick: 1 - smoothstep(0.05, 0.55, k), dim: 0.16 * f.into + 0.2 * e };
  }
  if (id === "drop") {
    // into the ring of its slide: the whole picture, smaller and smaller
    const a = ring?.getBoundingClientRect(), b = box?.getBoundingClientRect(), to = a ? [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top] : [w * 0.9, h * 0.8], small = a ? a.width / 2 : 24;
    const k = clamp(n.t / 1.3), e = ease(k), m = ease(clamp(k * 1.05)), radius = all * (small / all) ** (1 - (1 - m) ** 1.5);
    return { ...more, at: [w / 2 + (to[0] - w / 2) * e, h / 2 + (to[1] - h / 2) * e], radius, spot: slide.spot, k: close(slide.span, small), into: 1, grown: 1 - ease(clamp(k * 1.15)), thick: 0, rim: 5 - 2 * k, dim: 0 };
  }
  return { ...more, at: [L.x, L.y], radius: r, times: closer(times, h), spot: lens.spot, k: close(lens.span, r), into: L.into, grown: 0, thick: 1, dim: 0.16 * L.into };
}
// on a small picture everything is small, and a lens has to do more
const closer = (times, h) => Math.min(2.6, times * Math.max(1, 520 / h));
