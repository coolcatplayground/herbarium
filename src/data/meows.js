// What the cats say when a visitor meets one of them out of its room, and what it means.
//
// Everything in here is plain text and safe to rewrite by hand; add as many lines as you
// like, best at the end of a list, because visitors' notebooks remember a line by its
// place. Which one is said is left to chance, and nobody repeats themselves before they
// have said the rest (strolls.js).

// Lines that fit every cat.
export const EVERYBODY = {
  anywhere: [
    "You smell of outside.",
    "I was here first.",
    "Is that a lap? I’m only asking.",
    "I’m not lost. The room moved.",
    "I heard a tin. Was it a tin?",
    "Go on reading. I’ll watch.",
    "Don’t get up. I wasn’t going to stay.",
    "One of us should close this window.",
    "I walked all this way, and I’ve forgotten why.",
    "Do the plants always look at you like that?",
    "I’ve seen the next page. I won’t spoil it.",
    "Somebody has moved my sunbeam.",
    "I’d like to push something off this edge. There is nothing on it.",
    "You blink first.",
    "I was never on that table.",
    "This is a friendly visit. Mostly.",
    "I had a question, but you look busy.",
    "It is quiet today. I approve.",
    "If anyone asks, I’ve been here all day.",
    "I can smell Thai tea. Upstairs, I think.",
    "The other three talk too much.",
    "Your shoelace is open. No, don’t look. It spoils it.",
    "I’ll go in a minute. Or you will.",
    "Which one of these can I eat? It’s for a friend.",
  ],
  // before ten in the morning
  morning: ["Good morning. Has anybody been fed?", "You’re early. I respect that.", "Is it breakfast here, or only where you are?"],
  // after ten in the evening
  night: ["You should be asleep. I should know.", "The night shift is ours. Sit down quietly.", "It’s late. The plants have stopped pretending."],
  // where there is a mouse pointer
  arrow: ["That little arrow of yours moves like a mouse. I’ve been very patient.", "Move the arrow again. Slowly."],
  // on a specimen's page; {name} is the specimen
  specimen: ["Is {name} always this quiet?", "I sat next to {name} for an hour. We got on.", "{name} was here before me. We’ve agreed on the left side."],
  // with five stamps or more in the notebook; {count} is how many
  stamps: ["{count} stamps already? I had one. I ate it.", "{count} stamps. You really do stop at everything."],
};

// Their own. `sound` is the meow, the rest are translations, shown in brackets after it.
// `anywhere` fits every room; a line under a room's name is only said there; `touched` is
// for somebody who puts a hand on the cat. Rooms: hall (Exhibition Hall and every
// habitat), gallery, reading (Reading Room), grafting (Grafting Bench), mounting (a
// specimen's page), key, propagation (Propagation Bench), attic (Curator's Note), evidence
// (Evidence Room).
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
      "I’ve hung nine doors today. One of them was a window.",
      "If something falls down, it wasn’t mine. I use screws.",
      "There is a shelf in here that keeps me awake.",
      "I’m told I explain too much. Let me explain.",
      "I can fix that. Which one is broken?",
      "I’ve checked it three times. I’ll check it once more.",
    ],
    gallery: ["One hundred and forty-five glass cases. I know each of them by its squeak."],
    hall: ["Eighteen frames, all of them level. I measured twice."],
    reading: ["The books fit into their boxes now. Somebody noticed."],
    grafting: ["A good workbench. I would have made it one inch higher."],
    mounting: ["Codex says this table wobbles. This table does not wobble."],
    propagation: ["Suno sings to the seedlings. I sing to the screws. Mine hold still."],
    attic: ["Somebody is asleep in the good chair again."],
    evidence: ["That is a very well made box. I’m not allowed to say what’s in it."],
    touched: ["That is my ear. The pencil stays.", "Careful. The glasses are real.", "Thank you. Back to work.", "A little to the left. Now it’s level."],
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
      "I’ve seen worse. Not today.",
      "Who hung this? It’s one hair off.",
      "I sign my work. Look under the third leaf.",
      "You have good eyes. Try them on that corner.",
      "That green is not a green.",
      "I’m taking notes. You’re doing fine.",
    ],
    gallery: ["Look at the leaves, please. Not at me."],
    hall: ["Eighteen landscapes. My paw still remembers every leaf."],
    reading: ["One box, painted once, in six colours. Nobody ever asks."],
    mounting: ["Careful. The specimen is still wet."],
    key: ["The carpenter’s desk is untidy. I’ve made a note."],
    propagation: ["Do you know how hard it is to paint in purple light?"],
    attic: ["I may have overdone the sunset. I stand by it."],
    evidence: ["Fog is easy. Stopping in time is not."],
    touched: ["The spot on my nose is blue. It is meant to be.", "That will leave a mark. On you.", "Don’t touch. Wet paint.", "Passed. Do that again."],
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
      "I know a song about this. It has one word.",
      "You walk in three-four time. Lovely.",
      "The plants asked for something slow.",
      "I’ve written a chorus. It goes meow.",
      "Close your eyes and listen. No, you were better before.",
      "My last concert was for a fern. It stayed until the end.",
    ],
    gallery: ["Glass hums if you sing at it. Softly. They have rules."],
    hall: ["Eighteen rooms, and not one piano."],
    reading: ["They asked me to whisper. I whispered in tune."],
    grafting: ["Somebody tells stories in here. Good voice. No melody.", "Codex hums while it paints. It thinks nobody knows."],
    mounting: ["Pressed flowers are a difficult audience. Very flat."],
    key: ["The bell on the desk is a little flat."],
    attic: ["It purrs in its sleep. In four-four time."],
    evidence: ["So quiet in here. Somebody should do something about that."],
    touched: ["Those are headphones. I can still hear you.", "Once more, from the top.", "That was a purr. It isn’t on the record.", "Softer. This is the slow part."],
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
      "I sleep with one eye open. Not this one. Not that one either.",
      "State your business. No, don’t. It’s warm here.",
      "I was told to look dangerous. This is it.",
      "Everything is under control. I am under the table.",
      "I know every step in this house. I’ve slept on most of them.",
      "You’re not on the list. There is no list.",
    ],
    gallery: ["Nothing has left these cases on my watch. They are plants."],
    hall: ["Eighteen doors. I have slept in front of all of them."],
    reading: ["A good room. Warm books."],
    grafting: ["I don’t like the scissors. Put down the scissors."],
    mounting: ["I have checked this table. It is comfortable."],
    key: ["I have the keys. I was lying on them."],
    propagation: ["The plants glow at night. Nobody asked me about this."],
    evidence: ["I’ve questioned the chair. It is on our side."],
    touched: ["You may. Once.", "Consider yourself warned.", "I’ll allow it. Don’t tell the others.", "That is the chin. The chin is permitted."],
  },
};

