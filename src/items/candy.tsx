import { CANDY_KIT } from "./3d/candy";
import { crateSet } from "./crate-set";

export const candy = crateSet(
  {
    id: "candy",
    subject: "candies",
    title: "Candy Count",
    footnote: "*These candies are for counting only. Please do not lick the screen.",
    names: {
      ones: { name: "candy", plural: "candies", description: "A candy is the smallest piece." },
      tens: { name: "sachet", plural: "sachets", description: "A sachet holds 10 candies." },
      hundreds: { name: "box", plural: "boxes", description: "A box holds 10 sachets, laid flat in a pile." },
    },
  },
  CANDY_KIT,
);
