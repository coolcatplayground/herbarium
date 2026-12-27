// The herbarium's other cats, and where to find them. The first cat, head of
// security, is in the Curator's Note and walks about on the map.
//
// `record` and `says` are plain text and safe to rewrite by hand. What a record
// claims is true: who built the pages, who painted, and that the score under the
// film is nobody's composition but the carpenter's arithmetic.
export const STAFF = [
  {
    id: "claude",
    name: "Claude Code",
    post: "Carpenter, front desk",
    alt: "A long-haired ginger tabby in thin gold glasses, a pencil behind one ear, typing on a small laptop at the front desk. A folding rule, a mallet and some wood shavings lie beside it.",
    record:
      "The Mr. AI Carpenter of the letter. Built the rooms, hung the doors, and walks through all 145 specimen pages after every repair to make sure none of them sticks. Also lends out the visitors\u2019 notebooks. The pencil has never been seen in use.",
    says: "Mind the step. It was fine on my machine.",
    room: "key",
    at: [806, 1036],
  },
  {
    id: "codex",
    name: "Codex",
    post: "Painter and inspector",
    alt: "A silver spotted cat with green eyes and a dot of blue paint on its nose, holding a paint brush and looking at the visitor as if it had found a mistake.",
    record:
      "Painted the rooms, the hall and the specimens\u2019 plates. Also inspects them, and has sent several back to the painter marked NOT READY. The painter has complained. The inspector has noted the complaint.",
    says: "Not ready.",
    room: "mounting",
    at: [562, 1008],
  },
  {
    id: "suno",
    name: "Suno",
    post: "Singer",
    alt: "A black cat with a white chest and big cream headphones, singing with its eyes shut at a toy piano, among glowing seedlings under glass.",
    record:
      "Applied for the post of musician. The only score in the building, the one under the film, was worked out by the carpenter with arithmetic, so Suno sings to the seedlings in the night laboratory instead. The seedlings have begun to lean. This is being looked into.",
    says: "La.",
    room: "propagation",
    at: [1140, 1018],
  },
];

export const member = (id) => STAFF.find((s) => s.id === id);
