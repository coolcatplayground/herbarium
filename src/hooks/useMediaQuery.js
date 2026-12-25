import { useSyncExternalStore } from "react";

// Whether the window currently matches a CSS media query, for the few things a
// stylesheet can't decide by itself.
export default function useMediaQuery(query) {
  return useSyncExternalStore(
    (changed) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    () => window.matchMedia(query).matches,
  );
}
