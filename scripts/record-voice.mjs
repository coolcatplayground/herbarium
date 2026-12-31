// Records the voice that tells a case, and notes when each word is said.
//
//   node scripts/record-voice.mjs <folder of the voice tool> <story> [voice] [--pace <1 is natural>] [--to <folder>]
//
// The stories are `pigment` and `shiny` (Case 01, part one and two), `drought`
// (Case 02) and `poison` (Case 03). `petal-room`, `drought-room` and `room` (Case 03) are
// what is said where the visitor looks for themself: single lines, each of them as long as it
// takes, one after the other in one recording.
//
// The voice tool is Kokoro (free, Apache 2.0) in a folder of its own, with
// say.mjs, which speaks, and hear.py, which listens and gives every word its
// time. HEAR_PYTHON is the Python that can run hear.py.
//
// Writes the voice next to the case's pictures, as long as the story itself, so
// that a second of the one is a second of the other, and a file in src/data with
// what was said and the moment each word of a caption begins, counted from the start of
// its chapter. A unit test compares it with the captions as they are now.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { STORY as pigment } from "../src/data/petalStory.js";
import { STORY as shiny } from "../src/data/shinyStory.js";
import { STORY as drought } from "../src/data/droughtStory.js";
import { STORY as poison } from "../src/data/poisonStory.js";
import { LINES as PETAL } from "../src/data/petalRoomLines.js";
import { LINES as DROUGHT } from "../src/data/droughtRoomLines.js";
import { LINES as POISON } from "../src/data/poisonRoomLines.js";

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const args = process.argv.slice(2), take = (k) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : null), to = take("--to"), asked = Number(take("--pace"));
const ROOMS = { "petal-room": { chapters: PETAL, voice: "petal/room" }, "drought-room": { chapters: DROUGHT, voice: "drought/room" }, room: { chapters: POISON, voice: "poison/room" } };
const [tool, part, voice = "am_echo"] = args, STORIES = { pigment, shiny, drought, poison, ...ROOMS }, story = STORIES[part];
if (!tool || !story) throw new Error(`say where the voice tool is, and which story: ${Object.keys(STORIES).join(", ")}`);
const { chapters: CHAPTERS } = story, single = part in ROOMS, NOTES = { pigment: "src/data/petalVoice.json", shiny: "src/data/petalVoiceShiny.json", drought: "src/data/droughtVoice.json", poison: "src/data/poisonVoice.json", "petal-room": "src/data/petalRoomVoice.json", "drought-room": "src/data/droughtRoomVoice.json", room: "src/data/poisonRoomVoice.json" }[part];
const PACE = asked || ({ am_echo: 1.05, am_michael: 0.98, bm_george: 0.98, bf_emma: 0.88, af_heart: 0.93 }[voice] ?? 0.92);

const LEAD = 0.4; // seconds of picture before the voice begins a chapter
const FIRST = 0.7; // and before it begins at all: the page may still be moving into place
const PAUSE = 0.3; // between two sentences
const RATE = 24000;
// said differently from how they are written ("roh-ZEH-lee-uh", "shah nwahr", "DAL-ee-uhs")
const SOUNDS = { Roselia: "Ro-zellia", "Chat Noir": "Shah Noir", dahlia: "dallia" };
const special = (w) => Object.keys(SOUNDS).some((k) => k.split(" ").some((part) => w.startsWith(part)));
const aloud = (text) => Object.entries(SOUNDS).reduce((t, [word, sound]) => t.replaceAll(word, sound), text);

const sentences = (text) => text.match(/[^.?!]+[.?!]+/g).map((s) => s.trim());
const parts = CHAPTERS.flatMap((c) => [...(c.aloud ? [{ c, text: c.aloud, title: true }] : []), ...sentences(c.say).map((text) => ({ c, text }))]).map((p, i) => ({ ...p, id: `${String(i).padStart(2, "0")}-${p.c.id}` }));

const work = mkdtempSync(path.join(tmpdir(), "voice-"));
const said = path.join(work, "said"), heard = {};
mkdirSync(said);
// A sentence spoken and heard once is kept in the tool's folder, so changing one
// word of a caption costs one sentence and not the whole story.
const shelf = path.join(tool, "cache");
mkdirSync(shelf, { recursive: true });
for (const p of parts) p.kept = path.join(shelf, createHash("sha1").update([voice, PACE, aloud(p.text)].join("|")).digest("hex").slice(0, 16));
const fresh = parts.filter((p) => !existsSync(`${p.kept}.json`));
if (fresh.length) {
  writeFileSync(path.join(work, "jobs.json"), JSON.stringify(fresh.map(({ id, text }) => ({ id, voice, speed: PACE, text: aloud(text) }))));
  execFileSync("node", [path.join(tool, "say.mjs"), path.join(work, "jobs.json"), said], { stdio: ["ignore", "ignore", "inherit"] });
  execFileSync(process.env.HEAR_PYTHON ?? "python", [path.join(tool, "hear.py"), said, path.join(work, "heard.json")], { stdio: ["ignore", "ignore", "ignore"], env: { ...process.env, PYTHONIOENCODING: "utf8" } });
  const ears = JSON.parse(readFileSync(path.join(work, "heard.json"), "utf8"));
  for (const p of fresh) {
    copyFileSync(path.join(said, `${p.id}.wav`), `${p.kept}.wav`);
    writeFileSync(`${p.kept}.json`, JSON.stringify(ears[p.id]));
  }
}
for (const p of parts) {
  copyFileSync(`${p.kept}.wav`, path.join(said, `${p.id}.wav`));
  heard[p.id] = JSON.parse(readFileSync(`${p.kept}.json`, "utf8"));
}

