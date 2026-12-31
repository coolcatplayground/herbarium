// The way through a case that somebody investigates for themself, as far as it is the same in
// every case: a question, a guess, three finds through the lens, a trial, and the case file.
// What a case does differently it says in a file of its own (petalRoom.js, droughtRoom.js,
// poisonRoom.js), and components/room/CaseRoom.jsx walks through it.

export const STEPS = [["question", "Question"], ["guess", "Guess"], ["look", "Look closely"], ["trial", "Trial"], ["file", "Case file"]];

// ---- what is said: single lines, each with its place in one recording
// `lines` are the words, `spoken` where and when they are said. A line lasts from the first
// moment of its picture to a breath after its last word.
export const LEAD = 0.35, REST = 0.75;
export function script(lines, spoken) {
  const all = Object.fromEntries(lines.map((l) => [l.id, l]));
  return {
    line: (id) => ({ ...all[id], ...spoken[id] }),
    lasts: (id) => LEAD + (spoken[id] ? spoken[id].to - spoken[id].from : all[id].say.length / 15) + REST,
    // when a word of a line is said, in seconds from the beginning of its beat
    sayingAt(id, word) {
      const i = all[id].say.split(" ").indexOf(word);
      if (i < 0) throw new Error(`nobody says "${word}" in ${id}`);
      return LEAD + (spoken[id]?.words[i] ?? (i / all[id].say.split(" ").length) * (all[id].say.length / 15));
    },
  };
}

// ---- from one beat to the next
// `tells` are the lines told behind the glass for each thing, `after` those that come once its
// picture lies in its slide. `trial` says what follows on what in the fourth step.
export function path({ order, tells, after = {}, pick = "pick", again = "again", trial = {} }) {
  const seen = (log) => ({ id: order.every((who) => log.found.includes(who)) ? "bet" : again });
  return ({ id, who }, log) => {
    const on = (list, last) => {
      const i = list.indexOf(id);
      return i >= 0 && i < list.length - 1 ? { id: list[i + 1], who } : last;
    };
    if (id === "open") return { id: "guess" };
    if (id === "kept") return { id: pick };
    if (id === "come") return { id: `${who}-seek`, who };
    if (id === "into") return { id: tells[who][0], who };
    if (tells[who]?.includes(id)) return on(tells[who], order.includes(who) ? { id: "drop", who } : null);
    if (id === "drop") return after[who] ? { id: after[who][0], who } : seen(log);
    if (after[who]?.includes(id)) return on(after[who], seen(log));
    return trial[id]?.(log) ?? null;
  };
}

// ---- which of the five steps a beat belongs to; `trial` are the beats of the fourth
export const stepIn = (trial) => (id) => (["intro", "open", "watch"].includes(id) ? 0 : ["guess", "kept"].includes(id) ? 1 : trial.includes(id) ? 3 : 2);

// ---- where the picture of one beat is the first of the next, and nothing has to give way
const PAIRS = ["intro>open", "open>guess", "guess>kept", "kept>pick", "pick>come", "again>come", "drop>again", "drop>bet", "again>bet"];
export const leadsIn = (more = []) => (was, next) => Boolean(was.who && was.who === next.who) || PAIRS.includes(`${was.id}>${next.id}`) || more.includes(`${was.id}>${next.id}`);

// ---- the told case, for whoever would rather watch: its stories one after the other, without
// the chapters that belong to the page they were written for. `file` is the recording a
// chapter is on, and `at` where on it; `yours` is what the stories ask of the page.
export function retold(parts, { next, voices, yours, skip = ["yours"], tags }) {
  const chapters = [];
  let from = 0;
  parts.forEach(({ story, words }, file) => {
    for (const c of story.chapters) {
      if (skip.includes(c.id)) continue;
      chapters.push({ ...c, from, at: c.from, file, words: words[c.id] });
      from += c.seconds;
    }
  });
  const chapterAt = (t) => Math.max(0, chapters.findLastIndex((c) => t >= c.from - 1e-6));
  return {
    chapters, voices, next, length: from, chapterAt,
    at(t, tall) {
      const c = chapters[chapterAt(t)];
      return parts[c.file].story.at(Math.min(c.at + t - c.from, c.at + c.seconds - 1e-4), { tall, ...yours }).stage;
    },
    // small paper labels, where the picture has come to rest
    tags(st, c, tall) {
      const { story } = parts[c.file];
      if (tags) return tags(st, c, tall);
      return story.rests(st) ? story.labels({ shape: tall ? "tall" : "wide", chapter: c.id, depth: st.depth }).map(([name, x, y, a, b]) => ({ name, at: [x, y], from: a, to: b })) : [];
    },
  };
}

