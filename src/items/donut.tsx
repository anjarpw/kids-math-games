import { DONUT_KIT } from "./3d/donut";
import { crateSet } from "./crate-set";

export const donut = crateSet(
  {
    id: "donut",
    subject: "donuts",
    title: "Donut Count",
    footnote: "*These donuts are not edible. Please do not bite the screen.",
    names: {
      ones: { name: "donut", plural: "donuts", description: "A donut is the smallest piece." },
      tens: { name: "box", plural: "boxes", description: "A box holds 10 donuts, in 2 rows of 5." },
      hundreds: { name: "stack", plural: "stacks", description: "A stack is 10 boxes, tied up with a ribbon." },
    },
  },
  DONUT_KIT,
);
