import { useCallback, useRef } from "react";

// Writes an element's own height into a CSS variable on it, and keeps it true
// as the element grows, for a rule that has to know: a sheet that sticks may
// only do so in full when it fits the window.
export default function useOwnHeight(variable) {
  const watching = useRef(null);
  return useCallback(
    (element) => {
      watching.current?.disconnect();
      watching.current = null;
      if (!element) return;
      const note = () => element.style.setProperty(variable, `${element.offsetHeight}px`);
      note();
      watching.current = new ResizeObserver(note);
      watching.current.observe(element);
    },
    [variable],
  );
}
