// One story at a time. Whoever starts one, or moves a slider by hand, has the
// others wait where they are, or two voices would speak at once and a story would
// pull the slider back.
const players = new Set();

export const join = (hold) => {
  players.add(hold);
  return () => players.delete(hold);
};
export const holdOthers = (mine) => players.forEach((hold) => hold !== mine && hold());
