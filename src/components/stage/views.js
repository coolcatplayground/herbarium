// Three ways of looking, as sums only. A view is [x, y, k]: what lies in the middle of the
// stage, and how many stage heights one unit of the picture is. c is a spot of the stage, from
// 0 to 1 and counted from below. `up` is 1 where y grows upwards, and -1 where it is counted
// downwards, as in the pixels of a painting.

const mix = (a, b, t) => a + (b - a) * t;

// - the same through a lens held at c, so many times closer;
export const magnify = ([x, y, k], [cx, cy], times, aspect, up = -1) => [x + ((cx - 0.5) * aspect * (1 - 1 / times)) / k, y + (up * (cy - 0.5) * (1 - 1 / times)) / k, k * times];
// - such that the spot q of the picture lies at c;
export const holding = ([x, y], [cx, cy], k, aspect, up = -1) => [x - ((cx - 0.5) * aspect) / k, y - (up * (cy - 0.5)) / k, k];
// - from one of them to another in one straight move, closer and to the side at once.
export function between(a, b, t) {
  const k = Math.exp(mix(Math.log(a[2]), Math.log(b[2]), t)), s = Math.abs(a[2] / b[2] - 1) < 1e-4 ? t : (1 / a[2] - 1 / k) / (1 / a[2] - 1 / b[2]);
  return [mix(a[0], b[0], s), mix(a[1], b[1], s), k];
}
