// What is said in Case 02 where the visitor looks for themself (data/droughtRoom.js). In a file
// of its own, because the script that records the voice reads it too.
//
// `note` is small print under it, and not spoken. After changing a word, record it again: scripts/record-voice.mjs <voice tool> drought-room
export const LINES = [
  { id: "open", title: "No rain", say: "No rain for forty-five days. A cactus cannot walk to the water, and still it gets through." },
  { id: "guess", title: "Your guess", say: "No rain, and you cannot walk away. What would you do?" },
  { id: "kept", title: "Your guess", say: "I will write that down. We will come back to it." },
  { id: "pick", title: "Three moments", say: "Here are three moments of one drought. Pick one, and look closely." },
  { id: "again", title: "Three moments", say: "Which one is next?" },

  { id: "fold-seek", title: "Day 1, noon", say: "The last rain has just gone, and the cactus is full. Take the lens, and find its water." },
  { id: "fold-hint", title: "Day 1, noon", say: "Through the lens you see it cut open. The water is in the pale middle. Hold the lens there." },
  { id: "fold-1", title: "A tank", say: "Inside, a cactus is mostly one big tank: soft cells, filled with water." },
  { id: "fold-2", title: "Walls that fold", say: "When the water goes, its thin walls fold up like a paper fan. Stiff walls cannot do that, and tear." },
  { id: "fold-3", title: "And open again", say: "When the rain comes, the folded cells fill up again. The torn ones are lost." },

  { id: "night-seek", title: "Day 10, midnight", say: "Now it is dark and cool, and the cactus takes in air. Find the place where it gets in." },
  { id: "night-hint", title: "Day 10, midnight", say: "Air gets in through the green skin, not through the middle. Hold the lens there." },
  { id: "night-1", title: "Tiny pores", say: "The skin is full of tiny pores. Most plants open them by day, and hot, dry air pulls their water out." },
  { id: "night-2", title: "Open at night", say: "The cactus waits for the dark. Then it takes in carbon dioxide, and stores it until morning." },

  { id: "shut-seek", title: "Day 40, dusk", say: "Forty days without rain, and it has shrunk. Night is coming. Look at its pores again." },
  { id: "shut-hint", title: "Day 40, dusk", say: "They are in the green skin, as before. Hold the lens there." },
  { id: "shut-1", title: "Shut", say: "The tank is nearly empty. Now the pores stay shut, by day and by night." },
  { id: "shut-2", title: "It waits", say: "It gains nothing like this, and it does not grow. But it loses next to nothing, and it can wait." },

  { id: "bet", title: "Your bet", say: "Nine plants, each built in another way. Which one will still be alive when the rain comes?" },
  { id: "try-1", title: "The first nine days", say: "The three with stiff walls go first. Two of them tear, with water still inside.", note: "The days are from our own sums. What counts is their order." },
  { id: "try-2", title: "Up to day 24", say: "Then go those that open by day, and those whose walls give only a little. Only two are left." },
  { id: "try-3", title: "Day 42", say: "It opened by day for as long as it had plenty. That water is missing now, three days before the rain." },
  { id: "try-4", title: "Rain", say: "Rain. One is left: its walls fold, and it opened only at night, from the first day on." },
  { id: "right", title: "Folding walls, open at night", say: "You saw it coming." },
  { id: "wrong", title: "Folding walls, open at night", say: "It was not the one you thought." },

  { id: "end-carry", title: "Your guess", say: "Carry water: that comes first. But open by day, even the biggest tank was dry on day 19." },
  { id: "end-night", title: "Your guess", say: "Wait for the night: that saves most of the water. But with stiff walls it was over on day 9." },
  { id: "end-shut", title: "Your guess", say: "Shut everything: nothing saves more water. But whoever is always shut never grows." },
  { id: "end-open", title: "Three ways to save water", say: "Three things carried it through, and it needed all of them." },
  { id: "ask", title: "Your theory", say: "A cactus does all this because it cannot walk. But Cacnea can walk. Which of the three does it still need?" },
  { id: "filed", title: "Filed", say: "Then the case stays open, with your theory in it." },
];
