// What time it is on the plain and what the plant makes of it, without any drawing.
//
// A story says everything itself. When the plant is the visitor's own, the page
// only says what day it is, and hours, light and pores follow by themselves.

import { clamp, mix } from "../stage/easel";
import { smooth } from "./tissue";

const TURN = Math.PI * 2;

// The sky at any moment of the drought: how high the sun stands, and what that
// means. `lapse` is how far many days have melted into one long exposure.
export function hour(clock, lapse = 0) {
  const f = clock - Math.floor(clock), high = Math.sin((f - 0.25) * TURN), way = (f - 0.235) / 0.53, late = ((f + 0.5) % 1 - 0.235) / 0.53;
  return {
    high, way, late,
    day: mix(smooth((high + 0.07) / 0.36), 0.8, lapse),
    dusk: mix(Math.exp(-((high / 0.18) ** 2)), 0.12, lapse),
  };
}

export const MORNING = { clock: 0.36, turn: 0, lapse: 0, full: 1, outside: 1, stiff: 0, tear: 0, husk: 0, rain: 0, open: 0, drain: 0, cut: 1, gather: 1, reveal: 1, lean: 1, acid: 0, out: 0, take: 0, use: 0 };
const WHOLE = { cut: 1, gather: 1, reveal: 1, lean: 1 };

// The stars go round with the hours, but where many nights lie over each other
// their lines hardly move.
const turn = (now, days) => (now.turn += days * TURN * (1 - 0.985 * now.lapse));

// Another drought begins, or the visitor's own takes over from the story: its clock is
// set, not moved on. The stage lets the last picture fade into the new one then.
export const isSet = (now, st) => Boolean(st.live) && (st.clock < now.clock - 0.01 || st.clock > now.clock + 6);

export function follow(now, dt, st) {
  if (!st.live) {
    const went = st.clock - now.clock, lost = now.full - st.full;
    now.drain += ((st.drain ?? clamp((lost / Math.max(dt, 1e-3)) * 5)) - now.drain) * (1 - Math.exp(-dt * 4));
    now.lapse = st.lapse ?? 0;
    if (Math.abs(went) < 0.6) turn(now, went);
    for (const key of ["clock", "full", "stiff", "tear", "husk", "rain", "open", "acid", "out", "take", "use", "cut", "gather", "reveal", "lean"]) now[key] = st[key] ?? WHOLE[key] ?? 0;
    // the plant seen from outside, where that is not what its cells are shown as
    now.outside = st.outside ?? now.full;
    return;
  }
  // the days: one at a time they pass so slowly that a night can be seen
  const ahead = st.clock - now.clock, far = isSet(now, st), days = far || ahead < 0.001 ? 0 : Math.min(ahead, clamp(0.16 + ahead * 1.15, 0, 3.6) * dt);
  if (far) now.clock = st.clock;
  else now.clock += days;
  turn(now, days);
  // Several of them melt into each other before the first is over, or the sky would
  // flicker. It comes apart again on the last one, when that has its light.
  const melt = st.running || (!far && (ahead > 1.1 || (now.lapse > 0.4 && ahead > 0.2))) ? 1 : 0;
  now.lapse += (melt - now.lapse) * (1 - Math.exp(-dt * (melt ? 8 : 2.6)));

  const near = 1 - Math.exp(-dt * 4.5), slow = 1 - Math.exp(-dt * 1.6), lost = now.full - st.full;
  now.drain += (clamp(lost * 26) - now.drain) * near;
  now.full += (st.full - now.full) * near;
  now.outside = now.full;
  for (const key of ["stiff", "tear", "husk", "rain"]) now[key] += (st[key] - now[key]) * slow;
  Object.assign(now, WHOLE);
  // the pore keeps the plant's own hours
  const { day } = hour(now.clock), night = 1 - day, f = now.clock - Math.floor(now.clock);
  const open = st.breathes === "day" ? day : st.breathes === "night" ? night : 0;
  now.open += (mix(open, st.breathes === "none" ? 0 : 0.6, now.lapse) - now.open) * near;
  now.acid = st.breathes === "night" ? 0.86 * (f > 0.75 ? (f - 0.75) / 0.5 : f < 0.25 ? (f + 0.25) / 0.5 : 1 - smooth((f - 0.29) / 0.36)) : 0;
  now.out = mix(0.2, 1, day) * (1 - 0.8 * now.rain);
  now.take = st.breathes === "none" ? 0 : 1;
  now.use = st.breathes === "day" ? 1 : day;
}
