// What every told case needs: chapters laid end to end, and values that go from
// one place to the next without a jerk.

export const clamp = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const steady = (x) => (x + ease(x)) / 2;

// from one value to the next, resting before, between and after
export function along(keys, t, step = ease) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, to] = keys[i], [a, from] = keys[i - 1];
    if (t < b) return from + (to - from) * step((t - a) / (b - a));
  }
  return keys.at(-1)[1];
}

// How many of a crew of n are at work when their stage is turned up this far (0 to 1).
export const atWork = (level, n) => Math.max(0, Math.ceil(level * n - 0.02));

// Gives every chapter the second it begins at.
export function layOut(chapters) {
  let sum = 0;
  for (const c of chapters) {
    c.from = sum;
    sum += c.seconds;
  }
  return { length: sum, start: Object.fromEntries(chapters.map((c) => [c.id, c.from])) };
}

export const chapterIn = (chapters, t) => chapters.findLastIndex((c) => t >= c.from - 1e-6);
