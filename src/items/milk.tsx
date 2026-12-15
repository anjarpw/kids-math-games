import { MILK_KIT } from "./3d/milk";
import { crateSet } from "./crate-set";

export const milk = crateSet(
  {
    id: "milk",
    subject: "milk",
    title: "Milk Count",
    footnote: "*Cows were not bothered. Please do not shake the screen.",
    names: {
      ones: { name: "carton", plural: "cartons", description: "A carton is the smallest piece." },
      tens: { name: "box", plural: "boxes", description: "A box holds 10 cartons, in 2 rows of 5." },
      hundreds: { name: "big box", plural: "big boxes", description: "A big box holds 10 boxes: 2 side by side, piled 5 high." },
    },
  },
  MILK_KIT,
);
