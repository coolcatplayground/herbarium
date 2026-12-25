// Brings the introduction's film into the site.
//
//   node scripts/import-film.mjs [path to the film]     default: ../toward-the-light
//
// The film is a project of its own. Its `node tools/web.mjs` makes the files a
// web page can carry; this copies them to public/film/ and writes
// src/data/introFilm.json, the chapters, captions and specimens with the second
// each one appears, read out of the film's source. Nothing else should write to
// either, and a change to the film's words belongs in the film.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const film = path.resolve(root, process.argv[2] ?? "../toward-the-light");
const load = (f) => import(pathToFileURL(path.join(film, f)));

const { CH, LEN, RATE, at, whenText } = await load("js/film.js");
const { SPECIMENS } = await load("js/specimens.js");
const { lead, duration } = JSON.parse(fs.readFileSync(path.join(film, "web", "times.json"), "utf8"));

for (const f of ["toward-the-light.mp4", "toward-the-light-tall.mp4", "toward-the-light.webp", "toward-the-light-tall.webp"]) {
  fs.copyFileSync(path.join(film, "web", f), path.join(root, "public", "film", f));
  console.log(f, (fs.statSync(path.join(root, "public", "film", f)).size / 1e6).toFixed(1), "MB");
}

const sec = (t) => +(lead + t).toFixed(2);
const chapters = CH.map((c) => {
  const s = SPECIMENS.find((q) => q.id === c.id);
  return {
    id: c.id,
    name: c.name,
    when: whenText(c),
    at: sec(c.t),
    captions: c.cap.map(([a, b, text]) => ({ in: sec(c.t + a * RATE), out: sec(c.t + b * RATE), text })),
    specimen: s ? { slug: s.slug, no: s.no, part: s.part, cf: s.cf, in: sec(at(s.id, s.t[0])), out: sec(at(s.id, s.t[1])) } : null,
  };
});
fs.writeFileSync(path.join(root, "src/data/introFilm.json"), JSON.stringify({ duration, lead, story: +LEN.toFixed(2), chapters }, null, 2) + "\n");
console.log(`${chapters.length} chapters, ${chapters.filter((c) => c.specimen).length} with a specimen`);
