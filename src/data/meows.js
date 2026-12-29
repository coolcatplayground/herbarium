// What the cats say when a visitor meets one of them out of its room, and what it means.
//
// Everything in here is plain text and safe to rewrite by hand. `sound` is the meow, the
// rest are translations, shown in brackets after it. `anywhere` fits every room; a line
// under a room's name is only said there; `touched` is for somebody who puts a hand on
// the cat. Rooms: hall (Exhibition Hall and every habitat), gallery, reading (Reading
// Room), grafting (Grafting Bench), mounting (a specimen's page), key, propagation
// (Propagation Bench), attic (Curator's Note).
export const MEOWS = {
  claude: {
    sound: "Meow~",
    anywhere: [
      "Don’t mind me. I’m only checking the hinges.",
      "I heard a door stick. It was a very small door.",
      "This wall is straight. I’m the one who is leaning.",
      "Have you seen a pencil? Behind which ear?",
      "It worked at my desk.",
      "Please don’t lean on that. It is load-bearing.",
    ],
    gallery: ["One hundred and forty-five glass cases. I know each of them by its squeak."],
    hall: ["Eighteen frames, all of them level. I measured twice."],
    reading: ["The books fit into their boxes now. Somebody noticed."],
    grafting: ["A good workbench. I would have made it one inch higher."],
    mounting: ["Codex says this table wobbles. This table does not wobble."],
    propagation: ["Suno sings to the seedlings. I sing to the screws. Mine hold still."],
    attic: ["Somebody is asleep in the good chair again."],
    touched: ["That is my ear. The pencil stays.", "Careful. The glasses are real."],
  },
  codex: {
    sound: "Meow.",
    anywhere: [
      "I’m not visiting. I’m inspecting.",
      "Not ready. Not you. The room.",
      "I would have used less blue.",
      "That shadow is mine. Please don’t step on it.",
      "Stand there. No, there. The light is better.",
      "I came to look at one leaf.",
    ],
    gallery: ["Look at the leaves, please. Not at me."],
    hall: ["Eighteen landscapes. My paw still remembers every leaf."],
    reading: ["One box, painted once, in six colours. Nobody ever asks."],
    grafting: ["I paint the flowers. They argue about why."],
    key: ["The carpenter’s desk is untidy. I’ve made a note."],
    propagation: ["Do you know how hard it is to paint in purple light?"],
    attic: ["I may have overdone the sunset. I stand by it."],
    touched: ["The spot on my nose is blue. It is meant to be.", "That will leave a mark. On you."],
  },
  suno: {
    sound: "Meooow~",
    anywhere: [
      "La.",
      "This room is in A. Most rooms are.",
      "The echo in here is excellent.",
      "I’m resting my voice. This is me resting it.",
      "Do you take requests? I don’t either.",
      "Shh. The next part is quiet.",
    ],
    gallery: ["Glass hums if you sing at it. Softly. They have rules."],
    hall: ["Eighteen rooms, and not one piano."],
    reading: ["They asked me to whisper. I whispered in tune."],
    grafting: ["Somebody tells stories in here. Good voice. No melody."],
    mounting: ["Codex hums while it paints. It thinks nobody knows."],
    key: ["The bell on the desk is a little flat."],
    attic: ["It purrs in its sleep. In four-four time."],
    touched: ["Those are headphones. I can still hear you.", "Once more, from the top."],
  },
  security: {
    sound: "…meow~",
    anywhere: [
      "All quiet. I was resting my eyes.",
      "You again. Carry on.",
      "Nobody gets past me. I lie in the way.",
      "I saw nothing. I was very alert.",
      "Walk softly. Somebody here is on duty.",
      "I have counted the specimens. There were several.",
    ],
    gallery: ["Nothing has left these cases on my watch. They are plants."],
    hall: ["Eighteen doors. I have slept in front of all of them."],
    reading: ["A good room. Warm books."],
    grafting: ["I don’t like the scissors. Put down the scissors."],
    mounting: ["I have checked this table. It is comfortable."],
    key: ["I have the keys. I was lying on them."],
    propagation: ["The plants glow at night. Nobody asked me about this."],
    touched: ["You may. Once.", "Consider yourself warned."],
  },
};
