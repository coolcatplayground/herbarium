// Whether to wait before sending something heavy that nobody asked for. Safari
// and Firefox do not say how fast they are, and count as fast: the film finds
// out for itself (see IntroFilm.jsx).
//
// The line is under 1.3 megabits because a browser that has measured nothing yet
// answers with a guess of about 1.5, and that is no reason to hold back.
export function slowConnection(net = globalThis.navigator?.connection) {
  if (!net) return false;
  return net.saveData === true || (net.effectiveType !== undefined && net.effectiveType !== "4g") || (net.downlink > 0 && net.downlink < 1.3);
}
