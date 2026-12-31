// The few soft sounds of a case's room: a glass slide laid down, a pencil, the stamp, a slip
// of paper, and the air one goes through behind the lens; a brass knob in Case 01, and rain in
// Case 02. They keep silent with the voice.
import { isQuiet } from "./quiet";

const NAMES = ["slide", "pencil", "stamp", "paper", "through"];
const heard = {};
let ear = null;

// A browser lets a page make sounds only after a press, so this is called by one. `own` are
// those that only this case has.
export function wakeSounds(own = []) {
  try {
    ear ??= new AudioContext();
    if (ear.state === "suspended") ear.resume();
  } catch {
    return; // then there are none
  }
  for (const name of [...NAMES, ...own]) {
    heard[name] ??= fetch(`${import.meta.env.BASE_URL}room/sounds/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))))
      .then((data) => ear.decodeAudioData(data))
      .catch(() => null);
  }
}

export function sound(name) {
  if (!ear || !heard[name] || isQuiet()) return;
  heard[name].then((buffer) => {
    if (!buffer || ear.state !== "running") return;
    const from = ear.createBufferSource();
    from.buffer = buffer;
    from.connect(ear.destination);
    from.start();
  });
}
