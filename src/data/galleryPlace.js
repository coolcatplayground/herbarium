// Where a visitor was standing in the Gallery: what they had searched for, how
// far down the wall they were, and which case they opened. Coming back, by the
// browser's Back button or by the page's own link, puts them there again.
// Walking in through the front door starts at the top, as it always did.
//
// Kept for the visit, so it also survives a phone dropping the page from memory.
const KEY = "cc-herbarium-gallery-place";
const ROW_KEY = "cc-herbarium-gallery-row";

function read(store, key) {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}
function write(store, key, value) {
  try {
    window[store].setItem(key, value);
  } catch {
    /* forgetting the place is a smaller problem than a page that breaks */
  }
}

export function lastPlace() {
  try {
    const place = JSON.parse(read("sessionStorage", KEY));
    return place && typeof place === "object" ? place : null;
  } catch {
    return null;
  }
}

export const rememberPlace = (place) => write("sessionStorage", KEY, JSON.stringify(place));

// Walking from one specimen's page to the next moves the visitor along the wall,
// so the way back leads to the case they have reached. A little below the bar,
// since that case never had a height of its own on their screen.
export function movedAlong(place, name) {
  if (place?.name === name) return place;
  return { query: "", room: "all", ...place, name, top: 140 };
}

// `default` is the key of the address somebody typed or followed from another
// site. That is an arrival, whatever this tab was showing before it.
export function isReturning(location, how) {
  if (location.pathname !== "/" || location.key === "default") return false;
  return how === "POP" || location.state?.back === true;
}

// How many cases a phone hangs in one row: two, or three small ones.
export const rowOnPhone = () => (read("localStorage", ROW_KEY) === "3" ? 3 : 2);
export const rememberRow = (n) => write("localStorage", ROW_KEY, String(n));
