import { useEffect, useRef } from "react";

// What has to follow the room's clock sixty times a second, and is written straight into the
// page: `tick` gets the clock, the stage (if there is one) and how the room is set up. It may
// still be called once when its parts have left the page already, and has to look for them.
export default function useTick(now, tick) {
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
  });
  useEffect(() => {
    const { ticks } = now.current, run = (...all) => latest.current(...all);
    ticks.add(run);
    return () => ticks.delete(run);
  }, [now]);
}
export const write = (el, text) => el && el.textContent !== text && (el.textContent = text);
