// What is said in Case 01 where the visitor looks for themself (data/petalRoom.js). In a file
// of its own, because the script that records the voice reads it too.
//
// `note` is small print under it, and not spoken. After changing a word, record it again: scripts/record-voice.mjs <voice tool> petal-room
export const LINES = [
  { id: "open", title: "One plant, two colours", say: "Roselia holds a red rose in one hand, and a blue one in the other. No real rose has ever been that blue." },
  { id: "guess", title: "Your guess", say: "What is different in the blue hand?" },
  { id: "kept", title: "Your guess", say: "I will write that down. We will come back to it." },

  { id: "petal-seek", title: "The red hand", say: "Let us begin with the red one. Hold the lens on a petal, and see what its colour is made of." },
  { id: "petal-hint", title: "The red hand", say: "Any petal of the red rose will do. Hold the lens still on it for a moment." },
  { id: "petal-1", title: "A carpet of cells", say: "A petal is a carpet of tiny domes, and every dome is one living cell." },
  { id: "petal-2", title: "Inside one cell", say: "Almost all of it is one store of clear sap, the vacuole. Pigment only shows once it is in there." },

  { id: "cell-seek", title: "Three helpers", say: "Three kinds of helpers bring the colour in. Take the lens, and find them." },
  { id: "cell-again", title: "Three helpers", say: "Who else is at work in here?" },
  { id: "make-hint", title: "Three helpers", say: "Something is being built along the folded ribbons. Hold the lens there." },
  { id: "keep-hint", title: "Three helpers", say: "Hold the lens on one of the golden ones, and see what it adds." },
  { id: "move-hint", title: "Three helpers", say: "The bright line is the skin of the store. Green gates sit in it. Hold the lens on one." },
  { id: "make-1", title: "They build it", say: "Enzymes sit in a row, and build the pigment ring by ring. Only the last step gives it a colour." },
  { id: "keep-1", title: "They make it last", say: "Left as it is, the pigment falls apart almost at once. This helper clips a sugar on, and now it holds." },
  { id: "move-1", title: "They let it in", say: "Gates in the skin of the store let it in, piece by piece, and the sap takes on colour." },

  { id: "bet", title: "Your bet", say: "A pale rose has too little of all three. Turn up only one of them. Which one makes it deep pink?" },
  { id: "one-make", title: "Hardly any deeper", say: "More pigment is built now. But most of it never gets a sugar, and falls apart." },
  { id: "one-keep", title: "Hardly any deeper", say: "Every sugar helper is awake now. But hardly any pigment comes by." },
  { id: "one-move", title: "Hardly any deeper", say: "Every gate is at work now. But hardly any pigment comes to them." },
  { id: "two", title: "Not yet", say: "A little better. But the one that is still turned down holds everything up." },
  { id: "all", title: "All three at once", say: "Now the colour comes. In the real rose, too, all three had been turned up together." },

  { id: "blue-1", title: "The blue hand", say: "Now the blue hand. Real roses lack the enzyme for blue pigment. Suppose this one had it.", note: "From here on it is our own theory." },
  { id: "blue-2", title: "Still reddish", say: "That is the right pigment, and it still looks reddish. The sap of a rose is too sour for blue." },
  { id: "blue-3", title: "Lavender", say: "Less sour, and it turns lavender. The blue roses that growers have made look like this." },
  { id: "blue-4", title: "Blue", say: "Clear away the last red as well, and it is a clean blue. None of the studies tried that.", note: "This last step is our own idea." },
  { id: "black-1", title: "The shiny one", say: "Shiny Roselia has a rose that looks black. In here, one rival line takes half-made pieces away." },
  { id: "black-2", title: "Almost black", say: "With the rival line shut, every piece becomes pigment. That is what happened in most black dahlias." },
  { id: "end", title: "Three colours", say: "There they are. The same few helpers, turned up or shut, and three different colours." },

  { id: "free", title: "The knobs are yours", say: "Now the knobs are yours. Turn any of them, and watch what becomes of the colour." },

  { id: "end-pigment", title: "Your guess", say: "Another pigment: that was right, and only half of it. The sap has to change as well." },
  { id: "end-sap", title: "Your guess", say: "Another sap: that was right, and only half of it. It takes another pigment as well." },
  { id: "end-plant", title: "Your guess", say: "Another plant: nobody can rule that out. It is one of the two answers left." },
  { id: "end-open", title: "Three colours", say: "Blue takes another pigment, and sap that is less sour. One question is left." },
  { id: "ask", title: "Your theory", say: "How can one plant carry both colours? Nobody knows. What do you think?" },
  { id: "filed", title: "Filed", say: "Then the case stays open, with your theory in it." },
];
