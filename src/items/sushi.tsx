import { SUSHI_KIT } from "./3d/sushi";
import { crateSet } from "./crate-set";

export const sushi = crateSet(
  {
    id: "sushi",
    subject: "sushi",
    title: "Sushi Count",
    footnote: "*Chopsticks not included. Please do not dip the screen in soy sauce.",
    names: {
      ones: { name: "slice", plural: "slices", description: "A slice is the smallest piece." },
      tens: { name: "roll", plural: "rolls", description: "A roll is 10 slices in a row." },
      hundreds: { name: "bento box", plural: "bento boxes", description: "A bento box holds 10 rolls side by side." },
    },
  },
  SUSHI_KIT,
);
