// Whether somebody has asked for silence, here, in a told case or on an earlier visit.
const QUIET = "cc-herbarium-voice-off";

export function isQuiet() {
  try {
    return window.localStorage.getItem(QUIET) === "1";
  } catch {
    return false;
  }
}
export function keepQuiet(yes) {
  try {
    window.localStorage.setItem(QUIET, yes ? "1" : "0");
  } catch {
    /* then it is asked again next time */
  }
}