const spoken = (p) => (readFileSync(path.join(said, `${p.id}.wav`)).length - 44) / 2 / RATE;
// single lines have half a second of silence before and after them, so that none runs into the next
const GAP = 0.5;
if (single) {
  let from = GAP;
  for (const c of CHAPTERS) {
    const mine = parts.filter((p) => p.c === c);
    c.from = from;
    c.seconds = mine.reduce((sum, p) => sum + spoken(p), 0) + PAUSE * (mine.length - 1);
    from += c.seconds + 2 * GAP;
  }
}
const LENGTH = single ? CHAPTERS.at(-1).from + CHAPTERS.at(-1).seconds : story.length;

const plain = (w) => w.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").replace("colour", "color").replace(/^2$/, "two");
const track = new Float32Array(Math.ceil((LENGTH + 0.5) * RATE)), words = {};
let odd = 0;
for (const c of CHAPTERS) {
  let t = single ? 0 : c === CHAPTERS[0] ? FIRST : LEAD;
  words[c.id] = [];
  for (const p of parts.filter((x) => x.c === c)) {
    const wav = readFileSync(path.join(work, "said", `${p.id}.wav`)), n = (wav.length - 44) / 2, seconds = n / RATE, from = Math.round((c.from + t) * RATE);
    for (let i = 0; i < n; i++) track[from + i] += wav.readInt16LE(44 + i * 2) / 32768;
    if (!p.title) {
      // Each written word gets the time of the word heard in its place. Where the
      // listener heard fewer or more, the times are spread by the letters instead.
      // The listener writes a hyphen as a word of its own: "half" "-made" is one word on
      // the page and has to be put together, "four" "-fifths" is two and has not.
      const written = p.text.split(" "), raw = heard[p.id].words;
      const ear = raw.length === written.length ? raw : raw.reduce((all, w) => (w.w.startsWith("-") && all.length ? [...all.slice(0, -1), { ...all.at(-1), w: all.at(-1).w + w.w }] : [...all, w]), []);
      const same = ear.length === written.length;
      const letters = written.map((w) => w.length + 1), all = letters.reduce((a, b) => a + b);
      let sum = 0;
      written.forEach((w, i) => {
        const guess = (sum / all) * seconds;
        sum += letters[i];
        if (same && plain(ear[i].w) !== plain(w) && !special(w)) console.log(`  heard "${ear[i].w}" for "${w}" in ${c.id}`, odd++ ? "" : "");
        words[c.id].push(Number((t + (same ? ear[i].a : guess)).toFixed(2)));
      });
      if (!same) console.log(`  ${c.id}: ${written.length} words written, ${ear.length} heard: ${ear.map((e) => e.w).join(" ")}`, odd++ ? "" : "");
    }
    t += seconds + (p.title ? PAUSE * 0.8 : PAUSE);
  }
  const end = t - PAUSE, left = c.seconds - end;
  if (!single) console.log(`${c.id.padEnd(9)} speaks until ${end.toFixed(1)} of ${c.seconds} s${left < 0.7 ? `   TOO SHORT: give it ${(end + 1).toFixed(1)}` : ""}`);
}

const pcm = Buffer.alloc(track.length * 4);
track.forEach((x, i) => pcm.writeFloatLE(x, i * 4));
writeFileSync(path.join(work, "track.f32"), pcm);
const out = to ? path.resolve(to) : null;
if (out) mkdirSync(out, { recursive: true });
const mp3 = out ? path.join(out, `${voice}.mp3`) : at(`public/${story.voice}.mp3`);
// a little warmth, softer s-sounds, and as loud as spoken films are
execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", path.join(work, "track.f32"), "-af", "highpass=f=65,equalizer=f=190:t=q:w=1:g=1.5,deesser=i=0.25:m=0.4,acompressor=threshold=-22dB:ratio=2:attack=12:release=180,loudnorm=I=-17:TP=-2:LRA=9,aresample=24000", "-c:a", "libmp3lame", "-b:a", "56k", mp3]);
const round = (x) => Number(x.toFixed(2)), notes = single ? { voice, lines: Object.fromEntries(CHAPTERS.map((c) => [c.id, { said: c.say, from: round(c.from), to: round(c.from + c.seconds), words: words[c.id] }])) } : { voice, said: Object.fromEntries(CHAPTERS.map((c) => [c.id, [c.aloud, c.say].filter(Boolean).join(" ")])), words };
writeFileSync(out ? path.join(out, `${voice}.json`) : at(NOTES), `${JSON.stringify(notes, null, 1).replace(/\[\s+([\d.,\s]+?)\s+\]/g, (_, l) => `[${l.replace(/\s+/g, " ")}]`)}\n`);
rmSync(work, { recursive: true });
console.log(`${path.basename(mp3)}: ${(readFileSync(mp3).length / 1000).toFixed(0)} KB, ${parts.length} sentences, ${fresh.length} of them new${odd ? `, ${odd} to look at` : ", every word heard as written"}`);
