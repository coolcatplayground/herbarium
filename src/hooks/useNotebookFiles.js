import { useEffect, useState } from "react";
import { loadFieldNotes } from "../data/fieldNotesLoader";
import { loadHabitatOverrides } from "../data/habitatOverridesLoader";

// The two text files the notebook is laid out from: where each specimen is filed,
// and which real plant it echoes. Kept once read, so that coming back to a leaf
// finds it as it was.
let read = null;

export default function useNotebookFiles() {
  const [files, setFiles] = useState(read);
  useEffect(() => {
    if (read) return undefined;
    let gone = false;
    Promise.all([loadFieldNotes(), loadHabitatOverrides()]).then(([notes, overrides]) => {
      read = { notes, overrides };
      if (!gone) setFiles(read);
    });
    return () => {
      gone = true;
    };
  }, []);
  return files;
}
