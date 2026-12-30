// What is said in Case 03 where the visitor looks for themself (data/poisonRoom.js). In a file
// of its own, because the script that records the voice reads it too.
//
// `note` is small print under it, and not spoken. After changing a word, record it again: scripts/record-voice.mjs <voice tool> room
export const LINES = [
  { id: "open", title: "A toxic flower", say: "Vileplume's pollen is poison. Many real flowers are poisonous too, and insects still come." },
  { id: "guess", title: "Your guess", say: "What would you do with a poison you cannot avoid?" },
  { id: "kept", title: "Your guess", say: "I will write that down. We will come back to it." },
  { id: "pick", title: "Three visitors", say: "Three insects live with such a poison, each in its own way. Pick one, and look under its skin." },
  { id: "again", title: "Three visitors", say: "Who is next?" },

  { id: "bee-seek", title: "The honeybee", say: "Some nectar holds nicotine. Take the lens, and follow the poison." },
  { id: "bee-hint", title: "The honeybee", say: "The poison ends in the fine yellow threads. Hold the lens there." },
  { id: "bee-1", title: "It breaks it", say: "A honeybee carries an enzyme that grabs the poison, and breaks it into harmless pieces." },
  { id: "bee-2", title: "An old tool", say: "Bees, wasps and ants have kept this tool for 280 million years. But it only breaks the poisons it knows." },

  { id: "bug-seek", title: "The milkweed bug", say: "Milkweed is full of a poison that stops nerves, and this bug lives on it. Find its nerves." },
  { id: "bug-hint", title: "The milkweed bug", say: "Its nerves meet in a small pale knot in its chest. Hold the lens there." },
  { id: "bug-1", title: "The usual lock", say: "In most animals the poison fits into these pumps like a key, and jams them." },
  { id: "bug-2", title: "It changed the lock", say: "The milkweed bug lets the poison in. But its pumps have a slightly different shape, and the key no longer fits." },
  { id: "bug-3", title: "The same spot, again", say: "Beetles, bugs, flies and butterflies each found this on their own, by changing the very same spot." },

  { id: "worm-seek", title: "The monarch caterpillar", say: "This caterpillar eats milkweed all day long. Where does all the poison go?" },
  { id: "worm-hint", title: "The monarch caterpillar", say: "Look along its side, just under the skin." },
  { id: "worm-1", title: "It keeps it", say: "It stores the poison in its skin. Whoever bites it gets a mouthful of poison." },
  { id: "worm-2", title: "The price", say: "That is not free. The more poison a caterpillar stores, the more slowly it grows." },

  { id: "bet", title: "Your bet", say: "Now all three get more and more of it. One of them shows no limit. Which one?" },
  { id: "try-1", title: "A little", say: "This much they can all take." },
  { id: "try-2", title: "All they can take", say: "Now every enzyme of the bee is busy, and every pocket of the caterpillar is full.", note: "That the bee's enzymes run out is our own conclusion from how fast they work." },
  { id: "try-3", title: "More than that", say: "And still more comes. In the bee it goes on to the brain. The caterpillar lets it out with its droppings." },
  { id: "try-4", title: "No limit found", say: "The bug takes it all in, and its pumps run on. Three strengths were tested on it, and none was too much." },
  { id: "right", title: "It was the milkweed bug", say: "You saw it coming." },
  { id: "wrong", title: "It was the milkweed bug", say: "It was not the one you thought." },

  { id: "end-break", title: "Three ways", say: "Three ways, and none of them is the best one. Your own was the honeybee's." },
  { id: "end-lock", title: "Three ways", say: "Three ways, and none of them is the best one. Your own was the milkweed bug's." },
  { id: "end-keep", title: "Three ways", say: "Three ways, and none of them is the best one. Your own was the caterpillar's." },
  { id: "end", title: "Three ways", say: "Three ways, and none of them is the best one." },
  { id: "ask", title: "Your theory", say: "Which of them could live with Vileplume? Nobody has tried it yet. What do you think?" },
  { id: "filed", title: "Filed", say: "Then the case stays open, with your theory in it." },
];
