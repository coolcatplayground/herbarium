import { useEffect, useState } from "react";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";
import { shelveSpecimens } from "../data/notebookLeaves";

// Every habitat with the specimens filed in it, once the one small file that can
// move a specimen has been read. `when` puts that off for a place that may never
// be opened.
let shelves = null;

export default function useShelves(when = true) {
  const [ready, setReady] = useState(shelves);
  useEffect(() => {
    if (ready || !when) return undefined;
    let gone = false;
    loadHabitatOverrides().then((overrides) => {
      shelves ??= shelveSpecimens(overrides);
      if (!gone) setReady(shelves);
    });
    return () => {
      gone = true;
    };
  }, [ready, when]);
  return ready;
}