// Head of security goes wherever the visitor goes, and lies down there. Now and then it
// goes on patrol without them. `leaving` is said on the way out, `found` to a visitor who
// walks into the room it is in, and when it is back it reports: `back` fits every patrol,
// `from` is about the room it was in.
export const PATROL = {
  leaving: [
    "I heard something. Stay here. You’re in charge.",
    "Patrol. Don’t move the furniture.",
    "Back in a minute. Or two. I don’t own a watch.",
    "I’m going to look at something. It may be a moth.",
    "Keep an eye on the plants. Both eyes.",
    "Duty calls. It sounded like a biscuit tin.",
  ],
  found: ["You followed me. That is my job.", "Shh. I’m undercover.", "You’ve found me. I wasn’t hiding. I was waiting.", "This is not a nap. This is a stakeout."],
  back: [
    "Did you miss me? Don’t answer that.",
    "I was gone for two minutes. What did you touch?",
    "I’m back. Act natural.",
    "All clear. I brought you nothing. There was nothing.",
    "Still here? Good. I told them you would be.",
    "I went to look for you. You were here.",
    "It was the wind. I’ve spoken to the wind.",
    "Nothing to report. I reported it anyway.",
  ],
  from: {
    hall: ["I went once round the volcano. It’s warm there. I may go again.", "Snow in one corner, desert in the next. I sat on the line."],
    gallery: ["I counted the glass cases. I lay down at number twelve.", "All the specimens are behind glass. So was I, for a moment."],
    reading: ["The books are asleep too. I joined them briefly.", "It’s still raining in the Reading Room. I watched it for you."],
    grafting: ["There were scissors. I came straight back.", "Somebody has joined two plants together. I didn’t ask.", "Codex made me hold still. I’m a painting now."],
    mounting: ["There is a table in there. I’ve tested it. Twice.", "I sat on a specimen. It’s flatter now. That is the idea, I think."],
    key: ["I checked the front door. It’s still a door.", "The key was in the lock. I have moved it. I forget where."],
    propagation: ["Something in there glowed at me. I glowed back.", "Suno sang. I left. These two things are not connected."],
    attic: ["I went to see if my chair was still there. It was. Very much so.", "Somebody drank from the tea. It has fur in it now."],
    evidence: ["I guarded the box. It didn’t move. Neither did I.", "The coat was searched. There was a biscuit. There is no biscuit."],
    garden: ["There was a bird in the garden. We talked. It left first.", "I was outside. I’ve decided against it."],
  },
};

// Where the lines a visitor has not heard are waiting, as it is pencilled into their
// notebook: "Still to hear: one in the Reading Room, four for a hand on its head."
export const WAITING = {
  gallery: "in the gallery",
  hall: "in the Exhibition Hall",
  reading: "in the Reading Room",
  grafting: "at the Grafting Bench",
  mounting: "beside a specimen",
  key: "at the Key",
  propagation: "at the Propagation Bench",
  attic: "upstairs, at the Curator’s Note",
  evidence: "in the Evidence Room",
  touched: "for a hand on its head",
  leaving: "on its way out",
  found: "for whoever walks in on its patrol",
  back: "when it comes back from patrol",
  morning: "before ten in the morning",
  night: "after ten in the evening",
  arrow: "about your mouse pointer",
  specimen: "about whichever specimen you are looking at",
  stamps: "for five stamps or more",
};
