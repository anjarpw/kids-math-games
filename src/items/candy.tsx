import { CANDY_KIT } from "./3d/candy";
import { crateSet } from "./crate-set";

export const candy = crateSet(
  {
    packed: true,
    // A candy is far smaller than the room a sachet gives it.
    onesGap: -9,
    id: "candy",
    subject: "candies",
    footnote: "*These candies are for counting only. Please do not lick the screen.",
    names: {
      ones: { name: "candy", plural: "candies", description: "A candy is the smallest piece." },
      tens: { name: "sachet", plural: "sachets", description: "A sachet holds 10 candies." },
      hundreds: { name: "box", plural: "boxes", description: "A box holds 10 sachets, laid flat in a pile." },
    },
  },
  CANDY_KIT,
);
