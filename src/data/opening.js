// The first line or two of a longer text, whole sentences only, for a place
// that introduces something rather than telling all of it. It stops once there
// is enough to go on, and leaves a very long second sentence for later.
const ENOUGH = 90;
const TOO_MUCH = 260;
const BARELY = 45;

export function opening(text) {
  const sentences = text.match(/[^.!?]+[.!?]+["”’)]*(\s+|$)/g) ?? [text];
  let start = "";
  for (const s of sentences) {
    if (start.length >= ENOUGH) break;
    if (start.length >= BARELY && start.length + s.trim().length > TOO_MUCH) break;
    start += s;
  }
  return start.trim();
}
